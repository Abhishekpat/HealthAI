const express = require('express');
const Reminder = require('../models/Reminder');
const Patient = require('../models/Patient');
const DoseLog = require('../models/DoseLog');
const twilioService = require('../services/twilioService');
const reminderScheduler = require('../services/reminderScheduler');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get reminders for NGO dashboard with enhanced Twilio tracking
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get today's reminders for doctor's patients
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const reminders = await Reminder.find({
      createdAt: { $gte: today, $lt: tomorrow },
      isActive: true
    }).populate({
      path: 'patientId',
      match: { assignedDoctor: req.user.userId },
      select: 'name phone disease assignedDoctor'
    }).sort({ scheduledTime: 1 });

    // Filter out reminders where patient is null (not assigned to this doctor)
    const doctorReminders = reminders.filter(reminder => reminder.patientId);

    // Enhance reminders with dose log information and Twilio status
    const enhancedReminders = await Promise.all(
      doctorReminders.map(async (reminder) => {
        // Check if medication was taken (dose log exists)
        const doseLog = await DoseLog.findOne({
          patientId: reminder.patientId._id,
          medicationName: reminder.medicationName,
          scheduledTime: reminder.scheduledTime,
          scheduledDate: { $gte: today, $lt: tomorrow }
        });

        // Update reminder status based on dose log (real-time sync)
        if (doseLog && doseLog.status === 'taken' && reminder.status !== 'delivered') {
          reminder.status = 'delivered';
          reminder.deliveredAt = doseLog.takenAt;
          reminder.updatedAt = new Date();
          await reminder.save();
          console.log(`🔄 Reminder status synced to 'delivered' for ${reminder.medicationName}`);
        }
        
        // Also check if dose log shows missed and update reminder accordingly
        if (doseLog && doseLog.status === 'missed' && reminder.status !== 'failed') {
          reminder.status = 'failed';
          reminder.failureReason = 'Patient confirmed missed medication';
          reminder.updatedAt = new Date();
          await reminder.save();
          console.log(`🔄 Reminder status synced to 'failed' for ${reminder.medicationName}`);
        }

        return {
          ...reminder.toObject(),
          takenAt: doseLog?.takenAt,
          actualStatus: doseLog?.status === 'taken' ? 'delivered' : 
                       doseLog?.status === 'missed' ? 'failed' : reminder.status,
          twilioStatus: {
            sms: reminder.twilioResults?.sms || null,
            whatsapp: reminder.twilioResults?.whatsapp || null
          }
        };
      })
    );

    res.json(enhancedReminders);
  } catch (error) {
    console.error('Error fetching reminders:', error);
    res.status(500).json({ message: 'Error fetching reminders' });
  }
});

// Get enhanced reminder statistics with Twilio metrics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const stats = await Reminder.getStatsForDoctor(req.user.userId);
    
    const totalReminders = stats.reduce((sum, stat) => sum + stat.count, 0);
    const delivered = stats.find(s => s._id === 'delivered')?.count || 0;
    const sent = stats.find(s => s._id === 'sent')?.count || 0;
    const failed = stats.find(s => s._id === 'failed')?.count || 0;
    const pending = stats.find(s => s._id === 'pending')?.count || 0;

    // Calculate Twilio-specific success rates
    const totalSmsSuccess = stats.reduce((sum, stat) => sum + (stat.smsSuccess || 0), 0);
    const totalWhatsappSuccess = stats.reduce((sum, stat) => sum + (stat.whatsappSuccess || 0), 0);

    res.json({
      total: totalReminders,
      delivered,
      sent,
      failed,
      pending,
      successRate: totalReminders > 0 ? Math.round(((delivered + sent) / totalReminders) * 100) : 0,
      twilioStats: {
        smsSuccessRate: totalReminders > 0 ? Math.round((totalSmsSuccess / totalReminders) * 100) : 0,
        whatsappSuccessRate: totalReminders > 0 ? Math.round((totalWhatsappSuccess / totalReminders) * 100) : 0,
        totalSmsSuccess,
        totalWhatsappSuccess
      },
      serviceStatus: twilioService.getServiceStatus()
    });
  } catch (error) {
    console.error('Error fetching reminder stats:', error);
    res.status(500).json({ message: 'Error fetching reminder statistics' });
  }
});

// Create custom reminder
router.post('/create', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { patientId, medicationName, dosage, scheduledTime, reminderType = 'both' } = req.body;

    if (!patientId || !medicationName || !dosage || !scheduledTime) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const reminder = await reminderScheduler.createCustomReminder(
      patientId,
      medicationName,
      dosage,
      scheduledTime,
      reminderType
    );

    res.json(reminder);
  } catch (error) {
    console.error('Error creating custom reminder:', error);
    res.status(500).json({ message: error.message || 'Error creating reminder' });
  }
});

// Send immediate test reminder
router.post('/test/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const result = await reminderScheduler.sendImmediateReminder(req.params.id);
    res.json({ 
      message: 'Test reminder sent',
      result 
    });
  } catch (error) {
    console.error('Error sending test reminder:', error);
    res.status(500).json({ message: error.message || 'Error sending test reminder' });
  }
});

// Mark reminder as delivered (when patient confirms via SMS/app)
router.put('/:id/delivered', authenticateToken, async (req, res) => {
  try {
    const reminder = await Reminder.findById(req.params.id);
    if (!reminder) {
      return res.status(404).json({ message: 'Reminder not found' });
    }

    // Check permissions
    if (req.user.role === 'patient' && reminder.patientId.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    await reminder.markAsDelivered();
    
    // Also create/update dose log
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const doseLog = await DoseLog.findOneAndUpdate(
      {
        patientId: reminder.patientId,
        medicationName: reminder.medicationName,
        scheduledTime: reminder.scheduledTime,
        scheduledDate: { 
          $gte: today, 
          $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) 
        }
      },
      {
        patientId: reminder.patientId,
        medicationName: reminder.medicationName,
        dosage: reminder.dosage,
        scheduledTime: reminder.scheduledTime,
        scheduledDate: today,
        status: 'taken',
        takenAt: new Date(),
        notes: 'Confirmed via reminder system'
      },
      { upsert: true, new: true }
    );

    res.json({ 
      message: 'Reminder marked as delivered',
      reminder,
      doseLog 
    });
  } catch (error) {
    console.error('Error marking reminder as delivered:', error);
    res.status(500).json({ message: 'Error updating reminder status' });
  }
});

// Get Twilio service status
router.get('/service-status', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const status = twilioService.getServiceStatus();
    res.json(status);
  } catch (error) {
    console.error('Error getting service status:', error);
    res.status(500).json({ message: 'Error getting service status' });
  }
});

module.exports = router;