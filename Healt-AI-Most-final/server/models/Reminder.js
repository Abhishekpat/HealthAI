const mongoose = require('mongoose');

const reminderSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  medicationName: { type: String, required: true },
  dosage: { type: String, required: true },
  scheduledTime: { type: String, required: true }, // HH:MM format
  reminderType: { type: String, enum: ['sms', 'whatsapp', 'both'], default: 'both' },
  status: { type: String, enum: ['pending', 'sent', 'delivered', 'failed'], default: 'pending' },
  
  // Timing information
  sentAt: { type: Date },
  deliveredAt: { type: Date },
  
  // Error handling
  failureReason: { type: String },
  retryCount: { type: Number, default: 0 },
  maxRetries: { type: Number, default: 3 },
  
  // Twilio-specific tracking
  twilioResults: {
    sms: {
      success: { type: Boolean },
      messageId: { type: String },
      status: { type: String },
      error: { type: String },
      confirmed: { type: Boolean, default: false },
      confirmedAt: { type: Date }
    },
    whatsapp: {
      success: { type: Boolean },
      messageId: { type: String },
      status: { type: String },
      error: { type: String },
      confirmed: { type: Boolean, default: false },
      confirmedAt: { type: Date }
    }
  },
  
  // Configuration
  isActive: { type: Boolean, default: true },
  
  // Metadata
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Indexes for efficient queries
reminderSchema.index({ patientId: 1, scheduledTime: 1 });
reminderSchema.index({ status: 1, isActive: 1 });
reminderSchema.index({ scheduledTime: 1, status: 1, createdAt: 1 });

// Update timestamp on save
reminderSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// Instance method to check if reminder should be retried
reminderSchema.methods.shouldRetry = function() {
  return this.status === 'failed' && this.retryCount < this.maxRetries;
};

// Instance method to mark as delivered when patient confirms
reminderSchema.methods.markAsDelivered = async function() {
  this.status = 'delivered';
  this.deliveredAt = new Date();
  this.updatedAt = new Date();
  return await this.save();
};

// Static method to get today's reminders for a doctor's patients
reminderSchema.statics.getTodaysRemindersForDoctor = async function(doctorId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  return await this.find({
    createdAt: { $gte: today, $lt: tomorrow },
    isActive: true
  }).populate({
    path: 'patientId',
    match: { assignedDoctor: doctorId },
    select: 'name phone disease assignedDoctor'
  });
};

// Static method to get reminder statistics
reminderSchema.statics.getStatsForDoctor = async function(doctorId, days = 1) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  startDate.setHours(0, 0, 0, 0);

  const stats = await this.aggregate([
    {
      $match: {
        createdAt: { $gte: startDate },
        isActive: true
      }
    },
    {
      $lookup: {
        from: 'patients',
        localField: 'patientId',
        foreignField: '_id',
        as: 'patient'
      }
    },
    {
      $match: {
        'patient.assignedDoctor': new mongoose.Types.ObjectId(doctorId)
      }
    },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        smsSuccess: {
          $sum: {
            $cond: [{ $eq: ['$twilioResults.sms.success', true] }, 1, 0]
          }
        },
        whatsappSuccess: {
          $sum: {
            $cond: [{ $eq: ['$twilioResults.whatsapp.success', true] }, 1, 0]
          }
        }
      }
    }
  ]);

  return stats;
};

module.exports = mongoose.model('Reminder', reminderSchema);