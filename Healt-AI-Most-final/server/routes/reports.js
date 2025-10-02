const express = require('express');
const DailyReport = require('../models/DailyReport');
const Patient = require('../models/Patient');
const Alert = require('../models/Alert');
const aiService = require('../services/aiService');
const queueService = require('../services/queueService');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get reports
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (req.user.role === 'ngo') {
      // Return reports for doctor's patients
      const reports = await DailyReport.find({
        reportType: { $ne: 'ai_chat' } // Exclude AI chat conversations
      })
        .populate('patientId', 'name disease assignedDoctor')
        .sort({ date: -1 });
      
      // Filter reports for this doctor's patients
      const doctorReports = reports.filter(report => 
        report.patientId && report.patientId.assignedDoctor && 
        report.patientId.assignedDoctor.toString() === req.user.userId
      );
      
      res.json(doctorReports);
    } else {
      // Return ONLY current patient's reports - strict filtering
      const patientReports = await DailyReport.find({
        patientId: req.user.userId,
        reportType: { $ne: 'ai_chat' } // Exclude AI chat conversations
      })
        .sort({ date: -1 });
      
      // Double-check filtering to ensure no cross-patient data leakage
      const filteredReports = patientReports.filter(report => 
        report.patientId.toString() === req.user.userId
      );
      
      res.json(patientReports);
    }
  } catch (error) {
    console.error('Error fetching reports:', error);
    res.status(500).json({ message: 'Error fetching reports' });
  }
});

// Add daily report
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { symptoms, notes, severity = 5 } = req.body;
    
    // Validate required fields
    if (!symptoms) {
      return res.status(400).json({ message: 'Symptoms status is required' });
    }

    // Ensure this is only for patient-submitted symptom reports
    // AI chat conversations should not create daily reports
    const patientId = req.user.role === 'patient' ? req.user.userId : req.body.patientId;
    
    // Get patient details
    const patient = await Patient.findById(patientId).populate('assignedDoctor');
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    // Get recent reports for AI context
    const recentReports = await DailyReport.find({ patientId })
      .sort({ date: -1 })
      .limit(5);

    // Get AI recommendation
    const aiResponse = await aiService.getHealthRecommendation(
      patient,
      { symptoms, notes, severity },
      recentReports
    );

    // Create a new daily report (only for actual symptom reports, not AI chat)
    const reportData = new DailyReport({
      patientId,
      date: new Date(),
      symptoms,
      severity: parseInt(severity),
      notes: notes || '',
      aiResponse: aiResponse.recommendation,
      ngoAlerted: aiResponse.shouldAlertDoctor,
      reportType: 'symptom_report' // Mark as actual symptom report
    });

    await reportData.save();
    
    // Populate patient data for response
    await reportData.populate('patientId', 'name disease diseases');

    // Create alert if needed
    if (aiResponse.shouldAlertDoctor && patient.assignedDoctor) {
      const alert = new Alert({
        patientId: patient._id,
        doctorId: patient.assignedDoctor._id,
        type: 'symptom_alert',
        priority: aiResponse.priority,
        title: `${patient.name} - Symptom Alert`,
        message: `${patient.name} reported worsening ${patient.disease} symptoms: "${notes || symptoms}"`,
        aiRecommendation: aiResponse.recommendation
      });

      await alert.save();
      reportData.alertId = alert._id;
      await reportData.save();

      // Queue SMS/WhatsApp alert to doctor
      if (patient.assignedDoctor.phone) {
        const alertMessage = `PATIENT ALERT: ${patient.name} (${patient.disease}) reported worsening symptoms. Check dashboard for details.`;
        
        await queueService.addToQueue(queueService.queues.SMS_REMINDERS, {
          phone: patient.assignedDoctor.phone,
          message: alertMessage,
          type: 'doctor_alert',
          alertId: alert._id
        });
      }
    }

    res.json(reportData);
  } catch (error) {
    console.error('Error adding report:', error);
    res.status(500).json({ message: 'Error adding report' });
  }
});

// Get reminders for patient
router.get('/:id/reminders', authenticateToken, async (req, res) => {
  try {
    const reminders = await Reminder.find({ 
      patientId: req.params.id,
      isActive: true 
    }).sort({ scheduledTime: 1 });
    
    res.json(reminders);
  } catch (error) {
    console.error('Error fetching reminders:', error);
    res.status(500).json({ message: 'Error fetching reminders' });
  }
});

module.exports = router;