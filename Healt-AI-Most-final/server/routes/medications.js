const express = require('express');
const DoseLog = require('../models/DoseLog');
const Patient = require('../models/Patient');
const Reminder = require('../models/Reminder');
const twilioService = require('../services/twilioService');
const whatsappService = require('../services/whatsappService');
const whatsappInteractiveService = require('../services/whatsappInteractiveService');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get today's medication schedule for patient
router.get('/schedule', authenticateToken, async (req, res) => {
  try {
    const patientId = req.user.role === 'patient' ? req.user.userId : req.query.patientId;
    
    if (!patientId) {
      return res.status(400).json({ message: 'Patient ID required' });
    }

    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get existing dose logs for today
    const existingLogs = await DoseLog.find({
      patientId,
      scheduledDate: { $gte: today, $lt: tomorrow }
    });

    // Get reminders for today to check Twilio status
    const todayReminders = await Reminder.find({
      patientId,
      createdAt: { $gte: today, $lt: tomorrow },
      isActive: true
    });

    // Generate schedule with status from logs and reminder info
    const schedule = [];
    
    (patient.medications || []).forEach(med => {
      med.timeOfDay.forEach(time => {
        const existingLog = existingLogs.find(log => 
          log.medicationName === med.name && log.scheduledTime === time
        );

        const reminder = todayReminders.find(r => 
          r.medicationName === med.name && r.scheduledTime === time
        );

        schedule.push({
          id: existingLog?._id || `${med.name}-${time}-${today.toISOString().split('T')[0]}`,
          medicationName: med.name,
          dosage: med.dosage,
          scheduledTime: time,
          scheduledDate: today,
          status: existingLog?.status || 'pending',
          takenAt: existingLog?.takenAt,
          notes: existingLog?.notes || '',
          disease: med.disease || patient.disease,
          reminderStatus: reminder?.status || 'pending',
          reminderSent: reminder?.sentAt,
          twilioStatus: reminder?.twilioResults || null
        });
      });
    });

    // Sort by scheduled time
    schedule.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

    res.json(schedule);
  } catch (error) {
    console.error('Error fetching medication schedule:', error);
    res.status(500).json({ message: 'Error fetching medication schedule' });
  }
});

// Enhanced medication logging with Twilio integration
router.post('/log', authenticateToken, async (req, res) => {
  try {
    const { medicationName, dosage, scheduledTime, status, notes } = req.body;
    const patientId = req.user.role === 'patient' ? req.user.userId : req.body.patientId;

    if (!patientId || !medicationName || !scheduledTime || !status) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Check if log already exists for today
    const existingLog = await DoseLog.findOne({
      patientId,
      medicationName,
      scheduledTime,
      scheduledDate: { 
        $gte: today, 
        $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) 
      }
    });

    let doseLog;
    
    if (existingLog) {
      // Update existing log
      existingLog.status = status;
      existingLog.takenAt = status === 'taken' ? new Date() : existingLog.takenAt;
      existingLog.notes = notes || existingLog.notes;
      existingLog.updatedAt = new Date();
      doseLog = await existingLog.save();
    } else {
      // Create new log
      doseLog = new DoseLog({
        patientId,
        medicationName,
        dosage: dosage || patient.medications.find(m => m.name === medicationName)?.dosage || '',
        scheduledTime,
        scheduledDate: today,
        status,
        takenAt: status === 'taken' ? new Date() : undefined,
        notes: notes || ''
      });
      await doseLog.save();
    }

    // Update reminder status when medication is logged as taken
    if (status === 'taken') {
      const reminder = await Reminder.findOneAndUpdate(
        {
          patientId,
          medicationName,
          scheduledTime,
          createdAt: { 
            $gte: today, 
            $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) 
          }
        },
        {
          status: 'delivered',
          deliveredAt: new Date(),
          'twilioResults.whatsapp.confirmed': notes && notes.includes('WhatsApp'),
          'twilioResults.whatsapp.confirmedAt': notes && notes.includes('WhatsApp') ? new Date() : undefined
        },
        { new: true }
      );

      // Send confirmation SMS to patient
      if (reminder && patient.phone) {
        const confirmationMessage = twilioService.formatMedicationReminder(
          patient.name,
          medicationName,
          dosage || reminder.dosage,
          scheduledTime,
          patient.languagePreference
        ).replace('This is a reminder to take', 'Great job! You have taken') + 
        '\n\nKeep up the excellent medication adherence! 🎉';

        // Send confirmation (don't wait for result to avoid blocking)
        twilioService.sendSMS(patient.phone, confirmationMessage, 'confirmation')
          .then(result => {
            if (result.success) {
              console.log(`✅ Confirmation sent to ${patient.name}`);
            }
          })
          .catch(error => {
            console.error('❌ Failed to send confirmation:', error);
          });
      }
    }

    // Update patient adherence rate
    await updatePatientAdherence(patientId);

    // Log the medication update for debugging
    console.log(`💊 Medication logged: ${medicationName} - ${status} for patient ${patient.name} (Source: ${notes && notes.includes('WhatsApp') ? 'WhatsApp' : 'App'})`);
    res.json(doseLog);
  } catch (error) {
    console.error('Error logging medication dose:', error);
    res.status(500).json({ message: 'Error logging medication dose' });
  }
});

