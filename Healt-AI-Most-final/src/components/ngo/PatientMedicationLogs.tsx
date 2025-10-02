import React, { useState, useEffect } from 'react';
import { X, Pill, CheckCircle, XCircle, Clock, Calendar, Download, TrendingUp } from 'lucide-react';
import { usePatients } from '../../contexts/PatientContext';
import Button from '../common/Button';

interface PatientMedicationLogsProps {
  patientId: string;
  onClose: () => void;
}

interface DoseLog {
  _id: string;
  medicationName: string;
  dosage: string;
  scheduledTime: string;
  scheduledDate: string;
  status: 'taken' | 'missed' | 'late';
  takenAt?: string;
  notes: string;
}

interface AdherenceStats {
  totalDoses: number;
  takenDoses: number;
  missedDoses: number;
  lateDoses: number;
  adherenceRate: number;
  period: string;
}

export default function PatientMedicationLogs({ patientId, onClose }: PatientMedicationLogsProps) {
  const { patients } = usePatients();
  const [logs, setLogs] = useState<DoseLog[]>([]);
  const [adherenceStats, setAdherenceStats] = useState<AdherenceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('7'); // days

  const patient = patients.find(p => p.id === patientId);

  useEffect(() => {
    loadMedicationLogs();
    loadAdherenceStats();
  }, [patientId, dateRange]);

  const loadMedicationLogs = async () => {
    try {
      const response = await fetch(`/api/medications/logs/${patientId}?limit=50`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setLogs(data);
      }
    } catch (error) {
      console.error('Error loading medication logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAdherenceStats = async () => {
    try {
      const response = await fetch(`/api/medications/adherence/${patientId}?days=${dateRange}`, {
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

  const exportLogs = () => {
    const csvData = logs.map(log => ({
      Date: new Date(log.scheduledDate).toLocaleDateString(),
      Medication: log.medicationName,
      Dosage: log.dosage,
      'Scheduled Time': log.scheduledTime,
      Status: log.status,
      'Taken At': log.takenAt ? new Date(log.takenAt).toLocaleString() : '',
      Notes: log.notes
    }));

    const csvContent = [
      Object.keys(csvData[0] || {}).join(','),
      ...csvData.map(row => Object.values(row).map(val => `"${val}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${patient?.name}-medication-logs-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'taken':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'missed':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'late':
        return <Clock className="h-5 w-5 text-amber-600" />;
      default:
        return <Clock className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'taken':
        return 'bg-green-50 border-green-200 text-green-800';
      case 'missed':
        return 'bg-red-50 border-red-200 text-red-800';
      case 'late':
        return 'bg-amber-50 border-amber-200 text-amber-800';
      default:
        return 'bg-gray-50 border-gray-200 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-2xl p-8">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-gray-200 rounded w-48"></div>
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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Medication Logs: {patient?.name}</h2>
            <p className="text-sm text-gray-600 mt-1">Detailed medication adherence tracking</p>
          </div>
          <div className="flex items-center space-x-3">
            <Button onClick={exportLogs} variant="secondary" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Adherence Statistics */}
          {adherenceStats && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-blue-50 rounded-lg p-4">
                <div className="flex items-center">
                  <Pill className="h-6 w-6 text-blue-600 mr-3" />
                  <div>
                    <p className="text-sm text-blue-600 font-medium">Total Doses</p>
                    <p className="text-2xl font-bold text-blue-900">{adherenceStats.totalDoses}</p>
                  </div>
                </div>
              </div>

              <div className="bg-green-50 rounded-lg p-4">
                <div className="flex items-center">
                  <CheckCircle className="h-6 w-6 text-green-600 mr-3" />
                  <div>
                    <p className="text-sm text-green-600 font-medium">Taken</p>
                    <p className="text-2xl font-bold text-green-900">{adherenceStats.takenDoses}</p>
                  </div>
                </div>
              </div>

              <div className="bg-red-50 rounded-lg p-4">
                <div className="flex items-center">
                  <XCircle className="h-6 w-6 text-red-600 mr-3" />
                  <div>
                    <p className="text-sm text-red-600 font-medium">Missed</p>
                    <p className="text-2xl font-bold text-red-900">{adherenceStats.missedDoses}</p>
                  </div>
                </div>
              </div>

              <div className="bg-purple-50 rounded-lg p-4">
                <div className="flex items-center">
                  <TrendingUp className="h-6 w-6 text-purple-600 mr-3" />
                  <div>
                    <p className="text-sm text-purple-600 font-medium">Adherence Rate</p>
                    <p className="text-2xl font-bold text-purple-900">{adherenceStats.adherenceRate}%</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Date Range Filter */}
          <div className="flex items-center space-x-4">
            <label className="text-sm font-medium text-gray-700">Time Period:</label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="7">Last 7 days</option>
              <option value="14">Last 14 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </div>

          {/* Medication Logs */}
          <div className="bg-gray-50 rounded-xl border border-gray-200">
            <div className="p-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900">Medication History</h3>
            </div>

            <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
              {logs.length === 0 ? (
                <div className="p-8 text-center">
                  <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">No medication logs found for this period</p>
                </div>
              ) : (
                logs.map((log) => (
                  <div key={log._id} className="p-4 hover:bg-white transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        {getStatusIcon(log.status)}
                        <div>
                          <div className="flex items-center space-x-2">
                            <p className="font-medium text-gray-900">{log.medicationName}</p>
                            <span className="text-sm text-gray-500">({log.dosage})</span>
                          </div>
                          <p className="text-sm text-gray-600">
                            {new Date(log.scheduledDate).toLocaleDateString()} at {log.scheduledTime}
                            {log.takenAt && log.status === 'taken' && (
                              <span className="text-green-600 ml-2">
                                • Taken at {new Date(log.takenAt).toLocaleTimeString()}
                              </span>
                            )}
                          </p>
                          {log.notes && (
                            <p className="text-xs text-gray-500 mt-1">{log.notes}</p>
                          )}
                        </div>
                      </div>

                      <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(log.status)}`}>
                        {log.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}