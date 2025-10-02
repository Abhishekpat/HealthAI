import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  Clock, 
  Smartphone, 
  MessageCircle, 
  Settings, 
  CheckCircle, 
  XCircle, 
  Search,
  Send,
  Wifi,
  WifiOff,
  AlertTriangle,
  RefreshCw,
  Filter,
  Calendar,
  Activity
} from 'lucide-react';
import { usePatients } from '../../contexts/PatientContext';
import Button from '../common/Button';
import ReminderDetailsModal from './ReminderDetailsModal';

interface Reminder {
  _id: string;
  patientId: {
    _id: string;
    name: string;
    phone: string;
    disease: string;
    diseases?: string[];
    assignedDoctor: string;
  };
  medicationName: string;
  dosage: string;
  scheduledTime: string;
  reminderType: 'sms' | 'whatsapp' | 'both';
  status: 'pending' | 'sent' | 'delivered' | 'failed';
  sentAt?: Date;
  deliveredAt?: Date;
  failureReason?: string;
  takenAt?: Date;
  actualStatus?: string;
  twilioStatus?: {
    sms: any;
    whatsapp: any;
  };
  createdAt: Date;
  updatedAt: Date;
}

interface ReminderStats {
  total: number;
  delivered: number;
  sent: number;
  failed: number;
  pending: number;
  successRate: number;
  twilioStats?: {
    smsSuccessRate: number;
    whatsappSuccessRate: number;
    totalSmsSuccess: number;
    totalWhatsappSuccess: number;
  };
  serviceStatus?: any;
}

