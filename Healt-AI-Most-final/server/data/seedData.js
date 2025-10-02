const bcrypt = require('bcryptjs');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const DailyReport = require('../models/DailyReport');
const Reminder = require('../models/Reminder');
const DoseLog = require('../models/DoseLog');

async function seedDatabase() {
  try {
    // Wait for database connection to be ready
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 1) {
      console.log('⏳ Waiting for database connection...');
      await new Promise(resolve => {
        if (mongoose.connection.readyState === 1) {
          resolve();
        } else {
          mongoose.connection.once('connected', resolve);
        }
      });
    }

    // Clear existing data
    console.log('🧹 Clearing existing data...');
    await Patient.deleteMany({}).maxTimeMS(20000);
    await Doctor.deleteMany({}).maxTimeMS(20000);
    await DailyReport.deleteMany({}).maxTimeMS(20000);
    await Reminder.deleteMany({}).maxTimeMS(20000);
    await DoseLog.deleteMany({}).maxTimeMS(20000);

    console.log('🧹 Cleared existing data');

    const hashedPassword = await bcrypt.hash('password123', 10);

    // Create demo doctor
    const doctor = new Doctor({
      name: 'Dr. Sarah Wilson',
      email: 'ngo@demo.com',
      password: hashedPassword,
      role: 'ngo',
      ngoName: 'Global Health Initiative',
      ngoId: 'ghi_001',
      phone: '+1234567890',
      specialization: 'Infectious Diseases'
    });
    await doctor.save();

    // Create demo patients with multiple diseases
    const patients = [
      {
        globalPatientId: 'PAT-DEMO-001',
        name: 'John Doe',
        email: 'patient@demo.com',
        password: hashedPassword,
        age: 35,
        gender: 'male',
        phone: '+1234567891',
        diseases: ['Tuberculosis', 'Diabetes Type 2'],
        disease: 'Tuberculosis', // Primary disease
        medications: [
          {
            name: 'Rifampicin',
            dosage: '150mg',
            schedule: 'Once daily',
            timeOfDay: ['20:00'],
            instructions: 'Take on empty stomach',
            disease: 'Tuberculosis'
          },
          {
            name: 'Isoniazid',
            dosage: '100mg',
            schedule: 'Once daily',
            timeOfDay: ['20:00'],
            instructions: 'Take with Rifampicin',
            disease: 'Tuberculosis'
          },
          {
            name: 'Metformin',
            dosage: '500mg',
            schedule: 'Twice daily',
            timeOfDay: ['08:00', '20:00'],
            instructions: 'Take with meals',
            disease: 'Diabetes Type 2'
          }
        ],
        allergies: ['Penicillin'],
        assignedDoctors: [{
          doctorId: doctor._id,
          ngoName: doctor.ngoName || doctor.name,
          assignedAt: new Date(),
          isActive: true
        }],
        assignedDoctor: doctor._id, // Keep for backward compatibility
        languagePreference: 'en',
        treatmentDuration: 180, // 6 months for TB
        treatmentStartDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Started 30 days ago
        lifestyle: {
          diet: 'Diabetic diet',
          exercise: 'Light walking',
          smoking: false,
          alcohol: false
        }
      },
      {
        globalPatientId: 'PAT-DEMO-002',
        name: 'Maria Garcia',
        email: 'maria.garcia@healthai-ghi_001.patient',
        password: hashedPassword,
        age: 45,
        gender: 'female',
        phone: '+1234567892',
        diseases: ['Diabetes Type 2', 'Hypertension'],
        disease: 'Diabetes Type 2',
        medications: [
          {
            name: 'Metformin',
            dosage: '500mg',
            schedule: 'Twice daily',
            timeOfDay: ['08:00', '20:00'],
            instructions: 'Take with meals',
            disease: 'Diabetes Type 2'
          },
          {
            name: 'Lisinopril',
            dosage: '10mg',
            schedule: 'Once daily',
            timeOfDay: ['08:00'],
            instructions: 'Take in the morning',
            disease: 'Hypertension'
          }
        ],
        allergies: [],
        assignedDoctors: [{
          doctorId: doctor._id,
          ngoName: doctor.ngoName || doctor.name,
          assignedAt: new Date(),
          isActive: true
        }],
        assignedDoctor: doctor._id,
        languagePreference: 'es',
        treatmentDuration: 3650, // 10 years for chronic diabetes
        treatmentStartDate: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000), // Started 1 year ago
        lifestyle: {
          diet: 'Low sodium, diabetic diet',
          exercise: 'Daily walks',
          smoking: false,
          alcohol: false
        }
      },
      {
        globalPatientId: 'PAT-DEMO-003',
        name: 'James Wilson',
        email: 'james.wilson@healthai-ghi_001.patient',
        password: hashedPassword,
        age: 60,
        gender: 'male',
        phone: '+1234567893',
        diseases: ['Hypertension', 'Heart Disease'],
        disease: 'Hypertension',
        medications: [
          {
            name: 'Lisinopril',
            dosage: '10mg',
            schedule: 'Once daily',
            timeOfDay: ['08:00'],
            instructions: 'Take in the morning',
            disease: 'Hypertension'
          },
          {
            name: 'Atorvastatin',
            dosage: '20mg',
            schedule: 'Once daily',
            timeOfDay: ['20:00'],
            instructions: 'Take with dinner',
            disease: 'Heart Disease'
          }
        ],
        allergies: ['Sulfa drugs'],
        assignedDoctors: [{
          doctorId: doctor._id,
          ngoName: doctor.ngoName || doctor.name,
          assignedAt: new Date(),
          isActive: true
        }],
        assignedDoctor: doctor._id,
        languagePreference: 'en',
        treatmentDuration: 3650, // 10 years for chronic hypertension
        treatmentStartDate: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000), // Started 6 months ago
        lifestyle: {
          diet: 'Low sodium, heart-healthy',
          exercise: 'Swimming',
          smoking: false,
          alcohol: false
        }
      },
      {
        globalPatientId: 'PAT-DEMO-004',
        name: 'Aisha Patel',
        email: 'aisha.patel@healthai-ghi_001.patient',
        password: hashedPassword,
        age: 28,
        gender: 'female',
        phone: '+1234567894',
        diseases: ['HIV/AIDS', 'Tuberculosis'],
        disease: 'HIV/AIDS',
        medications: [
          {
            name: 'Efavirenz',
            dosage: '600mg',
            schedule: 'Once daily',
            timeOfDay: ['20:00'],
            instructions: 'Take on empty stomach',
            disease: 'HIV/AIDS'
          },
          {
            name: 'Tenofovir',
            dosage: '300mg',
            schedule: 'Once daily',
            timeOfDay: ['20:00'],
            instructions: 'Take with HIV medications',
            disease: 'HIV/AIDS'
          },
          {
            name: 'Rifampicin',
            dosage: '150mg',
            schedule: 'Once daily',
            timeOfDay: ['08:00'],
            instructions: 'Take separately from HIV meds',
            disease: 'Tuberculosis'
          }
        ],
        allergies: [],
        assignedDoctors: [{
          doctorId: doctor._id,
          ngoName: doctor.ngoName || doctor.name,
          assignedAt: new Date(),
          isActive: true
        }],
        assignedDoctor: doctor._id,
        languagePreference: 'en',
        treatmentDuration: 365, // 1 year for HIV treatment
        treatmentStartDate: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // Started 3 months ago
        lifestyle: {
          diet: 'High protein, immune-boosting',
          exercise: 'Yoga and light cardio',
          smoking: false,
          alcohol: false
        }
      }
    ];

    const createdPatients = [];
    for (const patientData of patients) {
      const patient = new Patient(patientData);
      await patient.save();
      createdPatients.push(patient);
      
      // Add to doctor's patient list
      doctor.patients.push(patient._id);
    }
    
    await doctor.save();

    // Create sample daily reports
    const reports = [];
    const symptoms = ['better', 'same', 'worse'];
    
    for (let i = 0; i < 10; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      
      for (const patient of createdPatients) {
        const symptom = symptoms[Math.floor(Math.random() * symptoms.length)];
        const notes = getRandomNotes(symptom, patient.disease);
        
        const report = new DailyReport({
          patientId: patient._id,
          date: date,
          symptoms: symptom,
          notes,
          aiResponse: getAIResponse(symptom, patient.disease, patient.name),
          ngoAlerted: symptom === 'worse' || Math.random() < 0.1
        });
        
        await report.save();
        reports.push(report);
      }
    }

    // Create medication reminders for today
    for (const patient of createdPatients) {
      for (const medication of patient.medications) {
        for (const time of medication.timeOfDay) {
          const reminder = new Reminder({
            patientId: patient._id,
            medicationName: medication.name,
            dosage: medication.dosage,
            scheduledTime: time,
            reminderType: 'sms',
            status: 'pending'
          });
          await reminder.save();
        }
      }
    }

    // Create sample dose logs for the last 7 days
    const doseLogs = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      for (const patient of createdPatients) {
        for (const medication of patient.medications) {
          for (const time of medication.timeOfDay) {
            // Simulate realistic adherence patterns
            const adherenceChance = patient.adherenceRate / 100;
            const status = Math.random() < adherenceChance ? 'taken' : 
                         Math.random() < 0.7 ? 'missed' : 'late';
            
            const doseLog = new DoseLog({
              patientId: patient._id,
              medicationName: medication.name,
              dosage: medication.dosage,
              scheduledTime: time,
              scheduledDate: date,
              status,
              takenAt: status === 'taken' ? new Date(date.getTime() + 
                parseInt(time.split(':')[0]) * 60 * 60 * 1000 + 
                parseInt(time.split(':')[1]) * 60 * 1000 + 
                Math.random() * 30 * 60 * 1000) : undefined, // Add some random delay
              notes: status === 'missed' ? 'Forgot to take medication' : 
                     status === 'late' ? 'Took medication late' : ''
            });
            
            await doseLog.save();
            doseLogs.push(doseLog);
          }
        }
      }
    }
    console.log(`✅ Database seeded successfully:`);
    console.log(`   👨‍⚕️ Doctors: 1`);
    console.log(`   👥 Patients: ${createdPatients.length}`);
    console.log(`   📊 Reports: ${reports.length}`);
    console.log(`   ⏰ Reminders: ${createdPatients.reduce((sum, p) => sum + p.medications.reduce((medSum, med) => medSum + med.timeOfDay.length, 0), 0)}`);
    console.log(`   💊 Dose Logs: ${doseLogs.length}`);

  } catch (error) {
    console.error('❌ Error seeding database:', error);
  }
}

