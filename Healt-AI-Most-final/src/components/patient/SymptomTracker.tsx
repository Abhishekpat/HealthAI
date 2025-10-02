import React, { useEffect, useState } from 'react';
import { Calendar, TrendingUp, TrendingDown, Minus, Plus, Save, AlertCircle } from 'lucide-react';
import Button from '../common/Button';
import { usePatients } from '../../contexts/PatientContext';

interface PatientProfile {
  id: string;
  disease: string;
  diseases?: string[];
}

interface SymptomTrackerProps {
  patient: PatientProfile;
}

export default function SymptomTracker({ patient }: SymptomTrackerProps) {
  const [symptomStatus, setSymptomStatus] = useState<'better' | 'worse' | 'same'>('same');
  const [severity, setSeverity] = useState(5);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [reports, setReports] = useState<any[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const { addDailyReport } = usePatients();

  useEffect(() => {
    loadPatientReports();
  }, [patient.id]);

  const loadPatientReports = async () => {
    try {
      const response = await fetch('/api/reports', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const allReports = await response.json();
        // Filter reports for this patient only (AI chat conversations are already excluded by backend)
        const patientReports = allReports
          .filter((report: any) => {
            // Handle both string and object patientId formats
            const reportPatientId = typeof report.patientId === 'string' 
              ? report.patientId 
              : report.patientId?._id || report.patientId?.id;
            const currentPatientId = patient.id || patient._id;
            return reportPatientId === currentPatientId;
          })
          .sort((a: any, b: any) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());
        
        setReports(patientReports);
      }
    } catch (error) {
      console.error('Error loading patient reports:', error);
    } finally {
      setLoadingReports(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          symptoms: symptomStatus,
          severity,
          notes
        })
      });

      if (response.ok) {
        const newReport = await response.json();
        
        // Add new report to local state immediately
        setReports(prev => [newReport, ...prev]);
        
        // Also update the global context
        addDailyReport(newReport);

        setSuccess(true);
        setNotes('');
        setSeverity(5);
        setTimeout(() => setSuccess(false), 3000);
      } else {
        throw new Error('Failed to submit report');
      }
    } catch (error) {
      console.error('Error submitting report:', error);
      alert('Failed to submit report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getSymptomIcon = (status: string) => {
    switch (status) {
      case 'better':
        return <TrendingUp className="h-5 w-5 text-green-600" />;
      case 'worse':
        return <TrendingDown className="h-5 w-5 text-red-600" />;
      default:
        return <Minus className="h-5 w-5 text-gray-600" />;
    }
  };

  const getSymptomColor = (status: string) => {
    switch (status) {
      case 'better':
        return 'border-green-500 bg-green-50 text-green-700';
      case 'worse':
        return 'border-red-500 bg-red-50 text-red-700';
      default:
        return 'border-gray-300 bg-white text-gray-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Daily Report Form */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <div className="flex items-center mb-6">
          <Calendar className="h-6 w-6 text-blue-600 mr-3" />
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900">Daily Symptom Report</h2>
        </div>

        {success && (
          <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center">
              <Plus className="h-5 w-5 text-green-600 mr-2" />
              <p className="text-green-700">Your daily report has been saved successfully!</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-4">
              How are your {patient.disease || patient.diseases?.[0] || 'health'} symptoms today?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              {[
                { value: 'better', label: 'Better', icon: TrendingUp, color: 'green' },
                { value: 'same', label: 'Same', icon: Minus, color: 'gray' },
                { value: 'worse', label: 'Worse', icon: TrendingDown, color: 'red' }
              ].map(({ value, label, icon: Icon, color }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setSymptomStatus(value as any)}
                  className={`p-3 sm:p-4 border-2 rounded-xl transition-all ${
                    symptomStatus === value
                      ? `border-${color}-500 bg-${color}-50`
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <Icon className={`h-5 w-5 sm:h-6 sm:w-6 mx-auto mb-2 ${
                    symptomStatus === value 
                      ? `text-${color}-600` 
                      : 'text-gray-400'
                  }`} />
                  <p className={`text-sm font-medium ${
                    symptomStatus === value 
                      ? `text-${color}-700` 
                      : 'text-gray-600'
                  }`}>
                    {label}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Symptom Severity (1 = Mild, 10 = Severe)
            </label>
            <div className="flex items-center space-x-2 sm:space-x-4">
              <span className="text-xs sm:text-sm text-gray-600 flex-shrink-0">Mild</span>
              <input
                type="range"
                min="1"
                max="10"
                value={severity}
                onChange={(e) => setSeverity(parseInt(e.target.value))}
                className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
              <span className="text-xs sm:text-sm text-gray-600 flex-shrink-0">Severe</span>
              <div className={`w-10 h-7 sm:w-12 sm:h-8 rounded-lg flex items-center justify-center text-xs sm:text-sm font-bold text-white flex-shrink-0 ${
                severity <= 3 ? 'bg-green-500' :
                severity <= 6 ? 'bg-yellow-500' :
                severity <= 8 ? 'bg-orange-500' : 'bg-red-500'
              }`}>
                {severity}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Additional Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full border border-gray-300 rounded-lg px-3 sm:px-4 py-2 sm:py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
              placeholder="Describe any specific symptoms, side effects, or how you're feeling..."
            />
          </div>

          <Button
            type="submit"
            loading={loading}
            className="w-full"
          >
            <Save className="h-5 w-5 mr-2" />
            Save Daily Report
          </Button>
        </form>
      </div>

      {/* Recent Reports */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">All Your Reports ({reports.length})</h3>
          <Button
            variant="secondary"
            size="sm"
            onClick={loadPatientReports}
            disabled={loadingReports}
          >
            Refresh
          </Button>
        </div>
        
        {loadingReports ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3"></div>
            <p className="text-gray-600">Loading your reports...</p>
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-8">
            <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600">No reports yet. Start tracking your symptoms above!</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-80 sm:max-h-96 overflow-y-auto">
            {reports.map((report) => (
              <div key={report.id} className={`border-2 rounded-lg p-3 sm:p-4 ${getSymptomColor(report.symptoms)}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center space-x-3">
                    {getSymptomIcon(report.symptoms)}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        <span className="block sm:inline">
                          {new Date(report.createdAt || report.date).toLocaleDateString()}
                        </span>
                        <span className="block sm:inline sm:ml-2">
                          {new Date(report.createdAt || report.date).toLocaleTimeString()} - {report.symptoms.charAt(0).toUpperCase() + report.symptoms.slice(1)}
                        </span>
                      </p>
                      {report.severity && (
                        <div className="flex items-center space-x-2 mt-1 flex-wrap">
                          <span className="text-xs text-gray-500">Severity:</span>
                          <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                            report.severity <= 3 ? 'bg-green-100 text-green-800' :
                            report.severity <= 6 ? 'bg-yellow-100 text-yellow-800' :
                            report.severity <= 8 ? 'bg-orange-100 text-orange-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {report.severity}/10
                          </div>
                        </div>
                      )}
                      {report.notes && (
                        <p className="text-sm opacity-75 mt-1">{report.notes}</p>
                      )}
                      {report.aiResponse && (
                        <div className="mt-2 p-2 bg-white bg-opacity-50 rounded text-xs leading-relaxed">
                          <strong>AI Response:</strong> {report.aiResponse}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}