const cron = require('node-cron');
const Reminder = require('../models/Reminder');
const Patient = require('../models/Patient');
const twilioService = require('./twilioService');
const whatsappService = require('./whatsappService');
const whatsappInteractiveService = require('./whatsappInteractiveService');
const queueService = require('./queueService');

class ReminderScheduler {
  constructor() {
    this.isRunning = false;
    this.activeJobs = new Map(); // Track active cron jobs
  }

  start() {
    if (this.isRunning) return;

    // Check for reminders every minute
    const reminderJob = cron.schedule('* * * * *', async () => {
      await this.processReminders();
    }, { scheduled: false });

    // Generate daily reminders at midnight
    const dailyJob = cron.schedule('0 0 * * *', async () => {
      await this.generateDailyReminders();
    }, { scheduled: false });

    reminderJob.start();
    dailyJob.start();

    this.activeJobs.set('reminders', reminderJob);
    this.activeJobs.set('daily', dailyJob);

    this.isRunning = true;
    console.log('⏰ Enhanced reminder scheduler started with Twilio integration');
  }

  async processReminders() {
    try {
      await this.deactivateExpiredTreatments();

      const now = new Date();
      const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

      const pendingReminders = await Reminder.find({
        scheduledTime: currentTime,
        status: 'pending',
        isActive: true,
        createdAt: {
          $gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
          $lt: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
        }
      }).populate('patientId');

      console.log(`🔍 Found ${pendingReminders.length} pending reminders for ${currentTime}`);

      for (const reminder of pendingReminders) {
        await this.sendReminderWithTwilio(reminder);
      }

    } catch (error) {
      console.error('❌ Error processing reminders:', error);
    }
  }

  async deactivateExpiredTreatments() {
    try {
      const now = new Date();

      const expiredPatients = await Patient.find({
        treatmentEndDate: { $lte: now },
        treatmentCompleted: { $ne: true },
        isActive: true
      });

      for (const patient of expiredPatients) {
        console.log(`⏰ Treatment period ended for ${patient.name}, deactivating reminders`);

        await Patient.findByIdAndUpdate(patient._id, {
          treatmentCompleted: true,
          updatedAt: new Date()
        });

        await Reminder.updateMany(
          { patientId: patient._id, isActive: true },
          {
            isActive: false,
            status: 'completed',
            updatedAt: new Date(),
            failureReason: 'Treatment period completed'
          }
        );

        if (patient.phone) {
          const completionMessage = `Hi ${patient.name}! 🎉 Congratulations! You have completed your ${patient.treatmentDuration}-day treatment for ${patient.disease}. Your medication reminders have been stopped. Please follow up with your healthcare provider for next steps. Well done! 💪`;

          twilioService.sendSMS(patient.phone, completionMessage, 'treatment_completion')
            .then(result => {
              if (result.success) {
                console.log(`✅ Treatment completion notification sent to ${patient.name}`);
              }
            })
            .catch(error => {
              console.error('❌ Failed to send completion notification:', error);
            });
        }
      }

      if (expiredPatients.length > 0) {
        console.log(`✅ Deactivated reminders for ${expiredPatients.length} patients with completed treatments`);
      }

    } catch (error) {
      console.error('❌ Error deactivating expired treatments:', error);
    }
  }

