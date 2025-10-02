require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/database');
const queueService = require('./services/queueService');
const reminderScheduler = require('./services/reminderScheduler');
const medicationMonitor = require('./services/medicationMonitor');
const twilioService = require('./services/twilioService');

const app = express();
const PORT = process.env.PORT || 3001;

// Connect to MongoDB
connectDB();

// Initialize services
async function initializeServices() {
  try {
    // Initialize queue service
    await queueService.connect();

    // Start reminder scheduler with Twilio integration
    reminderScheduler.start();

    // Start medication monitor
    medicationMonitor.start();

    console.log('🚀 All services initialized successfully');
    console.log(`📱 Twilio Status: ${twilioService.isServiceConfigured() ? 'Configured' : 'Not configured'}`);
    
  } catch (error) {
    console.error('❌ Error initializing services:', error);
    console.log('⚠️ Continuing with limited functionality...');
  }
}

// Initialize services
initializeServices();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/patients', require('./routes/patients'));
app.use('/api/medications', require('./routes/medications'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/alerts', require('./routes/alerts'));
app.use('/api/reminders', require('./routes/reminders'));
app.use('/api/whatsapp', require('./routes/whatsapp'));
app.use('/api/whatsapp-interactive', require('./routes/whatsappInteractive'));
app.use('/api/images', require('./routes/images'));

// Enhanced health check endpoint with Twilio status

app.get("/test" , (req,res)=>{
  res.send("Hello World")
})
app.get('/api/health', async (req, res) => {
  try {
    const Patient = require('./models/Patient');
    const DailyReport = require('./models/DailyReport');
    const Reminder = require('./models/Reminder');
    
    const patientCount = await Patient.countDocuments({ isActive: true });
    const activePatients = await Patient.countDocuments({ 
      isActive: true, 
      treatmentCompleted: { $ne: true } 
    });
    const completedTreatments = await Patient.countDocuments({ 
      treatmentCompleted: true 
    });
    const reportCount = await DailyReport.countDocuments();
    const reminderCount = await Reminder.countDocuments({ isActive: true });
    
    // Get today's reminder stats
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const todayReminders = await Reminder.countDocuments({
      createdAt: { $gte: today, $lt: tomorrow },
      isActive: true
    });

    const sentReminders = await Reminder.countDocuments({
      createdAt: { $gte: today, $lt: tomorrow },
      status: { $in: ['sent', 'delivered'] },
      isActive: true
    });

    res.json({ 
      status: 'healthy', 
      timestamp: new Date().toISOString(),
      database: 'connected',
      patients: patientCount,
      activePatients,
      completedTreatments,
      reports: reportCount,
      reminders: {
        total: reminderCount,
        today: todayReminders,
        sent: sentReminders,
        successRate: todayReminders > 0 ? Math.round((sentReminders / todayReminders) * 100) : 0
      },
      services: {
        twilio: twilioService.getServiceStatus(),
        sms: twilioService.isServiceConfigured(),
        whatsapp: twilioService.isServiceConfigured(),
        ai: !!process.env.OPENAI_API_KEY,
        email: !!process.env.EMAIL_USER,
        queue: queueService.connection ? 'connected' : 'fallback'
      }
    });
  } catch (error) {
    res.status(500).json({ 
      status: 'error', 
      message: error.message 
    });
  }
});

// Twilio webhook endpoint for delivery status updates
app.post('/api/twilio/webhook', express.urlencoded({ extended: false }), async (req, res) => {
  try {
    const twilioSignature = req.headers['x-twilio-signature'];
    const body = req.body;
    
    // Parse Twilio webhook data
    const messageStatus = body.MessageStatus;
    const messageSid = body.MessageSid;
    const to = body.To;
    const errorCode = body.ErrorCode;
    
    console.log(`📞 Twilio webhook: ${messageSid} -> ${messageStatus}`);

    // Update reminder status based on delivery status
    if (messageSid) {
      const Reminder = require('./models/Reminder');
      await Reminder.updateMany(
        {
          $or: [
            { 'twilioResults.sms.messageId': messageSid },
            { 'twilioResults.whatsapp.messageId': messageSid }
          ]
        },
        {
          $set: {
            status: messageStatus === 'delivered' ? 'delivered' : 
                   messageStatus === 'failed' ? 'failed' : 'sent',
            deliveredAt: messageStatus === 'delivered' ? new Date() : undefined,
            failureReason: errorCode ? `Twilio error: ${errorCode}` : undefined
          }
        }
      );
    }

    res.status(200).send('OK');
  } catch (error) {
    console.error('❌ Twilio webhook error:', error);
    res.status(500).send('Error processing webhook');
  }
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  reminderScheduler.stop();
  medicationMonitor.stop();
  await queueService.close();
  process.exit(0);
});

app.listen(3001, () => {
  console.log(`🏥 Health AI Platform Backend running on port ${PORT}`);
  console.log(`🔗 Frontend proxy: http://localhost:5173`);
  console.log(`📊 Database: ${process.env.MONGODB_URI || 'mongodb://localhost:27017/healthai'}`);
  console.log(`📱 Twilio SMS: ${process.env.TWILIO_PHONE_NUMBER || 'Not configured'}`);
  console.log(`💬 Twilio WhatsApp: ${process.env.TWILIO_WHATSAPP_NUMBER || 'Not configured'}`);
});