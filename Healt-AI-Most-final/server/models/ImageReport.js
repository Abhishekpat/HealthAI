const mongoose = require('mongoose');

const imageReportSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  
  // Image information
  imageUrl: { type: String, required: true },
  imageFileName: { type: String, required: true },
  imageSize: { type: Number, required: true }, // in bytes
  imageMimeType: { type: String, required: true },
  
  // Patient submission
  patientDescription: { type: String, required: true },
  urgencyLevel: { 
    type: String, 
    enum: ['low', 'medium', 'high', 'urgent'], 
    default: 'medium' 
  },
  bodyPart: { type: String, default: '' }, // e.g., 'arm', 'leg', 'chest'
  symptoms: [{ type: String }], // e.g., ['pain', 'swelling', 'redness']
  
  // Doctor response
  doctorFeedback: { type: String, default: '' },
  homeRemedies: [{ type: String }],
  doctorRecommendations: [{ type: String }],
  requiresVisit: { type: Boolean, default: false },
  doctorResponseAt: { type: Date },
  
  // AI analysis
  aiAnalysis: {
    description: { type: String, default: '' },
    possibleConditions: [{ type: String }],
    recommendedActions: [{ type: String }],
    urgencyAssessment: { 
      type: String, 
      enum: ['low', 'medium', 'high', 'urgent'], 
      default: 'medium' 
    },
    confidence: { type: Number, min: 0, max: 100, default: 0 },
    analysisAt: { type: Date, default: Date.now }
  },
  
  // Status tracking
  status: { 
    type: String, 
    enum: ['submitted', 'ai_analyzed', 'doctor_reviewed', 'resolved'], 
    default: 'submitted' 
  },
  isRead: { type: Boolean, default: false },
  readAt: { type: Date },
  priority: { 
    type: String, 
    enum: ['low', 'medium', 'high', 'urgent'], 
    default: 'medium' 
  },
  
  // Metadata
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Indexes for efficient queries
imageReportSchema.index({ patientId: 1, createdAt: -1 });
imageReportSchema.index({ doctorId: 1, status: 1, createdAt: -1 });
imageReportSchema.index({ status: 1, priority: 1, createdAt: -1 });

imageReportSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('ImageReport', imageReportSchema);