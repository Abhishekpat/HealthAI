const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // Set connection timeout options
    
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/healthai');

    console.log(`🍃 MongoDB Connected: ${conn.connection.host}`);
    
    // Create indexes for better performance
    // await createIndexes();
    
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

const createIndexes = async () => {
  try {
    const Patient = require('../models/Patient');
    const Doctor = require('../models/Doctor');
    const Reminder = require('../models/Reminder');
    const Alert = require('../models/Alert');
    const DailyReport = require('../models/DailyReport');
    const DoseLog = require('../models/DoseLog');

    // Patient indexes
    await Patient.collection.createIndex({ email: 1 });
    await Patient.collection.createIndex({ globalPatientId: 1 });
    await Patient.collection.createIndex({ phone: 1 });
    await Patient.collection.createIndex({ name: 'text', phone: 'text', email: 'text' });
    await Patient.collection.createIndex({ assignedDoctor: 1 });
    await Patient.collection.createIndex({ 'assignedDoctors.doctorId': 1 });
    await Patient.collection.createIndex({ disease: 1 });

    // Doctor indexes
    await Doctor.collection.createIndex({ email: 1 });
    await Doctor.collection.createIndex({ ngoId: 1 });

    // Reminder indexes
    await Reminder.collection.createIndex({ patientId: 1, scheduledTime: 1 });
    await Reminder.collection.createIndex({ status: 1, isActive: 1 });

    // Alert indexes
    await Alert.collection.createIndex({ patientId: 1, createdAt: -1 });
    await Alert.collection.createIndex({ doctorId: 1, isRead: 1 });
    await Alert.collection.createIndex({ priority: 1, createdAt: -1 });

    // Daily Report indexes
    await DailyReport.collection.createIndex({ patientId: 1, date: -1 });

    // Dose Log indexes
    await DoseLog.collection.createIndex({ patientId: 1, scheduledDate: 1 });
    await DoseLog.collection.createIndex({ patientId: 1, medicationName: 1, scheduledDate: 1 });

    console.log('📊 Database indexes created successfully');
  } catch (error) {
    console.error('❌ Error creating indexes:', error);
  }
};

module.exports = connectDB;