function getRandomNotes(symptom, disease) {
  const noteOptions = {
    better: {
      'Tuberculosis': [
        'Cough is much better today, feeling more energetic',
        'Appetite is returning, less fatigue',
        'Breathing feels easier, good day overall'
      ],
      'Diabetes Type 2': [
        'Blood sugar seems stable today, feeling good',
        'Energy levels are up, no dizziness',
        'Good day, following diet plan well'
      ],
      'Hypertension': [
        'No headaches today, feeling relaxed',
        'Blood pressure feels normal, good energy',
        'Feeling calm and well today'
      ],
      'HIV/AIDS': [
        'Feeling stronger today, good appetite',
        'Energy levels improving, no side effects',
        'Positive day, treatment going well'
      ]
    },
    same: {
      'Tuberculosis': [
        'Same as yesterday, continuing treatment',
        'No significant changes, stable condition',
        'Feeling okay, no new symptoms'
      ],
      'Diabetes Type 2': [
        'Blood sugar levels seem stable',
        'No major changes today',
        'Feeling the same as yesterday'
      ],
      'Hypertension': [
        'Blood pressure feels stable',
        'No changes from yesterday',
        'Feeling steady, no new symptoms'
      ],
      'HIV/AIDS': [
        'Stable condition, continuing treatment',
        'No changes in symptoms',
        'Feeling the same as yesterday'
      ]
    },
    worse: {
      'Tuberculosis': [
        'Cough is getting worse, more tired',
        'Feeling weak and feverish today',
        'Breathing is more difficult than usual'
      ],
      'Diabetes Type 2': [
        'Feeling dizzy and weak today',
        'Blood sugar feels off, very tired',
        'Nauseous and low energy'
      ],
      'Hypertension': [
        'Severe headache this morning',
        'Feeling pressure in head, dizzy',
        'Chest feels tight, concerning'
      ],
      'HIV/AIDS': [
        'Feeling very weak and tired',
        'Nausea and loss of appetite',
        'Concerning symptoms today'
      ]
    }
  };

  const diseaseNotes = noteOptions[symptom][disease] || noteOptions[symptom]['Tuberculosis'];
  return diseaseNotes[Math.floor(Math.random() * diseaseNotes.length)];
}

