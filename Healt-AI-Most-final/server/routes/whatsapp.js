const express = require('express');
const whatsappService = require('../services/whatsappService');
const twilioService = require('../services/twilioService');
const Patient = require('../models/Patient');

const router = express.Router();

/**
 * Twilio WhatsApp webhook endpoint for handling incoming messages
 * This endpoint receives all WhatsApp replies and processes them automatically
 */
router.post('/webhook', express.raw({ type: 'application/x-www-form-urlencoded' }), async (req, res) => {
  try {
    // Parse the raw body data
    const body = req.body.toString();
    const params = new URLSearchParams(body);
    
    const fromPhone = params.get('From');
    const messageBody = params.get('Body');
    const messageSid = params.get('MessageSid');
    const profileName = params.get('ProfileName');
    
    console.log('📱 WhatsApp webhook received from:', fromPhone, 'Message:', messageBody);
    console.log('📱 Full webhook data:', Object.fromEntries(params.entries()));

    // Validate required fields
    if (!fromPhone || !messageBody) {
      console.warn('⚠️ Invalid WhatsApp webhook data');
      return res.status(200).send('OK');
    }

    // Process the WhatsApp reply
    const result = await whatsappService.processWhatsAppReply(fromPhone, messageBody);

    // Log the processing result for debugging
    console.log(`📱 WhatsApp processing result:`, {
      success: result.success,
      message: result.message,
      hasReply: !!result.reply
    });

    // Send automatic reply if needed
    if (result.reply) {
      // Send reply via Twilio (don't wait for result to avoid blocking webhook)
      twilioService.sendWhatsApp(fromPhone.replace('whatsapp:', ''), result.reply)
        .then(replyResult => {
          if (replyResult.success) {
            console.log(`✅ Auto-reply sent to ${fromPhone}`);
          } else {
            console.error(`❌ Failed to send auto-reply: ${replyResult.error}`);
          }
        })
        .catch(error => {
          console.error('❌ Error sending auto-reply:', error);
        });
    }

    // Log the interaction
    console.log(`📱 WhatsApp reply processed for ${fromPhone}: ${result.message} (Patient dashboard will auto-refresh)`);

    // Respond to Twilio webhook (required)
    res.status(200).send('OK');

  } catch (error) {
    console.error('❌ WhatsApp webhook error:', error);
    res.status(200).send('OK');
  }
});

/**
 * Send test interactive WhatsApp message (for testing purposes)
 */
router.post('/test-interactive', async (req, res) => {
  try {
    const { patientId, medicationName, dosage, scheduledTime } = req.body;

    if (!patientId || !medicationName || !scheduledTime) {
      return res.status(400).json({ 
        message: 'Missing required fields: patientId, medicationName, scheduledTime' 
      });
    }

    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    if (!patient.phone) {
      return res.status(400).json({ message: 'Patient has no phone number' });
    }

    const medication = { 
      name: medicationName, 
      dosage: dosage || '1 dose' 
    };

    const result = await whatsappService.sendInteractiveReminder(
      patient, 
      medication, 
      scheduledTime, 
      'test-reminder-' + Date.now()
    );

    res.json({
      message: 'Test interactive WhatsApp reminder sent',
      patient: patient.name,
      phone: patient.phone,
      result,
      pendingConfirmations: whatsappService.getPendingConfirmationsCount()
    });

  } catch (error) {
    console.error('❌ Error sending test interactive WhatsApp:', error);
    res.status(500).json({ 
      message: 'Error sending test message',
      error: error.message 
    });
  }
});

/**
 * Get WhatsApp service status and pending confirmations
 */
router.get('/status', async (req, res) => {
  try {
    const pendingCount = whatsappService.getPendingConfirmationsCount();
    
    res.json({
      service: 'WhatsApp Interactive Messaging',
      twilioConfigured: twilioService.isServiceConfigured(),
      pendingConfirmations: pendingCount,
      features: {
        interactiveMessages: true,
        automaticConfirmation: true,
        multiLanguageSupport: true,
        autoReply: true
      },
      supportedCommands: {
        positive: ['YES', 'TAKEN', 'SÍ', 'TOMADO', 'OUI', 'PRIS', 'NDIO', 'NIMECHUKUA'],
        negative: ['NO', 'MISSED', 'NO', 'PERDIDO', 'NON', 'MANQUÉ', 'HAPANA', 'SIKUCHUKUA'],
        help: ['HELP', 'AYUDA', 'AIDE', 'MSAADA']
      }
    });
  } catch (error) {
    console.error('❌ Error getting WhatsApp status:', error);
    res.status(500).json({ message: 'Error getting service status' });
  }
});

/**
 * Get pending confirmations for a specific patient (debugging endpoint)
 */
router.get('/confirmations/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    console.log(`🔍 Getting confirmations for phone: ${phone}`);
    
    const confirmations = whatsappService.getPatientPendingConfirmations(phone);
    console.log(`🔍 Found ${confirmations.length} pending confirmations`);

    // Also check if we can find the patient
    const Patient = require('../models/Patient');
    const patient = await Patient.findOne({ 
      $or: [
        { phone: phone },
        { phone: phone.replace(/\D/g, '') },
        { phone: '+' + phone.replace(/\D/g, '') },
        { phone: phone.replace(/^\+/, '') }
      ],
      isActive: true 
    });

    res.json({
      phone,
      patientFound: !!patient,
      patientName: patient?.name || 'Not found',
      pendingConfirmations: confirmations,
      count: confirmations.length,
      allPendingKeys: Array.from(whatsappService.pendingConfirmations.keys()),
      debugInfo: {
        phoneFormats: [
          phone,
          phone.replace(/\D/g, ''),
          '+' + phone.replace(/\D/g, ''),
          phone.replace(/^\+/, '')
        ]
      }
    });
  } catch (error) {
    console.error('❌ Error getting patient confirmations:', error);
    res.status(500).json({ message: 'Error getting confirmations' });
  }
});

module.exports = router;