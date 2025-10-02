const twilio = require('twilio');

class SMSService {
  constructor() {
    // Only initialize Twilio if credentials are provided
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      this.client = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );
      this.fromNumber = process.env.TWILIO_PHONE_NUMBER;
      this.whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER;
      this.isConfigured = true;
    } else {
      this.client = null;
      this.isConfigured = false;
      console.log('⚠️ Twilio not configured - SMS features disabled');
    }
  }

  async sendSMS(to, message, type = 'reminder') {
    try {
      if (!this.isConfigured) {
        console.log(`📱 SMS would be sent to ${to}: ${message}`);
        return {
          success: true,
          messageId: 'mock-' + Date.now(),
          status: 'delivered'
        };
      }

      const result = await this.client.messages.create({
        body: message,
        from: this.fromNumber,
        to: to
      });

      console.log(`📱 SMS sent successfully to ${to}: ${result.sid}`);
      return {
        success: true,
        messageId: result.sid,
        status: result.status
      };
    } catch (error) {
      console.error(`❌ SMS failed to ${to}:`, error.message);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  async sendWhatsApp(to, message) {
    try {
      if (!this.isConfigured) {
        console.log(`💬 WhatsApp would be sent to ${to}: ${message}`);
        return {
          success: true,
          messageId: 'mock-' + Date.now(),
          status: 'delivered'
        };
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
        status: result.status
      };
    } catch (error) {
      console.error(`❌ WhatsApp failed to ${to}:`, error.message);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  formatMedicationReminder(patientName, medicationName, dosage, time, language = 'en') {
    const messages = {
      en: `Hi ${patientName}! 💊 Time for your ${medicationName} (${dosage}) at ${time}. Take care of your health! Reply TAKEN when you've taken it.`,
      es: `¡Hola ${patientName}! 💊 Es hora de tu ${medicationName} (${dosage}) a las ${time}. ¡Cuida tu salud! Responde TOMADO cuando lo hayas tomado.`,
      fr: `Salut ${patientName}! 💊 Il est temps de prendre votre ${medicationName} (${dosage}) à ${time}. Prenez soin de votre santé!`,
      sw: `Hujambo ${patientName}! 💊 Ni wakati wa dawa yako ${medicationName} (${dosage}) saa ${time}. Jali afya yako!`
    };

    return messages[language] || messages.en;
  }

  formatHealthAlert(patientName, message, priority, language = 'en') {
    const urgencyText = {
      en: { urgent: 'URGENT', high: 'Important', medium: 'Notice', low: 'Reminder' },
      es: { urgent: 'URGENTE', high: 'Importante', medium: 'Aviso', low: 'Recordatorio' },
      fr: { urgent: 'URGENT', high: 'Important', medium: 'Avis', low: 'Rappel' },
      sw: { urgent: 'HARAKA', high: 'Muhimu', medium: 'Taarifa', low: 'Ukumbusho' }
    };

    const prefix = urgencyText[language]?.[priority] || urgencyText.en[priority];
    return `[${prefix}] ${patientName}: ${message}`;
  }
}

module.exports = new SMSService();