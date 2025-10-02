const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const ImageReport = require('../models/ImageReport');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Alert = require('../models/Alert');
const aiService = require('../services/aiService');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/images');
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    cb(null, `patient-image-${uniqueSuffix}${extension}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 1
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WebP images are allowed.'));
    }
  }
});

// Upload image report (Patient)
router.post('/upload', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    if (req.user.role !== 'patient') {
      return res.status(403).json({ message: 'Only patients can upload images' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }

    const { description, urgencyLevel, bodyPart, symptoms } = req.body;

    if (!description || !description.trim()) {
      return res.status(400).json({ message: 'Description is required' });
    }

    // Get patient and assigned doctor
    const patient = await Patient.findById(req.user.userId).populate('assignedDoctor');
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    if (!patient.assignedDoctor) {
      return res.status(400).json({ message: 'No doctor assigned to your account' });
    }

    // Create image URL (relative path for serving)
    const imageUrl = `/uploads/images/${req.file.filename}`;

    // Parse symptoms array
    let symptomsArray = [];
    try {
      symptomsArray = symptoms ? JSON.parse(symptoms) : [];
    } catch (error) {
      symptomsArray = symptoms ? [symptoms] : [];
    }

    // Create image report
    const imageReport = new ImageReport({
      patientId: patient._id,
      doctorId: patient.assignedDoctor._id,
      imageUrl,
      imageFileName: req.file.filename,
      imageSize: req.file.size,
      imageMimeType: req.file.mimetype,
      patientDescription: description.trim(),
      urgencyLevel: urgencyLevel || 'medium',
      bodyPart: bodyPart || '',
      symptoms: symptomsArray,
      status: 'submitted'
    });

    await imageReport.save();

    // Generate AI analysis
    try {
      const aiAnalysis = await aiService.analyzePatientImage(
        patient,
        description,
        bodyPart,
        symptomsArray,
        urgencyLevel
      );

      imageReport.aiAnalysis = aiAnalysis;
      imageReport.status = 'ai_analyzed';
      imageReport.priority = aiAnalysis.urgencyAssessment || urgencyLevel;
      await imageReport.save();
    } catch (aiError) {
      console.error('AI analysis failed:', aiError);
      // Continue without AI analysis
    }

    // Create alert for doctor
    const alert = new Alert({
      patientId: patient._id,
      doctorId: patient.assignedDoctor._id,
      type: 'image_report',
      priority: imageReport.priority,
      title: `New Image Report: ${patient.name}`,
      message: `${patient.name} submitted an image report: "${description.substring(0, 100)}${description.length > 100 ? '...' : ''}"`,
      aiRecommendation: imageReport.aiAnalysis?.recommendedActions?.join('; ') || 'Review image and provide feedback'
    });

    await alert.save();

    // Populate the response
    await imageReport.populate('patientId', 'name disease');
    await imageReport.populate('doctorId', 'name ngoName');

    console.log(`📸 Image report created: ${imageReport._id} for patient ${patient.name}`);

    res.json({
      message: 'Image uploaded successfully',
      imageReport: imageReport,
      aiAnalysis: imageReport.aiAnalysis
    });

  } catch (error) {
    console.error('Error uploading image:', error);
    
    // Clean up uploaded file if there was an error
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error('Error cleaning up uploaded file:', unlinkError);
      }
    }

    res.status(500).json({ 
      message: 'Error uploading image',
      error: error.message 
    });
  }
});

// Get image reports for patient
router.get('/patient', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'patient') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const imageReports = await ImageReport.find({ patientId: req.user.userId })
      .populate('doctorId', 'name ngoName')
      .sort({ createdAt: -1 });

    res.json(imageReports);
  } catch (error) {
    console.error('Error fetching patient image reports:', error);
    res.status(500).json({ message: 'Error fetching image reports' });
  }
});

// Get image reports for doctor
router.get('/doctor', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const imageReports = await ImageReport.find({ doctorId: req.user.userId })
      .populate('patientId', 'name disease phone age gender')
      .sort({ createdAt: -1 });

    res.json(imageReports);
  } catch (error) {
    console.error('Error fetching doctor image reports:', error);
    res.status(500).json({ message: 'Error fetching image reports' });
  }
});

// Doctor responds to image report
router.put('/:id/respond', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { doctorFeedback, homeRemedies, doctorRecommendations, requiresVisit } = req.body;

    if (!doctorFeedback || !doctorFeedback.trim()) {
      return res.status(400).json({ message: 'Doctor feedback is required' });
    }

    const imageReport = await ImageReport.findById(req.params.id);
    if (!imageReport) {
      return res.status(404).json({ message: 'Image report not found' });
    }

    if (imageReport.doctorId.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Update image report with doctor response
    imageReport.doctorFeedback = doctorFeedback.trim();
    imageReport.homeRemedies = Array.isArray(homeRemedies) ? homeRemedies : [];
    imageReport.doctorRecommendations = Array.isArray(doctorRecommendations) ? doctorRecommendations : [];
    imageReport.requiresVisit = Boolean(requiresVisit);
    imageReport.doctorResponseAt = new Date();
    imageReport.status = 'doctor_reviewed';

    await imageReport.save();

    // Mark alert as read
    await Alert.updateMany(
      { 
        patientId: imageReport.patientId,
        doctorId: req.user.userId,
        type: 'image_report',
        createdAt: { $gte: new Date(imageReport.createdAt.getTime() - 60000) } // Within 1 minute
      },
      { 
        isRead: true, 
        readAt: new Date() 
      }
    );

    await imageReport.populate('patientId', 'name disease');
    await imageReport.populate('doctorId', 'name ngoName');

    console.log(`👨‍⚕️ Doctor response added to image report ${imageReport._id}`);

    res.json(imageReport);
  } catch (error) {
    console.error('Error responding to image report:', error);
    res.status(500).json({ message: 'Error responding to image report' });
  }
});

// Mark image report as read
router.put('/:id/read', authenticateToken, async (req, res) => {
  try {
    const imageReport = await ImageReport.findById(req.params.id);
    if (!imageReport) {
      return res.status(404).json({ message: 'Image report not found' });
    }

    // Check permissions
    if (req.user.role === 'patient' && imageReport.patientId.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (req.user.role === 'ngo' && imageReport.doctorId.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    imageReport.isRead = true;
    imageReport.readAt = new Date();
    await imageReport.save();

    res.json({ message: 'Image report marked as read' });
  } catch (error) {
    console.error('Error marking image report as read:', error);
    res.status(500).json({ message: 'Error updating image report' });
  }
});

// Serve uploaded images
router.get('/serve/:filename', (req, res) => {
  try {
    const filename = req.params.filename;
    const imagePath = path.join(__dirname, '../uploads/images', filename);
    
    // Security check - ensure filename doesn't contain path traversal
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return res.status(400).json({ message: 'Invalid filename' });
    }

    res.sendFile(imagePath, (err) => {
      if (err) {
        console.error('Error serving image:', err);
        res.status(404).json({ message: 'Image not found' });
      }
    });
  } catch (error) {
    console.error('Error serving image:', error);
    res.status(500).json({ message: 'Error serving image' });
  }
});

// Get image report statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const stats = await ImageReport.aggregate([
      { $match: { doctorId: new mongoose.Types.ObjectId(req.user.userId) } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const totalReports = await ImageReport.countDocuments({ doctorId: req.user.userId });
    const unreadReports = await ImageReport.countDocuments({ 
      doctorId: req.user.userId, 
      isRead: false 
    });
    const urgentReports = await ImageReport.countDocuments({ 
      doctorId: req.user.userId, 
      priority: 'urgent' 
    });

    res.json({
      total: totalReports,
      unread: unreadReports,
      urgent: urgentReports,
      byStatus: stats
    });
  } catch (error) {
    console.error('Error fetching image report stats:', error);
    res.status(500).json({ message: 'Error fetching statistics' });
  }
});

module.exports = router;