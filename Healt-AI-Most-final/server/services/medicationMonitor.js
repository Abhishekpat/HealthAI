const cron = require('node-cron');
const Patient = require('../models/Patient');
const DoseLog = require('../models/DoseLog');
const Alert = require('../models/Alert');
const Reminder = require('../models/Reminder');
const queueService = require('./queueService');

class MedicationMonitor {
  constructor() {
    this.isRunning = false;
  }

  start() {
    if (this.isRunning) return;
    
    // Check for missed medications every 30 minutes
    cron.schedule('*/30 * * * *', async () => {
      await this.checkMissedMedications();
    });

    // Daily check at midnight for missed medications from previous day
    cron.schedule('0 0 * * *', async () => {
      await this.checkPreviousDayMissed();
    });

    this.isRunning = true;
    console.log('💊 Medication monitor started');
  }

  async checkMissedMedications() {
    try {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      
      // Get all active patients with medications
      const patients = await Patient.find({ 
        isActive: true,
        treatmentCompleted: { $ne: true },
        medications: { $exists: true, $not: { $size: 0 } }
      }).populate('assignedDoctor');

      for (const patient of patients) {
        // Skip if treatment has ended
        if (patient.treatmentEndDate && new Date() > patient.treatmentEndDate) {
          continue;
        }

        for (const medication of patient.medications) {
          for (const scheduledTime of medication.timeOfDay) {
            // Check if this medication time has passed
            if (this.hasTimePassed(scheduledTime, currentTime)) {
              await this.checkAndCreateMissedAlert(patient, medication, scheduledTime, today);
            }
          }
        }
      }

    } catch (error) {
      console.error('❌ Error checking missed medications:', error);
    }
  }

  async checkPreviousDayMissed() {
    try {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      
      const endOfYesterday = new Date(yesterday);
      endOfYesterday.setHours(23, 59, 59, 999);

      // Get all active patients
      const patients = await Patient.find({ 
        isActive: true,
        treatmentCompleted: { $ne: true },
        medications: { $exists: true, $not: { $size: 0 } }
      }).populate('assignedDoctor');

      for (const patient of patients) {
        // Skip if treatment has ended
        if (patient.treatmentEndDate && new Date() > patient.treatmentEndDate) {
          continue;
        }

        for (const medication of patient.medications) {
          for (const scheduledTime of medication.timeOfDay) {
            // Check if there's no dose log for this medication yesterday
            const existingLog = await DoseLog.findOne({
              patientId: patient._id,
              medicationName: medication.name,
              scheduledTime: scheduledTime,
              scheduledDate: { $gte: yesterday, $lte: endOfYesterday }
            });

            if (!existingLog) {
              // Create missed dose log
              const missedLog = new DoseLog({
                patientId: patient._id,
                medicationName: medication.name,
                dosage: medication.dosage,
                scheduledTime: scheduledTime,
                scheduledDate: yesterday,
                status: 'missed',
                notes: 'Automatically marked as missed - no response received'
              });
              await missedLog.save();

              // Create alert for NGO
              await this.createMissedMedicationAlert(patient, medication, scheduledTime, yesterday);
            }
          }
        }
      }

    } catch (error) {
      console.error('❌ Error checking previous day missed medications:', error);
    }
  }

  async checkAndCreateMissedAlert(patient, medication, scheduledTime, date) {
    try {
      // Check if dose was already logged
      const existingLog = await DoseLog.findOne({
        patientId: patient._id,
        medicationName: medication.name,
        scheduledTime: scheduledTime,
        scheduledDate: { 
          $gte: date, 
          $lt: new Date(date.getTime() + 24 * 60 * 60 * 1000) 
        }
      });

      // If no log exists and time has passed by more than 1 hour, create alert
      const [schedHour, schedMin] = scheduledTime.split(':').map(Number);
      const scheduledDateTime = new Date(date);
      scheduledDateTime.setHours(schedHour, schedMin, 0, 0);
      
      const oneHourLater = new Date(scheduledDateTime.getTime() + 60 * 60 * 1000);
      const now = new Date();

      if (!existingLog && now > oneHourLater) {
        // Check if alert already exists for this medication today
        const existingAlert = await Alert.findOne({
          patientId: patient._id,
          type: 'medication_missed',
          createdAt: { 
            $gte: date, 
            $lt: new Date(date.getTime() + 24 * 60 * 60 * 1000) 
          },
          title: { $regex: medication.name }
        });

        if (!existingAlert) {
          await this.createMissedMedicationAlert(patient, medication, scheduledTime, date);
        }
      }

    } catch (error) {
      console.error('❌ Error checking missed medication alert:', error);
    }
  }

  async createMissedMedicationAlert(patient, medication, scheduledTime, date) {
    try {
      if (!patient.assignedDoctor) {
        console.warn(`⚠️ No assigned doctor for patient ${patient.name}`);
        return;
      }

      const alert = new Alert({
        patientId: patient._id,
        doctorId: patient.assignedDoctor._id,
        type: 'medication_missed',
        priority: 'high',
        title: `Missed Medication: ${medication.name}`,
        message: `${patient.name} missed their ${medication.name} (${medication.dosage}) scheduled for ${scheduledTime} on ${date.toLocaleDateString()}. Please follow up to ensure medication adherence.`,
        aiRecommendation: `Contact ${patient.name} to confirm medication status. Missed doses of ${medication.name} can impact ${patient.disease} treatment effectiveness. Consider SMS reminder frequency adjustment.`
      });

      await alert.save();

      // Update reminder status to show as missed
      await Reminder.findOneAndUpdate(
        {
          patientId: patient._id,
          medicationName: medication.name,
          scheduledTime: scheduledTime,
          createdAt: { 
            $gte: date, 
            $lt: new Date(date.getTime() + 24 * 60 * 60 * 1000) 
          }
        },
        {
          status: 'failed',
          failureReason: 'Medication not taken - missed dose'
        }
      );

      // Send SMS alert to doctor if phone number available
      if (patient.assignedDoctor.phone) {
        const alertMessage = `MEDICATION ALERT: ${patient.name} missed ${medication.name} at ${scheduledTime}. Check dashboard for details.`;
        
        await queueService.addToQueue(queueService.queues.SMS_REMINDERS, {
          phone: patient.assignedDoctor.phone,
          message: alertMessage,
          type: 'medication_missed_alert',
          alertId: alert._id
        });
      }

      console.log(`🚨 Missed medication alert created for ${patient.name} - ${medication.name}`);

    } catch (error) {
      console.error('❌ Error creating missed medication alert:', error);
    }
  }

  hasTimePassed(scheduledTime, currentTime) {
    const [schedHour, schedMin] = scheduledTime.split(':').map(Number);
    const [currentHour, currentMin] = currentTime.split(':').map(Number);
    
    const schedMinutes = schedHour * 60 + schedMin;
    const currentMinutes = currentHour * 60 + currentMin;
    
    // Consider medication missed if more than 60 minutes have passed
    return currentMinutes > (schedMinutes + 60);
  }

  stop() {
    this.isRunning = false;
    console.log('⏹️ Medication monitor stopped');
  }
}

module.exports = new MedicationMonitor();