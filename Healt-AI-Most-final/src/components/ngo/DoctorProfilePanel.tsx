import React, { useState, useEffect } from 'react';
import { 
  User, 
  Mail, 
  Phone, 
  Building2, 
  Calendar, 
  Users, 
  TrendingUp, 
  Pill, 
  MessageSquare,
  Award,
  Clock,
  Activity,
  BarChart3,
  Edit,
  Save,
  Bell,
  X,
  CheckCircle,
  AlertTriangle,
  Heart,
  Stethoscope,
  Shield,
  Target,
  Zap,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usePatients } from '../../contexts/PatientContext';
import Button from '../common/Button';
import Input from '../common/Input';

interface DoctorProfile {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  ngoName?: string;
  ngoId?: string;
  specialization?: string;
  patients: string[];
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
}

interface DoctorAnalytics {
  totalPatients: number;
  activePatients: number;
  completedTreatments: number;
  avgAdherenceRate: number;
  totalReports: number;
  todayReports: number;
  reminderStats: {
    totalReminders: number;
    successfulReminders: number;
    reminderSuccessRate: number;
  };
  alertStats: {
    totalAlerts: number;
    unreadAlerts: number;
    criticalAlerts: number;
  };
  patientOutcomes: {
    improving: number;
    stable: number;
    concerning: number;
  };
  workloadMetrics: {
    avgPatientsPerDay: number;
    peakHours: string[];
    responseTime: string;
  };
}

