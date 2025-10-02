const mongoose = require('mongoose');

const doseLogSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  medicationName: { type: String, required: true },
  dosage: { type: String, required: true },
  scheduledTime: { type: String, required: true }, // HH:MM format
  scheduledDate: { type: Date, required: true },
  status: { 
    type: String, 
    enum: ['taken', 'missed', 'late'], 
    required: true 
  },
  takenAt: { type: Date },
  notes: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Index for efficient queries
doseLogSchema.index({ patientId: 1, scheduledDate: 1 });
doseLogSchema.index({ patientId: 1, medicationName: 1, scheduledDate: 1 });

doseLogSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('DoseLog', doseLogSchema);