



const express = require('express');
const bcrypt = require('bcryptjs');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Reminder = require('../models/Reminder');
const PasswordGenerator = require('../utils/passwordGenerator');

const emailService = require('../services/emailService');
const reminderScheduler = require('../services/reminderScheduler');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

/* -------------------- GLOBAL SEARCH -------------------- */
// Search patients globally by name, phone, email, or globalPatientId
router.get('/search', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { query } = req.query;
    if (!query || query.length < 2) {
      return res.json([]); // Return empty array instead of error for short queries
    }

    const searchRegex = new RegExp(query, 'i');
    const patients = await Patient.find({
      $and: [
        {
          $or: [
            { name: searchRegex },
            { phone: searchRegex },
            { email: searchRegex },
            { globalPatientId: searchRegex }
          ]
        },
        { isActive: true }
      ]
    })
      .select('globalPatientId name email disease diseases age gender phone assignedDoctors assignedDoctor')
      .populate('assignedDoctors.doctorId', 'name ngoName')
      .limit(10);

    const enrichedPatients = patients.map(patient => {
      const isAssignedToCurrent =
        patient.assignedDoctors.some(
          assignment => assignment.doctorId._id.toString() === req.user.userId && assignment.isActive
        ) || (patient.assignedDoctor && patient.assignedDoctor.toString() === req.user.userId);

      return {
        ...patient.toObject(),
        isAssignedToCurrent,
        currentNGOs: patient.assignedDoctors
          .filter(assignment => assignment.isActive)
          .map(assignment => assignment.doctorId?.name || assignment.ngoName || 'Unknown NGO')
      };
    });

    res.json(enrichedPatients);
  } catch (error) {
    console.error('Error searching patients:', error);
    res.status(500).json({ message: 'Error searching patients' });
  }
});

/* -------------------- SEARCH BY EMAIL -------------------- */
router.get('/search-by-email', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { email } = req.query;
    if (!email) {
      return res.status(400).json({ message: 'Email parameter required' });
    }

    const patients = await Patient.find({
      email: { $regex: email, $options: 'i' },
      assignedDoctor: { $ne: req.user.userId },
      isActive: true
    }).select('name email disease age gender phone');

    res.json(patients);
  } catch (error) {
    console.error('Error searching patients by email:', error);
    res.status(500).json({ message: 'Error searching patients by email' });
  }
});

/* -------------------- TRANSFER PATIENT -------------------- */
router.post('/:id/transfer', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const patient = await Patient.findById(req.params.id);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const currentDoctor = await Doctor.findById(req.user.userId);
    const previousDoctor = await Doctor.findById(patient.assignedDoctor);

    if (previousDoctor) {
      previousDoctor.patients = previousDoctor.patients.filter(
        p => p.toString() !== patient._id.toString()
      );
      await previousDoctor.save();
    }

    patient.assignedDoctor = currentDoctor._id;
    await patient.save();

    currentDoctor.patients.push(patient._id);
    await currentDoctor.save();

    res.json({ message: 'Patient transferred successfully', patient });
  } catch (error) {
    console.error('Error transferring patient:', error);
    res.status(500).json({ message: 'Error transferring patient' });
  }
});

/* -------------------- LINK PATIENT -------------------- */
router.post('/:id/link', authenticateToken, async (req, res) => {
  try {
    console.log('Link patient request for ID:', req.params.id);
    console.log('Current doctor ID:', req.user.userId);
    
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Validate MongoDB ObjectId format
    if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ message: 'Invalid patient ID format' });
    }

    const patient = await Patient.findById(req.params.id);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const currentDoctor = await Doctor.findById(req.user.userId);
    if (!currentDoctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    // Ensure globalPatientId exists before saving
    if (!patient.globalPatientId) {
      const timestamp = Date.now().toString(36);
      const random = Math.random().toString(36).substr(2, 5);
      patient.globalPatientId = `PAT-${timestamp}-${random}`.toUpperCase();
    }

    // Check if patient is already assigned to this doctor
    const existingAssignment = patient.assignedDoctors.find(
      assignment => assignment.doctorId.toString() === req.user.userId && assignment.isActive
    );

    if (existingAssignment) {
      return res.status(400).json({ message: 'Patient is already assigned to your NGO' });
    }

    // Add new assignment to patient's assignedDoctors array
    patient.assignedDoctors.push({
      doctorId: currentDoctor._id,
      ngoName: currentDoctor.ngoName || currentDoctor.name,
      assignedAt: new Date(),
      isActive: true
    });

    // Set as primary doctor if no primary doctor exists
    if (!patient.assignedDoctor) {
      patient.assignedDoctor = currentDoctor._id;
    }

    await patient.save();

    // Add patient to current doctor's patients array if not already there
    if (!currentDoctor.patients.includes(patient._id)) {
      currentDoctor.patients.push(patient._id);
      await currentDoctor.save();
    }

    console.log('Patient linked successfully:', patient._id);
    
    // Return the updated patient with populated data
    const updatedPatient = await Patient.findById(patient._id)
      .populate('assignedDoctors.doctorId', 'name ngoName');
    
    res.json({ 
      message: 'Patient linked successfully', 
      patient: updatedPatient 
    });
  } catch (error) {
    console.error('Error linking patient:', error);
    res.status(500).json({ message: 'Error linking patient' });
  }
});