// Get dose logs for a patient (with date range)
router.get('/logs/:patientId', authenticateToken, async (req, res) => {
  try {
    const { patientId } = req.params;
    const { startDate, endDate, limit = 30 } = req.query;

    // Check permissions
    if (req.user.role === 'patient' && patientId !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const query = { patientId };
    
    if (startDate || endDate) {
      query.scheduledDate = {};
      if (startDate) query.scheduledDate.$gte = new Date(startDate);
      if (endDate) query.scheduledDate.$lte = new Date(endDate);
    }

    const logs = await DoseLog.find(query)
      .sort({ scheduledDate: -1, scheduledTime: -1 })
      .limit(parseInt(limit))
      .populate('patientId', 'name disease');

    res.json(logs);
  } catch (error) {
    console.error('Error fetching dose logs:', error);
    res.status(500).json({ message: 'Error fetching dose logs' });
  }
});

// Get adherence statistics with Twilio reminder correlation
router.get('/adherence/:patientId', authenticateToken, async (req, res) => {
  try {
    const { patientId } = req.params;
    const { days = 30 } = req.query;

    // Check permissions
    if (req.user.role === 'patient' && patientId !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const logs = await DoseLog.find({
      patientId,
      scheduledDate: { $gte: startDate }
    });

    const reminders = await Reminder.find({
      patientId,
      createdAt: { $gte: startDate }
    });

    const totalDoses = logs.length;
    const takenDoses = logs.filter(log => log.status === 'taken').length;
    const missedDoses = logs.filter(log => log.status === 'missed').length;
    const lateDoses = logs.filter(log => log.status === 'late').length;

    const adherenceRate = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0;

    // Calculate reminder effectiveness
    const totalReminders = reminders.length;
    const successfulReminders = reminders.filter(r => r.status === 'sent' || r.status === 'delivered').length;
    const reminderSuccessRate = totalReminders > 0 ? Math.round((successfulReminders / totalReminders) * 100) : 0;

    res.json({
      totalDoses,
      takenDoses,
      missedDoses,
      lateDoses,
      adherenceRate,
      period: `${days} days`,
      reminderStats: {
        totalReminders,
        successfulReminders,
        reminderSuccessRate,
        twilioEnabled: twilioService.isServiceConfigured()
      }
    });
  } catch (error) {
    console.error('Error calculating adherence:', error);
    res.status(500).json({ message: 'Error calculating adherence' });
  }
});

// Send immediate test reminder via Twilio
router.post('/test-reminder', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { patientId, medicationName, dosage, scheduledTime } = req.body;

    if (!patientId || !medicationName || !scheduledTime) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    if (!patient.phone) {
      return res.status(400).json({ message: 'Patient has no phone number' });
    }

    const medication = { name: medicationName, dosage: dosage || '1 dose' };
    
    // Send both regular SMS and interactive WhatsApp
    const smsResult = await twilioService.sendSMS(
      patient.phone,
      twilioService.formatMedicationReminder(
        patient.name,
        medication.name,
        medication.dosage,
        scheduledTime,
        patient.languagePreference
      ),
      'test_reminder'
    );

    const whatsappResult = await whatsappService.sendInteractiveReminder(
      patient, 
      medication, 
      scheduledTime, 
      'test-' + Date.now()
    );

    res.json({
      message: 'Test reminder sent',
      patient: patient.name,
      phone: patient.phone,
      results: {
        sms: smsResult,
        whatsapp: whatsappResult,
        overallSuccess: smsResult.success || whatsappResult.success
      },
      twilioConfigured: twilioService.isServiceConfigured()
    });

  } catch (error) {
    console.error('Error sending test reminder:', error);
    res.status(500).json({ message: error.message || 'Error sending test reminder' });
  }
});