  async sendReminderWithTwilio(reminder) {
    try {
      const patient = reminder.patientId;
      if (!patient || !patient.phone) {
        console.warn(`⚠️ No phone number for patient ${patient?.name || 'unknown'}`);
        await this.updateReminderStatus(reminder, 'failed', 'No phone number available');
        return;
      }

      console.log(`📤 Sending reminder to ${patient.name} for ${reminder.medicationName} at ${reminder.scheduledTime}`);

      const medication = patient.medications.find(med => med.name === reminder.medicationName) || {
        name: reminder.medicationName,
        dosage: reminder.dosage
      };

      // Send interactive WhatsApp reminder (legacy quick yes/no)
      const whatsappResult = await whatsappService.sendInteractiveReminder(
        patient,
        medication,
        reminder.scheduledTime,
        reminder._id.toString()
      );

      // Send interactive buttons message (the more robust payload)
      let buttonResult = { success: false, error: 'not attempted' };
      try {
        buttonResult = await whatsappInteractiveService.sendInteractiveButtonReminder(
          patient,
          medication,
          reminder.scheduledTime,
          reminder._id.toString()
        );
      } catch (err) {
        console.error('❌ Error from whatsappInteractiveService:', err && err.message ? err.message : err);
        buttonResult = { success: false, error: err && err.message ? err.message : String(err) };
      }

      // Send regular SMS reminder as backup
      const smsResult = await twilioService.sendSMS(
        patient.phone,
        twilioService.formatMedicationReminder(
          patient.name,
          medication.name,
          medication.dosage,
          reminder.scheduledTime,
          patient.languagePreference
        ),
        'medication_reminder'
      );

      const result = {
        sms: smsResult,
        whatsapp: whatsappResult,
        whatsappButtons: buttonResult,
        overallSuccess: smsResult.success || whatsappResult.success || buttonResult.success
      };

      if (result.overallSuccess) {
        await this.updateReminderStatus(reminder, 'sent', null, result);
        console.log(`✅ Interactive reminder sent successfully to ${patient.name}`);
      } else {
        const errorMessage = `SMS: ${result.sms.error || 'OK'}, WhatsApp: ${result.whatsapp.error || 'OK'}, Buttons: ${result.whatsappButtons.error || 'OK'}`;
        await this.updateReminderStatus(reminder, 'failed', errorMessage, result);
        console.log(`❌ Interactive reminder failed for ${patient.name}: ${errorMessage}`);
      }

    } catch (error) {
      console.error('❌ Error sending interactive reminder:', error);
      await this.updateReminderStatus(reminder, 'failed', error.message);
    }
  }

  async updateReminderStatus(reminder, status, failureReason = null, twilioResults = null) {
    try {
      const updateData = {
        status,
        sentAt: status === 'sent' ? new Date() : reminder.sentAt,
        failureReason,
        retryCount: (reminder.retryCount || 0) + 1,
        updatedAt: new Date()
      };

      if (twilioResults) {
        updateData.twilioResults = {
          sms: {
            success: twilioResults.sms.success,
            messageId: twilioResults.sms.messageId,
            status: twilioResults.sms.status,
            error: twilioResults.sms.error
          },
          whatsapp: {
            success: twilioResults.whatsapp.success,
            messageId: twilioResults.whatsapp.messageId,
            status: twilioResults.whatsapp.status,
            error: twilioResults.whatsapp.error
          },
          whatsappButtons: {
            success: twilioResults.whatsappButtons.success,
            messageId: twilioResults.whatsappButtons.messageId,
            status: twilioResults.whatsappButtons.status,
            error: twilioResults.whatsappButtons.error
          }
        };
      }

      await Reminder.findByIdAndUpdate(reminder._id, updateData);
    } catch (error) {
      console.error('❌ Error updating reminder status:', error);
    }
  }

