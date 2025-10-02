const twilioService = require('./twilioService');
const Patient = require('../models/Patient');
const DoseLog = require('../models/DoseLog');
const Reminder = require('../models/Reminder');

class WhatsAppService {
  constructor() {
    // Store pending confirmations with expiration
    this.pendingConfirmations = new Map();
    
    // Clean up expired confirmations every hour
    setInterval(() => {
      this.cleanupExpiredConfirmations();
    }, 60 * 60 * 1000);
  }

  /**
   * Send interactive WhatsApp message with YES/NO options
   * @param {Object} patient - Patient object with phone number
   * @param {Object} medication - Medication details
   * @param {string} scheduledTime - Scheduled time for medication
   * @param {string} reminderId - Reminder ID for tracking
   * @returns {Object} Result of WhatsApp sending
   */
  async sendInteractiveReminder(patient, medication, scheduledTime, reminderId) {
    try {
      console.log(`📱 Sending interactive reminder to ${patient.name} (${patient.phone}) for ${medication.name}`);
      
      // Create interactive message with clear YES/NO options
      const message = this.formatInteractiveMessage(
        patient.name,
        medication.name,
        medication.dosage,
        scheduledTime,
        patient.languagePreference || 'en'
      );

      // Store pending confirmation with expiration (4 hours)
      const confirmationKey = this.generateConfirmationKey(patient.phone, medication.name, scheduledTime);
      const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000); // 4 hours from now
      
      console.log(`📱 Generated confirmation key: ${confirmationKey}`);
      
      this.pendingConfirmations.set(confirmationKey, {
        patientId: patient._id,
        patientPhone: patient.phone,
        medicationName: medication.name,
        dosage: medication.dosage,
        scheduledTime,
        reminderId,
        expiresAt,
        createdAt: new Date()
      });

      console.log(`📱 Stored pending confirmation: ${confirmationKey}`);
      console.log(`📱 Total pending confirmations: ${this.pendingConfirmations.size}`);

      // Send WhatsApp message via Twilio
      const result = await twilioService.sendWhatsApp(patient.phone, message);

      if (result.success) {
        console.log(`✅ Interactive WhatsApp reminder sent to ${patient.name} for ${medication.name}`);
      } else {
        console.error(`❌ Failed to send interactive WhatsApp reminder: ${result.error}`);
      }

      return result;

    } catch (error) {
      console.error('❌ Error sending interactive WhatsApp reminder:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Process incoming WhatsApp reply and handle medication confirmation
   * @param {string} fromPhone - User's WhatsApp phone number
   * @param {string} messageBody - User's reply message
   * @returns {Object} Processing result
   */
  async processWhatsAppReply(fromPhone, messageBody) {
    try {
      const cleanMessage = messageBody.trim().toLowerCase();
      console.log(`📱 WhatsApp reply from ${fromPhone}: "${cleanMessage}"`);

      // Find patient by phone number
      const cleanFromPhone = fromPhone.replace('whatsapp:', '');
      const patient = await Patient.findOne({ 
        phone: cleanFromPhone,
        isActive: true 
      });

      console.log(`🔍 Patient lookup for phone ${cleanFromPhone}:`, patient ? `Found ${patient.name}` : 'Not found');
      
      if (!patient) {
        // Try alternative phone number formats
        const alternativePatient = await Patient.findOne({
          $or: [
            { phone: cleanFromPhone },
            { phone: cleanFromPhone.replace(/\D/g, '') }, // Only digits
            { phone: '+' + cleanFromPhone.replace(/\D/g, '') }, // Add + prefix
            { phone: cleanFromPhone.replace(/^\+/, '') } // Remove + prefix
          ],
          isActive: true
        });
        
        if (!alternativePatient) {
          console.warn(`⚠️ No patient found for WhatsApp number: ${fromPhone} (tried multiple formats)`);
          return {
            success: false,
            message: 'Patient not found',
            reply: 'Sorry, we could not find your patient record. Please contact your healthcare provider.'
          };
        }
        
        console.log(`✅ Found patient with alternative phone format: ${alternativePatient.name}`);
        // Use the found patient
        const finalPatient = alternativePatient;
      } else {
        var finalPatient = patient;
      }
      
      console.log(`📱 Processing reply "${cleanMessage}" for patient ${finalPatient.name}`);
      
      // Handle different types of replies
      if (this.isPositiveReply(cleanMessage)) {
        console.log(`✅ Detected positive reply: ${cleanMessage}`);
        return await this.handlePositiveReply(finalPatient, fromPhone);
      } else if (this.isNegativeReply(cleanMessage)) {
        console.log(`❌ Detected negative reply: ${cleanMessage}`);
        return await this.handleNegativeReply(finalPatient, fromPhone);
      } else if (this.isHelpRequest(cleanMessage)) {
        console.log(`❓ Detected help request: ${cleanMessage}`);
        return await this.handleHelpRequest(finalPatient);
      } else {
        console.log(`❓ Unknown reply type: ${cleanMessage}`);
        return await this.handleUnknownReply(finalPatient);
      }

    } catch (error) {
      console.error('❌ Error processing WhatsApp reply:', error);
        return {
          success: false,
          message: 'Patient not found',
        message: 'Processing error',
        reply: 'Sorry, there was an error processing your message. Please try again or contact your healthcare provider.'
      }
    }
  }

  /**
   * Handle positive confirmation (YES, TAKEN, etc.)
   */
  async handlePositiveReply(patient, fromPhone) {
    try {
      console.log(`🔍 Processing positive reply for patient: ${patient.name} (${patient.phone})`);
      
      // Find the most recent pending confirmation for this patient
      const confirmationKey = this.findLatestConfirmationForPatient(patient.phone);
      console.log(`🔍 Found confirmation key: ${confirmationKey}`);
      
      if (!confirmationKey) {
        console.log(`⚠️ No pending confirmation found for ${patient.phone}`);
        return {
          success: false,
          message: 'No pending medication confirmation found',
          reply: `Hi ${patient.name}! We don't have any pending medication confirmations for you right now. If you just took a medication, you can also mark it in the HealthAI app.`
        };
      }

      const confirmation = this.pendingConfirmations.get(confirmationKey);
      console.log(`🔍 Confirmation details:`, confirmation);
      
      if (!confirmation) {
        console.log(`⚠️ Confirmation expired or not found for key: ${confirmationKey}`);
        return {
          success: false,
          message: 'Confirmation expired',
          reply: `Hi ${patient.name}! This confirmation has expired. Please use the HealthAI app to log your medication or contact your healthcare provider.`
        };
      }

      console.log(`✅ Processing medication confirmation for ${confirmation.medicationName}`);
      
      // Execute markMedicationTaken function
      const result = await this.markMedicationTakenBackend(
        confirmation.patientId,
        confirmation.medicationName,
        confirmation.dosage,
        confirmation.scheduledTime,
        confirmation.reminderId
      );

      console.log(`💊 Medication marking result:`, result);
      
      if (result.success) {
        // Remove the pending confirmation
        this.pendingConfirmations.delete(confirmationKey);
        
        console.log(`✅ Medication marked as taken for ${patient.name}: ${confirmation.medicationName} (Reminder updated: ${result.reminderUpdated})`);
        
        return {
          success: true,
          message: 'Medication confirmed',
          reply: `Perfect! ✅ Your ${confirmation.medicationName} (${confirmation.dosage}) has been confirmed as taken.\n\n📱 Your HealthAI dashboard has been updated automatically!\n\nKeep up the excellent medication adherence! 🎉💊`
        };
      } else {
        console.error(`❌ Failed to mark medication as taken:`, result.error);
        return {
          success: false,
          message: 'Failed to mark medication',
          reply: `Hi ${patient.name}, we had trouble recording your medication. Please try using the HealthAI app or contact your healthcare provider.`
        };
      }

    } catch (error) {
      console.error('❌ Error handling positive reply:', error);
      return {
        success: false,
        message: 'Processing error',
        reply: `Hi ${patient.name}, there was an error processing your confirmation. Please contact your healthcare provider.`
      };
    }
  }

  /**
   * Handle negative reply (NO, MISSED, etc.)
   */
  async handleNegativeReply(patient, fromPhone) {
    try {
      const confirmationKey = this.findLatestConfirmationForPatient(patient.phone);
      
      if (confirmationKey) {
        const confirmation = this.pendingConfirmations.get(confirmationKey);
        
        if (confirmation) {
          // Mark as missed in the system
          const result = await this.markMedicationMissedBackend(
            confirmation.patientId,
            confirmation.medicationName,
            confirmation.dosage,
            confirmation.scheduledTime,
            confirmation.reminderId,
            'Patient confirmed missed via WhatsApp'
          );

          // Remove the pending confirmation
          this.pendingConfirmations.delete(confirmationKey);
          
          console.log(`📝 Medication marked as missed for ${patient.name}: ${confirmation.medicationName} (Reminder updated: ${result.reminderUpdated})`);
        }
      }

      return {
        success: true,
        message: 'Medication marked as missed',
        reply: `Thank you for letting us know, ${patient.name}. We've noted that you missed your medication. Please try to take it as soon as possible, or contact your healthcare provider if you have concerns. Your health worker has been notified.`
      };

    } catch (error) {
      console.error('❌ Error handling negative reply:', error);
      return {
        success: false,
        message: 'Processing error',
        reply: `Hi ${patient.name}, there was an error processing your response. Please contact your healthcare provider.`
      };
    }
  }

  /**
   * Handle help requests
   */
  async handleHelpRequest(patient) {
    const helpMessage = `Hi ${patient.name}! 🏥 HealthAI Help:

Reply with:
• YES or TAKEN - Confirm you took your medication
• NO or MISSED - Report that you missed it
• HELP - Show this message

You can also use the HealthAI mobile app to track medications and chat with our AI assistant.

For urgent medical concerns, contact your healthcare provider immediately.`;

    return {
      success: true,
      message: 'Help provided',
      reply: helpMessage
    };
  }

  /**
   * Handle unknown replies
   */
  async handleUnknownReply(patient) {
    return {
      success: true,
      message: 'Unknown reply',
      reply: `Hi ${patient.name}! I didn't understand your message. Please reply with YES if you took your medication, NO if you missed it, or HELP for assistance. 💊`
    };
  }

  /**
   * Backend function to mark medication as taken (no frontend tokens required)
   */
  async markMedicationTakenBackend(patientId, medicationName, dosage, scheduledTime, reminderId) {
    try {
      console.log(`💊 Starting medication marking process for patient ${patientId}, medication ${medicationName}`);
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Create or update dose log
      const doseLog = await DoseLog.findOneAndUpdate(
        {
          patientId,
          medicationName,
          scheduledTime,
          scheduledDate: { 
            $gte: today, 
            $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) 
          }
        },
        {
          patientId,
          medicationName,
          dosage,
          scheduledTime,
          scheduledDate: today,
          status: 'taken',
          takenAt: new Date(),
          notes: 'Confirmed via WhatsApp'
        },
        { upsert: true, new: true }
      );

      console.log(`💊 Dose log created/updated:`, doseLog._id);
      
      // Update reminder status - find by reminder ID or by patient/medication/time
      let reminderUpdateResult = null;
      
      if (reminderId) {
        console.log(`🔍 Updating reminder by ID: ${reminderId}`);
        // Try to update by reminder ID first
        reminderUpdateResult = await Reminder.findByIdAndUpdate(reminderId, {
          status: 'delivered',
          deliveredAt: new Date(),
          'twilioResults.whatsapp.confirmed': true,
          'twilioResults.whatsapp.confirmedAt': new Date()
        }, { new: true });
        console.log(`🔍 Reminder update by ID result:`, !!reminderUpdateResult);
      }
      
      // If no reminder ID or reminder not found, find by patient/medication/time
      if (!reminderUpdateResult) {
        console.log(`🔍 Searching for reminder by patient/medication/time`);
        reminderUpdateResult = await Reminder.findOneAndUpdate(
          {
            patientId,
            medicationName,
            scheduledTime,
            createdAt: { 
              $gte: today, 
              $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) 
            },
            isActive: true
          },
          {
            status: 'delivered',
            deliveredAt: new Date(),
            'twilioResults.whatsapp.confirmed': true,
            'twilioResults.whatsapp.confirmedAt': new Date()
          },
          { new: true }
        );
        console.log(`🔍 Reminder update by search result:`, !!reminderUpdateResult);
      }
      
      if (reminderUpdateResult) {
        console.log(`✅ Reminder status updated to 'delivered' for ${medicationName}`);
      } else {
        console.warn(`⚠️ Could not find reminder to update for ${medicationName} at ${scheduledTime}`);
      }

      // Update patient adherence rate
      await this.updatePatientAdherence(patientId);

      console.log(`✅ Medication marked as taken via WhatsApp YES reply: ${medicationName} for patient ${patientId}`);
      
      // Emit real-time update event (if using WebSockets in the future)
      // this.emitMedicationUpdate(patientId, medicationName, 'taken');

      return {
        success: true,
        doseLog,
        reminderUpdated: !!reminderUpdateResult
      };

    } catch (error) {
      console.error('❌ Error marking medication as taken:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Backend function to mark medication as missed
   */
  async markMedicationMissedBackend(patientId, medicationName, dosage, scheduledTime, reminderId, reason) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Create or update dose log
      const doseLog = await DoseLog.findOneAndUpdate(
        {
          patientId,
          medicationName,
          scheduledTime,
          scheduledDate: { 
            $gte: today, 
            $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) 
          }
        },
        {
          patientId,
          medicationName,
          dosage,
          scheduledTime,
          scheduledDate: today,
          status: 'missed',
          notes: reason || 'Confirmed missed via WhatsApp'
        },
        { upsert: true, new: true }
      );

      // Update reminder status - find by reminder ID or by patient/medication/time
      let reminderUpdateResult = null;
      
      if (reminderId) {
        // Try to update by reminder ID first
        reminderUpdateResult = await Reminder.findByIdAndUpdate(reminderId, {
          status: 'failed',
          failureReason: 'Patient confirmed missed medication',
          'twilioResults.whatsapp.confirmed': true,
          'twilioResults.whatsapp.confirmedAt': new Date()
        }, { new: true });
      }
      
      // If no reminder ID or reminder not found, find by patient/medication/time
      if (!reminderUpdateResult) {
        reminderUpdateResult = await Reminder.findOneAndUpdate(
          {
            patientId,
            medicationName,
            scheduledTime,
            createdAt: { 
              $gte: today, 
              $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) 
            },
            isActive: true
          },
          {
            status: 'failed',
            failureReason: 'Patient confirmed missed medication',
            'twilioResults.whatsapp.confirmed': true,
            'twilioResults.whatsapp.confirmedAt': new Date()
          },
          { new: true }
        );
      }

      // Create alert for NGO about missed medication
      const patient = await Patient.findById(patientId).populate('assignedDoctor');
      if (patient && patient.assignedDoctor) {
        const Alert = require('../models/Alert');
        
        const alert = new Alert({
          patientId: patient._id,
          doctorId: patient.assignedDoctor._id,
          type: 'medication_missed',
          priority: 'high',
          title: `Missed Medication Confirmed: ${medicationName}`,
          message: `${patient.name} confirmed via WhatsApp that they missed their ${medicationName} (${dosage}) scheduled for ${scheduledTime}.`,
          aiRecommendation: `Follow up with ${patient.name} about missed ${medicationName}. Consider adjusting reminder frequency or addressing adherence barriers.`
        });

        await alert.save();
      }

      // Update patient adherence rate
      await this.updatePatientAdherence(patientId);

      console.log(`📝 Medication marked as missed via WhatsApp: ${medicationName} for patient ${patientId}`);

      return {
        success: true,
        doseLog,
        reminderUpdated: !!reminderUpdateResult
      };

    } catch (error) {
      console.error('❌ Error marking medication as missed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Update patient adherence rate based on recent dose logs
   */
  async updatePatientAdherence(patientId) {
    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const logs = await DoseLog.find({
        patientId,
        scheduledDate: { $gte: thirtyDaysAgo }
      });

      const totalDoses = logs.length;
      const takenDoses = logs.filter(log => log.status === 'taken').length;
      const adherenceRate = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 85;

      await Patient.findByIdAndUpdate(patientId, { adherenceRate });
      
      console.log(`📊 Updated adherence rate for patient ${patientId}: ${adherenceRate}%`);

    } catch (error) {
      console.error('❌ Error updating patient adherence:', error);
    }
  }

  /**
   * Format interactive WhatsApp message with YES/NO options
   */
  formatInteractiveMessage(patientName, medicationName, dosage, time, language = 'en') {
    const messages = {
      en: `Hi ${patientName}! 💊

🕐 Time for your medication:
${medicationName} - ${dosage} at ${time}

Please confirm:
• Reply *YES* or *TAKEN* if you have taken it
• Reply *NO* or *MISSED* if you haven't taken it
• Reply *HELP* for assistance

Your health matters! 🌟`,

      es: `¡Hola ${patientName}! 💊

🕐 Es hora de tu medicamento:
${medicationName} - ${dosage} a las ${time}

Por favor confirma:
• Responde *SÍ* o *TOMADO* si lo has tomado
• Responde *NO* o *PERDIDO* si no lo has tomado
• Responde *AYUDA* para asistencia

¡Tu salud importa! 🌟`,

      fr: `Salut ${patientName}! 💊

🕐 Il est temps de prendre votre médicament:
${medicationName} - ${dosage} à ${time}

Veuillez confirmer:
• Répondez *OUI* ou *PRIS* si vous l'avez pris
• Répondez *NON* ou *MANQUÉ* si vous ne l'avez pas pris
• Répondez *AIDE* pour assistance

Votre santé compte! 🌟`,

      sw: `Hujambo ${patientName}! 💊

🕐 Ni wakati wa dawa yako:
${medicationName} - ${dosage} saa ${time}

Tafadhali thibitisha:
• Jibu *NDIO* au *NIMECHUKUA* ikiwa umechukua
• Jibu *HAPANA* au *SIKUCHUKUA* ikiwa hujachukua
• Jibu *MSAADA* kwa usaidizi

Afya yako ni muhimu! 🌟`
    };

    return messages[language] || messages.en;
  }

  /**
   * Generate unique confirmation key for tracking
   */
  generateConfirmationKey(phone, medicationName, scheduledTime) {
    const today = new Date().toISOString().split('T')[0];
    const cleanPhone = phone.replace('whatsapp:', '').replace(/\D/g, ''); // Keep only digits
    return `${cleanPhone}-${medicationName.replace(/\s+/g, '')}-${scheduledTime}-${today}`;
  }

  /**
   * Find the latest pending confirmation for a patient
   */
  findLatestConfirmationForPatient(phone) {
    const cleanPhone = phone.replace('whatsapp:', '');
    console.log(`🔍 Looking for confirmations for phone: ${cleanPhone}`);
    console.log(`🔍 Current pending confirmations:`, Array.from(this.pendingConfirmations.keys()));
    
    let latestKey = null;
    let latestTime = null;

    for (const [key, confirmation] of this.pendingConfirmations.entries()) {
      // More flexible phone matching
      const keyPhone = key.split('-')[0];
      const normalizedCleanPhone = cleanPhone.replace(/\D/g, ''); // Remove all non-digits
      const normalizedKeyPhone = keyPhone.replace(/\D/g, ''); // Remove all non-digits
      
      console.log(`🔍 Comparing phones: ${normalizedCleanPhone} vs ${normalizedKeyPhone}`);
      
      if (normalizedKeyPhone === normalizedCleanPhone && (!latestTime || confirmation.createdAt > latestTime)) {
        latestKey = key;
        latestTime = confirmation.createdAt;
        console.log(`✅ Found matching confirmation: ${key}`);
      }
    }

    console.log(`🔍 Latest confirmation key found: ${latestKey}`);
    return latestKey;
  }

  /**
   * Clean up expired confirmations
   */
  cleanupExpiredConfirmations() {
    const now = new Date();
    let cleanedCount = 0;

    for (const [key, confirmation] of this.pendingConfirmations.entries()) {
      if (confirmation.expiresAt < now) {
        this.pendingConfirmations.delete(key);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      console.log(`🧹 Cleaned up ${cleanedCount} expired WhatsApp confirmations`);
    }
  }

  /**
   * Check if message is a positive reply
   */
  isPositiveReply(message) {
    const positiveKeywords = [
      'yes', 'y', 'taken', 'done', 'ok', 'okay', 'confirmed', 'confirm', 'yep', 'yeah', 'yup',
      'sí', 'si', 'tomado', 'hecho', 'vale',
      'oui', 'pris', 'fait', 'confirmé',
      'ndio', 'nimechukua', 'tumekuwa', '✅', '👍'
    ];
    
    // Check for exact match or if the message contains the keyword
    return positiveKeywords.some(keyword => {
      const regex = new RegExp(`\\b${keyword}\\b`, 'i');
      return regex.test(message) || message.toLowerCase() === keyword.toLowerCase();
    });
    
  }

  /**
   * Check if message is a negative reply
   */
  isNegativeReply(message) {
    const negativeKeywords = [
      'no', 'n', 'missed', 'forgot', 'not taken', 'nope', 'skip', 'skipped', 'nah',
      'no', 'perdido', 'olvidé', 'no tomado',
      'non', 'manqué', 'oublié', 'pas pris',
      'hapana', 'sikuchukua', 'nimesahau', '❌', '👎'
    ];
    
    return negativeKeywords.some(keyword => {
      const regex = new RegExp(`\\b${keyword}\\b`, 'i');
      return regex.test(message) || message.toLowerCase() === keyword.toLowerCase();
    });
    
  }

  /**
   * Check if message is a help request
   */
  isHelpRequest(message) {
    const helpKeywords = [
      'help', 'assist', 'support', 'info', 'information',
      'ayuda', 'asistencia', 'información',
      'aide', 'assistance', 'information',
      'msaada', 'usaidizi', 'habari'
    ];
    
    return helpKeywords.some(keyword => 
      message.includes(keyword) || message === keyword
    );
  }

  /**
   * Get pending confirmations count for monitoring
   */
  getPendingConfirmationsCount() {
    return this.pendingConfirmations.size;
  }

  /**
   * Get pending confirmations for a specific patient (for debugging)
   */
  getPatientPendingConfirmations(phone) {
    const cleanPhone = phone.replace('whatsapp:', '').replace('+', '');
    const confirmations = [];

    for (const [key, confirmation] of this.pendingConfirmations.entries()) {
      if (key.startsWith(cleanPhone)) {
        confirmations.push({
          key,
          ...confirmation
        });
      }
    }

    return confirmations;
  }
}

module.exports = new WhatsAppService();