// Send test interactive WhatsApp reminder
router.post('/test-whatsapp', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { patientId, medicationName, dosage, scheduledTime } = req.body;

    if (!patientId || !medicationName || !scheduledTime) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    if (!patient.phone) {
      return res.status(400).json({ message: 'Patient has no phone number' });
    }

    const medication = { name: medicationName, dosage: dosage || '1 dose' };
    const result = await whatsappService.sendInteractiveReminder(
      patient, 
      medication, 
      scheduledTime, 
      'test-interactive-' + Date.now()
    );

    res.json({
      message: 'Interactive WhatsApp reminder sent',
      patient: patient.name,
      phone: patient.phone,
      result,
      pendingConfirmations: whatsappService.getPendingConfirmationsCount(),
      instructions: 'Patient can now reply YES/NO to confirm medication status'
    });

  } catch (error) {
    console.error('Error sending test interactive WhatsApp:', error);
    res.status(500).json({ message: error.message || 'Error sending test interactive WhatsApp' });
  }
});

// Send test interactive WhatsApp reminder with buttons
router.post('/test-interactive-buttons', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { patientId, medicationName, dosage, scheduledTime } = req.body;

    if (!patientId || !medicationName || !scheduledTime) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    if (!patient.phone) {
      return res.status(400).json({ message: 'Patient has no phone number' });
    }

    const medication = { name: medicationName, dosage: dosage || '1 dose' };
    const result = await whatsappInteractiveService.sendInteractiveButtonReminder(
      patient, 
      medication, 
      scheduledTime, 
      'test-interactive-buttons-' + Date.now()
    );

    res.json({
      message: 'Interactive WhatsApp reminder with buttons sent',
      patient: patient.name,
      phone: patient.phone,
      result,
      pendingConfirmations: whatsappInteractiveService.getPendingConfirmationsCount(),
      instructions: 'Patient can now click Confirm ✅ or Cancel ❌ buttons to respond'
    });

  } catch (error) {
    console.error('❌ Error sending test interactive WhatsApp with buttons:', error);
    res.status(500).json({ message: error.message || 'Error sending test interactive WhatsApp with buttons' });
  }
});

// Helper function to update patient adherence rate
async function updatePatientAdherence(patientId) {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const logs = await DoseLog.find({
      patientId,
      scheduledDate: { $gte: thirtyDaysAgo }
    });

    const totalDoses = logs.length;
    const takenDoses = logs.filter(log => log.status === 'taken').length;
    const adherenceRate = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 85;

    await Patient.findByIdAndUpdate(patientId, { adherenceRate });
    
    console.log(`📊 Updated adherence rate for patient ${patientId}: ${adherenceRate}%`);
  } catch (error) {
    console.error('Error updating patient adherence:', error);
  }
}

module.exports = router;