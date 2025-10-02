const twilio = require('twilio');

class TwilioService {
  constructor() {
    // Initialize Twilio client with credentials from environment
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      this.client = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );
      this.messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;
      this.phoneNumber = process.env.TWILIO_PHONE_NUMBER;
      this.whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER;
      this.isConfigured = true;
      console.log('✅ Twilio service initialized successfully');
    } else {
      this.client = null;
      this.isConfigured = false;
      console.log('⚠️ Twilio not configured - SMS and WhatsApp features disabled');
    }
  }

  /**
   * Send SMS reminder to patient
   * @param {string} to - Patient's phone number
   * @param {string} message - Reminder message
   * @param {string} type - Type of reminder (medication_reminder, alert, etc.)
   * @returns {Object} Result object with success status and details
   */
  async sendSMS(to, message, type = 'medication_reminder') {
    try {
      if (!this.isConfigured) {
        console.log(`📱 [DEMO MODE] SMS would be sent to ${to}: ${message}`);
        return {
          success: true,
          messageId: 'demo-' + Date.now(),
          status: 'delivered',
          demo: true
        };
      }

      // Validate phone number format
      if (!to || !to.startsWith('+')) {
        throw new Error('Invalid phone number format. Must include country code with +');
      }

      const messageOptions = {
        body: message,
        to: to
      };

      // Use Messaging Service SID if available, otherwise use phone number
      if (this.messagingServiceSid) {
        messageOptions.messagingServiceSid = this.messagingServiceSid;
      } else {
        messageOptions.from = this.phoneNumber;
      }

      const result = await this.client.messages.create(messageOptions);

      console.log(`📱 SMS sent successfully to ${to}: ${result.sid}`);
      return {
        success: true,
        messageId: result.sid,
        status: result.status,
        errorCode: result.errorCode,
        errorMessage: result.errorMessage
      };

    } catch (error) {
      console.error(`❌ SMS failed to ${to}:`, error.message);
      return {
        success: false,
        error: error.message,
        code: error.code,
        moreInfo: error.moreInfo
      };
    }
  }

  /**
   * Send WhatsApp reminder to patient
   * @param {string} to - Patient's phone number
   * @param {string} message - Reminder message
   * @returns {Object} Result object with success status and details
   */
  async sendWhatsApp(to, message) {
    try {
      if (!this.isConfigured) {
        console.log(`💬 [DEMO MODE] WhatsApp would be sent to ${to}: ${message}`);
        return {
          success: true,
          messageId: 'demo-whatsapp-' + Date.now(),
          status: 'delivered',
          demo: true
        };
      }

      // Validate phone number format
      if (!to || !to.startsWith('+')) {
        throw new Error('Invalid phone number format. Must include country code with +');
      }

      // Format WhatsApp number
      const whatsappTo = `whatsapp:${to}`;
      
      const result = await this.client.messages.create({
        body: message,
        from: this.whatsappNumber,
        to: whatsappTo
      });

      console.log(`💬 WhatsApp sent successfully to ${to}: ${result.sid}`);
      return {
        success: true,
        messageId: result.sid,
        status: result.status,
        errorCode: result.errorCode,
        errorMessage: result.errorMessage
      };

    } catch (error) {
      console.error(`❌ WhatsApp failed to ${to}:`, error.message);
      return {
        success: false,
        error: error.message,
        code: error.code,
        moreInfo: error.moreInfo
      };
    }
  }

  /**
   * Send interactive WhatsApp message with buttons
   * @param {string} to - Patient's phone number
   * @param {Object} interactiveContent - Interactive message content
   * @returns {Object} Result object with success status and details
   */
  async sendInteractiveWhatsApp(to, interactiveContent) {
    try {
      if (!this.isConfigured) {
        console.log(`💬 [DEMO MODE] Interactive WhatsApp would be sent to ${to}:`, interactiveContent);
        return {
          success: true,
          messageId: 'demo-interactive-' + Date.now(),
          status: 'delivered',
          demo: true
        };
      }

      // Validate phone number format
      if (!to || !to.startsWith('+')) {
        throw new Error('Invalid phone number format. Must include country code with +');
      }

      // Format WhatsApp number
      const whatsappTo = `whatsapp:${to}`;
      
      const messageBody = {
        from: this.whatsappNumber,
        to: whatsappTo,
        ...interactiveContent
      };

      const result = await this.client.messages.create(messageBody);

      console.log(`💬 Interactive WhatsApp sent successfully to ${to}: ${result.sid}`);
      return {
        success: true,
        messageId: result.sid,
        status: result.status,
        errorCode: result.errorCode,
        errorMessage: result.errorMessage,
        interactive: true
      };

    } catch (error) {
      console.error(`❌ Interactive WhatsApp failed to ${to}:`, error.message);
      return {
        success: false,
        error: error.message,
        code: error.code,
        moreInfo: error.moreInfo,
        interactive: true
      };
    }
  }
  /**
   * Send both SMS and WhatsApp reminders
   * @param {Object} patient - Patient object with phone number
   * @param {Object} medication - Medication object with details
   * @param {string} scheduledTime - Time the medication is scheduled
   * @returns {Object} Combined results from both SMS and WhatsApp
   */
  async sendReminder(patient, medication, scheduledTime) {
    try {
      const message = this.formatMedicationReminder(
        patient.name,
        medication.name,
        medication.dosage,
        scheduledTime,
        patient.languagePreference || 'en'
      );

      // Send both SMS and WhatsApp concurrently
      const [smsResult, whatsappResult] = await Promise.allSettled([
        this.sendSMS(patient.phone, message, 'medication_reminder'),
        this.sendWhatsApp(patient.phone, message)
      ]);

      const results = {
        sms: smsResult.status === 'fulfilled' ? smsResult.value : { 
          success: false, 
          error: smsResult.reason?.message || 'SMS sending failed' 
        },
        whatsapp: whatsappResult.status === 'fulfilled' ? whatsappResult.value : { 
          success: false, 
          error: whatsappResult.reason?.message || 'WhatsApp sending failed' 
        },
        overallSuccess: false
      };

      // Consider successful if at least one method succeeded
      results.overallSuccess = results.sms.success || results.whatsapp.success;

      console.log(`📤 Reminder sent to ${patient.name} for ${medication.name}:`, {
        sms: results.sms.success ? '✅' : '❌',
        whatsapp: results.whatsapp.success ? '✅' : '❌'
      });

      return results;

    } catch (error) {
      console.error('❌ Error in sendReminder:', error);
      return {
        sms: { success: false, error: error.message },
        whatsapp: { success: false, error: error.message },
        overallSuccess: false
      };
    }
  }

  /**
   * Format medication reminder message with multi-language support
   * @param {string} patientName - Patient's name
   * @param {string} medicationName - Name of medication
   * @param {string} dosage - Medication dosage
   * @param {string} time - Scheduled time
   * @param {string} language - Language preference (en, es, fr, sw)
   * @returns {string} Formatted reminder message
   */
  formatMedicationReminder(patientName, medicationName, dosage, time, language = 'en') {
    
 const messages = {
      en: `

This is a reminder to take your medication:
${medicationName} - ${dosage} at ${time}
`,


      es: `¡Hola ${patientName}! 💊

Este es un recordatorio para tomar tu medicamento:
${medicationName} - ${dosage} a las ${time}

Por favor confirma después de tomarlo respondiendo TOMADO o usando la app HealthAI.

¡Cuida tu salud! 🌟`,

      fr: `Salut ${patientName}! 💊

Ceci est un rappel pour prendre votre médicament:
${medicationName} - ${dosage} à ${time}

Veuillez confirmer après l'avoir pris en répondant PRIS ou en utilisant l'app HealthAI.

Prenez soin de votre santé! 🌟`,

      sw: `Hujambo ${patientName}! 💊

Huu ni ukumbusho wa kuchukua dawa yako:
${medicationName} - ${dosage} saa ${time}

Tafadhali thibitisha baada ya kuichukua kwa kujibu NIMECHUKUA au kutumia app ya HealthAI.

Jali afya yako! 🌟`
    };

    return messages[language] || messages.en;
  }

  /**
   * Format health alert message for NGO workers
   * @param {string} patientName - Patient's name
   * @param {string} alertMessage - Alert content
   * @param {string} priority - Alert priority (urgent, high, medium, low)
   * @param {string} language - Language preference
   * @returns {string} Formatted alert message
   */
  formatHealthAlert(patientName, alertMessage, priority, language = 'en') {
    const urgencyText = {
      en: { urgent: 'URGENT', high: 'Important', medium: 'Notice', low: 'Reminder' },
      es: { urgent: 'URGENTE', high: 'Importante', medium: 'Aviso', low: 'Recordatorio' },
      fr: { urgent: 'URGENT', high: 'Important', medium: 'Avis', low: 'Rappel' },
      sw: { urgent: 'HARAKA', high: 'Muhimu', medium: 'Taarifa', low: 'Ukumbusho' }
    };

    const prefix = urgencyText[language]?.[priority] || urgencyText.en[priority];
    return `[${prefix}] 🏥 HealthAI Alert

Patient: ${patientName}
${alertMessage}

Please check your dashboard for more details.`;
  }

  /**
   * Send alert to NGO health worker
   * @param {string} doctorPhone - Doctor's phone number
   * @param {string} patientName - Patient's name
   * @param {string} alertMessage - Alert message
   * @param {string} priority - Alert priority
   * @returns {Object} Result from SMS sending
   */
  async sendDoctorAlert(doctorPhone, patientName, alertMessage, priority = 'medium') {
    const message = this.formatHealthAlert(patientName, alertMessage, priority);
    return await this.sendSMS(doctorPhone, message, 'doctor_alert');
  }

  /**
   * Check if Twilio service is properly configured
   * @returns {boolean} Configuration status
   */
  isServiceConfigured() {
    return this.isConfigured;
  }

  /**
   * Get service configuration status for health checks
   * @returns {Object} Service status information
   */
  getServiceStatus() {
    return {
      configured: this.isConfigured,
      hasAccountSid: !!process.env.TWILIO_ACCOUNT_SID,
      hasAuthToken: !!process.env.TWILIO_AUTH_TOKEN,
      hasPhoneNumber: !!process.env.TWILIO_PHONE_NUMBER,
      hasMessagingService: !!process.env.TWILIO_MESSAGING_SERVICE_SID,
      hasWhatsAppNumber: !!process.env.TWILIO_WHATSAPP_NUMBER
    };
  }
}

module.exports = new TwilioService();