/* -------------------- GET ALL PATIENTS -------------------- */
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (req.user.role === 'ngo') {
      const doctor = await Doctor.findById(req.user.userId).populate('patients');
      res.json(doctor?.patients || []);
    } else {
      const patient = await Patient.findById(req.user.userId)
        .populate('assignedDoctor', 'name email phone ngoName specialization')
        .populate('assignedDoctors.doctorId', 'name email phone ngoName specialization');
      if (patient) {
        res.json(patient);
      } else {
        res.status(404).json({ message: 'Patient profile not found' });
      }
    }
  } catch (error) {
    console.error('Error fetching patients:', error);
    res.status(500).json({ message: 'Error fetching patients' });
  }
});

/* -------------------- ADD NEW PATIENT -------------------- */
router.post('/', authenticateToken, async (req, res) => {
  try {
    console.log('Add patient request received:', req.body);

    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { 
      name, email, age, gender, phone, 
      diseases = [], medications = [], allergies = [], 
      password, address = '', emergencyContact = {}, lifestyle = {}
    } = req.body;
    
    if (!name || !email || !age || !gender || !phone) {
      return res.status(400).json({ message: 'Missing required patient information (name, email, age, gender, phone)' });
    }

    if (!diseases || diseases.length === 0) {
      return res.status(400).json({ message: 'At least one disease must be specified' });
    }

    const existingPatient = await Patient.findOne({ email });
    if (existingPatient) {
      return res.status(400).json({ message: 'A patient with this email already exists' });
    }

    const doctor = await Doctor.findById(req.user.userId);
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    // Generate secure password if not provided
    const patientPassword = password || PasswordGenerator.generateSecurePassword(8);
    const hashedPassword = await bcrypt.hash(patientPassword, 10);

    // Generate global patient ID
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    const globalPatientId = `PAT-${timestamp}-${random}`.toUpperCase();

    console.log('Generated globalPatientId:', globalPatientId);
    console.log('Generated password:', patientPassword);

    const newPatient = new Patient({
      globalPatientId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      age: parseInt(age),
      gender,
      phone: phone.trim(),
      address,
      emergencyContact,
      lifestyle,
      diseases,
      disease: diseases[0] || '',
      medications: medications.filter(med => med.name && med.dosage),
      allergies,
      password: hashedPassword,
      assignedDoctor: doctor._id,
      assignedDoctors: [
        {
          doctorId: doctor._id,
          ngoName: doctor.ngoName || doctor.name,
          assignedAt: new Date(),
          isActive: true
        }
      ],
      isActive: true
    });

    await newPatient.save();
    doctor.patients.push(newPatient._id);
    await doctor.save();

    // Send welcome email
    try {
      await emailService.sendPatientCredentials(
        newPatient.email,
        newPatient.name,
        patientPassword,
        doctor.name
      );
    } catch (emailError) {
      console.error('❌ Failed to send welcome email:', emailError);
    }

    // Create medication reminders
    if (newPatient.medications.length > 0) {
      for (const medication of newPatient.medications) {
        if (Array.isArray(medication.timeOfDay)) {
          for (const time of medication.timeOfDay) {
            if (time && time.trim()) {
              try {
                await reminderScheduler.createCustomReminder(
                  newPatient._id,
                  medication.name,
                  medication.dosage,
                  time
                );
              } catch (reminderError) {
                console.error('Error creating reminder:', reminderError);
              }
            }
          }
        }
      }
    }

    console.log('Patient creation completed successfully');
    res.json(newPatient);

  } catch (error) {
    console.error('Error adding patient:', error);
    res.status(500).json({ 
      message: 'Error adding patient',
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});



/* -------------------- CHECK DUPLICATE PATIENT -------------------- */
router.post('/check-duplicate', authenticateToken, async (req, res) => {
  try {
    const { email, phone } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const existingPatient = await Patient.findOne({
      $or: [
        { email: email },
        ...(phone ? [{ phone: phone }] : [])
      ],
      isActive: true
    }).populate('assignedDoctors.doctorId', 'name ngoName');

    if (existingPatient) {
      const isAssignedToCurrent = existingPatient.assignedDoctors.some(
        assignment => assignment.doctorId._id.toString() === req.user.userId && assignment.isActive
      );

      return res.json({
        exists: true,
        patient: {
          ...existingPatient.toObject(),
          isAssignedToCurrent,
          currentNGOs: existingPatient.assignedDoctors
            .filter(assignment => assignment.isActive)
            .map(assignment => assignment.doctorId.name || assignment.ngoName)
        }
      });
    } else {
      return res.json({ exists: false });
    }
  } catch (error) {
    console.error('Error checking for duplicate patient:', error);
    res.status(500).json({ message: 'Error checking patient records' });
  }
});

/* -------------------- UPDATE PATIENT -------------------- */
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    console.log('Update patient request for ID:', req.params.id);
    console.log('Update data received:', JSON.stringify(req.body, null, 2));
    
    // Validate MongoDB ObjectId format
    if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ message: 'Invalid patient ID format' });
    }
    
    // Check if patient exists and user has permission
    const existingPatient = await Patient.findById(req.params.id);
    if (!existingPatient) {
      console.log('Patient not found with ID:', req.params.id);
      return res.status(404).json({ message: 'Patient not found' });
    }

    if (req.user.role === 'patient' && req.params.id !== req.user.userId.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // FIXED: Properly handle the update with better error handling
    let updatedPatient;
    try {
      updatedPatient = await Patient.updateFromForm(req.params.id, req.body);
    } catch (updateError) {
      console.error('Error in updateFromForm:', updateError);
      return res.status(400).json({ 
        message: 'Error updating patient data',
        error: updateError.message,
        details: process.env.NODE_ENV === 'development' ? updateError.stack : undefined
      });
    }
    
    console.log('Patient updated successfully:', updatedPatient._id);

    // Update medication reminders if medications were changed
    if (req.body.medications && Array.isArray(req.body.medications)) {
      const Reminder = require('../models/Reminder');
      const reminderScheduler = require('../services/reminderScheduler');
      
      try {
        // Remove old reminders for this patient
        await Reminder.deleteMany({ patientId: updatedPatient._id });

        // Create new reminders based on updated medications
        for (const medication of updatedPatient.medications) {
          if (medication.timeOfDay && Array.isArray(medication.timeOfDay)) {
            for (const time of medication.timeOfDay) {
              if (time && time.trim()) {
                try {
                  await reminderScheduler.createCustomReminder(
                    updatedPatient._id,
                    medication.name,
                    medication.dosage,
                    time
                  );
                } catch (reminderError) {
                  console.error('Error creating reminder:', reminderError);
                }
              }
            }
          }
        }
      } catch (reminderError) {
        console.error('Error updating reminders:', reminderError);
        // Don't fail the entire update if reminders fail
      }
    }

    res.json(updatedPatient);
  } catch (error) {
    console.error('Error updating patient:', error);
    res.status(500).json({ 
      message: 'Error updating patient',
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/* -------------------- UNLINK PATIENT -------------------- */
router.post('/:id/unlink', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const patient = await Patient.findById(req.params.id);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    patient.assignedDoctors = patient.assignedDoctors.map(assignment =>
      assignment.doctorId.toString() === req.user.userId
        ? { ...assignment, isActive: false }
        : assignment
    );

    if (patient.assignedDoctor && patient.assignedDoctor.toString() === req.user.userId) {
      const activeAssignment = patient.assignedDoctors.find(assignment => assignment.isActive);
      patient.assignedDoctor = activeAssignment ? activeAssignment.doctorId : null;
    }

    await patient.save();

    await Doctor.findByIdAndUpdate(req.user.userId, {
      $pull: { patients: patient._id }
    });

    res.json({ message: 'Patient unlinked successfully' });
  } catch (error) {
    console.error('Error unlinking patient:', error);
    res.status(500).json({ message: 'Error unlinking patient' });
  }
});

/* -------------------- DELETE PATIENT -------------------- */
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    console.log('Delete patient request for ID:', req.params.id);
    
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Validate MongoDB ObjectId format
    if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ message: 'Invalid patient ID format' });
    }

    const patient = await Patient.findById(req.params.id);
    if (!patient) {
      console.log('Patient not found with ID:', req.params.id);
      return res.status(404).json({ message: 'Patient not found' });
    }

    // Check if patient is assigned to current doctor
    const isAssignedToCurrent = patient.assignedDoctor && 
      patient.assignedDoctor.toString() === req.user.userId;
    
    if (!isAssignedToCurrent) {
      return res.status(403).json({ message: 'Patient not assigned to your NGO' });
    }

    const Doctor = require('../models/Doctor');
    const Reminder = require('../models/Reminder');
    
    // Remove patient from current doctor's list
    await Doctor.findByIdAndUpdate(req.user.userId, {
      $pull: { patients: patient._id }
    });

    // Soft delete the patient
    patient.isActive = false;
    patient.updatedAt = new Date();
    await patient.save();

    // Deactivate associated reminders
    await Reminder.updateMany(
      { patientId: patient._id },
      { isActive: false }
    );

    console.log('Patient deleted successfully:', patient._id);
    res.json({ message: 'Patient deleted successfully' });
  } catch (error) {
    console.error('Error deleting patient:', error);
    res.status(500).json({ 
      message: 'Error deleting patient',
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/* -------------------- GET PATIENT DETAILS -------------------- */
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const patient = await Patient.findById(req.params.id);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    res.json(patient);
  } catch (error) {
    console.error('Error fetching patient details:', error);
    res.status(500).json({ message: 'Error fetching patient details' });
  }
});

module.exports = router;