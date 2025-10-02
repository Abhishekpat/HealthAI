const mongoose = require('mongoose');

const dailyReportSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  date: { type: Date, required: true },
  symptoms: { type: String, enum: ['better', 'worse', 'same'], required: true },
  severity: { type: Number, min: 1, max: 10, default: 5 }, // 1-10 scale for symptom severity
  notes: { type: String, default: '' },
  aiResponse: { type: String, default: '' },
  ngoAlerted: { type: Boolean, default: false },
  alertId: { type: mongoose.Schema.Types.ObjectId, ref: 'Alert' },
  reportType: { type: String, enum: ['symptom_report', 'ai_chat'], default: 'symptom_report' },
  createdAt: { type: Date, default: Date.now }
});

// Index for efficient queries (removed unique constraint to allow multiple reports per day)
dailyReportSchema.index({ patientId: 1, date: 1 });
dailyReportSchema.index({ patientId: 1, createdAt: -1 });
dailyReportSchema.index({ reportType: 1 });

module.exports = mongoose.model('DailyReport', dailyReportSchema);