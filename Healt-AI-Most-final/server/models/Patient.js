const mongoose = require('mongoose');

const medicationSchema = new mongoose.Schema({
  name: { type: String, required: true },
  dosage: { type: String, required: true },
  schedule: { type: String, required: true },
  timeOfDay: [{ type: String, required: true }],
  instructions: { type: String, default: '' },
  disease: { type: String, default: '' } // Link medication to specific disease
});

const ngoAssignmentSchema = new mongoose.Schema({
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  ngoName: { type: String, default: '' },
  assignedAt: { type: Date, default: Date.now },
  isActive: { type: Boolean, default: true }
});

const patientSchema = new mongoose.Schema({
  // Global unique identifier
  globalPatientId: { type: String, unique: true, required: true },
  
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  age: { type: Number, required: true },
  gender: { type: String, required: true, enum: ['male', 'female', 'other'] },
  phone: { type: String, required: true },
  
  // Address information
  address: { type: String, default: '' },
  
  // Support for multiple diseases
  diseases: [{ type: String }], // Array of diseases
  disease: { type: String, required: true }, // Primary disease (for backward compatibility)
  
  medications: [medicationSchema],
  allergies: [{ type: String }],
  lifestyle: {
    diet: { type: String, default: '' },
    exercise: { type: String, default: '' },
    smoking: { type: Boolean, default: false },
    alcohol: { type: Boolean, default: false }
  },
  
  // Support for multiple NGO assignments
  assignedDoctors: [ngoAssignmentSchema],
  assignedDoctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' }, // Keep for backward compatibility
  
  languagePreference: { type: String, default: 'en', enum: ['en', 'es', 'fr', 'sw'] },
  adherenceRate: { type: Number, default: 85 },
  isActive: { type: Boolean, default: true },
  lastLogin: { type: Date },
  
  // Additional medical information
  emergencyContact: {
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    relationship: { type: String, default: '' }
  },
  
  // Treatment history - FIXED: Changed treatmentDuration to Number type
  treatmentStartDate: { type: Date, default: Date.now },
  treatmentDuration: { type: Number, default: null }, // Duration in days (FIXED: was String, now Number)
  treatmentEndDate: { type: Date }, // Calculated end date
  treatmentCompleted: { type: Boolean, default: false },
  
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Generate global patient ID before saving
patientSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  
  // Generate global patient ID if not exists
  if (!this.globalPatientId) {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    this.globalPatientId = `PAT-${timestamp}-${random}`.toUpperCase();
  }
  
  // Ensure diseases array includes the primary disease
  if (this.disease && (!this.diseases || !this.diseases.includes(this.disease))) {
    this.diseases = this.diseases || [];
    this.diseases.push(this.disease);
  }
  
  // Calculate treatment end date if duration is provided
  if (this.treatmentDuration && this.treatmentStartDate) {
    this.treatmentEndDate = new Date(
      this.treatmentStartDate.getTime() + this.treatmentDuration * 24 * 60 * 60 * 1000
    );
    
    // Check if treatment is completed
    this.treatmentCompleted = new Date() > this.treatmentEndDate;
  }
  
  next();
});

// Add indexes for global search
patientSchema.index({ globalPatientId: 1 });
patientSchema.index({ name: 'text', phone: 'text' });
patientSchema.index({ 'assignedDoctors.doctorId': 1 });

// Static method to update patient with form data - FIXED
patientSchema.statics.updateFromForm = async function(patientId, formData) {
  try {
    console.log('updateFromForm called with:', { patientId, formData });
    
    // Validate required fields
    const { name, email, age, gender, phone } = formData;
    if (!name || !email || !age || !gender || !phone) {
      throw new Error('Missing required fields: name, email, age, gender, phone');
    }

    // Prepare the update object
    const updateData = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      age: parseInt(age),
      gender,
      phone: phone.trim(),
      updatedAt: new Date()
    };

    // Handle optional fields
    if (formData.address !== undefined) {
      updateData.address = formData.address.trim();
    }

    if (formData.emergencyContact) {
      updateData.emergencyContact = {
        name: formData.emergencyContact.name?.trim() || '',
        phone: formData.emergencyContact.phone?.trim() || '',
        relationship: formData.emergencyContact.relationship?.trim() || ''
      };
    }

    if (formData.lifestyle) {
      updateData.lifestyle = {
        diet: formData.lifestyle.diet?.trim() || '',
        exercise: formData.lifestyle.exercise?.trim() || '',
        smoking: Boolean(formData.lifestyle.smoking),
        alcohol: Boolean(formData.lifestyle.alcohol)
      };
    }

    // Handle allergies array
    if (Array.isArray(formData.allergies)) {
      updateData.allergies = formData.allergies
        .filter(allergy => allergy && allergy.trim())
        .map(allergy => allergy.trim());
    }

    // Handle diseases array
    if (Array.isArray(formData.diseases)) {
      updateData.diseases = formData.diseases
        .filter(disease => disease && disease.trim())
        .map(disease => disease.trim());
      
      // Set primary disease (first in array or existing)
      updateData.disease = formData.diseases[0]?.trim() || formData.disease;
    } else if (formData.disease) {
      updateData.disease = formData.disease.trim();
      updateData.diseases = [formData.disease.trim()];
    }

    // Handle medications array
    if (Array.isArray(formData.medications)) {
      updateData.medications = formData.medications
        .filter(med => med.name && med.name.trim() && med.dosage && med.dosage.trim())
        .map(med => ({
          name: med.name.trim(),
          dosage: med.dosage.trim(),
          schedule: med.schedule?.trim() || '',
          timeOfDay: Array.isArray(med.timeOfDay) 
            ? med.timeOfDay.filter(time => time && time.trim()).map(time => time.trim())
            : [],
          instructions: med.instructions?.trim() || '',
          disease: med.disease?.trim() || updateData.disease || ''
        }));
    }

    // Handle language preference
    if (formData.languagePreference) {
      updateData.languagePreference = formData.languagePreference;
    }

    // FIXED: Handle treatment information properly
    if (formData.treatmentStartDate) {
      updateData.treatmentStartDate = new Date(formData.treatmentStartDate);
    }

    if (formData.treatmentDuration !== undefined && formData.treatmentDuration !== null) {
      // Convert to number and validate
      const duration = parseInt(formData.treatmentDuration);
      if (!isNaN(duration) && duration > 0) {
        updateData.treatmentDuration = duration;
        
        // Calculate end date if start date exists
        const startDate = updateData.treatmentStartDate || new Date();
        updateData.treatmentEndDate = new Date(
          startDate.getTime() + duration * 24 * 60 * 60 * 1000
        );
        
        // Check if treatment is completed
        updateData.treatmentCompleted = new Date() > updateData.treatmentEndDate;
      } else if (formData.treatmentDuration === '' || formData.treatmentDuration === '0') {
        // Allow clearing the treatment duration
        updateData.treatmentDuration = null;
        updateData.treatmentEndDate = null;
        updateData.treatmentCompleted = false;
      }
    }

    console.log('Final update data:', updateData);

    // Perform the update
    const updatedPatient = await this.findByIdAndUpdate(
      patientId,
      { $set: updateData },
      { 
        new: true, 
        runValidators: true,
        context: 'query'
      }
    );

    if (!updatedPatient) {
      throw new Error('Patient not found');
    }

    console.log('Patient updated successfully:', updatedPatient._id);
    return updatedPatient;

  } catch (error) {
    console.error('Error in updateFromForm:', error);
    throw error;
  }
};

