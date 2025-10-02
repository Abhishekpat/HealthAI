const amqp = require('amqplib');
const twilioService = require('./twilioService');

class QueueService {
  constructor() {
    this.connection = null;
    this.channel = null;
    this.queues = {
      SMS_REMINDERS: 'sms_reminders',
      WHATSAPP_ALERTS: 'whatsapp_alerts',
      EMAIL_NOTIFICATIONS: 'email_notifications',
      MEDICATION_REMINDERS: 'medication_reminders'
    };
  }

  async connect() {
    try {
      this.connection = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://localhost:5672');
      this.channel = await this.connection.createChannel();

      // Declare queues with enhanced configuration
      for (const queueName of Object.values(this.queues)) {
        await this.channel.assertQueue(queueName, {
          durable: true,
          arguments: {
            'x-message-ttl': 24 * 60 * 60 * 1000, // 24 hours TTL
            'x-max-retries': 3,
            'x-dead-letter-exchange': `${queueName}-dlx`
          }
        });

        // Create dead letter exchange for failed messages
        await this.channel.assertExchange(`${queueName}-dlx`, 'direct', { durable: true });
        await this.channel.assertQueue(`${queueName}-failed`, { durable: true });
        await this.channel.bindQueue(`${queueName}-failed`, `${queueName}-dlx`, '');
      }

      console.log('🐰 RabbitMQ connected with enhanced Twilio queues');
      
      // Start consuming messages
      this.startConsumers();
      
    } catch (error) {
      console.error('❌ RabbitMQ connection failed:', error);
      console.log('📱 Continuing with direct Twilio sending (no queue)');
    }
  }

  async addToQueue(queueName, data, delay = 0) {
    try {
      if (!this.channel) {
        console.warn('⚠️ Queue not available, processing immediately with Twilio');
        return this.processMessage(queueName, data);
      }

      const message = Buffer.from(JSON.stringify({
        ...data,
        timestamp: new Date().toISOString(),
        retryCount: 0
      }));

      const options = delay > 0 ? { 
        persistent: true,
        headers: { 'x-delay': delay }
      } : { persistent: true };

      await this.channel.sendToQueue(queueName, message, options);
      console.log(`📤 Message queued in ${queueName}:`, data.type || 'unknown');
      
    } catch (error) {
      console.error(`❌ Failed to queue message:`, error);
      // Fallback to immediate processing with Twilio
      return this.processMessage(queueName, data);
    }
  }

  async startConsumers() {
    if (!this.channel) return;

    // Enhanced SMS Reminders Consumer with Twilio
    await this.channel.consume(this.queues.SMS_REMINDERS, async (msg) => {
      if (msg) {
        try {
          const data = JSON.parse(msg.content.toString());
          await this.processTwilioSMSReminder(data);
          this.channel.ack(msg);
        } catch (error) {
          console.error('❌ SMS reminder processing failed:', error);
          this.channel.nack(msg, false, data.retryCount < 3);
        }
      }
    });

    // Enhanced WhatsApp Alerts Consumer
    await this.channel.consume(this.queues.WHATSAPP_ALERTS, async (msg) => {
      if (msg) {
        try {
          const data = JSON.parse(msg.content.toString());
          await this.processTwilioWhatsAppAlert(data);
          this.channel.ack(msg);
        } catch (error) {
          console.error('❌ WhatsApp alert processing failed:', error);
          this.channel.nack(msg, false, data.retryCount < 3);
        }
      }
    });

    // New Medication Reminders Consumer
    await this.channel.consume(this.queues.MEDICATION_REMINDERS, async (msg) => {
      if (msg) {
        try {
          const data = JSON.parse(msg.content.toString());
          await this.processMedicationReminder(data);
          this.channel.ack(msg);
        } catch (error) {
          console.error('❌ Medication reminder processing failed:', error);
          this.channel.nack(msg, false, data.retryCount < 3);
        }
      }
    });

    console.log('🎯 Enhanced queue consumers started with Twilio integration');
  }

  async processMessage(queueName, data) {
    switch (queueName) {
      case this.queues.SMS_REMINDERS:
        return this.processTwilioSMSReminder(data);
      case this.queues.WHATSAPP_ALERTS:
        return this.processTwilioWhatsAppAlert(data);
      case this.queues.MEDICATION_REMINDERS:
        return this.processMedicationReminder(data);
      default:
        console.warn('Unknown queue type:', queueName);
    }
  }

  async processTwilioSMSReminder(data) {
    const Reminder = require('../models/Reminder');
    
    try {
      const result = await twilioService.sendSMS(data.phone, data.message, 'reminder');
      
      // Update reminder status in database with detailed Twilio results
      if (data.reminderId) {
        await Reminder.findByIdAndUpdate(data.reminderId, {
          status: result.success ? 'sent' : 'failed',
          sentAt: result.success ? new Date() : undefined,
          failureReason: result.success ? undefined : result.error,
          retryCount: (data.retryCount || 0) + 1,
          'twilioResults.sms': {
            success: result.success,
            messageId: result.messageId,
            status: result.status,
            error: result.error
          }
        });
      }

      return result;
    } catch (error) {
      console.error('❌ Twilio SMS reminder processing error:', error);
      throw error;
    }
  }

  async processTwilioWhatsAppAlert(data) {
    const Alert = require('../models/Alert');
    
    try {
      const result = await twilioService.sendWhatsApp(data.phone, data.message);
      
      // Update alert status in database with detailed Twilio results
      if (data.alertId) {
        await Alert.findByIdAndUpdate(data.alertId, {
          'whatsappStatus.sent': result.success,
          'whatsappStatus.sentAt': result.success ? new Date() : undefined,
          'whatsappStatus.failureReason': result.success ? undefined : result.error,
          'whatsappStatus.messageId': result.messageId,
          'whatsappStatus.twilioStatus': result.status
        });
      }

      return result;
    } catch (error) {
      console.error('❌ Twilio WhatsApp alert processing error:', error);
      throw error;
    }
  }

  async processMedicationReminder(data) {
    const Patient = require('../models/Patient');
    const Reminder = require('../models/Reminder');
    
    try {
      // Get patient details
      const patient = await Patient.findById(data.patientId);
      if (!patient) {
        throw new Error('Patient not found');
      }

      // Find medication details
      const medication = patient.medications.find(med => med.name === data.medicationName) || {
        name: data.medicationName,
        dosage: data.dosage
      };

      // Send reminder using Twilio service
      const result = await twilioService.sendReminder(patient, medication, data.scheduledTime);

      // Update reminder in database
      if (data.reminderId) {
        await Reminder.findByIdAndUpdate(data.reminderId, {
          status: result.overallSuccess ? 'sent' : 'failed',
          sentAt: result.overallSuccess ? new Date() : undefined,
          failureReason: result.overallSuccess ? undefined : 
            `SMS: ${result.sms.error || 'OK'}, WhatsApp: ${result.whatsapp.error || 'OK'}`,
          twilioResults: {
            sms: result.sms,
            whatsapp: result.whatsapp
          }
        });
      }

      return result;
    } catch (error) {
      console.error('❌ Medication reminder processing error:', error);
      throw error;
    }
  }

  async close() {
    try {
      if (this.channel) await this.channel.close();
      if (this.connection) await this.connection.close();
      console.log('🐰 RabbitMQ connection closed');
    } catch (error) {
      console.error('❌ Error closing RabbitMQ connection:', error);
    }
  }
}

module.exports = new QueueService();