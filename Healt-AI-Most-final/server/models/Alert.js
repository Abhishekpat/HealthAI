const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  type: { type: String, enum: ['symptom_alert', 'medication_missed', 'ai_recommendation', 'emergency'], required: true },
  priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
  title: { type: String, required: true },
  message: { type: String, required: true },
  aiRecommendation: { type: String },
  smsStatus: {
    sent: { type: Boolean, default: false },
    sentAt: { type: Date },
    delivered: { type: Boolean, default: false },
    deliveredAt: { type: Date },
    failureReason: { type: String }
  },
  whatsappStatus: {
    sent: { type: Boolean, default: false },
    sentAt: { type: Date },
    delivered: { type: Boolean, default: false },
    deliveredAt: { type: Date },
    failureReason: { type: String }
  },
  isRead: { type: Boolean, default: false },
  readAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Alert', alertSchema);