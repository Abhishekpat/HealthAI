import React, { useState, useEffect } from 'react';
import { Clock, Pill, CheckCircle, XCircle, AlertCircle, Smartphone, MessageCircle, Wifi,Bell } from 'lucide-react';
import Button from '../common/Button';

interface Medication {
  name: string;
  dosage: string;
  schedule: string;
  timeOfDay: string[];
  disease?: string;
}

interface PatientProfile {
  id: string;
  name: string;
  disease: string;
  diseases?: string[];
  medications: Medication[];
}

interface MedicationRemindersProps {
  patient: PatientProfile;
}

interface MedicationSchedule {
  id: string;
  medicationName: string;
  dosage: string;
  scheduledTime: string;
  scheduledDate: Date;
  status: 'pending' | 'taken' | 'missed' | 'late';
  takenAt?: Date;
  notes: string;
  disease?: string;
  reminderStatus?: string;
  reminderSent?: Date;
  twilioStatus?: {
    sms?: {
      success: boolean;
      messageId: string;
      error?: string;
    };
    whatsapp?: {
      success: boolean;
      messageId: string;
      error?: string;
    };
  };
}

export default function MedicationReminders({ patient }: MedicationRemindersProps) {
  const [todaySchedule, setTodaySchedule] = useState<MedicationSchedule[]>([]);
  const [adherenceStats, setAdherenceStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTodaySchedule();
    loadAdherenceStats();
    
    // Set up polling for real-time updates
    const interval = setInterval(() => {
      loadTodaySchedule();
      loadAdherenceStats();
    }, 10000); // Check every 10 seconds for faster WhatsApp updates
    
    return () => clearInterval(interval);
  }, [patient]);

  const loadTodaySchedule = async () => {
    try {
      const response = await fetch('/api/medications/schedule', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const schedule = await response.json();
        setTodaySchedule(schedule);
      } else {
        console.error('Failed to load medication schedule');
      }
    } catch (error) {
      console.error('Error loading medication schedule:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAdherenceStats = async () => {
    try {
      const response = await fetch(`/api/medications/adherence/${patient.id}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setAdherenceStats(data);
      }
    } catch (error) {
      console.error('Error loading adherence stats:', error);
    }
  };

  const markMedicationTaken = async (scheduleItem: MedicationSchedule, source = 'app') => {
    try {
      const response = await fetch('/api/medications/log', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          medicationName: scheduleItem.medicationName,
          dosage: scheduleItem.dosage,
          scheduledTime: scheduleItem.scheduledTime,
          status: 'taken',
          notes: source === 'whatsapp' ? 'Confirmed via WhatsApp' : 'Marked as taken via app'
        })
      });

      if (response.ok) {
        const updatedLog = await response.json();
        
        // Update local state
        setTodaySchedule(prev => prev.map(item => 
          item.id === scheduleItem.id 
            ? { 
                ...item, 
                status: 'taken', 
                takenAt: new Date(updatedLog.takenAt),
                id: updatedLog._id ,
                notes: updatedLog.notes
              }
            : item
        ));

        // Reload adherence stats
        loadAdherenceStats();
        
        // Show success message for WhatsApp confirmations
        if (source === 'whatsapp') {
          console.log(`✅ Medication ${scheduleItem.medicationName} marked as taken via WhatsApp`);
        }
      } else {
        throw new Error('Failed to log medication');
      }
    } catch (error) {
      console.error('Error logging medication:', error);
      alert('Failed to log medication. Please try again.');
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'taken':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'missed':
      case 'late':
        return <XCircle className="h-5 w-5 text-red-600" />;
      default:
        return <Clock className="h-5 w-5 text-amber-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'taken':
        return 'border-green-200 bg-green-50';
      case 'missed':
      case 'late':
        return 'border-red-200 bg-red-50';
      default:
        return 'border-amber-200 bg-amber-50';
    }
  };

  const getReminderStatusIcon = (reminderStatus: string, twilioStatus: any) => {
    if (!twilioStatus) return null;
    
    const smsSuccess = twilioStatus.sms?.success;
    const whatsappSuccess = twilioStatus.whatsapp?.success;
    
    return (
      <div className="flex items-center space-x-1">
        {twilioStatus.sms && (
          <div className={`p-1 rounded ${smsSuccess ? 'bg-green-100' : 'bg-red-100'}`}>
            <Smartphone className={`h-3 w-3 ${smsSuccess ? 'text-green-600' : 'text-red-600'}`} />
          </div>
        )}
        {twilioStatus.whatsapp && (
          <div className={`p-1 rounded ${whatsappSuccess ? 'bg-green-100' : 'bg-red-100'}`}>
            <MessageCircle className={`h-3 w-3 ${whatsappSuccess ? 'text-green-600' : 'text-red-600'}`} />
          </div>
        )}
      </div>
    );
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

  return (
    <div className="space-y-6">
      {/* Enhanced Adherence Overview with Twilio Stats */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900">Medication Overview</h2>
          <div className="flex items-center space-x-2 sm:space-x-3">
            {patient.treatmentEndDate && (
              <div className={`px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-medium ${
                patient.treatmentCompleted ? 'bg-green-100 text-green-800' :
                new Date(patient.treatmentEndDate) <= new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) ? 'bg-amber-100 text-amber-800' :
                'bg-blue-100 text-blue-800'
              }`}>
                <span className="hidden sm:inline">
                  {patient.treatmentCompleted ? 'Treatment Completed' :
                   new Date(patient.treatmentEndDate) <= new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) ? 'Ending Soon' :
                   `${Math.ceil((new Date(patient.treatmentEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))} days left`}
                </span>
                <span className="sm:hidden">
                  {patient.treatmentCompleted ? 'Done' :
                   new Date(patient.treatmentEndDate) <= new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) ? 'Soon' :
                   `${Math.ceil((new Date(patient.treatmentEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))}d`}
                </span>
              </div>
            )}
            <div className={`px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-medium ${
              (adherenceStats?.adherenceRate || 0) >= 90 ? 'bg-green-100 text-green-800' :
              (adherenceStats?.adherenceRate || 0) >= 70 ? 'bg-yellow-100 text-yellow-800' :
              'bg-red-100 text-red-800'
            }`}>
              {adherenceStats?.adherenceRate || 0}% Adherence
            </div>
            {adherenceStats?.reminderStats?.twilioEnabled && (
              <div className="flex items-center text-green-600 hidden sm:flex">
                <Wifi className="h-4 w-4 mr-1" />
                <span className="text-sm">Twilio Active</span>
              </div>
            )}
          </div>
        </div>
        
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-blue-50 rounded-lg p-3 sm:p-4">
            <div className="flex items-center">
              <Pill className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 mr-2 sm:mr-3 flex-shrink-0" />
              <div>
                <p className="text-xs sm:text-sm text-blue-600 font-medium">Active Meds</p>
                <p className="text-xl sm:text-2xl font-bold text-blue-900">{patient.medications?.length || 0}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-green-50 rounded-lg p-3 sm:p-4">
            <div className="flex items-center">
              <CheckCircle className="h-5 w-5 sm:h-6 sm:w-6 text-green-600 mr-2 sm:mr-3 flex-shrink-0" />
              <div>
                <p className="text-xs sm:text-sm text-green-600 font-medium">Taken Today</p>
                <p className="text-xl sm:text-2xl font-bold text-green-900">
                  {todaySchedule.filter(item => item.status === 'taken').length}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-amber-50 rounded-lg p-3 sm:p-4">
            <div className="flex items-center">
              <AlertCircle className="h-5 w-5 sm:h-6 sm:w-6 text-amber-600 mr-2 sm:mr-3 flex-shrink-0" />
              <div>
                <p className="text-xs sm:text-sm text-amber-600 font-medium">Pending</p>
                <p className="text-xl sm:text-2xl font-bold text-amber-900">
                  {todaySchedule.filter(item => item.status === 'pending').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-purple-50 rounded-lg p-3 sm:p-4 col-span-2 lg:col-span-1">
            <div className="flex items-center">
              <Smartphone className="h-5 w-5 sm:h-6 sm:w-6 text-purple-600 mr-2 sm:mr-3 flex-shrink-0" />
              <div>
                <p className="text-xs sm:text-sm text-purple-600 font-medium">Reminders Sent</p>
                <p className="text-xl sm:text-2xl font-bold text-purple-900">
                  {adherenceStats?.reminderStats?.successfulReminders || 0}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Treatment Progress Bar */}
        {patient.treatmentDuration && patient.treatmentStartDate && (
          <div className="mt-4 p-3 sm:p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs sm:text-sm font-medium text-gray-700">Treatment Progress</p>
              <p className="text-xs sm:text-sm text-gray-600">
                {Math.max(0, Math.ceil((new Date(patient.treatmentEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))} days remaining
              </p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className={`h-2 rounded-full transition-all duration-500 ${
                  patient.treatmentCompleted ? 'bg-green-500' : 'bg-blue-500'
                }`}
                style={{ 
                  width: `${Math.min(100, Math.max(0, 
                    ((Date.now() - new Date(patient.treatmentStartDate).getTime()) / 
                     (new Date(patient.treatmentEndDate).getTime() - new Date(patient.treatmentStartDate).getTime())) * 100
                  ))}%` 
                }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-500 mt-1 gap-2">
              <span>Started: {new Date(patient.treatmentStartDate).toLocaleDateString()}</span>
              <span>Ends: {new Date(patient.treatmentEndDate).toLocaleDateString()}</span>
            </div>
          </div>
        )}

        {/* Reminder Success Rate */}
        {adherenceStats?.reminderStats && (
          <div className="mt-4 p-3 sm:p-4 bg-gray-50 rounded-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs sm:text-sm font-medium text-gray-700">Reminder Delivery Success Rate</p>
                <p className="text-xs text-gray-600">
                  {adherenceStats.reminderStats.successfulReminders} of {adherenceStats.reminderStats.totalReminders} reminders delivered
                </p>
              </div>
              <div className="text-right">
                <p className="text-base sm:text-lg font-bold text-gray-900">
                  {adherenceStats.reminderStats.reminderSuccessRate}%
                </p>
                <p className="text-xs text-gray-600">
                  {adherenceStats.reminderStats.twilioEnabled ? 'via Twilio' : 'Demo mode'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Today's Schedule with Enhanced Twilio Status */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Today's Schedule</h3>
        
        {todaySchedule.length === 0 ? (
          <div className="text-center py-8">
            <Pill className="h-12 w-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600">No medications scheduled for today</p>
          </div>
        ) : (
          <div className="space-y-3">
            {todaySchedule.map((item) => (
              <div key={item.id} className={`border-2 rounded-lg p-3 sm:p-4 transition-all ${getStatusColor(item.status)}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    {getStatusIcon(item.status)}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-2 gap-1">
                        <p className="font-medium text-gray-900">{item.medicationName}</p>
                        <span className="text-sm text-gray-500">({item.dosage})</span>
                        {item.disease && (
                          <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full w-fit">
                            {item.disease}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-4 gap-1 mt-1">
                        <p className="text-sm text-gray-600">
                          Scheduled for {item.scheduledTime}
                          {item.takenAt && (
                            <span className="text-green-600 sm:ml-2 block sm:inline">
                              • Taken at {new Date(item.takenAt).toLocaleTimeString()}
                            </span>
                          )}
                        </p>
                        
                        {/* Twilio Status Indicators */}
                        {item.twilioStatus && (
                          <div className="flex items-center space-x-2 flex-wrap">
                            {getReminderStatusIcon(item.reminderStatus, item.twilioStatus)}
                            {item.reminderSent && (
                              <span className="text-xs text-blue-600 hidden sm:inline">
                                Reminder sent at {new Date(item.reminderSent).toLocaleTimeString()}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {item.status === 'pending' && (
                    <Button
                      size="sm"
                      onClick={() => markMedicationTaken(item)}
                      className="w-full sm:w-auto sm:ml-4"
                    >
                      <span className="sm:hidden">Mark Taken</span>
                      <span className="hidden sm:inline">Mark as Taken</span>
                    </Button>
                  )}
                </div>

                {/* Detailed Twilio Status */}
                {item.twilioStatus && (item.twilioStatus.sms || item.twilioStatus.whatsapp) && (
                  <div className="mt-3 pt-3 border-t border-gray-200 hidden sm:block">
                    <div className="flex items-center space-x-4 text-xs flex-wrap gap-2">
                      {item.twilioStatus.sms && (
                        <div className="flex items-center space-x-1">
                          <Smartphone className="h-3 w-3 text-blue-600" />
                          <span className={item.twilioStatus.sms.success ? 'text-green-600' : 'text-red-600'}>
                            SMS: {item.twilioStatus.sms.success ? 'Delivered' : 'Failed'}
                          </span>
                        </div>
                      )}
                      {item.twilioStatus.whatsapp && (
                        <div className="flex items-center space-x-1">
                          <MessageCircle className="h-3 w-3 text-green-600" />
                          <span className={item.twilioStatus.whatsapp.success ? 'text-green-600' : 'text-red-600'}>
                            WhatsApp: {item.twilioStatus.whatsapp.success ? 'Delivered' : 'Failed'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Medication List */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Your Medications</h3>
        
        {!patient.medications || patient.medications.length === 0 ? (
          <div className="text-center py-8">
            <Pill className="h-12 w-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600">No medications prescribed yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {patient.medications.map((med, index) => (
              <div key={index} className="border border-gray-200 rounded-lg p-3 sm:p-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-3 gap-1 sm:gap-0 mb-2">
                      <h4 className="font-medium text-gray-900">{med.name}</h4>
                      <span className="text-sm text-gray-600">({med.dosage})</span>
                      {med.disease && (
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full w-fit">
                          {med.disease}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mb-2">Schedule: {med.schedule}</p>
                    {med.instructions && (
                      <p className="text-sm text-blue-600 mb-2">Instructions: {med.instructions}</p>
                    )}
                    <div className="flex flex-wrap gap-1 sm:gap-2">
                      {(med.timeOfDay || []).map((time, timeIndex) => (
                        <span key={timeIndex} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                          {time}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reminder Information */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl p-4 sm:p-6 border border-blue-200">
        <div className="flex items-start space-x-4">
          <div className="h-10 w-10 sm:h-12 sm:w-12 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <Bell className="h-6 w-6 text-blue-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-2">Automatic Reminders</h3>
            <p className="text-sm sm:text-base text-gray-700 mb-3">
              You'll receive automatic SMS and WhatsApp reminders for each medication at the scheduled times. 
              When you receive a reminder, you can:
            </p>
            <div className="space-y-1 sm:space-y-2 text-xs sm:text-sm text-gray-700 mb-3">
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                <span>Reply <strong>"YES"</strong> or <strong>"TAKEN"</strong> to WhatsApp/SMS</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                <span>Click the <strong>"Confirm ✅"</strong> button in WhatsApp</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
                <span>Use the <strong>"Mark as Taken"</strong> button in this app</span>
              </div>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-lg p-2 sm:p-3">
              <p className="text-xs sm:text-sm text-green-800">
                <strong>✨ Auto-Sync:</strong> Your dashboard updates automatically when you reply to WhatsApp messages!
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:gap-6 text-xs sm:text-sm mt-2">
              <div className="flex items-center space-x-2">
                <Smartphone className="h-4 w-4 text-blue-600" />
                <span className="text-gray-600">SMS Reminders</span>
              </div>
              <div className="flex items-center space-x-2">
                <MessageCircle className="h-4 w-4 text-green-600" />
                <span className="text-gray-600">WhatsApp Reminders</span>
              </div>
              <div className="flex items-center space-x-2 hidden sm:flex">
                <Wifi className="h-4 w-4 text-purple-600" />
                <span className="text-gray-600">Powered by Twilio</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}