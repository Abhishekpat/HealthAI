

const twilioService = require('./twilioService');
const Patient = require('../models/Patient');
const DoseLog = require('../models/DoseLog');
const Reminder = require('../models/Reminder');

class WhatsAppInteractiveService {
  constructor() {
    this.pendingConfirmations = new Map();

    // Clean up expired confirmations every hour
    setInterval(() => {
      this.cleanupExpiredConfirmations();
    }, 60 * 60 * 1000);
  }

  /**
   * Send interactive WhatsApp message with Confirm/Cancel buttons
   */
  async sendInteractiveButtonReminder(patient, medication, scheduledTime, reminderId) {
    try {
      if (!twilioService.isServiceConfigured()) {
        console.log(`💬 [DEMO MODE] Interactive WhatsApp would be sent to ${patient.phone}`);
        return {
          success: true,
          messageId: 'demo-interactive-' + Date.now(),
          status: 'delivered',
          demo: true
        };
      }

      // Prepare the plain text body (Twilio requires Body, MediaUrl or ContentSid).
      const plainText = `Hi ${patient.name}! 💊\n\nTime for your medication:\n${medication.name} - ${medication.dosage} at ${scheduledTime}\n\nPlease confirm when you've taken it:`;

      // Build the message payload — NOTE: include top-level `body`.
      const payload = {
        from: twilioService.whatsappNumber,           // e.g. 'whatsapp:+1415xxxxxxx'
        to: `whatsapp:${patient.phone}`,             // e.g. 'whatsapp:+91xxxxxxxxxx'
        body: plainText,                             // <-- required by Twilio (prevents 21619)
        interactive: {
          type: 'button',
          body: {
            text: plainText
          },
          action: {
            buttons: [
              {
                type: 'reply',
                reply: {
                  id: 'confirm_medication',
                  title: 'Confirm ✅'
                }
              },
              {
                type: 'reply',
                reply: {
                  id: 'cancel_medication',
                  title: 'Missed ❌'
                }
              }
            ]
          }
        }
      };

      // Store pending confirmation with expiration (4 hours)
      const confirmationKey = this.generateConfirmationKey(patient.phone, medication.name, scheduledTime);
      const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000); // 4 hours
      this.pendingConfirmations.set(confirmationKey, {
        patientId: patient._id,
        patientPhone: patient.phone,
        patientName: patient.name,
        medicationName: medication.name,
        dosage: medication.dosage,
        scheduledTime,
        reminderId,
        expiresAt,
        createdAt: new Date()
      });

      console.log(`📱 Stored pending interactive confirmation: ${confirmationKey}`);

      // Debug: log payload (sanitize if needed)
      try {
        const safePayloadLog = Object.assign({}, payload);
        // remove large/secret fields if present (none expected here)
        console.log('📤 Sending interactive WhatsApp payload to Twilio:', JSON.stringify(safePayloadLog));
      } catch (e) {
        console.log('📤 Sending interactive WhatsApp payload (could not stringify)');
      }

      // Send interactive WhatsApp message via Twilio
      const result = await twilioService.client.messages.create(payload);

      if (result && result.sid) {
        console.log(`✅ Interactive WhatsApp reminder sent to ${patient.name} for ${medication.name}: ${result.sid}`);
        return {
          success: true,
          messageId: result.sid,
          status: result.status || 'queued',
          interactive: true
        };
      } else {
        throw new Error('No message SID returned from Twilio');
      }

    } catch (error) {
      // Print Twilio error details where available
      console.error('❌ Error sending interactive WhatsApp reminder:', error && error.message ? error.message : error);
      if (error && error.code) console.error('   Twilio error code:', error.code);
      if (error && error.status) console.error('   Twilio status:', error.status);
      return {
        success: false,
        error: error && error.message ? error.message : String(error),
        interactive: true
      };
    }
  }

  /**
   * Process incoming WhatsApp button click responses
   */
  async processButtonResponse(fromPhone, buttonId, buttonText) {
    try {
      console.log(`📱 WhatsApp button clicked from ${fromPhone}: ${buttonId} (${buttonText})`);

      // Normalize phone
      const normalizedPhone = fromPhone.replace('whatsapp:', '').replace('+', '');

      const patient = await Patient.findOne({
        phone: normalizedPhone,
        isActive: true
      });

      if (!patient) {
        console.warn(`⚠️ No patient found for WhatsApp number: ${fromPhone}`);
        return {
          success: false,
          message: 'Patient not found',
          reply: 'Sorry, we could not find your patient record. Please contact your healthcare provider.'
        };
      }

      if (buttonId === 'confirm_medication') {
        return await this.handleConfirmButton(patient, fromPhone);
      } else if (buttonId === 'cancel_medication') {
        return await this.handleCancelButton(patient, fromPhone);
      } else {
        return await this.handleUnknownButton(patient, buttonId);
      }
    } catch (error) {
      console.error('❌ Error processing WhatsApp button response:', error);
      return {
        success: false,
        message: 'Processing error',
        reply: 'Sorry, there was an error processing your response. Please try again or contact your healthcare provider.'
      };
    }
  }

  async handleConfirmButton(patient, fromPhone) {
    try {
      const confirmationKey = this.findLatestConfirmationForPatient(patient.phone);

      if (!confirmationKey) {
        return {
          success: false,
          message: 'No pending medication confirmation found',
          reply: `Hi ${patient.name}! We don't have any pending medication confirmations for you right now. If you just took a medication, you can also mark it in the HealthAI app.`
        };
      }

      const confirmation = this.pendingConfirmations.get(confirmationKey);

      if (!confirmation) {
        return {
          success: false,
          message: 'Confirmation expired',
          reply: `Hi ${patient.name}! This confirmation has expired. Please use the HealthAI app to log your medication or contact your healthcare provider.`
        };
      }

      const result = await this.markMedicationAsTaken(
        confirmation.patientId,
        confirmation.medicationName,
        confirmation.dosage,
        confirmation.scheduledTime,
        confirmation.reminderId
      );

      if (result.success) {
        this.pendingConfirmations.delete(confirmationKey);
        console.log(`✅ Medication confirmed via button for ${patient.name}: ${confirmation.medicationName}`);
        return {
          success: true,
          message: 'Medication confirmed via button',
          reply: `Perfect! ✅ Your ${confirmation.medicationName} (${confirmation.dosage}) has been confirmed as taken.\n\nGreat job staying on track with your treatment! 🎉\n\nKeep up the excellent medication adherence! 💪`
        };
      } else {
        return {
          success: false,
          message: 'Failed to mark medication',
          reply: `Hi ${patient.name}, we had trouble recording your medication. Please try using the HealthAI app or contact your healthcare provider.`
        };
      }
    } catch (error) {
      console.error('❌ Error handling confirm button:', error);
      return {
        success: false,
        message: 'Processing error',
        reply: `Hi ${patient.name}, there was an error processing your confirmation. Please contact your healthcare provider.`
      };
    }
  }

  async handleCancelButton(patient, fromPhone) {
    try {
      const confirmationKey = this.findLatestConfirmationForPatient(patient.phone);

      if (confirmationKey) {
        const confirmation = this.pendingConfirmations.get(confirmationKey);

        if (confirmation) {
          const result = await this.markMedicationAsMissed(
            confirmation.patientId,
            confirmation.medicationName,
            confirmation.dosage,
            confirmation.scheduledTime,
            confirmation.reminderId,
            'Patient clicked Cancel button'
          );

          this.pendingConfirmations.delete(confirmationKey);
          console.log(`📝 Medication marked as missed via button for ${patient.name}: ${confirmation.medicationName}`);
        }
      }

      return {
        success: true,
        message: 'Medication marked as missed via button',
        reply: `Thank you for letting us know, ${patient.name}. ❌\n\nWe've noted that you missed your medication. Please try to take it as soon as possible, or contact your healthcare provider if you have concerns.\n\nYour health worker has been notified. 📞`
      };
    } catch (error) {
      console.error('❌ Error handling cancel button:', error);
      return {
        success: false,
        message: 'Processing error',
        reply: `Hi ${patient.name}, there was an error processing your response. Please contact your healthcare provider.`
      };
    }
  }

  async handleUnknownButton(patient, buttonId) {
    return {
      success: true,
      message: 'Unknown button clicked',
      reply: `Hi ${patient.name}! We received your response but couldn't process the button "${buttonId}". Please use the Confirm or Cancel buttons, or contact your healthcare provider for assistance. 💊`
    };
  }

  async markMedicationAsTaken(patientId, medicationName, dosage, scheduledTime, reminderId) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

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
          notes: 'Confirmed via WhatsApp interactive button'
        },
        { upsert: true, new: true }
      );

      let reminderUpdateResult = null;

      if (reminderId) {
        reminderUpdateResult = await Reminder.findByIdAndUpdate(reminderId, {
          status: 'delivered',
          deliveredAt: new Date(),
          'twilioResults.whatsapp.confirmed': true,
          'twilioResults.whatsapp.confirmedAt': new Date(),
          'twilioResults.whatsapp.confirmationType': 'button'
        }, { new: true });
      }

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
            status: 'delivered',
            deliveredAt: new Date(),
            'twilioResults.whatsapp.confirmed': true,
            'twilioResults.whatsapp.confirmedAt': new Date(),
            'twilioResults.whatsapp.confirmationType': 'button'
          },
          { new: true }
        );
      }

      await this.updatePatientAdherence(patientId);

      console.log(`✅ Medication marked as taken via WhatsApp button/YES reply: ${medicationName} for patient ${patientId}`);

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

  async markMedicationAsMissed(patientId, medicationName, dosage, scheduledTime, reminderId, reason) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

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
          notes: reason || 'Confirmed missed via WhatsApp interactive button'
        },
        { upsert: true, new: true }
      );

      let reminderUpdateResult = null;

      if (reminderId) {
        reminderUpdateResult = await Reminder.findByIdAndUpdate(reminderId, {
          status: 'failed',
          failureReason: 'Patient confirmed missed medication via button',
          'twilioResults.whatsapp.confirmed': true,
          'twilioResults.whatsapp.confirmedAt': new Date(),
          'twilioResults.whatsapp.confirmationType': 'button'
        }, { new: true });
      }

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
            failureReason: 'Patient confirmed missed medication via button',
            'twilioResults.whatsapp.confirmed': true,
            'twilioResults.whatsapp.confirmedAt': new Date(),
            'twilioResults.whatsapp.confirmationType': 'button'
          },
          { new: true }
        );
      }

      const patient = await Patient.findById(patientId).populate('assignedDoctor');
      if (patient && patient.assignedDoctor) {
        const Alert = require('../models/Alert');
        const alert = new Alert({
          patientId: patient._id,
          doctorId: patient.assignedDoctor._id,
          type: 'medication_missed',
          priority: 'high',
          title: `Missed Medication Confirmed: ${medicationName}`,
          message: `${patient.name} confirmed via WhatsApp button that they missed their ${medicationName} (${dosage}) scheduled for ${scheduledTime}.`,
          aiRecommendation: `Follow up with ${patient.name} about missed ${medicationName}. Consider adjusting reminder frequency or addressing adherence barriers.`
        });
        await alert.save();
      }

      await this.updatePatientAdherence(patientId);

      console.log(`📝 Medication marked as missed via interactive button: ${medicationName} for patient ${patientId}`);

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

  generateConfirmationKey(phone, medicationName, scheduledTime) {
    const today = new Date().toISOString().split('T')[0];
    const cleanPhone = phone.replace('whatsapp:', '').replace('+', '');
    return `${cleanPhone}-${medicationName.replace(/\s+/g, '')}-${scheduledTime}-${today}`;
  }

  findLatestConfirmationForPatient(phone) {
    const cleanPhone = phone.replace('whatsapp:', '').replace('+', '');

    let latestKey = null;
    let latestTime = null;

    for (const [key, confirmation] of this.pendingConfirmations.entries()) {
      if (key.startsWith(cleanPhone) && (!latestTime || confirmation.createdAt > latestTime)) {
        latestKey = key;
        latestTime = confirmation.createdAt;
      }
    }

    return latestKey;
  }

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
      console.log(`🧹 Cleaned up ${cleanedCount} expired WhatsApp interactive confirmations`);
    }
  }

  getPendingConfirmationsCount() {
    return this.pendingConfirmations.size;
  }

  getServiceStatus() {
    return {
      service: 'WhatsApp Interactive Buttons',
      twilioConfigured: twilioService.isServiceConfigured(),
      pendingConfirmations: this.getPendingConfirmationsCount(),
      features: {
        interactiveButtons: true,
        automaticConfirmation: true,
        buttonTracking: true,
        autoReply: true
      },
      supportedButtons: {
        confirm: 'confirm_medication',
        cancel: 'cancel_medication'
      }
    };
  }
}

module.exports = new WhatsAppInteractiveService();