export default function DoctorProfilePanel() {
  const { user } = useAuth();
  const { patients, dailyReports } = usePatients();
  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(null);
  const [analytics, setAnalytics] = useState<DoctorAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    specialization: '',
    ngoName: ''
  });

  useEffect(() => {
    loadDoctorProfile();
    generateAnalytics();
  }, [patients, dailyReports]);

  const loadDoctorProfile = async () => {
    try {
      // For now, create a mock doctor profile based on user data
      // In a real app, this would come from a dedicated doctor profile API
      const profile: DoctorProfile = {
        _id: user?.id || 'doctor-1',
        name: user?.name || 'Dr. Sarah Wilson',
        email: user?.email || 'ngo@demo.com',
        phone: '+1234567890',
        ngoName: 'Global Health Initiative',
        ngoId: 'ghi_001',
        specialization: 'Infectious Diseases & Chronic Care',
        patients: patients.map(p => p.id || p._id),
        isActive: true,
        createdAt: '2024-01-15T00:00:00.000Z',
        lastLogin: new Date().toISOString()
      };

      setDoctorProfile(profile);
      setEditForm({
        name: profile.name,
        phone: profile.phone || '',
        specialization: profile.specialization || '',
        ngoName: profile.ngoName || ''
      });
    } catch (error) {
      console.error('Error loading doctor profile:', error);
      setError('Failed to load doctor profile');
    } finally {
      setLoading(false);
    }
  };

  const generateAnalytics = () => {
    try {
      const activePatients = patients.filter(p => p.isActive !== false && !p.treatmentCompleted);
      const completedTreatments = patients.filter(p => p.treatmentCompleted).length;
      
      const totalAdherence = patients.reduce((sum, p) => sum + (p.adherenceRate || 0), 0);
      const avgAdherenceRate = patients.length > 0 ? Math.round(totalAdherence / patients.length) : 0;

      const today = new Date().toDateString();
      const todayReports = dailyReports.filter(r => 
        new Date(r.createdAt || r.date).toDateString() === today
      ).length;

      // Calculate patient outcomes
      const recentReports = dailyReports.filter(r => {
        const reportDate = new Date(r.createdAt || r.date);
        const daysDiff = (Date.now() - reportDate.getTime()) / (1000 * 60 * 60 * 24);
        return daysDiff <= 7; // Last 7 days
      });

      const improving = recentReports.filter(r => r.symptoms === 'better').length;
      const concerning = recentReports.filter(r => r.symptoms === 'worse').length;
      const stable = recentReports.length - improving - concerning;

      // Calculate workload metrics
      const avgPatientsPerDay = Math.round(activePatients.length / 7); // Assuming 7-day work week
      const peakHours = ['09:00-11:00', '14:00-16:00']; // Mock data
      const responseTime = '< 2 hours'; // Mock data

      const analyticsData: DoctorAnalytics = {
        totalPatients: patients.length,
        activePatients: activePatients.length,
        completedTreatments,
        avgAdherenceRate,
        totalReports: dailyReports.length,
        todayReports,
        reminderStats: {
          totalReminders: activePatients.length * 2, // Estimate
          successfulReminders: Math.round(activePatients.length * 2 * 0.85), // 85% success rate
          reminderSuccessRate: 85
        },
        alertStats: {
          totalAlerts: dailyReports.filter(r => r.ngoAlerted).length,
          unreadAlerts: dailyReports.filter(r => r.ngoAlerted && new Date(r.createdAt || r.date).toDateString() === today).length,
          criticalAlerts: concerning
        },
        patientOutcomes: {
          improving,
          stable,
          concerning
        },
        workloadMetrics: {
          avgPatientsPerDay,
          peakHours,
          responseTime
        }
      };

      setAnalytics(analyticsData);
    } catch (error) {
      console.error('Error generating analytics:', error);
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      // Validate form data
      if (!editForm.name.trim()) {
        throw new Error('Name is required');
      }

      // In a real app, this would be an API call to update doctor profile
      // For now, we'll just update local state
      if (doctorProfile) {
        const updatedProfile = {
          ...doctorProfile,
          name: editForm.name.trim(),
          phone: editForm.phone.trim(),
          specialization: editForm.specialization.trim(),
          ngoName: editForm.ngoName.trim()
        };

        setDoctorProfile(updatedProfile);
        setEditing(false);
        setSuccess('Profile updated successfully!');
        
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const refreshAnalytics = () => {
    generateAnalytics();
    setSuccess('Analytics refreshed!');
    setTimeout(() => setSuccess(''), 2000);
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded-xl"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!doctorProfile || !analytics) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Unable to Load Profile</h3>
          <p className="text-gray-600 mb-4">There was an error loading your doctor profile.</p>
          <Button onClick={loadDoctorProfile}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Doctor Profile & Analytics</h2>
          <p className="text-gray-600 mt-1">Your professional profile and performance insights</p>
        </div>
        <div className="flex items-center space-x-3">
          <Button
            onClick={refreshAnalytics}
            variant="secondary"
            size="sm"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          {!editing && (
            <Button
              onClick={() => setEditing(true)}
              variant="secondary"
              size="sm"
            >
              <Edit className="h-4 w-4 mr-2" />
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      {/* Success/Error Messages */}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center">
            <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
            <p className="text-green-700">{success}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <AlertTriangle className="h-5 w-5 text-red-600 mr-2" />
              <p className="text-red-700">{error}</p>
            </div>
            <button onClick={() => setError('')} className="text-red-600 hover:text-red-800">×</button>
          </div>
        </div>
      )}

      {/* Doctor Profile Card */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center">
            <Stethoscope className="h-6 w-6 text-blue-600 mr-3" />
            Professional Profile
          </h3>
          {editing && (
            <div className="flex items-center space-x-2">
              <Button
                onClick={() => setEditing(false)}
                variant="secondary"
                size="sm"
              >
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
              <Button
                onClick={handleSaveProfile}
                loading={saving}
                size="sm"
              >
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Profile Picture and Basic Info */}
          <div className="lg:col-span-1">
            <div className="text-center">
              <div className="h-24 w-24 sm:h-32 sm:w-32 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-white text-2xl sm:text-4xl font-bold">
                  {doctorProfile.name.split(' ').map(n => n[0]).join('')}
                </span>
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-center space-x-2">
                  <div className="h-2 w-2 bg-green-500 rounded-full"></div>
                  <span className="text-sm font-medium text-green-600">Active</span>
                </div>
                <p className="text-sm text-gray-600">
                  Member since {new Date(doctorProfile.createdAt).toLocaleDateString()}
                </p>
                <p className="text-xs text-gray-500">
                  Last login: {doctorProfile.lastLogin ? new Date(doctorProfile.lastLogin).toLocaleDateString() : 'Today'}
                </p>
              </div>
            </div>
          </div>

          {/* Profile Details */}
          <div className="lg:col-span-2 space-y-4">
            {editing ? (
              <div className="space-y-4">
                <Input
                  label="Full Name"
                  icon={User}
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  required
                />
                <Input
                  label="Phone Number"
                  icon={Phone}
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  placeholder="+1234567890"
                />
                <Input
                  label="Specialization"
                  icon={Award}
                  value={editForm.specialization}
                  onChange={(e) => setEditForm({ ...editForm, specialization: e.target.value })}
                  placeholder="e.g., Infectious Diseases, General Medicine"
                />
                <Input
                  label="Organization Name"
                  icon={Building2}
                  value={editForm.ngoName}
                  onChange={(e) => setEditForm({ ...editForm, ngoName: e.target.value })}
                  placeholder="Your NGO or organization name"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-4">
                  <div className="flex items-center p-3 bg-blue-50 rounded-lg border border-blue-200">
                    <User className="h-5 w-5 text-blue-600 mr-3" />
                    <div>
                      <p className="text-sm font-medium text-blue-800">Full Name</p>
                      <p className="text-base font-semibold text-blue-900">{doctorProfile.name}</p>
                    </div>
                  </div>

                  <div className="flex items-center p-3 bg-green-50 rounded-lg border border-green-200">
                    <Mail className="h-5 w-5 text-green-600 mr-3" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-green-800">Email Address</p>
                      <p className="text-base font-semibold text-green-900 truncate">{doctorProfile.email}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center p-3 bg-purple-50 rounded-lg border border-purple-200">
                    <Phone className="h-5 w-5 text-purple-600 mr-3" />
                    <div>
                      <p className="text-sm font-medium text-purple-800">Phone Number</p>
                      <p className="text-base font-semibold text-purple-900">
                        {doctorProfile.phone || 'Not provided'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center p-3 bg-amber-50 rounded-lg border border-amber-200">
                    <Building2 className="h-5 w-5 text-amber-600 mr-3" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-amber-800">Organization</p>
                      <p className="text-base font-semibold text-amber-900 truncate">
                        {doctorProfile.ngoName || 'Not specified'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {!editing && (
              <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg p-4 border border-indigo-200">
                <div className="flex items-center space-x-3">
                  <Award className="h-6 w-6 text-indigo-600" />
                  <div>
                    <p className="font-medium text-indigo-900">Specialization</p>
                    <p className="text-indigo-800">{doctorProfile.specialization || 'General Health Specialist'}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Performance Analytics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-4 sm:p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm">Total Patients</p>
              <p className="text-2xl sm:text-3xl font-bold">{analytics.totalPatients}</p>
              <p className="text-blue-200 text-xs mt-1">
                {analytics.activePatients} active, {analytics.completedTreatments} completed
              </p>
            </div>
            <Users className="h-8 w-8 text-blue-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-xl p-4 sm:p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-100 text-sm">Avg. Adherence</p>
              <p className="text-2xl sm:text-3xl font-bold">{analytics.avgAdherenceRate}%</p>
              <p className="text-green-200 text-xs mt-1">
                {analytics.avgAdherenceRate >= 85 ? 'Excellent' : analytics.avgAdherenceRate >= 70 ? 'Good' : 'Needs improvement'}
              </p>
            </div>
            <Pill className="h-8 w-8 text-green-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-purple-500 to-purple-600 rounded-xl p-4 sm:p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-purple-100 text-sm">Reports Today</p>
              <p className="text-2xl sm:text-3xl font-bold">{analytics.todayReports}</p>
              <p className="text-purple-200 text-xs mt-1">
                {analytics.totalReports} total reports
              </p>
            </div>
            <MessageSquare className="h-8 w-8 text-purple-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-xl p-4 sm:p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-orange-100 text-sm">Success Rate</p>
              <p className="text-2xl sm:text-3xl font-bold">{analytics.reminderStats.reminderSuccessRate}%</p>
              <p className="text-orange-200 text-xs mt-1">
                Reminder delivery
              </p>
            </div>
            <Target className="h-8 w-8 text-orange-200" />
          </div>
        </div>
      </div>

      {/* Detailed Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Patient Outcomes */}
        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <TrendingUp className="h-6 w-6 text-green-600 mr-3" />
            Patient Outcomes (Last 7 Days)
          </h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="h-3 w-3 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-700">Improving</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-20 h-2 bg-gray-200 rounded-full">
                  <div 
                    className="h-2 bg-green-500 rounded-full transition-all duration-500"
                    style={{ 
                      width: `${analytics.patientOutcomes.improving > 0 ? 
                        (analytics.patientOutcomes.improving / (analytics.patientOutcomes.improving + analytics.patientOutcomes.stable + analytics.patientOutcomes.concerning)) * 100 : 0}%` 
                    }}
                  />
                </div>
                <span className="text-sm font-medium text-gray-900">{analytics.patientOutcomes.improving}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="h-3 w-3 bg-gray-400 rounded-full"></div>
                <span className="text-sm text-gray-700">Stable</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-20 h-2 bg-gray-200 rounded-full">
                  <div 
                    className="h-2 bg-gray-400 rounded-full transition-all duration-500"
                    style={{ 
                      width: `${analytics.patientOutcomes.stable > 0 ? 
                        (analytics.patientOutcomes.stable / (analytics.patientOutcomes.improving + analytics.patientOutcomes.stable + analytics.patientOutcomes.concerning)) * 100 : 0}%` 
                    }}
                  />
                </div>
                <span className="text-sm font-medium text-gray-900">{analytics.patientOutcomes.stable}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="h-3 w-3 bg-red-500 rounded-full"></div>
                <span className="text-sm text-gray-700">Concerning</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-20 h-2 bg-gray-200 rounded-full">
                  <div 
                    className="h-2 bg-red-500 rounded-full transition-all duration-500"
                    style={{ 
                      width: `${analytics.patientOutcomes.concerning > 0 ? 
                        (analytics.patientOutcomes.concerning / (analytics.patientOutcomes.improving + analytics.patientOutcomes.stable + analytics.patientOutcomes.concerning)) * 100 : 0}%` 
                    }}
                  />
                </div>
                <span className="text-sm font-medium text-gray-900">{analytics.patientOutcomes.concerning}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Workload Metrics */}
        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <Activity className="h-6 w-6 text-purple-600 mr-3" />
            Workload Analytics
          </h3>
          
          <div className="space-y-4">
            <div className="bg-purple-50 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-purple-800">Daily Patient Load</p>
                  <p className="text-2xl font-bold text-purple-900">{analytics.workloadMetrics.avgPatientsPerDay}</p>
                </div>
                <Users className="h-6 w-6 text-purple-600" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Peak Hours:</span>
                <span className="text-sm font-medium text-gray-900">
                  {analytics.workloadMetrics.peakHours.join(', ')}
                </span>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Avg. Response Time:</span>
                <span className="text-sm font-medium text-gray-900">
                  {analytics.workloadMetrics.responseTime}
                </span>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Active Treatments:</span>
                <span className="text-sm font-medium text-gray-900">
                  {analytics.activePatients} patients
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
        {/* Reminder Performance */}
        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
            <Bell className="h-5 w-5 text-blue-600 mr-2" />
            Reminder Performance
          </h4>
          
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Total Sent:</span>
              <span className="font-medium text-gray-900">{analytics.reminderStats.totalReminders}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Successful:</span>
              <span className="font-medium text-green-600">{analytics.reminderStats.successfulReminders}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Success Rate:</span>
              <span className={`font-medium ${
                analytics.reminderStats.reminderSuccessRate >= 85 ? 'text-green-600' : 
                analytics.reminderStats.reminderSuccessRate >= 70 ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {analytics.reminderStats.reminderSuccessRate}%
              </span>
            </div>
          </div>
          
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className={`h-2 rounded-full transition-all duration-500 ${
                  analytics.reminderStats.reminderSuccessRate >= 85 ? 'bg-green-500' : 
                  analytics.reminderStats.reminderSuccessRate >= 70 ? 'bg-yellow-500' : 'bg-red-500'
                }`}
                style={{ width: `${analytics.reminderStats.reminderSuccessRate}%` }}
              />
            </div>
          </div>
        </div>

        {/* Alert Management */}
        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
            <AlertTriangle className="h-5 w-5 text-amber-600 mr-2" />
            Alert Management
          </h4>
          
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Total Alerts:</span>
              <span className="font-medium text-gray-900">{analytics.alertStats.totalAlerts}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Unread:</span>
              <span className={`font-medium ${analytics.alertStats.unreadAlerts > 0 ? 'text-red-600' : 'text-green-600'}`}>
                {analytics.alertStats.unreadAlerts}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Critical:</span>
              <span className={`font-medium ${analytics.alertStats.criticalAlerts > 0 ? 'text-red-600' : 'text-green-600'}`}>
                {analytics.alertStats.criticalAlerts}
              </span>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className={`text-center p-2 rounded-lg ${
              analytics.alertStats.unreadAlerts === 0 ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'
            }`}>
              <p className="text-sm font-medium">
                {analytics.alertStats.unreadAlerts === 0 ? '✅ All alerts reviewed' : `⚠️ ${analytics.alertStats.unreadAlerts} alerts need attention`}
              </p>
            </div>
          </div>
        </div>

        {/* Treatment Effectiveness */}
        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
            <Heart className="h-5 w-5 text-red-600 mr-2" />
            Treatment Effectiveness
          </h4>
          
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Completion Rate:</span>
              <span className="font-medium text-gray-900">
                {analytics.totalPatients > 0 ? Math.round((analytics.completedTreatments / analytics.totalPatients) * 100) : 0}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Patient Satisfaction:</span>
              <span className="font-medium text-green-600">
                {analytics.patientOutcomes.improving > analytics.patientOutcomes.concerning ? 'High' : 'Moderate'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Intervention Rate:</span>
              <span className="font-medium text-gray-900">
                {analytics.totalReports > 0 ? Math.round((analytics.alertStats.totalAlerts / analytics.totalReports) * 100) : 0}%
              </span>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className={`text-center p-2 rounded-lg ${
              analytics.avgAdherenceRate >= 85 ? 'bg-green-50 text-green-800' : 
              analytics.avgAdherenceRate >= 70 ? 'bg-yellow-50 text-yellow-800' : 'bg-red-50 text-red-800'
            }`}>
              <p className="text-sm font-medium">
                {analytics.avgAdherenceRate >= 85 ? '🏆 Outstanding performance' : 
                 analytics.avgAdherenceRate >= 70 ? '📈 Good performance' : '⚠️ Room for improvement'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Professional Development & Achievements */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <Award className="h-6 w-6 text-yellow-600 mr-3" />
          Professional Achievements
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Achievement Badges */}
          <div className="bg-gradient-to-r from-yellow-50 to-amber-50 rounded-lg p-4 border border-yellow-200">
            <div className="text-center">
              <div className="h-12 w-12 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <Shield className="h-6 w-6 text-yellow-600" />
              </div>
              <p className="font-medium text-yellow-900">Patient Care Excellence</p>
              <p className="text-xs text-yellow-700 mt-1">
                {analytics.avgAdherenceRate >= 85 ? 'Achieved' : 'In Progress'}
              </p>
            </div>
          </div>

          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-200">
            <div className="text-center">
              <div className="h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <Zap className="h-6 w-6 text-blue-600" />
              </div>
              <p className="font-medium text-blue-900">Quick Responder</p>
              <p className="text-xs text-blue-700 mt-1">
                {analytics.workloadMetrics.responseTime === '< 2 hours' ? 'Achieved' : 'In Progress'}
              </p>
            </div>
          </div>

          <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 border border-green-200">
            <div className="text-center">
              <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <Target className="h-6 w-6 text-green-600" />
              </div>
              <p className="font-medium text-green-900">Treatment Success</p>
              <p className="text-xs text-green-700 mt-1">
                {analytics.completedTreatments >= 5 ? 'Achieved' : `${analytics.completedTreatments}/5 completed`}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-gradient-to-r from-gray-50 to-blue-50 rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Button
            onClick={() => window.dispatchEvent(new CustomEvent('changeTab', { detail: 'patients' }))}
            variant="secondary"
            className="w-full"
          >
            <Users className="h-4 w-4 mr-2" />
            View All Patients
          </Button>
          
          <Button
            onClick={() => window.dispatchEvent(new CustomEvent('changeTab', { detail: 'alerts' }))}
            variant="secondary"
            className="w-full"
          >
            <AlertTriangle className="h-4 w-4 mr-2" />
            Check Alerts
          </Button>
          
          <Button
            onClick={() => window.dispatchEvent(new CustomEvent('changeTab', { detail: 'add-patient' }))}
            variant="secondary"
            className="w-full"
          >
            <User className="h-4 w-4 mr-2" />
            Add New Patient
          </Button>
          
          <Button
            onClick={() => window.dispatchEvent(new CustomEvent('changeTab', { detail: 'analytics' }))}
            variant="secondary"
            className="w-full"
          >
            <BarChart3 className="h-4 w-4 mr-2" />
            View Analytics
          </Button>
        </div>
      </div>

      {/* Professional Information */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Professional Information</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Contact Information</h4>
              <div className="space-y-2 text-sm">
                <div className="flex items-center">
                  <Mail className="h-4 w-4 text-gray-400 mr-2" />
                  <span className="text-gray-600">Email:</span>
                  <span className="ml-2 font-medium text-gray-900">{doctorProfile.email}</span>
                </div>
                <div className="flex items-center">
                  <Phone className="h-4 w-4 text-gray-400 mr-2" />
                  <span className="text-gray-600">Phone:</span>
                  <span className="ml-2 font-medium text-gray-900">{doctorProfile.phone || 'Not provided'}</span>
                </div>
                <div className="flex items-center">
                  <Building2 className="h-4 w-4 text-gray-400 mr-2" />
                  <span className="text-gray-600">Organization:</span>
                  <span className="ml-2 font-medium text-gray-900">{doctorProfile.ngoName || 'Not specified'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Professional Details</h4>
              <div className="space-y-2 text-sm">
                <div className="flex items-center">
                  <Award className="h-4 w-4 text-gray-400 mr-2" />
                  <span className="text-gray-600">Specialization:</span>
                  <span className="ml-2 font-medium text-gray-900">{doctorProfile.specialization || 'General Health'}</span>
                </div>
                <div className="flex items-center">
                  <Calendar className="h-4 w-4 text-gray-400 mr-2" />
                  <span className="text-gray-600">Experience:</span>
                  <span className="ml-2 font-medium text-gray-900">
                    {Math.floor((Date.now() - new Date(doctorProfile.createdAt).getTime()) / (1000 * 60 * 60 * 24))} days with HealthAI
                  </span>
                </div>
                <div className="flex items-center">
                  <Users className="h-4 w-4 text-gray-400 mr-2" />
                  <span className="text-gray-600">Patient Load:</span>
                  <span className="ml-2 font-medium text-gray-900">{analytics.totalPatients} total patients</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}