import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Save, User, Phone, Calendar, Heart, Pill, Mail, MapPin } from 'lucide-react';
import { usePatients } from '../../contexts/PatientContext';
import Button from '../common/Button';
import Input from '../common/Input';

interface PatientEditModalProps {
  patient: any;
  onClose: () => void;
  onSave: (patientId: string, updates: any) => void;
}

interface Disease {
  name: string;
  medications: Array<{
    name: string;
    dosage: string;
    schedule: string;
    timeOfDay: string[];
    instructions: string;
  }>;
}

export default function PatientEditModal({ patient, onClose, onSave }: PatientEditModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    age: '',
    gender: '',
    phone: '',
    allergies: [''],
    address: '',
    treatmentDuration: '',
    treatmentStartDate: '',
    emergencyContact: {
      name: '',
      phone: '',
      relationship: ''
    },
    lifestyle: {
      diet: '',
      exercise: '',
      smoking: false,
      alcohol: false
    },
    diseases: [] as Disease[]
  });

  useEffect(() => {
    if (patient) {
      // Group medications by disease
      const diseaseGroups: { [key: string]: any[] } = {};
      
      patient.medications?.forEach((med: any) => {
        const disease = med.disease || patient.disease || 'Unknown';
        if (!diseaseGroups[disease]) {
          diseaseGroups[disease] = [];
        }
        diseaseGroups[disease].push(med);
      });

      const diseases = Object.entries(diseaseGroups).map(([diseaseName, medications]) => ({
        name: diseaseName,
        medications: medications.map(med => ({
          name: med.name || '',
          dosage: med.dosage || '',
          schedule: med.schedule || '',
          timeOfDay: med.timeOfDay || [''],
          instructions: med.instructions || ''
        }))
      }));

      setFormData({
        name: patient.name || '',
        email: patient.email || '',
        age: patient.age?.toString() || '',
        gender: patient.gender || '',
        phone: patient.phone || '',
        allergies: patient.allergies?.length > 0 ? patient.allergies : [''],
        address: patient.address || '',
        treatmentDuration: patient.treatmentDuration?.toString() || '',
        treatmentStartDate: patient.treatmentStartDate ? 
          new Date(patient.treatmentStartDate).toISOString().split('T')[0] : '',
        emergencyContact: {
          name: patient.emergencyContact?.name || '',
          phone: patient.emergencyContact?.phone || '',
          relationship: patient.emergencyContact?.relationship || ''
        },
        lifestyle: {
          diet: patient.lifestyle?.diet || '',
          exercise: patient.lifestyle?.exercise || '',
          smoking: patient.lifestyle?.smoking || false,
          alcohol: patient.lifestyle?.alcohol || false
        },
        diseases: diseases.length > 0 ? diseases : [{
          name: patient.disease || '',
          medications: [{
            name: '',
            dosage: '',
            schedule: '',
            timeOfDay: [''],
            instructions: ''
          }]
        }]
      });
    }
  }, [patient]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      console.log('Form submission data:', formData);
      
      // Validate required fields
      if (!formData.name || !formData.email || !formData.age || !formData.gender || !formData.phone) {
        throw new Error('Please fill in all required fields');
      }

      // Validate diseases
      if (!formData.diseases || formData.diseases.length === 0 || !formData.diseases[0].name) {
        throw new Error('Please select at least one disease');
      }

      // Flatten medications from all diseases
      const allMedications = formData.diseases.flatMap(disease => 
        disease.medications.map(med => ({
          ...med,
          disease: disease.name,
          timeOfDay: (med.timeOfDay || []).filter(t => t && t.trim())
        }))
      ).filter(med => med.name && med.dosage); // Only include medications with name and dosage

      // FIXED: Properly handle treatment duration conversion
      const treatmentDuration = formData.treatmentDuration ? parseInt(formData.treatmentDuration) : null;
      const treatmentStartDate = formData.treatmentStartDate ? new Date(formData.treatmentStartDate) : null;
      
      console.log('Treatment duration processing:', {
        original: formData.treatmentDuration,
        parsed: treatmentDuration,
        startDate: treatmentStartDate
      });
      const updates = {
        name: formData.name,
        email: formData.email,
        age: parseInt(formData.age),
        gender: formData.gender,
        phone: formData.phone,
        address: formData.address,
        emergencyContact: formData.emergencyContact,
        lifestyle: formData.lifestyle,
        allergies: formData.allergies.filter(a => a.trim()),
        diseases: formData.diseases.map(d => d.name),
        medications: allMedications,
        treatmentDuration: treatmentDuration,
        treatmentStartDate: treatmentStartDate,
        disease: formData.diseases[0]?.name || patient.disease // Keep primary disease for compatibility
      };

      console.log('Submitting updates:', updates);

      // Use the correct patient ID
      const patientId = patient._id || patient.id;
      await onSave(patientId, updates);
    } catch (error) {
      console.error('Error updating patient:', error);
      setError(error instanceof Error ? error.message : 'Failed to update patient');
    } finally {
      setLoading(false);
    }
  };

  const addDisease = () => {
    setFormData(prev => ({
      ...prev,
      diseases: [...prev.diseases, {
        name: '',
        medications: [{
          name: '',
          dosage: '',
          schedule: '',
          timeOfDay: [''],
          instructions: ''
        }]
      }]
    }));
  };

  const removeDisease = (index: number) => {
    setFormData(prev => ({
      ...prev,
      diseases: prev.diseases.filter((_, i) => i !== index)
    }));
  };

  const updateDisease = (diseaseIndex: number, field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      diseases: prev.diseases.map((disease, i) => 
        i === diseaseIndex ? { ...disease, [field]: value } : disease
      )
    }));
  };

  const addMedication = (diseaseIndex: number) => {
    const diseases = [...formData.diseases];
    diseases[diseaseIndex].medications.push({
      name: '',
      dosage: '',
      schedule: '',
      timeOfDay: [''],
      instructions: ''
    });
    setFormData(prev => ({ ...prev, diseases }));
  };

  const removeMedication = (diseaseIndex: number, medIndex: number) => {
    const diseases = [...formData.diseases];
    diseases[diseaseIndex].medications = diseases[diseaseIndex].medications.filter((_, i) => i !== medIndex);
    setFormData(prev => ({ ...prev, diseases }));
  };

  const updateMedication = (diseaseIndex: number, medIndex: number, field: string, value: any) => {
    const diseases = [...formData.diseases];
    diseases[diseaseIndex].medications[medIndex] = {
      ...diseases[diseaseIndex].medications[medIndex],
      [field]: value
    };
    setFormData(prev => ({ ...prev, diseases }));
  };

  const addTimeSlot = (diseaseIndex: number, medIndex: number) => {
    const diseases = [...formData.diseases];
    diseases[diseaseIndex].medications[medIndex].timeOfDay.push('');
    setFormData(prev => ({ ...prev, diseases }));
  };

  const removeTimeSlot = (diseaseIndex: number, medIndex: number, timeIndex: number) => {
    const diseases = [...formData.diseases];
    diseases[diseaseIndex].medications[medIndex].timeOfDay = 
      diseases[diseaseIndex].medications[medIndex].timeOfDay.filter((_, i) => i !== timeIndex);
    setFormData(prev => ({ ...prev, diseases }));
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white">
          <h2 className="text-xl font-semibold text-gray-900">Edit Patient: {patient?.name}</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-8">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}

          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900 flex items-center">
              <User className="h-5 w-5 mr-2 text-blue-600" />
              Basic Information
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                icon={User}
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                placeholder="Enter patient's full name"
              />

              <Input
                label="Email Address"
                type="email"
                icon={Mail}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
                placeholder="patient@example.com"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                label="Age"
                type="number"
                icon={Calendar}
                value={formData.age}
                onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                required
                placeholder="Age"
              />
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Gender</label>
                <select
                  value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Select Gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <Input
                label="Phone Number"
                type="tel"
                icon={Phone}
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                required
                placeholder="+1234567890"
              />
            </div>

            <Input
              label="Address"
              icon={MapPin}
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="Enter patient's address"
            />
          </div>

          {/* Emergency Contact */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Emergency Contact</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                label="Contact Name"
                value={formData.emergencyContact.name}
                onChange={(e) => setFormData({
                  ...formData,
                  emergencyContact: { ...formData.emergencyContact, name: e.target.value }
                })}
                placeholder="Emergency contact name"
              />
              <Input
                label="Contact Phone"
                type="tel"
                value={formData.emergencyContact.phone}
                onChange={(e) => setFormData({
                  ...formData,
                  emergencyContact: { ...formData.emergencyContact, phone: e.target.value }
                })}
                placeholder="+1234567890"
              />
              <Input
                label="Relationship"
                value={formData.emergencyContact.relationship}
                onChange={(e) => setFormData({
                  ...formData,
                  emergencyContact: { ...formData.emergencyContact, relationship: e.target.value }
                })}
                placeholder="e.g., Spouse, Parent, Sibling"
              />
            </div>
          </div>

          {/* Treatment Duration */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900 flex items-center">
              <Calendar className="h-5 w-5 mr-2 text-green-600" />
              Treatment Duration
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Treatment Start Date</label>
                <input
                  type="date"
                  value={formData.treatmentStartDate}
                  onChange={(e) => setFormData({ ...formData, treatmentStartDate: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Treatment Duration (Days)</label>
                <input
                  type="number"
                  min="1"
                  max="3650"
                  value={formData.treatmentDuration}
                  onChange={(e) => setFormData({ ...formData, treatmentDuration: e.target.value })}
                  placeholder="e.g., 180 for 6 months"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            {formData.treatmentDuration && formData.treatmentStartDate && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                <p className="text-sm text-green-800">
                  <strong>Treatment End Date:</strong> {
                    new Date(
                      new Date(formData.treatmentStartDate).getTime() + 
                      parseInt(formData.treatmentDuration) * 24 * 60 * 60 * 1000
                    ).toLocaleDateString()
                  }
                </p>
                <p className="text-xs text-green-700 mt-1">
                  Reminders will automatically stop after this date.
                </p>
              </div>
            )}
          </div>

          {/* Diseases and Medications */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900 flex items-center">
                <Heart className="h-5 w-5 mr-2 text-red-600" />
                Diseases & Medications
              </h3>
              <Button type="button" onClick={addDisease} size="sm" variant="secondary">
                <Plus className="h-4 w-4 mr-2" />
                Add Disease
              </Button>
            </div>

            {formData.diseases.map((disease, diseaseIndex) => (
              <div key={diseaseIndex} className="border-2 border-gray-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-gray-900">Disease {diseaseIndex + 1}</h4>
                  {formData.diseases.length > 1 && (
                    <Button
                      type="button"
                      onClick={() => removeDisease(diseaseIndex)}
                      size="sm"
                      variant="danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Disease/Condition</label>
                  <select
                    value={disease.name}
                    onChange={(e) => updateDisease(diseaseIndex, 'name', e.target.value)}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select Disease</option>
                    <option value="Tuberculosis">Tuberculosis (TB)</option>
                    <option value="Diabetes Type 1">Diabetes Type 1</option>
                    <option value="Diabetes Type 2">Diabetes Type 2</option>
                    <option value="Hypertension">Hypertension</option>
                    <option value="HIV/AIDS">HIV/AIDS</option>
                    <option value="Malaria">Malaria</option>
                    <option value="Asthma">Asthma</option>
                    <option value="Heart Disease">Heart Disease</option>
                    <option value="Chronic Kidney Disease">Chronic Kidney Disease</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                {/* Medications for this disease */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h5 className="font-medium text-gray-800 flex items-center">
                      <Pill className="h-4 w-4 mr-2 text-blue-600" />
                      Medications for {disease.name || 'this condition'}
                    </h5>
                    <Button 
                      type="button" 
                      onClick={() => addMedication(diseaseIndex)} 
                      size="sm" 
                      variant="secondary"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Medication
                    </Button>
                  </div>

                  {disease.medications.map((med, medIndex) => (
                    <div key={medIndex} className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h6 className="font-medium text-gray-700">Medication {medIndex + 1}</h6>
                        {disease.medications.length > 1 && (
                          <Button
                            type="button"
                            onClick={() => removeMedication(diseaseIndex, medIndex)}
                            size="sm"
                            variant="danger"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <Input
                          label="Medication Name"
                          value={med.name}
                          onChange={(e) => updateMedication(diseaseIndex, medIndex, 'name', e.target.value)}
                          required
                          placeholder="e.g., Rifampicin"
                        />
                        <Input
                          label="Dosage"
                          value={med.dosage}
                          onChange={(e) => updateMedication(diseaseIndex, medIndex, 'dosage', e.target.value)}
                          required
                          placeholder="e.g., 150mg"
                        />
                      </div>

                      <Input
                        label="Schedule"
                        value={med.schedule}
                        onChange={(e) => updateMedication(diseaseIndex, medIndex, 'schedule', e.target.value)}
                        required
                        placeholder="e.g., Once daily, Twice daily"
                      />

                      <Input
                        label="Instructions"
                        value={med.instructions}
                        onChange={(e) => updateMedication(diseaseIndex, medIndex, 'instructions', e.target.value)}
                        placeholder="e.g., Take with food, Take on empty stomach"
                      />

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Time of Day
                        </label>
                        {med.timeOfDay.map((time, timeIndex) => (
                          <div key={timeIndex} className="flex items-center space-x-2 mb-2">
                            <Input
                              label=""
                              type="time"
                              value={time}
                              onChange={(e) => {
                                const newTimes = [...med.timeOfDay];
                                newTimes[timeIndex] = e.target.value;
                                updateMedication(diseaseIndex, medIndex, 'timeOfDay', newTimes);
                              }}
                              className="flex-1"
                            />
                            {med.timeOfDay.length > 1 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => removeTimeSlot(diseaseIndex, medIndex, timeIndex)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        ))}
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => addTimeSlot(diseaseIndex, medIndex)}
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Add Time
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Allergies */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Allergies</h3>
            {formData.allergies.map((allergy, index) => (
              <div key={index} className="flex items-center space-x-2">
                <Input
                  label=""
                  value={allergy}
                  onChange={(e) => {
                    const newAllergies = [...formData.allergies];
                    newAllergies[index] = e.target.value;
                    setFormData({ ...formData, allergies: newAllergies });
                  }}
                  placeholder="Enter allergy"
                  className="flex-1"
                />
                {formData.allergies.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const newAllergies = formData.allergies.filter((_, i) => i !== index);
                      setFormData({ ...formData, allergies: newAllergies });
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setFormData({ ...formData, allergies: [...formData.allergies, ''] })}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Allergy
            </Button>
          </div>

          {/* Lifestyle Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Lifestyle Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Diet"
                value={formData.lifestyle.diet}
                onChange={(e) => setFormData({
                  ...formData,
                  lifestyle: { ...formData.lifestyle, diet: e.target.value }
                })}
                placeholder="e.g., Diabetic diet, Regular"
              />
              <Input
                label="Exercise"
                value={formData.lifestyle.exercise}
                onChange={(e) => setFormData({
                  ...formData,
                  lifestyle: { ...formData.lifestyle, exercise: e.target.value }
                })}
                placeholder="e.g., Daily walks, Swimming"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="smoking"
                  checked={formData.lifestyle.smoking}
                  onChange={(e) => setFormData({
                    ...formData,
                    lifestyle: { ...formData.lifestyle, smoking: e.target.checked }
                  })}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="smoking" className="ml-2 text-sm text-gray-700">
                  Smoking
                </label>
              </div>
              
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="alcohol"
                  checked={formData.lifestyle.alcohol}
                  onChange={(e) => setFormData({
                    ...formData,
                    lifestyle: { ...formData.lifestyle, alcohol: e.target.checked }
                  })}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="alcohol" className="ml-2 text-sm text-gray-700">
                  Alcohol consumption
                </label>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              <Save className="h-4 w-4 mr-2" />
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}