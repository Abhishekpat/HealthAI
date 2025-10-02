import React from 'react';
import { 
  X, 
  Clock, 
  CheckCircle, 
  XCircle, 
  Smartphone, 
  MessageCircle, 
  Calendar, 
  Pill,
  Wifi,
  AlertTriangle,
  Send
} from 'lucide-react';
import Button from '../common/Button';

interface ReminderDetailsModalProps {
  reminder: {
    _id: string;
    patientId: {
      _id: string;
      name: string;
      phone: string;
      disease: string;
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
      sms: {
        success: boolean;
        messageId: string;
        status: string;
        error?: string;
      };
      whatsapp: {
        success: boolean;
        messageId: string;
        status: string;
        error?: string;
      };
    };
  };
  patient: {
    name: string;
    phone: string;
    disease: string;
  };
  onClose: () => void;
}

export default function ReminderDetailsModal({ reminder, patient, onClose }: ReminderDetailsModalProps) {
  const displayStatus = reminder.actualStatus || reminder.status;
  
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'delivered':
      case 'taken':
        return <CheckCircle className="h-6 w-6 text-green-600" />;
      case 'sent':
        return <Clock className="h-6 w-6 text-blue-600" />;
      case 'failed':
        return <XCircle className="h-6 w-6 text-red-600" />;
      default:
        return <Clock className="h-6 w-6 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'delivered':
      case 'taken':
        return 'text-green-800 bg-green-50 border-green-200';
      case 'sent':
        return 'text-blue-800 bg-blue-50 border-blue-200';
      case 'failed':
        return 'text-red-800 bg-red-50 border-red-200';
      default:
        return 'text-gray-800 bg-gray-50 border-gray-200';
    }
  };

  const formatStatus = (status: string) => {
    if (status === 'delivered' || status === 'taken') return 'Taken';
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Reminder Details</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Status Overview */}
          <div className="flex items-center justify-center">
            <div className={`flex items-center space-x-3 px-4 py-3 rounded-xl border-2 ${getStatusColor(displayStatus)}`}>
              {getStatusIcon(displayStatus)}
              <div>
                <p className="font-semibold text-lg">{formatStatus(displayStatus)}</p>
                <p className="text-sm opacity-75">
                  {displayStatus === 'delivered' || displayStatus === 'taken' ? 'Medication confirmed taken' :
                   displayStatus === 'sent' ? 'Reminder sent, awaiting confirmation' :
                   displayStatus === 'failed' ? 'Reminder delivery failed' :
                   'Reminder pending'}
                </p>
              </div>
            </div>
          </div>

          {/* Patient Information */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-3">Patient Information</h3>
            <div className="grid grid-cols-1 gap-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Patient Name:</span>
                <span className="font-medium text-gray-900">{patient.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Phone Number:</span>
                <span className="font-medium text-gray-900">{patient.phone || 'Not available'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Condition:</span>
                <span className="font-medium text-gray-900">{patient.disease}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Reminder Type:</span>
                <div className="flex items-center space-x-2">
                  {(reminder.reminderType === 'sms' || reminder.reminderType === 'both') && (
                    <Smartphone className="h-4 w-4 text-blue-600" />
                  )}
                  {(reminder.reminderType === 'whatsapp' || reminder.reminderType === 'both') && (
                    <MessageCircle className="h-4 w-4 text-green-600" />
                  )}
                  <span className="font-medium text-gray-900 capitalize">{reminder.reminderType}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Medication Details */}
          <div className="bg-blue-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
              <Pill className="h-5 w-5 text-blue-600 mr-2" />
              Medication Details
            </h3>
            <div className="grid grid-cols-1 gap-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Medication:</span>
                <span className="font-medium text-gray-900">{reminder.medicationName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Dosage:</span>
                <span className="font-medium text-gray-900">{reminder.dosage}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Scheduled Time:</span>
                <span className="font-medium text-gray-900">{reminder.scheduledTime}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Date:</span>
                <span className="font-medium text-gray-900">{new Date().toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          {/* Twilio Status Details */}
          {reminder.twilioStatus && (
            <div className="bg-purple-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                <Wifi className="h-5 w-5 text-purple-600 mr-2" />
                Twilio Delivery Status
              </h3>
              
              <div className="space-y-3">
                {/* SMS Status */}
                {reminder.twilioStatus.sms && (
                  <div className="flex items-center justify-between p-3 bg-white rounded-lg border">
                    <div className="flex items-center space-x-3">
                      <Smartphone className="h-5 w-5 text-blue-600" />
                      <div>
                        <p className="font-medium text-gray-900">SMS</p>
                        <p className="text-sm text-gray-600">
                          {reminder.twilioStatus.sms.success ? 'Delivered successfully' : 'Delivery failed'}
                        </p>
                        {reminder.twilioStatus.sms.messageId && (
                          <p className="text-xs text-gray-500 font-mono">
                            ID: {reminder.twilioStatus.sms.messageId}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                      reminder.twilioStatus.sms.success 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {reminder.twilioStatus.sms.success ? '✅ Success' : '❌ Failed'}
                    </div>
                  </div>
                )}

                {/* WhatsApp Status */}
                {reminder.twilioStatus.whatsapp && (
                  <div className="flex items-center justify-between p-3 bg-white rounded-lg border">
                    <div className="flex items-center space-x-3">
                      <MessageCircle className="h-5 w-5 text-green-600" />
                      <div>
                        <p className="font-medium text-gray-900">WhatsApp</p>
                        <p className="text-sm text-gray-600">
                          {reminder.twilioStatus.whatsapp.success ? 'Delivered successfully' : 'Delivery failed'}
                        </p>
                        {reminder.twilioStatus.whatsapp.messageId && (
                          <p className="text-xs text-gray-500 font-mono">
                            ID: {reminder.twilioStatus.whatsapp.messageId}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                      reminder.twilioStatus.whatsapp.success 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {reminder.twilioStatus.whatsapp.success ? '✅ Success' : '❌ Failed'}
                    </div>
                  </div>
                )}

                {/* Error Details */}
                {(reminder.twilioStatus.sms?.error || reminder.twilioStatus.whatsapp?.error) && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                    <div className="flex items-start space-x-2">
                      <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-red-800">Delivery Errors:</p>
                        {reminder.twilioStatus.sms?.error && (
                          <p className="text-xs text-red-700 mt-1">SMS: {reminder.twilioStatus.sms.error}</p>
                        )}
                        {reminder.twilioStatus.whatsapp?.error && (
                          <p className="text-xs text-red-700 mt-1">WhatsApp: {reminder.twilioStatus.whatsapp.error}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Timeline */}
          <div className="space-y-3">
            <h3 className="font-semibold text-gray-900">Timeline</h3>
            
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <div className="h-6 w-6 bg-blue-100 rounded-full flex items-center justify-center">
                  <Calendar className="h-3 w-3 text-blue-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900 text-sm">Reminder Scheduled</p>
                  <p className="text-xs text-gray-600">For {reminder.scheduledTime} today</p>
                </div>
              </div>

              {reminder.sentAt && (
                <div className="flex items-center space-x-3">
                  <div className="h-6 w-6 bg-blue-100 rounded-full flex items-center justify-center">
                    <Send className="h-3 w-3 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Reminder Sent via Twilio</p>
                    <p className="text-xs text-gray-600">
                      {new Date(reminder.sentAt).toLocaleTimeString()} via {reminder.reminderType}
                    </p>
                  </div>
                </div>
              )}

              {(reminder.deliveredAt || reminder.takenAt) && (
                <div className="flex items-center space-x-3">
                  <div className="h-6 w-6 bg-green-100 rounded-full flex items-center justify-center">
                    <CheckCircle className="h-3 w-3 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Medication Taken</p>
                    <p className="text-xs text-gray-600">
                      Confirmed at {new Date(reminder.deliveredAt || reminder.takenAt).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              )}

              {reminder.failureReason && (
                <div className="flex items-center space-x-3">
                  <div className="h-6 w-6 bg-red-100 rounded-full flex items-center justify-center">
                    <XCircle className="h-3 w-3 text-red-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Delivery Failed</p>
                    <p className="text-xs text-gray-600">{reminder.failureReason}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end pt-4 border-t border-gray-200">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}