// Instance method to safely update patient data - FIXED
patientSchema.methods.updateFromFormData = function(formData) {
  // Validate and update basic information
  if (formData.name) this.name = formData.name.trim();
  if (formData.email) this.email = formData.email.trim().toLowerCase();
  if (formData.age) this.age = parseInt(formData.age);
  if (formData.gender) this.gender = formData.gender;
  if (formData.phone) this.phone = formData.phone.trim();
  if (formData.address !== undefined) this.address = formData.address.trim();

  // Update emergency contact
  if (formData.emergencyContact) {
    this.emergencyContact = {
      name: formData.emergencyContact.name?.trim() || '',
      phone: formData.emergencyContact.phone?.trim() || '',
      relationship: formData.emergencyContact.relationship?.trim() || ''
    };
  }

  // Update lifestyle
  if (formData.lifestyle) {
    this.lifestyle = {
      diet: formData.lifestyle.diet?.trim() || '',
      exercise: formData.lifestyle.exercise?.trim() || '',
      smoking: Boolean(formData.lifestyle.smoking),
      alcohol: Boolean(formData.lifestyle.alcohol)
    };
  }

  // Update allergies
  if (Array.isArray(formData.allergies)) {
    this.allergies = formData.allergies
      .filter(allergy => allergy && allergy.trim())
      .map(allergy => allergy.trim());
  }

  // Update diseases
  if (Array.isArray(formData.diseases)) {
    this.diseases = formData.diseases
      .filter(disease => disease && disease.trim())
      .map(disease => disease.trim());
    
    // Update primary disease
    if (this.diseases.length > 0) {
      this.disease = this.diseases[0];
    }
  }

  // Update medications
  if (Array.isArray(formData.medications)) {
    this.medications = formData.medications
      .filter(med => med.name && med.name.trim() && med.dosage && med.dosage.trim())
      .map(med => ({
        name: med.name.trim(),
        dosage: med.dosage.trim(),
        schedule: med.schedule?.trim() || '',
        timeOfDay: Array.isArray(med.timeOfDay) 
          ? med.timeOfDay.filter(time => time && time.trim()).map(time => time.trim())
          : [],
        instructions: med.instructions?.trim() || '',
        disease: med.disease?.trim() || this.disease || ''
      }));
  }

  // Update language preference
  if (formData.languagePreference) {
    this.languagePreference = formData.languagePreference;
  }

  // FIXED: Handle treatment information properly
  if (formData.treatmentStartDate) {
    this.treatmentStartDate = new Date(formData.treatmentStartDate);
  }

  if (formData.treatmentDuration !== undefined && formData.treatmentDuration !== null) {
    // Convert to number and validate
    const duration = parseInt(formData.treatmentDuration);
    if (!isNaN(duration) && duration > 0) {
      this.treatmentDuration = duration;
      
      // Calculate end date
      const startDate = this.treatmentStartDate || new Date();
      this.treatmentEndDate = new Date(
        startDate.getTime() + duration * 24 * 60 * 60 * 1000
      );
      
      // Check if treatment is completed
      this.treatmentCompleted = new Date() > this.treatmentEndDate;
    } else if (formData.treatmentDuration === '' || formData.treatmentDuration === '0') {
      // Allow clearing the treatment duration
      this.treatmentDuration = null;
      this.treatmentEndDate = null;
      this.treatmentCompleted = false;
    }
  }

  this.updatedAt = new Date();
  return this;
};

module.exports = mongoose.model('Patient', patientSchema);