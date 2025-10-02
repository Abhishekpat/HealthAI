const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: 'ngo' },
  // ngoName: { type: String, required: true },
  // ngoId: { type: String, required: true },
  phone: { type: String },
  specialization: { type: String, default: 'General Health' },
  patients: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Patient' }],
  isActive: { type: Boolean, default: true },
  lastLogin: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

doctorSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Doctor', doctorSchema);