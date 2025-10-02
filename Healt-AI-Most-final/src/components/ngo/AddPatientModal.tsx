import React, { useState } from 'react';
import { X, Plus, Trash2, User, Phone, Calendar, Heart, Pill, Mail, MapPin, Search, Link, UserPlus, CheckCircle, AlertTriangle } from 'lucide-react';
import { usePatients } from '../../contexts/PatientContext';
import Button from '../common/Button';
import Input from '../common/Input';

interface AddPatientModalProps {
  onClose: () => void;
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

interface ExistingPatient {
  _id: string;
  globalPatientId: string;
  name: string;
  email: string;
  age: number;
  gender: string;
  phone: string;
  disease: string;
  diseases: string[];
  isAssignedToCurrent: boolean;
  currentNGOs: string[];
}

// Password generation utility
const generateSecurePassword = (length = 8) => {
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  const allChars = lowercase + uppercase + numbers;
  
  let password = '';
  
  // Ensure at least one character from each category
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  
  // Fill the rest randomly
  for (let i = 3; i < length; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }
  
  // Shuffle the password
  return password.split('').sort(() => Math.random() - 0.5).join('');
};

export default function AddPatientModal({ onClose }: AddPatientModalProps) {
  const { addPatient } = usePatients();
  const [mode, setMode] = useState<'new' | 'search'>('new');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ExistingPatient[]>([]);
  const [searching, setSearching] = useState(false);
  const [duplicateCheck, setDuplicateCheck] = useState<any>(null);
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);