function getAIResponse(symptom, disease, patientName) {
  const responses = {
    better: {
      'Tuberculosis': `Great progress, ${patientName}! Your TB treatment is working effectively. Continue taking all medications as prescribed, even when feeling well. Complete the full course to prevent drug resistance.`,
      'Diabetes Type 2': `Excellent blood sugar control, ${patientName}! Keep following your meal plan and medication schedule. Regular monitoring and physical activity help maintain stable levels.`,
      'Hypertension': `Good blood pressure management, ${patientName}! Continue your medications daily, maintain low sodium intake, and keep up with stress management techniques.`,
      'HIV/AIDS': `Positive progress, ${patientName}! Your treatment is working well. Continue taking medications as prescribed and maintain healthy lifestyle habits.`
    },
    same: {
      'Tuberculosis': `Stable symptoms show your TB treatment is working, ${patientName}. Continue your medication routine and maintain good nutrition. Rest is important for recovery.`,
      'Diabetes Type 2': `Stable diabetes management is good, ${patientName}. Remember to take medications with meals as prescribed and maintain regular meal times.`,
      'Hypertension': `Stable blood pressure is the goal, ${patientName}. Keep taking medications at the same time daily and limit salt intake.`,
      'HIV/AIDS': `Stable condition shows your treatment is effective, ${patientName}. Continue your medication schedule and regular monitoring.`
    },
    worse: {
      'Tuberculosis': `I'm concerned about your worsening symptoms, ${patientName}. Please continue your TB medications - stopping early can cause drug resistance. Your health worker has been notified.`,
      'Diabetes Type 2': `Your worsening symptoms concern me, ${patientName}. Please check blood sugar if possible and avoid high-sugar foods. Take medications as scheduled. Your health worker has been alerted.`,
      'Hypertension': `These symptoms need attention, ${patientName}. Please take your BP medication as prescribed and avoid salt. If you have chest pain or severe headache, seek immediate medical attention.`,
      'HIV/AIDS': `I'm concerned about these symptoms, ${patientName}. Please continue your HIV medications as prescribed. Your health worker has been notified for follow-up.`
    }
  };

  return responses[symptom][disease] || `Thank you for the update, ${patientName}. Please continue following your treatment plan and contact your health worker if symptoms persist.`;
}

module.exports = { seedDatabase };