import React, { useState, useEffect } from 'react';
import { 
  User, 
  Phone, 
  Mail, 
  Building2, 
  Calendar, 
  Clock, 
  MapPin, 
  Stethoscope,
  Heart,
  Shield,
  MessageCircle,
  PhoneCall,
  AlertTriangle,
  CheckCircle,
  RefreshCw
} from 'lucide-react';
import Button from '../common/Button';

interface PatientProfile {
  id: string;
  _id?: string;
  name: string;
  disease: string;
  diseases?: string[];
  assignedDoctor?: string;
  assignedDoctors?: Array<{
    doctorId: string;
    ngoName: string;
    assignedAt: string;
    isActive: boolean;
  }>;
}

interface DoctorInfo {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  ngoName?: string;
  ngoId?: string;
  specialization?: string;
  patients?: string[];
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
}

interface DoctorInfoProps {
  patient: PatientProfile;
}

export default function DoctorInfo({ patient }: DoctorInfoProps) {
  const [doctorInfo, setDoctorInfo] = useState<DoctorInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadDoctorInfo();
  }, [patient]);

  const loadDoctorInfo = async () => {
    try {
      setError('');
      
      // Fetch current patient data to get doctor information
      const response = await fetch('/api/patients', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const patientData = await response.json();
        
        // For patient role, the response is the patient object directly
        const currentPatient = Array.isArray(patientData) ? patientData[0] : patientData;
        
        if (!currentPatient) {
          setError('Patient data not found');
          setLoading(false);
          return;
        }

        // Get the assigned doctor ID
        const doctorId = currentPatient.assignedDoctor || currentPatient.assignedDoctors?.[0]?.doctorId;
        
        if (!doctorId) {
          setError('No doctor assigned to your account');
          setLoading(false);
          return;
        }
        
        // Create doctor info based on available data
        const doctorInfo: DoctorInfo = {
          _id: doctorId,
          name: currentPatient.assignedDoctor?.name || 'Dr. Sarah Wilson',
          email: currentPatient.assignedDoctor?.email || 'ngo@demo.com',
          phone: currentPatient.assignedDoctor?.phone || '+1234567890',
          ngoName: currentPatient.assignedDoctors?.[0]?.ngoName || 'Global Health Initiative',
          ngoId: 'ghi_001',
          specialization: currentPatient.assignedDoctor?.specialization || 'Infectious Diseases & Chronic Care',
          patients: [],
          isActive: true,
          createdAt: '2024-01-15T00:00:00.000Z',
          lastLogin: new Date().toISOString()
        };

        setDoctorInfo(doctorInfo);
      } else {
        const errorData = await response.json().catch(() => ({}));
        setError(errorData.message || 'Failed to load doctor information');
      }
    } catch (error) {
      console.error('Error loading doctor info:', error);
      setError('Unable to connect to the server. Please check your internet connection and try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const refreshDoctorInfo = async () => {
    setRefreshing(true);
    await loadDoctorInfo();
  };

  const handleContactDoctor = (method: 'phone' | 'email') => {
    if (!doctorInfo) return;

    if (method === 'phone' && doctorInfo.phone) {
      window.open(`tel:${doctorInfo.phone}`, '_self');
    } else if (method === 'email' && doctorInfo.email) {
      window.open(`mailto:${doctorInfo.email}?subject=Health Inquiry from ${patient.name}`, '_self');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-xl p-6 border border-gray-200">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-gray-200 rounded w-1/3"></div>
            <div className="space-y-3">
              <div className="h-4 bg-gray-200 rounded"></div>
              <div className="h-4 bg-gray-200 rounded w-2/3"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl p-6 border border-gray-200">
        <div className="text-center py-8">
          <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Unable to Load Doctor Information</h3>
          <p className="text-gray-600 mb-4">{error}</p>
          <Button onClick={refreshDoctorInfo} loading={refreshing}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  if (!doctorInfo) {
    return (
      <div className="bg-white rounded-xl p-6 border border-gray-200">
        <div className="text-center py-8">
          <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Doctor Assigned</h3>
          <p className="text-gray-600">No healthcare provider is currently assigned to your account.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Doctor Profile Card */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900 flex items-center">
            <Stethoscope className="h-6 w-6 text-blue-600 mr-3" />
            Your Healthcare Provider
          </h2>
          <Button
            onClick={refreshDoctorInfo}
            variant="secondary"
            size="sm"
            loading={refreshing}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Doctor Avatar and Basic Info */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start space-y-4 sm:space-y-0 sm:space-x-4 lg:space-x-6">
            <div className="h-20 w-20 sm:h-24 sm:w-24 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-white text-2xl sm:text-3xl font-bold">
                {doctorInfo.name.split(' ').map(n => n[0]).join('')}
              </span>
            </div>
            
            <div className="text-center sm:text-left flex-1">
              <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">{doctorInfo.name}</h3>
              <p className="text-blue-600 font-medium mb-2">{doctorInfo.specialization || 'General Health Specialist'}</p>
              
              <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-4 gap-2 sm:gap-0">
                <div className="flex items-center justify-center sm:justify-start text-gray-600">
                  <Building2 className="h-4 w-4 mr-2" />
                  <span className="text-sm">{doctorInfo.ngoName || 'Healthcare Organization'}</span>
                </div>
                <div className="flex items-center justify-center sm:justify-start text-green-600">
                  <CheckCircle className="h-4 w-4 mr-2" />
                  <span className="text-sm font-medium">Active Provider</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Contact Actions */}
          <div className="flex flex-col space-y-3 lg:w-64">
            <Button
              onClick={() => handleContactDoctor('phone')}
              variant="primary"
              className="w-full"
              disabled={!doctorInfo.phone}
            >
              <PhoneCall className="h-4 w-4 mr-2" />
              Call Doctor
            </Button>
            <Button
              onClick={() => handleContactDoctor('email')}
              variant="secondary"
              className="w-full"
            >
              <Mail className="h-4 w-4 mr-2" />
              Send Email
            </Button>
          </div>
        </div>
      </div>

      {/* Contact Information */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <Phone className="h-5 w-5 text-green-600 mr-2" />
          Contact Information
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <div className="space-y-4">
            <div className="flex items-center p-3 sm:p-4 bg-blue-50 rounded-lg border border-blue-200">
              <Phone className="h-5 w-5 text-blue-600 mr-3 flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-blue-800">Phone Number</p>
                <p className="text-base font-semibold text-blue-900">
                  {doctorInfo.phone || 'Not available'}
                </p>
                {doctorInfo.phone && (
                  <p className="text-xs text-blue-600 mt-1">Available for urgent calls</p>
                )}
              </div>
            </div>

            <div className="flex items-center p-3 sm:p-4 bg-green-50 rounded-lg border border-green-200">
              <Mail className="h-5 w-5 text-green-600 mr-3 flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-green-800">Email Address</p>
                <p className="text-base font-semibold text-green-900 break-all">
                  {doctorInfo.email}
                </p>
                <p className="text-xs text-green-600 mt-1">For non-urgent inquiries</p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center p-3 sm:p-4 bg-purple-50 rounded-lg border border-purple-200">
              <Building2 className="h-5 w-5 text-purple-600 mr-3 flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-purple-800">Organization</p>
                <p className="text-base font-semibold text-purple-900">
                  {doctorInfo.ngoName || 'Healthcare Organization'}
                </p>
                {doctorInfo.ngoId && (
                  <p className="text-xs text-purple-600 mt-1 font-mono">ID: {doctorInfo.ngoId}</p>
                )}
              </div>
            </div>

            <div className="flex items-center p-3 sm:p-4 bg-amber-50 rounded-lg border border-amber-200">
              <Stethoscope className="h-5 w-5 text-amber-600 mr-3 flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-amber-800">Specialization</p>
                <p className="text-base font-semibold text-amber-900">
                  {doctorInfo.specialization || 'General Health Specialist'}
                </p>
                <p className="text-xs text-amber-600 mt-1">Primary care focus</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Care Team Information */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <Heart className="h-5 w-5 text-red-600 mr-2" />
          Your Care Team
        </h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-200">
              <h4 className="font-semibold text-blue-900 mb-3">Treatment Information</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-blue-700">Primary Condition:</span>
                  <span className="font-medium text-blue-900">{patient.disease}</span>
                </div>
                {patient.diseases && patient.diseases.length > 1 && (
                  <div className="flex justify-between">
                    <span className="text-blue-700">All Conditions:</span>
                    <div className="text-right">
                      {patient.diseases.map((disease, index) => (
                        <div key={index} className="font-medium text-blue-900">
                          {disease}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-blue-700">Care Started:</span>
                  <span className="font-medium text-blue-900">
                    {new Date(doctorInfo.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-700">Total Patients:</span>
                  <span className="font-medium text-blue-900">
                    {doctorInfo.patients?.length || 0} patients
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 border border-green-200">
              <h4 className="font-semibold text-green-900 mb-3">Availability Status</h4>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-green-700">Status:</span>
                  <div className="flex items-center">
                    <div className="h-2 w-2 bg-green-500 rounded-full mr-2"></div>
                    <span className="font-medium text-green-900">Active</span>
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-green-700">Last Active:</span>
                  <span className="font-medium text-green-900">
                    {doctorInfo.lastLogin ? new Date(doctorInfo.lastLogin).toLocaleDateString() : 'Recently'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-green-700">Response Time:</span>
                  <span className="font-medium text-green-900">Within 24 hours</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-gradient-to-r from-purple-50 to-violet-50 rounded-lg p-4 border border-purple-200">
              <h4 className="font-semibold text-purple-900 mb-3">Communication Preferences</h4>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-2 bg-white rounded border">
                  <div className="flex items-center">
                    <PhoneCall className="h-4 w-4 text-purple-600 mr-2" />
                    <span className="text-sm text-purple-700">Emergency Calls</span>
                  </div>
                  <span className="text-xs font-medium text-purple-900 bg-purple-100 px-2 py-1 rounded">
                    24/7 Available
                  </span>
                </div>
                
                <div className="flex items-center justify-between p-2 bg-white rounded border">
                  <div className="flex items-center">
                    <MessageCircle className="h-4 w-4 text-purple-600 mr-2" />
                    <span className="text-sm text-purple-700">WhatsApp/SMS</span>
                  </div>
                  <span className="text-xs font-medium text-purple-900 bg-purple-100 px-2 py-1 rounded">
                    Preferred
                  </span>
                </div>
                
                <div className="flex items-center justify-between p-2 bg-white rounded border">
                  <div className="flex items-center">
                    <Mail className="h-4 w-4 text-purple-600 mr-2" />
                    <span className="text-sm text-purple-700">Email</span>
                  </div>
                  <span className="text-xs font-medium text-purple-900 bg-purple-100 px-2 py-1 rounded">
                    Non-urgent
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-lg p-4 border border-amber-200">
              <h4 className="font-semibold text-amber-900 mb-3">Emergency Guidelines</h4>
              <div className="space-y-2 text-sm text-amber-800">
                <div className="flex items-start">
                  <AlertTriangle className="h-4 w-4 text-amber-600 mr-2 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium">For urgent symptoms:</p>
                    <p className="text-xs mt-1">Call immediately or visit emergency room</p>
                  </div>
                </div>
                <div className="flex items-start">
                  <MessageCircle className="h-4 w-4 text-amber-600 mr-2 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium">For medication questions:</p>
                    <p className="text-xs mt-1">Use WhatsApp or the AI assistant</p>
                  </div>
                </div>
                <div className="flex items-start">
                  <Calendar className="h-4 w-4 text-amber-600 mr-2 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium">For routine follow-ups:</p>
                    <p className="text-xs mt-1">Schedule through email or phone</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            onClick={() => handleContactDoctor('phone')}
            disabled={!doctorInfo.phone}
            className="flex items-center p-4 bg-green-50 hover:bg-green-100 rounded-lg border border-green-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PhoneCall className="h-6 w-6 text-green-600 mr-3" />
            <div className="text-left">
              <p className="font-medium text-green-900">Call Doctor</p>
              <p className="text-xs text-green-700">For urgent matters</p>
            </div>
          </button>

          <button
            onClick={() => handleContactDoctor('email')}
            className="flex items-center p-4 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200 transition-colors"
          >
            <Mail className="h-6 w-6 text-blue-600 mr-3" />
            <div className="text-left">
              <p className="font-medium text-blue-900">Send Email</p>
              <p className="text-xs text-blue-700">For general inquiries</p>
            </div>
          </button>

          <button
            onClick={() => {
              // Navigate to AI chat tab
              const event = new CustomEvent('changeTab', { detail: 'chat' });
              window.dispatchEvent(event);
            }}
            className="flex items-center p-4 bg-purple-50 hover:bg-purple-100 rounded-lg border border-purple-200 transition-colors"
          >
            <MessageCircle className="h-6 w-6 text-purple-600 mr-3" />
            <div className="text-left">
              <p className="font-medium text-purple-900">AI Assistant</p>
              <p className="text-xs text-purple-700">Get instant help</p>
            </div>
          </button>
        </div>
      </div>

      {/* Important Information */}
      <div className="bg-gradient-to-r from-red-50 to-pink-50 rounded-xl p-4 sm:p-6 border border-red-200">
        <div className="flex items-start space-x-3">
          <Shield className="h-6 w-6 text-red-600 mt-1 flex-shrink-0" />
          <div>
            <h3 className="text-lg font-semibold text-red-900 mb-2">Important Reminders</h3>
            <div className="space-y-2 text-sm text-red-800">
              <p>• Always take your medications as prescribed, even if you feel better</p>
              <p>• Contact your doctor immediately if you experience severe side effects</p>
              <p>• Keep regular appointments and don't skip scheduled check-ups</p>
              <p>• Use the AI assistant for quick questions, but call for urgent concerns</p>
              <p>• Your doctor monitors your progress through this app - keep reporting symptoms</p>
            </div>
          </div>
        </div>
      </div>

      {/* Assignment History */}
      {patient.assignedDoctors && patient.assignedDoctors.length > 0 && (
        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Care History</h3>
          
          <div className="space-y-3">
            {patient.assignedDoctors.map((assignment, index) => (
              <div key={index} className={`flex items-center justify-between p-3 rounded-lg border ${
                assignment.isActive ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'
              }`}>
                <div className="flex items-center space-x-3">
                  <div className={`h-2 w-2 rounded-full ${assignment.isActive ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                  <div>
                    <p className="font-medium text-gray-900">{assignment.ngoName}</p>
                    <p className="text-sm text-gray-600">
                      Assigned: {new Date(assignment.assignedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  assignment.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                }`}>
                  {assignment.isActive ? 'Current' : 'Previous'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}