  // New patient form state
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    age: '',
    gender: '',
    phone: '',
    address: '',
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
    allergies: [''],
    treatmentDuration: '',
    treatmentStartDate: new Date().toISOString().split('T')[0],
    diseases: [{
      name: '',
      medications: [{
        name: '',
        dosage: '',
        schedule: '',
        timeOfDay: [''],
        instructions: ''
      }]
    }] as Disease[]
  });

  // Generate password when component mounts or when switching to new patient mode
  React.useEffect(() => {
    if (mode === 'new') {
      const newPassword = generateSecurePassword(8);
      setGeneratedPassword(newPassword);
    }
  }, [mode]);

  const regeneratePassword = () => {
    const newPassword = generateSecurePassword(8);
    setGeneratedPassword(newPassword);
  };

  const copyPasswordToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generatedPassword);
      alert('Password copied to clipboard!');
    } catch (error) {
      console.error('Failed to copy password:', error);
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = generatedPassword;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      alert('Password copied to clipboard!');
    }
  };
  const searchPatients = async (query: string = searchQuery) => {
    if (!query.trim() || query.length < 2) {
      setSearchResults([]);
      setError('');
      return;
    }

    setSearching(true);
    setError('');
    
    try {
      const response = await fetch(`/api/patients/search?query=${encodeURIComponent(query)}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const results = await response.json();
        setSearchResults(results);
        
        if (results.length === 0) {
          setError('No patients found matching your search criteria');
        }
      } else {
        const errorData = await response.json();
        setError(errorData.message || 'Failed to search patients');
      }
    } catch (error) {
      console.error('Error searching patients:', error);
      setError('Network error occurred while searching');
    } finally {
      setSearching(false);
    }
  };

  const handleSearchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    
    // Clear previous timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }
    
    // Set new timeout for debounced search
    if (value.trim().length >= 2) {
      const timeout = setTimeout(() => {
        searchPatients(value);
      }, 500); // 500ms delay
      setSearchTimeout(timeout);
    } else {
      setSearchResults([]);
      setError('');
    }
  };

  const linkExistingPatient = async (patient: ExistingPatient) => {
    if (patient.isAssignedToCurrent) {
      setError('This patient is already assigned to your NGO');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(`/api/patients/${patient._id}/link`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        setSuccess(`Successfully linked ${patient.name} to your NGO`);
        setTimeout(() => {
          onClose();
          window.location.reload(); // Refresh to show updated patient list
        }, 2000);
      } else {
        const errorData = await response.json();
        setError(errorData.message || 'Failed to link patient');
      }
    } catch (error) {
      console.error('Error linking patient:', error);
      setError('Network error occurred while linking patient');
    } finally {
      setLoading(false);
    }
  };

  const checkForDuplicate = async () => {
    if (!formData.email) return;

    try {
      const response = await fetch('/api/patients/check-duplicate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          email: formData.email,
          phone: formData.phone
        })
      });

      if (response.ok) {
        const result = await response.json();
        setDuplicateCheck(result);
      }
    } catch (error) {
      console.error('Error checking for duplicates:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // Validate required fields
      if (!formData.name || !formData.email || !formData.age || !formData.gender || !formData.phone) {
        throw new Error('Please fill in all required fields');
      }

      if (!formData.diseases[0]?.name) {
        throw new Error('Please select at least one disease');
      }

      // Flatten medications from all diseases
      const allMedications = formData.diseases.flatMap(disease => 
        disease.medications.map(med => ({
          ...med,
          disease: disease.name,
          timeOfDay: (med.timeOfDay || []).filter(t => t && t.trim())
        }))
      ).filter(med => med.name && med.dosage);

      // FIXED: Properly handle treatment duration for new patients
      const treatmentDuration = formData.treatmentDuration ? parseInt(formData.treatmentDuration) : null;
      const treatmentStartDate = formData.treatmentStartDate ? new Date(formData.treatmentStartDate) : new Date();
      
      console.log('New patient treatment duration processing:', {
        original: formData.treatmentDuration,
        parsed: treatmentDuration,
        startDate: treatmentStartDate
      });
      const patientData = {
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
        password: generatedPassword // Include the generated password
      };

      console.log('Final patient data for creation:', patientData);
      await addPatient(patientData);
      setShowPassword(true);
      setSuccess('Patient added successfully!');
      
    } catch (error) {
      console.error('Error adding patient:', error);
      setError(error instanceof Error ? error.message : 'Failed to add patient');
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

  // Show password success modal
  if (showPassword) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl max-w-md w-full">
          <div className="p-6 text-center">
            <div className="mx-auto h-16 w-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">Patient Created Successfully!</h3>
            <p className="text-gray-600 mb-6">
              {formData.name} has been added to your patient list. Here are their login credentials:
            </p>
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <div className="space-y-2 text-left">
                <div>
                  <span className="text-sm font-medium text-gray-700">Email:</span>
                  <p className="font-mono text-sm text-gray-900">{formData.email}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-700">Password:</span>
                  <div className="flex items-center space-x-2">
                    <p className="font-mono text-lg font-bold text-blue-900 bg-white px-3 py-2 rounded border">
                      {generatedPassword}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={copyPasswordToClipboard}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-6">
              <p className="text-amber-800 text-sm">
                <strong>Important:</strong> Please share these credentials securely with the patient. 
                They should change their password after first login.
              </p>
            </div>
            
            <div className="flex space-x-3">
              <Button
                variant="secondary"
                onClick={copyPasswordToClipboard}
                className="flex-1"
              >
                Copy Password
              </Button>
              <Button
                onClick={() => {
                  onClose();
                  window.location.reload();
                }}
                className="flex-1"
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-200 sticky top-0 bg-white">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900">Add Patient</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Mode Selection */}
        <div className="p-4 sm:p-6 border-b border-gray-200">
          <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4">
            <button
              onClick={() => {
                setMode('new');
                const newPassword = generateSecurePassword(8);
                setGeneratedPassword(newPassword);
              }}
              className={`flex items-center justify-center sm:justify-start px-4 py-2 rounded-lg transition-colors ${
                mode === 'new' 
                  ? 'bg-blue-100 text-blue-700 border-2 border-blue-200' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <UserPlus className="h-5 w-5 mr-2" />
              Create New Patient
            </button>
            <button
              onClick={() => setMode('search')}
              className={`flex items-center justify-center sm:justify-start px-4 py-2 rounded-lg transition-colors ${
                mode === 'search' 
                  ? 'bg-blue-100 text-blue-700 border-2 border-blue-200' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Link className="h-5 w-5 mr-2" />
              Link Existing Patient
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6">
          {/* Success/Error Messages */}
          {success && (
            <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4">
              <p className="text-green-700">{success}</p>
            </div>
          )}

          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-700">{error}</p>
            </div>
          )}

          {mode === 'search' ? (
            /* Search Mode */
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Search for Existing Patient</h3>
                <p className="text-sm text-gray-600 mb-4">
                  Search by patient name, phone number, email, or patient ID to link them to your NGO.
                </p>
                
                <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3">
                  <div className="flex-1">
                    <Input
                      label=""
                      icon={Search}
                      value={searchQuery}
                      onChange={handleSearchInputChange}
                      placeholder="Enter patient name, phone, email, or patient ID..."
                    />
                  </div>
                  {searching && (
                    <div className="flex items-center justify-center sm:px-4 py-3">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                    </div>
                  )}
                </div>
              </div>

              {/* Search Results */}
              {searchResults.length > 0 && (
                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">Search Results ({searchResults.length})</h4>
                  
                  <div className="space-y-3 max-h-80 sm:max-h-96 overflow-y-auto">
                    {searchResults.map((patient) => (
                      <div key={patient._id} className="border border-gray-200 rounded-lg p-3 sm:p-4 hover:bg-gray-50 transition-colors">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-3 gap-1 sm:gap-0 mb-2">
                              <h5 className="font-medium text-gray-900">{patient.name}</h5>
                              <span className="text-sm text-gray-500 hidden sm:inline">•</span>
                              <span className="text-sm text-gray-600">Age {patient.age}, {patient.gender}</span>
                              <span className="text-xs sm:text-sm font-mono text-gray-500">ID: {patient.globalPatientId}</span>
                            </div>
                            
                            <div className="grid grid-cols-1 gap-1 sm:gap-2 text-sm text-gray-600 mb-2">
                              <div className="flex items-center">
                                <Mail className="h-4 w-4 mr-2" />
                                <span className="truncate">{patient.email}</span>
                              </div>
                              <div className="flex items-center">
                                <Phone className="h-4 w-4 mr-2" />
                                {patient.phone}
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1 sm:gap-2 mb-2">
                              {patient.diseases && patient.diseases.length > 0 ? (
                                patient.diseases.map((disease, index) => (
                                  <span
                                    key={index}
                                    className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full"
                                  >
                                    {disease}
                                  </span>
                                ))
                              ) : (
                                <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                                  {patient.disease}
                                </span>
                              )}
                            </div>

                            {patient.currentNGOs && patient.currentNGOs.length > 0 && (
                              <div className="text-xs text-gray-500">
                                Currently assigned to: {patient.currentNGOs.join(', ')}
                              </div>
                            )}
                          </div>

                          <div className="sm:ml-4 w-full sm:w-auto">
                            {patient.isAssignedToCurrent ? (
                              <div className="flex items-center justify-center sm:justify-start text-green-600">
                                <CheckCircle className="h-5 w-5 mr-2" />
                                <span className="text-sm font-medium">Already Linked</span>
                              </div>
                            ) : (
                              <Button
                                onClick={() => linkExistingPatient(patient)}
                                disabled={loading}
                                loading={loading}
                                size="sm"
                                className="w-full sm:w-auto"
                              >
                                <Link className="h-4 w-4 mr-2" />
                                Link to NGO
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* New Patient Mode */
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Generated Password Display */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 sm:p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                  <User className="h-5 w-5 mr-2 text-blue-600" />
                  Patient Login Credentials
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Generated Password:</label>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-2 sm:space-y-0 sm:space-x-3">
                      <div className="font-mono text-base sm:text-lg font-bold text-blue-900 bg-white px-3 sm:px-4 py-2 sm:py-3 rounded-lg border-2 border-blue-200 flex-1 text-center sm:text-left">
                        {generatedPassword}
                      </div>
                      <div className="flex space-x-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={regeneratePassword}
                          className="flex-1 sm:flex-none"
                        >
                          Regenerate
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={copyPasswordToClipboard}
                          className="flex-1 sm:flex-none"
                        >
                          Copy
                        </Button>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-blue-700">
                    This password will be automatically assigned to the patient. Make sure to share it securely with them.
                  </p>
                </div>
              </div>
              {/* Duplicate Check Warning */}
              {duplicateCheck?.exists && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <div className="flex items-start">
                    <div className="flex-shrink-0">
                      <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
                    </div>
                    <div className="ml-3">
                      <h4 className="text-sm font-medium text-amber-800">Patient Already Exists</h4>
                      <p className="text-sm text-amber-700 mt-1">
                        A patient with this email already exists: <strong>{duplicateCheck.patient.name}</strong>
                      </p>
                      {duplicateCheck.patient.isAssignedToCurrent ? (
                        <p className="text-sm text-amber-700">This patient is already assigned to your NGO.</p>
                      ) : (
                        <div className="mt-2">
                          <p className="text-sm text-amber-700">Would you like to link this existing patient instead?</p>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => linkExistingPatient(duplicateCheck.patient)}
                            className="mt-2"
                          >
                            Link Existing Patient
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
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
                    onBlur={checkForDuplicate}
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
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <Calendar className="h-5 w-5 text-blue-600 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-blue-800">Treatment Period Information</p>
                      <p className="text-sm text-blue-700 mt-1">
                        Medication reminders will automatically stop after the treatment duration ends.
                        {formData.treatmentDuration && formData.treatmentStartDate && (
                          <>
                            <br />
                            <strong>Treatment will end on:</strong> {
                              new Date(
                                new Date(formData.treatmentStartDate).getTime() + 
                                parseInt(formData.treatmentDuration) * 24 * 60 * 60 * 1000
                              ).toLocaleDateString()
                            }
                          </>
                        )}
                      </p>
                      <div className="mt-2 text-xs text-blue-600">
                        <p><strong>Common durations:</strong></p>
                        <p>• TB: 180-365 days (6-12 months)</p>
                        <p>• Diabetes: Ongoing (use 3650 for 10 years)</p>
                        <p>• Hypertension: Ongoing (use 3650 for 10 years)</p>
                        <p>• Antibiotics: 7-14 days</p>
                      </div>
                    </div>
                  </div>
                </div>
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
                  <Plus className="h-4 w-4 mr-2" />
                  Add Patient
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}