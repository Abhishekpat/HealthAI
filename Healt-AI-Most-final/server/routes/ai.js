const express = require('express');
const Patient = require('../models/Patient');
const DailyReport = require('../models/DailyReport');
const aiService = require('../services/aiService');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// AI Recommendation Engine
router.post('/recommendation', authenticateToken, async (req, res) => {
  console.log(req.body , "tree")
  try {
    const {message, patientProfile } = req.body;
    let patientId =  patientProfile._id
    console.log(patientProfile , "pid")
    console.log(patientProfile._id , "pid")

    // Get patient from database
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    // Get recent reports from database
    const recentReports = await DailyReport.find({ patientId })
      .sort({ date: -1 })
      .limit(5);

    // Get AI recommendation
    const aiResponse = await aiService.getHealthRecommendation(
      patient,
      { symptoms: 'same', notes: message },
      recentReports
    );

    // DO NOT save AI chat conversations as daily reports
    // Only save actual patient symptom reports submitted via the symptom tracker
    console.log('AI chat interaction processed (not saved as daily report)');

    res.json({
      recommendation: aiResponse.recommendation,
      priority: aiResponse.priority,
      ngoAlerted: aiResponse.shouldAlertDoctor,
      suggestedActions: aiResponse.suggestedActions
    });

  } catch (error) {
    console.error('AI recommendation error:', error);
    res.status(500).json({ 
      recommendation: 'I apologize, but I\'m having trouble processing your request. Please contact your health worker directly if this is urgent.',
      priority: 'normal'
    });
  }
});


module.exports = router;