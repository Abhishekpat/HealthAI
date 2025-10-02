const bcrypt = require('bcryptjs');

// Initialize demo users and data
async function initializeDemoData() {
  const hashedPassword = await bcrypt.hash('password123', 10);

  // Demo users
  global.users = [
    {
      id: 'patient1',
      name: 'John Doe',
      email: 'patient@demo.com',
      password: hashedPassword,
      role: 'patient',
      age: 35,
      gender: 'male',
      phone: '+1234567890',
      createdAt: new Date()
    },
    {
      id: 'ngo1',
      name: 'Dr. Sarah Wilson',
      email: 'ngo@demo.com',
      password: hashedPassword,
      role: 'ngo',
      ngoId: 'ngo_001',
      ngoName: 'Global Health Initiative',
      createdAt: new Date()
    }
  ];

  // Demo patients
  global.patients = [
    {
      id: 'patient1',
      name: 'John Doe',
      age: 35,
      gender: 'male',
      disease: 'Tuberculosis',
      medications: [
        {
          name: 'Rifampicin',
          dosage: '150mg',
          schedule: 'Once daily',
          timeOfDay: ['20:00']
        },
        {
          name: 'Isoniazid',
          dosage: '100mg',
          schedule: 'Once daily',
          timeOfDay: ['20:00']
        }
      ],
      allergies: ['Penicillin'],
      lifestyle: {
        diet: 'Regular',
        exercise: 'Light walking',
        smoking: false,
        alcohol: false
      },
      adherenceRate: 92,
      createdAt: new Date()
    },
    {
      id: 'patient2',
      name: 'Maria Garcia',
      age: 45,
      gender: 'female',
      disease: 'Diabetes',
      medications: [
        {
          name: 'Metformin',
          dosage: '500mg',
          schedule: 'Twice daily',
          timeOfDay: ['08:00', '20:00']
        }
      ],
      allergies: [],
      lifestyle: {
        diet: 'Diabetic diet',
        exercise: 'Daily walks',
        smoking: false,
        alcohol: false
      },
      adherenceRate: 88,
      createdAt: new Date()
    },
    {
      id: 'patient3',
      name: 'James Wilson',
      age: 60,
      gender: 'male',
      disease: 'Hypertension',
      medications: [
        {
          name: 'Lisinopril',
          dosage: '10mg',
          schedule: 'Once daily',
          timeOfDay: ['08:00']
        }
      ],
      allergies: ['Sulfa drugs'],
      lifestyle: {
        diet: 'Low sodium',
        exercise: 'Swimming',
        smoking: false,
        alcohol: false
      },
      adherenceRate: 95,
      createdAt: new Date()
    }
  ];

  // Demo daily reports
  const reports = [];
  const patients = ['patient1', 'patient2', 'patient3'];
  const symptoms = ['better', 'same', 'worse'];
  
  // Generate reports for last 10 days
  for (let i = 0; i < 10; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    
    patients.forEach(patientId => {
      const symptom = symptoms[Math.floor(Math.random() * symptoms.length)];
      const notes = getRandomNotes(symptom);
      
      reports.push({
        id: `${patientId}-${date.toISOString().split('T')[0]}`,
        patientId,
        date: date.toISOString(),
        symptoms: symptom,
        notes,
        aiResponse: getAIResponse(symptom, patientId),
        ngoAlerted: symptom === 'worse' || Math.random() < 0.1,
        createdAt: date
      });
    });
  }

  global.dailyReports = reports;
}

function getRandomNotes(symptom) {
  const noteOptions = {
    better: [
      'Feeling much better today, energy levels are up',
      'Symptoms improving, appetite is back',
      'Good day, feeling positive about treatment'
    ],
    same: [
      'No significant changes today',
      'Feeling stable, continuing with routine',
      'Same as yesterday, no new symptoms'
    ],
    worse: [
      'Feeling more tired than usual',
      'Some discomfort today, but manageable',
      'Mild symptoms persisting'
    ]
  };

  const options = noteOptions[symptom] || noteOptions.same;
  return options[Math.floor(Math.random() * options.length)];
}

function getAIResponse(symptom, patientId) {
  const patient = global.patients.find(p => p.id === patientId);
  if (!patient) return 'Thank you for the update. Please continue your treatment as prescribed.';

  const responses = {
    better: `Great progress with your ${patient.disease} treatment! Keep following your medication schedule.`,
    same: `Stable symptoms show your ${patient.disease} treatment is working. Continue your current routine.`,
    worse: `I understand you're not feeling well. Please continue your ${patient.disease} medications as prescribed and contact your health worker if symptoms persist.`
  };

  return responses[symptom] || responses.same;
}

// Initialize the demo data
initializeDemoData().catch(console.error);