export default function RemindersPanel() {
  const { patients } = usePatients();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [stats, setStats] = useState<ReminderStats>({
    total: 0,
    delivered: 0,
    sent: 0,
    failed: 0,
    pending: 0,
    successRate: 0
  });
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState<string>('');
  const [selectedReminder, setSelectedReminder] = useState<Reminder | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [twilioStatus, setTwilioStatus] = useState<any>(null);
  const [sendingTest, setSendingTest] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    loadReminders();
    loadStats();
    loadTwilioStatus();
    
    // Set up polling for real-time updates
    const interval = setInterval(() => {
      loadReminders();
      loadStats();
    }, 30000); // Check every 30 seconds
    
    return () => clearInterval(interval);
  }, []);

  const loadReminders = async () => {
    try {
      setError('');
      const response = await fetch('/api/reminders', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const remindersData = await response.json();
        setReminders(remindersData);
        setLastUpdated(new Date());
      } else {
        const errorData = await response.json();
        setError(errorData.message || 'Failed to load reminders');
        console.error('Failed to load reminders');
      }
    } catch (error) {
      console.error('Error loading reminders:', error);
      setError('Network error while loading reminders');
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await fetch('/api/reminders/stats', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const statsData = await response.json();
        setStats(statsData);
      } else {
        console.error('Failed to load reminder stats');
      }
    } catch (error) {
      console.error('Error loading reminder stats:', error);
    }
  };

  const loadTwilioStatus = async () => {
    try {
      const response = await fetch('/api/reminders/service-status', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const statusData = await response.json();
        setTwilioStatus(statusData);
      } else {
        console.error('Failed to load Twilio status');
      }
    } catch (error) {
      console.error('Error loading Twilio status:', error);
    }
  };

  const sendTestReminder = async () => {
    if (!selectedPatient) {
      alert('Please select a patient first');
      return;
    }

    setSendingTest(true);
    setError('');
    
    try {
      const patient = patients.find(p => (p.id || p._id) === selectedPatient);
      if (!patient || !patient.medications || patient.medications.length === 0) {
        alert('Selected patient has no medications');
        return;
      }

      const firstMedication = patient.medications[0];
      const response = await fetch('/api/medications/test-interactive-buttons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          patientId: patient.id || patient._id,
          medicationName: firstMedication.name,
          dosage: firstMedication.dosage,
          scheduledTime: new Date().toTimeString().slice(0, 5) // Current time
        })
      });

      if (response.ok) {
        const result = await response.json();
        alert(`Interactive WhatsApp reminder with buttons sent to ${result.patient}!\n\nThe patient can now:\n• Click "Confirm ✅" button to confirm\n• Click "Cancel ❌" button if they missed it\n• Or reply with text (YES/NO)\n\nResult: ${result.result.success ? '✅ Sent' : '❌ Failed'}\nPending confirmations: ${result.pendingConfirmations}`);
        loadReminders(); // Refresh the list
      } else {
        const error = await response.json();
        setError(`Failed to send test reminder: ${error.message}`);
      }
    } catch (error) {
      console.error('Error sending test interactive WhatsApp with buttons:', error);
      setError('Network error occurred while sending test reminder');
    } finally {
      setSendingTest(false);
    }
  };

  const refreshAllData = async () => {
    setLoading(true);
    await Promise.all([
      loadReminders(),
      loadStats(),
      loadTwilioStatus()
    ]);
    setLoading(false);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'delivered':
      case 'taken':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'sent':
        return <Clock className="h-5 w-5 text-blue-600" />;
      case 'failed':
        return <XCircle className="h-5 w-5 text-red-600" />;
      default:
        return <Clock className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'delivered':
      case 'taken':
        return 'bg-green-50 border-green-200 text-green-800';
      case 'sent':
        return 'bg-blue-50 border-blue-200 text-blue-800';
      case 'failed':
        return 'bg-red-50 border-red-200 text-red-800';
      default:
        return 'bg-gray-50 border-gray-200 text-gray-800';
    }
  };

  const formatStatusText = (status: string) => {
    switch (status) {
      case 'delivered':
      case 'taken':
        return 'Taken';
      case 'sent':
        return 'Sent';
      case 'failed':
        return 'Failed';
      case 'pending':
        return 'Pending';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  const getTwilioStatusSummary = (twilioStatus: any) => {
    if (!twilioStatus) return null;
    
    const smsSuccess = twilioStatus.sms?.success;
    const whatsappSuccess = twilioStatus.whatsapp?.success;
    
    if (smsSuccess && whatsappSuccess) {
      return { icon: '✅', text: 'Both delivered', color: 'text-green-600' };
    } else if (smsSuccess || whatsappSuccess) {
      return { icon: '⚠️', text: 'Partial delivery', color: 'text-amber-600' };
    } else if (twilioStatus.sms || twilioStatus.whatsapp) {
      return { icon: '❌', text: 'Delivery failed', color: 'text-red-600' };
    }
    
    return null;
  };

  // Apply filters
  const filteredReminders = reminders.filter(reminder => {
    // Patient filter
    if (selectedPatient && reminder.patientId._id !== selectedPatient) {
      return false;
    }

    // Status filter
    if (statusFilter !== 'all') {
      const reminderStatus = reminder.actualStatus || reminder.status;
      if (statusFilter === 'taken' && reminderStatus !== 'delivered' && reminderStatus !== 'taken') {
        return false;
      }
      if (statusFilter !== 'taken' && reminderStatus !== statusFilter) {
        return false;
      }
    }

    // Search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      const patientName = reminder.patientId.name.toLowerCase();
      const medicationName = reminder.medicationName.toLowerCase();
      const disease = reminder.patientId.disease.toLowerCase();
      
      if (!patientName.includes(searchLower) && 
          !medicationName.includes(searchLower) && 
          !disease.includes(searchLower)) {
        return false;
      }
    }

    return true;
  });

  // Sort reminders by scheduled time
  const sortedReminders = filteredReminders.sort((a, b) => {
    // First sort by status priority (pending first, then sent, delivered, failed)
    const statusPriority = { pending: 0, sent: 1, delivered: 2, failed: 3 };
    const aStatus = a.actualStatus || a.status;
    const bStatus = b.actualStatus || b.status;
    
    if (statusPriority[aStatus] !== statusPriority[bStatus]) {
      return statusPriority[aStatus] - statusPriority[bStatus];
    }
    
    // Then sort by scheduled time
    return a.scheduledTime.localeCompare(b.scheduledTime);
  });

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      {/* Header with Twilio Status */}
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Medication Reminders</h2>
          <div className="flex flex-col lg:flex-row lg:items-center lg:space-x-4 mt-1 gap-2 lg:gap-0">
            <p className="text-sm text-gray-600">Automated SMS & WhatsApp reminders via Twilio</p>
            <div className="flex items-center space-x-2">
              {twilioStatus?.configured ? (
                <div className="flex items-center text-green-600">
                  <Wifi className="h-4 w-4 mr-1" />
                  <span className="text-sm font-medium">Twilio Connected</span>
                </div>
              ) : (
                <div className="flex items-center text-amber-600">
                  <WifiOff className="h-4 w-4 mr-1" />
                  <span className="text-sm font-medium">Demo Mode</span>
                </div>
              )}
              {lastUpdated && (
                <span className="text-xs text-gray-500 hidden lg:inline">
                  Updated: {lastUpdated.toLocaleTimeString()}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-2 sm:space-y-0 sm:space-x-3 w-full lg:w-auto">
          <Button
            onClick={refreshAllData}
            variant="secondary"
            size="sm"
            disabled={loading}
            className="w-full sm:flex-1 lg:w-auto"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button
            onClick={sendTestReminder}
            variant="secondary"
            size="sm"
            loading={sendingTest}
            disabled={!selectedPatient}
            className="w-full sm:flex-1 lg:w-auto"
          >
            <Send className="h-4 w-4 mr-2" />
            <span className="sm:hidden">Test</span>
            <span className="hidden sm:inline">Test WhatsApp</span>
          </Button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <AlertTriangle className="h-5 w-5 text-red-600 mr-2" />
              <p className="text-red-700">{error}</p>
            </div>
            <button 
              onClick={() => setError('')}
              className="text-red-600 hover:text-red-800"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Enhanced Stats Cards with Twilio Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl p-3 sm:p-4 border border-gray-200">
          <div className="flex items-center">
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-blue-100 rounded-lg flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
              <Bell className="h-5 w-5 text-blue-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Total</p>
              <p className="text-lg sm:text-xl font-bold text-gray-900">{stats.total}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 sm:p-4 border border-gray-200">
          <div className="flex items-center">
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-green-100 rounded-lg flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
              <CheckCircle className="h-5 w-5 text-green-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Taken</p>
              <p className="text-lg sm:text-xl font-bold text-gray-900">{stats.delivered}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 sm:p-4 border border-gray-200">
          <div className="flex items-center">
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-blue-100 rounded-lg flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
              <Clock className="h-5 w-5 text-blue-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Sent</p>
              <p className="text-lg sm:text-xl font-bold text-gray-900">{stats.sent}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 sm:p-4 border border-gray-200">
          <div className="flex items-center">
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-amber-100 rounded-lg flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Pending</p>
              <p className="text-lg sm:text-xl font-bold text-gray-900">{stats.pending}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 sm:p-4 border border-gray-200">
          <div className="flex items-center">
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-red-100 rounded-lg flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
              <XCircle className="h-5 w-5 text-red-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Failed</p>
              <p className="text-lg sm:text-xl font-bold text-gray-900">{stats.failed}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 sm:p-4 border border-gray-200 col-span-2 md:col-span-1">
          <div className="flex items-center">
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-purple-100 rounded-lg flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
              <Activity className="h-5 w-5 text-purple-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Success Rate</p>
              <p className="text-lg sm:text-xl font-bold text-gray-900">{stats.successRate}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Twilio Service Status */}
      {twilioStatus && (
        <div className={`rounded-xl p-4 border-2 ${
          twilioStatus.configured 
            ? 'bg-green-50 border-green-200' 
            : 'bg-amber-50 border-amber-200'
        }`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              {twilioStatus.configured ? (
                <Wifi className="h-5 w-5 text-green-600" />
              ) : (
                <WifiOff className="h-5 w-5 text-amber-600" />
              )}
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${
                  twilioStatus.configured ? 'text-green-800' : 'text-amber-800'
                }`}>
                  Twilio Service {twilioStatus.configured ? 'Active' : 'Demo Mode'}
                </p>
                <p className={`text-xs sm:text-sm ${
                  twilioStatus.configured ? 'text-green-600' : 'text-amber-600'
                }`}>
                  {twilioStatus.configured 
                    ? 'SMS and WhatsApp reminders are being sent via Twilio'
                    : 'Running in demo mode - reminders are logged but not sent'
                  }
                </p>
              </div>
            </div>
            
            {stats.twilioStats && (
              <div className="text-left lg:text-right">
                <div className="flex items-center space-x-4 text-xs sm:text-sm">
                  <div className="flex items-center">
                    <Smartphone className="h-4 w-4 text-blue-600 mr-1" />
                    <span>SMS: {stats.twilioStats.smsSuccessRate}%</span>
                  </div>
                  <div className="flex items-center">
                    <MessageCircle className="h-4 w-4 text-green-600 mr-1" />
                    <span>WhatsApp: {stats.twilioStats.whatsappSuccessRate}%</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <Filter className="h-5 w-5 mr-2 text-blue-600" />
          Filters & Test Controls
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {/* Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by patient, medication..."
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Patient Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Test Patient</label>
            <select
              value={selectedPatient}
              onChange={(e) => setSelectedPatient(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Select for Testing</option>
              {patients.map(patient => {
                const patientId = patient.id || patient._id;
                return (
                  <option key={patientId} value={patientId}>
                    <span className="truncate">{patient.name} - {patient.phone || 'No phone'}</span>
                  </option>
                );
              })}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="sent">Sent</option>
              <option value="taken">Taken</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          {/* Date Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Date</label>
            <input
              type="date"
              defaultValue={new Date().toISOString().split('T')[0]}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Test Controls */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Test Controls</label>
            <Button
              onClick={sendTestReminder}
              loading={sendingTest}
              disabled={!selectedPatient}
              size="sm"
              className="w-full"
            >
              <Send className="h-4 w-4 mr-2" />
              <span className="lg:hidden">Send Test</span>
              <span className="hidden lg:inline">Send Test Reminder</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Reminders List */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-4 sm:p-6 border-b border-gray-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-gray-900">
              Today's Medication Reminders ({sortedReminders.length})
            </h3>
            {loading && (
              <div className="flex items-center text-sm text-gray-600 justify-center sm:justify-start">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                Loading...
              </div>
            )}
          </div>
        </div>

        <div className="divide-y divide-gray-200">
          {loading ? (
            <div className="p-12 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading reminders...</p>
            </div>
          ) : sortedReminders.length === 0 ? (
            <div className="p-12 text-center">
              <Bell className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Reminders Found</h3>
              <p className="text-gray-600 text-sm sm:text-base">
                {searchTerm || selectedPatient || statusFilter !== 'all' 
                  ? 'No reminders match your current filters.'
                  : 'No medication reminders scheduled for today.'
                }
              </p>
              {!searchTerm && !selectedPatient && statusFilter === 'all' && (
                <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-blue-800 text-sm">
                    Reminders are automatically generated daily at midnight for all active patients with medications.
                  </p>
                </div>
              )}
            </div>
          ) : (
            sortedReminders.map((reminder) => {
              const patient = reminder.patientId;
              const displayStatus = reminder.actualStatus || reminder.status;
              const twilioSummary = getTwilioStatusSummary(reminder.twilioStatus);
              
              return (
                <div key={reminder._id} className="p-4 sm:p-6 hover:bg-gray-50 transition-colors">
                  {/* Mobile Layout */}
                  <div className="block md:hidden">
                    {/* Header Section */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-start space-x-3 flex-1 min-w-0">
                        <div className="flex-shrink-0 mt-0.5">
                          {getStatusIcon(displayStatus)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-900 text-base truncate">{patient.name}</h4>
                          <p className="text-sm text-gray-600 truncate">{patient.disease}</p>
                        </div>
                      </div>
                      <div className="flex-shrink-0 ml-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(displayStatus)}`}>
                          {formatStatusText(displayStatus)}
                        </span>
                      </div>
                    </div>

                    {/* Time and Medication Section */}
                    <div className="mb-3">
                      <button
                        onClick={() => setSelectedReminder(reminder)}
                        className="text-lg font-bold text-blue-600 hover:text-blue-700 underline mb-1"
                      >
                        {reminder.scheduledTime}
                      </button>
                      <p className="text-sm text-gray-700">
                        <span className="font-medium">{reminder.medicationName}</span> - {reminder.dosage}
                      </p>
                    </div>

                    {/* Service Type Indicators */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        {(reminder.reminderType === 'sms' || reminder.reminderType === 'both') && (
                          <div className="flex items-center bg-blue-100 px-2 py-1 rounded-md">
                            <Smartphone className="h-3 w-3 text-blue-600 mr-1" />
                            <span className="text-xs font-medium text-blue-600">SMS</span>
                          </div>
                        )}
                        {(reminder.reminderType === 'whatsapp' || reminder.reminderType === 'both') && (
                          <div className="flex items-center bg-green-100 px-2 py-1 rounded-md">
                            <MessageCircle className="h-3 w-3 text-green-600 mr-1" />
                            <span className="text-xs font-medium text-green-600">WhatsApp</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Delivery Status */}
                    <div className="space-y-1">
                      {reminder.twilioStatus?.sms && (
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center space-x-1">
                            <Smartphone className="h-3 w-3 text-blue-600" />
                            <span className="text-gray-600">SMS</span>
                          </div>
                          <span className={`font-medium ${
                            reminder.twilioStatus.sms.success ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {reminder.twilioStatus.sms.success ? '✅ Delivered' : '❌ Failed'}
                          </span>
                        </div>
                      )}
                      
                      {reminder.twilioStatus?.whatsapp && (
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center space-x-1">
                            <MessageCircle className="h-3 w-3 text-green-600" />
                            <span className="text-gray-600">WhatsApp</span>
                          </div>
                          <span className={`font-medium ${
                            reminder.twilioStatus.whatsapp.success ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {reminder.twilioStatus.whatsapp.success ? '✅ Delivered' : '❌ Failed'}
                          </span>
                        </div>
                      )}
                      
                      {reminder.takenAt && (
                        <p className="text-xs text-green-600 font-medium">
                          ✅ Taken at {new Date(reminder.takenAt).toLocaleTimeString()}
                        </p>
                      )}
                      
                      {reminder.sentAt && (
                        <p className="text-xs text-blue-600">
                          📤 Sent at {new Date(reminder.sentAt).toLocaleTimeString()}
                        </p>
                      )}
                      
                      {reminder.failureReason && (
                        <p className="text-xs text-red-600">
                          ❌ Failed: {reminder.failureReason}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Tablet and Desktop Layout */}
                  <div className="hidden md:flex md:items-center justify-between">
                    <div className="flex items-start lg:items-center space-x-3 lg:space-x-4 flex-1 min-w-0">
                      <div className="flex-shrink-0">
                        {getStatusIcon(displayStatus)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:space-x-3 gap-1 lg:gap-0 mb-2">
                          <h4 className="font-medium text-gray-900">{patient.name}</h4>
                          <span className="text-sm text-gray-500 hidden lg:inline">•</span>
                          <span className="text-sm text-gray-600">{patient.disease}</span>
                          <span className="text-sm text-gray-500 hidden lg:inline">•</span>
                          <button
                            onClick={() => setSelectedReminder(reminder)}
                            className="text-sm font-medium text-blue-600 hover:text-blue-700 underline"
                          >
                            {reminder.scheduledTime}
                          </button>
                        </div>
                        
                        <p className="text-sm text-gray-600 mb-2">
                          <span className="font-medium">{reminder.medicationName}</span> - {reminder.dosage}
                        </p>
                        
                        {/* Enhanced Twilio Status Indicators */}
                        <div className="flex items-center space-x-4 mt-2 flex-wrap gap-2">
                          {reminder.twilioStatus?.sms && (
                            <div className="flex items-center space-x-1">
                              <Smartphone className="h-3 w-3 text-blue-600" />
                              <span className={`text-xs font-medium ${
                                reminder.twilioStatus.sms.success ? 'text-green-600' : 'text-red-600'
                              }`}>
                                SMS: {reminder.twilioStatus.sms.success ? '✅' : '❌'}
                              </span>
                            </div>
                          )}
                          
                          {reminder.twilioStatus?.whatsapp && (
                            <div className="flex items-center space-x-1">
                              <MessageCircle className="h-3 w-3 text-green-600" />
                              <span className={`text-xs font-medium ${
                                reminder.twilioStatus.whatsapp.success ? 'text-green-600' : 'text-red-600'
                              }`}>
                                WhatsApp: {reminder.twilioStatus.whatsapp.success ? '✅' : '❌'}
                              </span>
                            </div>
                          )}

                          {twilioSummary && (
                            <div className={`text-xs font-medium ${twilioSummary.color}`}>
                              {twilioSummary.icon} {twilioSummary.text}
                            </div>
                          )}
                        </div>
                        
                        {reminder.takenAt && (
                          <p className="text-xs text-green-600 mt-1">
                            ✅ Taken at {new Date(reminder.takenAt).toLocaleTimeString()}
                          </p>
                        )}
                        
                        {reminder.sentAt && (
                          <p className="text-xs text-blue-600 mt-1">
                            📤 Sent at {new Date(reminder.sentAt).toLocaleTimeString()}
                          </p>
                        )}
                        
                        {reminder.failureReason && (
                          <p className="text-xs text-red-600 mt-1">
                            ❌ Failed: {reminder.failureReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col lg:flex-row lg:items-center justify-between lg:justify-end gap-3 lg:space-x-3">
                      <div className="flex items-center space-x-2 order-2 lg:order-1">
                        {(reminder.reminderType === 'sms' || reminder.reminderType === 'both') && (
                          <div className="p-1 rounded bg-blue-100" title="SMS Reminder">
                            <Smartphone className="h-4 w-4 text-blue-600" />
                          </div>
                        )}
                        {(reminder.reminderType === 'whatsapp' || reminder.reminderType === 'both') && (
                          <div className="p-1 rounded bg-green-100" title="WhatsApp Reminder">
                            <MessageCircle className="h-4 w-4 text-green-600" />
                          </div>
                        )}
                      </div>
                      
                      <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(displayStatus)} order-1 lg:order-2 w-fit`}>
                        {formatStatusText(displayStatus)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Summary Information */}
      {!loading && sortedReminders.length > 0 && (
        <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl p-4 border border-blue-200">
          <div className="flex items-center space-x-3">
            <Settings className="h-5 w-5 text-blue-600" />
            <div>
              <h4 className="font-medium text-gray-900">Reminder System Information</h4>
              <p className="text-sm text-gray-600 mt-1">
                Reminders are automatically generated daily and sent via both SMS and WhatsApp. 
                Patients can confirm medication intake by replying to messages or clicking interactive buttons.
              </p>
              <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                <span>• Auto-generated at midnight</span>
                <span>• Interactive WhatsApp buttons</span>
                <span>• Real-time status updates</span>
                <span>• Multi-language support</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reminder Details Modal */}
      {selectedReminder && (
        <ReminderDetailsModal
          reminder={selectedReminder}
          patient={selectedReminder.patientId}
          onClose={() => setSelectedReminder(null)}
        />
      )}
    </div>
  );
}