  async generateDailyReminders() {
    try {
      console.log('🔄 Generating daily medication reminders with Twilio integration...');

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      await Reminder.deleteMany({
        status: 'pending',
        createdAt: { $gte: today, $lt: tomorrow }
      });

      const patients = await Patient.find({
        isActive: true,
        treatmentCompleted: { $ne: true },
        medications: { $exists: true, $not: { $size: 0 } }
      });

      let reminderCount = 0;

      for (const patient of patients) {
        if (patient.treatmentEndDate && new Date() > patient.treatmentEndDate) {
          await Patient.findByIdAndUpdate(patient._id, {
            treatmentCompleted: true,
            updatedAt: new Date()
          });

          await Reminder.updateMany(
            { patientId: patient._id, isActive: true },
            { isActive: false, updatedAt: new Date() }
          );

          continue;
        }

        if (!patient.phone) {
          console.warn(`⚠️ Skipping ${patient.name} - no phone number`);
          continue;
        }

        for (const medication of patient.medications) {
          if (!medication.timeOfDay || medication.timeOfDay.length === 0) {
            console.warn(`⚠️ Skipping ${medication.name} for ${patient.name} - no scheduled times`);
            continue;
          }

          for (const time of medication.timeOfDay) {
            if (!time || !time.trim()) continue;

            const reminder = new Reminder({
              patientId: patient._id,
              medicationName: medication.name,
              dosage: medication.dosage,
              scheduledTime: time.trim(),
              reminderType: 'both',
              status: 'pending',
              isActive: true
            });

            await reminder.save();
            reminderCount++;
          }
        }
      }

      console.log(`✅ Generated ${reminderCount} Twilio-enabled reminders for ${patients.length} patients`);
    } catch (error) {
      console.error('❌ Error generating daily reminders:', error);
    }
  }

  async createCustomReminder(patientId, medicationName, dosage, scheduledTime, reminderType = 'both') {
    try {
      const patient = await Patient.findById(patientId);
      if (!patient) {
        throw new Error('Patient not found');
      }

      if (!patient.phone) {
        throw new Error('Patient has no phone number for reminders');
      }

      if (!/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(scheduledTime)) {
        throw new Error('Invalid time format. Use HH:MM format');
      }

      const reminder = new Reminder({
        patientId,
        medicationName,
        dosage,
        scheduledTime,
        reminderType,
        status: 'pending',
        isActive: true
      });

      await reminder.save();
      console.log(`✅ Custom Twilio reminder created for patient ${patientId}: ${medicationName} at ${scheduledTime}`);

      return reminder;
    } catch (error) {
      console.error('❌ Error creating custom reminder:', error);
      throw error;
    }
  }

  async sendImmediateReminder(reminderId) {
    try {
      const reminder = await Reminder.findById(reminderId).populate('patientId');
      if (!reminder) {
        throw new Error('Reminder not found');
      }

      return await this.sendReminderWithTwilio(reminder);
    } catch (error) {
      console.error('❌ Error sending immediate reminder:', error);
      throw error;
    }
  }

  async getReminderStats(doctorId) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const stats = await Reminder.aggregate([
        {
          $match: {
            createdAt: { $gte: today, $lt: tomorrow },
            isActive: true
          }
        },
        {
          $lookup: {
            from: 'patients',
            localField: 'patientId',
            foreignField: '_id',
            as: 'patient'
          }
        },
        {
          $match: {
            'patient.assignedDoctor': doctorId
          }
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]);

      const totalReminders = stats.reduce((sum, stat) => sum + stat.count, 0);
      const delivered = stats.find(s => s._id === 'delivered')?.count || 0;
      const sent = stats.find(s => s._id === 'sent')?.count || 0;
      const failed = stats.find(s => s._id === 'failed')?.count || 0;
      const pending = stats.find(s => s._id === 'pending')?.count || 0;

      return {
        total: totalReminders,
        delivered,
        sent,
        failed,
        pending,
        successRate: totalReminders > 0 ? Math.round(((delivered + sent) / totalReminders) * 100) : 0
      };
    } catch (error) {
      console.error('❌ Error getting reminder stats:', error);
      return {
        total: 0,
        delivered: 0,
        sent: 0,
        failed: 0,
        pending: 0,
        successRate: 0
      };
    }
  }

  stop() {
    this.activeJobs.forEach((job, name) => {
      job.stop();
      console.log(`⏹️ Stopped ${name} job`);
    });

    this.activeJobs.clear();
    this.isRunning = false;
    console.log('⏹️ Enhanced reminder scheduler stopped');
  }
}

module.exports = new ReminderScheduler();