import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Search, 
  MoreVertical, 
  Edit, 
  Trash2, 
  Eye, 
  Phone, 
  Mail, 
  Calendar,
  Heart,
  Pill,
  TrendingUp,
  AlertTriangle,
  Plus,
  Link,
  Unlink
} from 'lucide-react';
import { usePatients } from '../../contexts/PatientContext';
import Button from '../common/Button';
import PatientEditModal from './PatientEditModal';
import PatientMedicationLogs from './PatientMedicationLogs';

interface Patient {
  _id: string;
  id: string;
  globalPatientId?: string;
  name: string;
  email: string;
  age: number;
  gender: string;
  phone: string;
  disease: string;
  diseases?: string[];
  medications: Array<{
    name: string;
    dosage: string;
    schedule: string;
    timeOfDay: string[];
    disease?: string;
  }>;
  allergies: string[];
  adherenceRate: number;
  isActive: boolean;
  assignedDoctor?: string;
  assignedDoctors?: Array<{
    doctorId: string;
    ngoName: string;
    isActive: boolean;
  }>;
  createdAt: string;
}

export default function PatientList() {
  const { patients, updatePatient } = usePatients();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showMedicationLogs, setShowMedicationLogs] = useState(false);
  const [openDropdowns, setOpenDropdowns] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const refreshPatientList = async () => {
    setRefreshing(true);
    try {
      // Reload data from API instead of full page refresh
      const response = await fetch('/api/patients', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const patientsData = await response.json();
        // Update patients in context would be ideal, but for now we'll still reload
        window.location.reload();
      }
    } catch (error) {
      console.error('Error refreshing patient list:', error);
    } finally {
      setRefreshing(false);
    }
  };
  const toggleDropdown = (patientId: string) => {
    setOpenDropdowns(prev => {
      const newSet = new Set(prev);
      if (newSet.has(patientId)) {
        newSet.delete(patientId);
      } else {
        newSet.add(patientId);
      }
      return newSet;
    });
  };

  const closeAllDropdowns = () => {
    setOpenDropdowns(new Set());
  };

  const handleEditPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    setShowEditModal(true);
    closeAllDropdowns();
  };

  const handleViewMedicationLogs = (patient: Patient) => {
    setSelectedPatient(patient);
    setShowMedicationLogs(true);
    closeAllDropdowns();
  };

  const handleSavePatient = async (patientId: string, updates: any) => {
    setLoading(true);
    setError('');
    
    try {
      // Use the correct ID field for the API call
      const actualPatientId = selectedPatient?._id || selectedPatient?.id || patientId;
      
      if (!actualPatientId) {
        throw new Error('Patient ID not found');
      }
      
      console.log('Saving patient with ID:', actualPatientId);
      console.log('Updates to save:', updates);
      
      // Update the patient in context
      const updatedPatient = await updatePatient(actualPatientId, updates);
      
      setShowEditModal(false);
      setSelectedPatient(null);
      
      // Reload data instead of full page refresh
      setTimeout(() => {
        window.location.reload();
      }, 1000);
      
    } catch (error) {
      console.error('Error updating patient:', error);
      setError(error instanceof Error ? error.message : 'Failed to update patient');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePatient = async (patient: Patient) => {
    if (!confirm(`Are you sure you want to delete ${patient.name}? This action cannot be undone.`)) {
      return;
    }

    if (loading) {
      return; // Prevent multiple delete requests
    }

    setLoading(true);
    setError('');
    
    try {
      const actualPatientId = patient._id || patient.id;
      
      if (!actualPatientId) {
        throw new Error('Patient ID not found');
      }
      
      const response = await fetch(`/api/patients/${actualPatientId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage;
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || 'Failed to delete patient';
        } catch {
          errorMessage = `Server error: ${response.status}`;
        }
        throw new Error(errorMessage);
      }

      // Reload data
      setTimeout(() => {
        window.location.reload();
      }, 1000);
      
    } catch (error) {
      console.error('Error deleting patient:', error);
      setError(error instanceof Error ? error.message : 'Failed to delete patient');
    } finally {
      setLoading(false);
      closeAllDropdowns();
    }
  };

  const filteredPatients = patients.filter(patient =>
    patient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    patient.disease?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (patient.diseases || []).some(d => d.toLowerCase().includes(searchTerm.toLowerCase())) ||
    patient.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusColor = (adherenceRate: number) => {
    if (adherenceRate >= 90) return 'text-green-600 bg-green-50 border-green-200';
    if (adherenceRate >= 70) return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    return 'text-red-600 bg-red-50 border-red-200';
  };

  const getAdherenceColor = (rate: number) => {
    if (rate >= 90) return 'bg-green-500';
    if (rate >= 70) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getHealthStatus = (adherenceRate: number) => {
    if (adherenceRate >= 90) return 'Excellent';
    if (adherenceRate >= 80) return 'Good';
    if (adherenceRate >= 70) return 'Fair';
    if (adherenceRate >= 60) return 'Poor';
    return 'Critical';
  };

  const getDoctorStatus = (patient: Patient) => {
    // Check if patient has multiple active doctor assignments
    const activeDoctors = patient.assignedDoctors?.filter(assignment => assignment.isActive) || [];
    
    if (activeDoctors.length > 1) {
      return `${activeDoctors.length} Doctors`;
    } else if (activeDoctors.length === 1) {
      return 'Single Doctor';
    } else if (patient.assignedDoctor) {
      return 'Single Doctor';
    } else {
      return 'No Doctor';
    }
  };

  const getDoctorStatusColor = (patient: Patient) => {
    const activeDoctors = patient.assignedDoctors?.filter(assignment => assignment.isActive) || [];
    
    if (activeDoctors.length > 1) {
      return 'bg-blue-100 text-blue-800';
    } else if (activeDoctors.length === 1 || patient.assignedDoctor) {
      return 'bg-green-100 text-green-800';
    } else {
      return 'bg-red-100 text-red-800';
    }
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      closeAllDropdowns();
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Patient Management</h2>
          <p className="text-gray-600 mt-1">View and manage all assigned patients</p>
        </div>
        <div className="flex items-center space-x-3">
          <Button
            onClick={refreshPatientList}
            variant="secondary"
            size="sm"
            loading={refreshing}
          >
            Refresh
          </Button>
          <div className="text-sm text-gray-600">
            Total Patients: {filteredPatients.length}
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center">
            <AlertTriangle className="h-5 w-5 text-red-600 mr-2" />
            <p className="text-red-700">{error}</p>
            <button 
              onClick={() => setError('')}
              className="ml-auto text-red-600 hover:text-red-800"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <div className="flex items-center space-x-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search patients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
            />
          </div>
        </div>
      </div>

      {/* Patients Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {/* Mobile Card View */}
        <div className="block lg:hidden">
          <div className="p-4 space-y-4">
            {filteredPatients.length === 0 ? (
              <div className="text-center py-12">
                <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Patients Found</h3>
                <p className="text-gray-600">
                  {searchTerm ? 'No patients match your search criteria.' : 'No patients assigned yet.'}
                </p>
              </div>
            ) : (
              filteredPatients.map((patient) => {
                const patientId = patient._id || patient.id;
                
                return (
                  <div key={patientId} className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
                    {/* Patient Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <span className="text-blue-600 font-medium">
                            {patient.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-gray-900 truncate">{patient.name}</p>
                          <p className="text-sm text-gray-600">Age {patient.age}, {patient.gender}</p>
                        </div>
                      </div>
                      <div className="relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleDropdown(patientId);
                          }}
                          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          <MoreVertical className="h-4 w-4 text-gray-600" />
                        </button>
                        
                        {openDropdowns.has(patientId) && (
                          <div 
                            className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-10"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="py-1">
                              <button
                                onClick={() => handleEditPatient(patient)}
                                className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center"
                              >
                                <Edit className="h-4 w-4 mr-2" />
                                Edit Patient
                              </button>
                              <button
                                onClick={() => handleViewMedicationLogs(patient)}
                                className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center"
                              >
                                <Pill className="h-4 w-4 mr-2" />
                                Medication Logs
                              </button>
                              <div className="border-t border-gray-100 my-1"></div>
                              <button
                                onClick={() => handleDeletePatient(patient)}
                                className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center"
                                disabled={loading}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete Patient
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Patient ID */}
                    <div className="text-xs text-gray-500 font-mono">
                      ID: {patient.globalPatientId || patientId.slice(-8)}
                    </div>

                    {/* Contact Info */}
                    <div className="space-y-1">
                      <div className="flex items-center text-sm text-gray-600">
                        <Mail className="h-4 w-4 mr-2 flex-shrink-0" />
                        <span className="truncate">{patient.email}</span>
                      </div>
                      <div className="flex items-center text-sm text-gray-600">
                        <Phone className="h-4 w-4 mr-2 flex-shrink-0" />
                        <span>{patient.phone}</span>
                      </div>
                    </div>

                    {/* Diseases */}
                    <div className="flex flex-wrap gap-1">
                      {patient.diseases && patient.diseases.length > 0 ? (
                        patient.diseases.map((disease, index) => (
                          <span
                            key={index}
                            className="inline-block px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full"
                          >
                            {disease}
                          </span>
                        ))
                      ) : (
                        <span className="inline-block px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                          {patient.disease}
                        </span>
                      )}
                    </div>

                    {/* Status and Adherence */}
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(patient.adherenceRate)}`}>
                        <Heart className="h-3 w-3 mr-1" />
                        {getHealthStatus(patient.adherenceRate)}
                      </span>
                      
                      <div className="flex items-center space-x-2">
                        <div className="w-12 h-2 bg-gray-200 rounded-full">
                          <div 
                            className={`h-2 rounded-full transition-all duration-500 ${getAdherenceColor(patient.adherenceRate)}`}
                            style={{ width: `${patient.adherenceRate}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium text-gray-900">
                          {patient.adherenceRate}%
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex space-x-2 pt-2 border-t border-gray-100">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleViewMedicationLogs(patient)}
                        className="flex-1"
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        <span className="text-xs">View Logs</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleEditPatient(patient)}
                        className="flex-1"
                      >
                        <Edit className="h-4 w-4 mr-1" />
                        <span className="text-xs">Edit</span>
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Patient
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Patient ID
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Contact
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Diseases
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Adherence
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Last Report
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Doctor Status
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center">
                    <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Patients Found</h3>
                    <p className="text-gray-600">
                      {searchTerm ? 'No patients match your search criteria.' : 'No patients assigned yet.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPatients.map((patient) => {
                  const patientId = patient._id || patient.id;
                  const isDropdownOpen = openDropdowns.has(patientId);
                  
                  return (
                    <tr key={patientId} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          <div className="h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                            <span className="text-blue-600 font-medium">
                              {patient.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{patient.name}</p>
                            <p className="text-sm text-gray-600">
                              Age {patient.age}, {patient.gender}
                            </p>
                          </div>
                        </div>
                      </td>
                      
                      <td className="px-6 py-4">
                        <span className="text-sm font-mono text-gray-600">
                          {patient.globalPatientId || patientId.slice(-8)}
                        </span>
                      </td>
                      
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <div className="flex items-center text-sm text-gray-600">
                            <Mail className="h-4 w-4 mr-2" />
                            {patient.email}
                          </div>
                          <div className="flex items-center text-sm text-gray-600">
                            <Phone className="h-4 w-4 mr-2" />
                            {patient.phone}
                          </div>
                        </div>
                      </td>
                      
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          {patient.diseases && patient.diseases.length > 0 ? (
                            patient.diseases.map((disease, index) => (
                              <span
                                key={index}
                                className="inline-block px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full mr-1 mb-1"
                              >
                                {disease}
                              </span>
                            ))
                          ) : (
                            <span className="inline-block px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                              {patient.disease}
                            </span>
                          )}
                        </div>
                      </td>
                      
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(patient.adherenceRate)}`}>
                          <Heart className="h-3 w-3 mr-1" />
                          {getHealthStatus(patient.adherenceRate)}
                        </span>
                      </td>
                      
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          <div className="w-16 h-2 bg-gray-200 rounded-full mr-3">
                            <div 
                              className={`h-2 rounded-full transition-all duration-500 ${getAdherenceColor(patient.adherenceRate)}`}
                              style={{ width: `${patient.adherenceRate}%` }}
                            />
                          </div>
                          <span className="text-sm font-medium text-gray-900">
                            {patient.adherenceRate}%
                          </span>
                        </div>
                      </td>
                      
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-600">
                          {patient.treatmentEndDate ? (
                            <div className="space-y-1">
                              <div className="text-xs text-gray-500">
                                Treatment ends: {new Date(patient.treatmentEndDate).toLocaleDateString()}
                              </div>
                              <div className={`text-xs font-medium ${
                                patient.treatmentCompleted ? 'text-green-600' : 
                                new Date(patient.treatmentEndDate) <= new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) ? 'text-amber-600' : 'text-blue-600'
                              }`}>
                                {patient.treatmentCompleted ? 'Completed' : 
                                 new Date(patient.treatmentEndDate) <= new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) ? 'Ending soon' : 'Active'}
                              </div>
                            </div>
                          ) : (
                            'No end date set'
                          )}
                        </span>
                      </td>
                      
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2 py-1 text-xs rounded-full font-medium ${getDoctorStatusColor(patient)}`}>
                          {getDoctorStatus(patient)}
                        </span>
                        {patient.assignedDoctors && patient.assignedDoctors.length > 1 && (
                          <div className="mt-1 text-xs text-gray-500">
                            {patient.assignedDoctors
                              .filter(assignment => assignment.isActive)
                              .map(assignment => assignment.ngoName)
                              .join(', ')}
                          </div>
                        )}
                      </td>
                      
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleViewMedicationLogs(patient)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          
                          <div className="relative">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleDropdown(patientId);
                              }}
                              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                              <MoreVertical className="h-4 w-4 text-gray-600" />
                            </button>
                            
                            {isDropdownOpen && (
                              <div 
                                className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-10"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="py-1">
                                  <button
                                    onClick={() => handleEditPatient(patient)}
                                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center"
                                  >
                                    <Edit className="h-4 w-4 mr-2" />
                                    Edit Patient
                                  </button>
                                  <button
                                    onClick={() => handleViewMedicationLogs(patient)}
                                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center"
                                  >
                                    <Pill className="h-4 w-4 mr-2" />
                                    Medication Logs
                                  </button>
                                  <div className="border-t border-gray-100 my-1"></div>
                                  <button
                                    onClick={() => handleDeletePatient(patient)}
                                    className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center"
                                    disabled={loading}
                                  >
                                    <Trash2 className="h-4 w-4 mr-2" />
                                    Delete Patient
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Patient Modal */}
      {showEditModal && selectedPatient && (
        <PatientEditModal
          patient={selectedPatient}
          onClose={() => {
            setShowEditModal(false);
            setSelectedPatient(null);
            setError('');
          }}
          onSave={handleSavePatient}
        />
      )}

      {/* Medication Logs Modal */}
      {showMedicationLogs && selectedPatient && (
        <PatientMedicationLogs
          patientId={selectedPatient._id || selectedPatient.id}
          onClose={() => {
            setShowMedicationLogs(false);
            setSelectedPatient(null);
          }}
        />
      )}
    </div>
  );
}