const express = require('express');
const whatsappInteractiveService = require('../services/whatsappInteractiveService');
const twilioService = require('../services/twilioService');
const Patient = require('../models/Patient');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

/**
 * Enhanced Twilio WhatsApp webhook endpoint for handling interactive button responses
 * This endpoint receives both text messages and button clicks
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
    const buttonText = params.get('ButtonText');
    const buttonPayload = params.get('ButtonPayload');
    
    console.log('📱 WhatsApp interactive webhook received:', Object.fromEntries(params.entries()));

    // Validate required fields
    if (!fromPhone) {
      console.warn('⚠️ Invalid WhatsApp webhook data - missing From field');
      return res.status(200).send('OK');
    }

    let result;

    // Check if this is a button response
    if (buttonPayload || buttonText) {
      console.log(`🔘 Button clicked: ${buttonPayload} (${buttonText})`);
      
      // Process button response
      result = await whatsappInteractiveService.processButtonResponse(
        fromPhone, 
        buttonPayload, 
        buttonText
      );
    } else if (messageBody) {
      // Process regular text message (fallback to existing text processing)
      const whatsappService = require('../services/whatsappService');
      result = await whatsappService.processWhatsAppReply(fromPhone, messageBody);
    } else {
      console.warn('⚠️ WhatsApp webhook received with no message body or button data');
      return res.status(200).send('OK');
    }

    // Log the processing result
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

    // Respond to Twilio webhook (required)
    res.status(200).send('OK');

  } catch (error) {
    console.error('❌ WhatsApp interactive webhook error:', error);
    res.status(200).send('OK');
  }
});

/**
 * Send test interactive WhatsApp message with buttons
 */
router.post('/test-interactive-buttons', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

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

    const result = await whatsappInteractiveService.sendInteractiveButtonReminder(
      patient, 
      medication, 
      scheduledTime, 
      'test-interactive-' + Date.now()
    );

    res.json({
      message: 'Interactive WhatsApp reminder with buttons sent',
      patient: patient.name,
      phone: patient.phone,
      result,
      pendingConfirmations: whatsappInteractiveService.getPendingConfirmationsCount(),
      instructions: 'Patient can now click Confirm ✅ or Cancel ❌ buttons to respond'
    });

  } catch (error) {
    console.error('❌ Error sending test interactive WhatsApp with buttons:', error);
    res.status(500).json({ 
      message: 'Error sending test message',
      error: error.message 
    });
  }
});

/**
 * Get interactive service status
 */
router.get('/status', async (req, res) => {
  try {
    const status = whatsappInteractiveService.getServiceStatus();
    
    res.json({
      ...status,
      webhookUrl: `${req.protocol}://${req.get('host')}/api/whatsapp-interactive/webhook`,
      testEndpoint: `${req.protocol}://${req.get('host')}/api/whatsapp-interactive/test-interactive-buttons`
    });
  } catch (error) {
    console.error('❌ Error getting interactive service status:', error);
    res.status(500).json({ message: 'Error getting service status' });
  }
});

/**
 * Manual trigger for markMedicationAsTaken (for testing)
 */
router.post('/mark-taken', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { patientId, medicationName, dosage, scheduledTime, reminderId } = req.body;

    if (!patientId || !medicationName || !scheduledTime) {
      return res.status(400).json({ 
        message: 'Missing required fields: patientId, medicationName, scheduledTime' 
      });
    }

    const result = await whatsappInteractiveService.markMedicationAsTaken(
      patientId,
      medicationName,
      dosage || '1 dose',
      scheduledTime,
      reminderId
    );

    if (result.success) {
      res.json({
        message: 'Medication marked as taken successfully',
        doseLog: result.doseLog,
        reminderUpdated: result.reminderUpdated
      });
    } else {
      res.status(500).json({
        message: 'Failed to mark medication as taken',
        error: result.error
      });
    }

  } catch (error) {
    console.error('❌ Error in manual mark-taken:', error);
    res.status(500).json({ 
      message: 'Error marking medication as taken',
      error: error.message 
    });
  }
});

module.exports = router;