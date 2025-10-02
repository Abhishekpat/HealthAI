import React, { useEffect, useState } from 'react';
import { FileText, Calendar, TrendingUp, TrendingDown, Minus, Download, Filter, Search } from 'lucide-react';
import { usePatients } from '../../contexts/PatientContext';
import Button from '../common/Button';
import Input from '../common/Input';

export default function ReportsPanel() {
  const { patients } = usePatients();
  const [dailyReports, setDailyReports] = useState<any[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterSymptoms, setFilterSymptoms] = useState<string>('all');
  const [selectedPatient, setSelectedPatient] = useState<string>('all');

  useEffect(() => {
    loadReports();
    // Set up polling for real-time updates
    const interval = setInterval(loadReports, 10000); // Check every 10 seconds
    return () => clearInterval(interval);
  }, []);

  const loadReports = async () => {
    try {
      const response = await fetch('/api/reports', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const reportsData = await response.json();
        // Sort by creation time (newest first) - AI chat conversations are already excluded by backend
        const sortedReports = reportsData.sort((a: any, b: any) => 
          new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime()
        );
        setDailyReports(sortedReports);
      }
    } catch (error) {
      console.error('Error loading reports:', error);
    } finally {
      setLoadingReports(false);
    }
  };

  const filteredReports = dailyReports.filter(report => {
    const patient = patients.find(p => p.id === report.patientId || p.id === report.patientId?._id) || report.patientId;
    const matchesSearch = patient?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         patient?.disease?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (patient?.diseases || []).some((d: string) => d.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const reportDate = new Date(report.createdAt || report.date).toISOString().split('T')[0];
    const matchesDate = !filterDate || reportDate === filterDate;
    const matchesSymptoms = filterSymptoms === 'all' || report.symptoms === filterSymptoms;
    const matchesPatient = selectedPatient === 'all' || 
                          report.patientId === selectedPatient || 
                          report.patientId?._id === selectedPatient;
    
    return matchesSearch && matchesDate && matchesSymptoms && matchesPatient;
  });

  const getSymptomIcon = (symptoms: string) => {
    switch (symptoms) {
      case 'better':
        return <TrendingUp className="h-5 w-5 text-green-600" />;
      case 'worse':
        return <TrendingDown className="h-5 w-5 text-red-600" />;
      default:
        return <Minus className="h-5 w-5 text-gray-600" />;
    }
  };

  const getSymptomColor = (symptoms: string) => {
    switch (symptoms) {
      case 'better':
        return 'bg-green-50 border-green-200 text-green-800';
      case 'worse':
        return 'bg-red-50 border-red-200 text-red-800';
      default:
        return 'bg-gray-50 border-gray-200 text-gray-800';
    }
  };

  const exportReports = () => {
    const csvData = filteredReports.map(report => {
      const patient = patients.find(p => p.id === report.patientId);
      return {
        Date: new Date(report.date).toLocaleDateString(),
        Patient: patient?.name || 'Unknown',
        Disease: patient?.disease || 'Unknown',
        Symptoms: report.symptoms,
        Notes: report.notes || '',
        'AI Response': report.aiResponse || '',
        'NGO Alerted': report.ngoAlerted ? 'Yes' : 'No'
      };
    });

    const csvContent = [
      Object.keys(csvData[0] || {}).join(','),
      ...csvData.map(row => Object.values(row).map(val => `"${val}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `patient-reports-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  // Calculate stats
  const totalReports = filteredReports.length;
  const betterReports = filteredReports.filter(r => r.symptoms === 'better').length;
  const worseReports = filteredReports.filter(r => r.symptoms === 'worse').length;
  const alertedReports = filteredReports.filter(r => r.ngoAlerted).length;

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Daily Reports</h2>
          <p className="text-gray-600 mt-1">Patient symptom reports and AI responses (Live Updates)</p>
        </div>
        <div className="flex items-center space-x-2 sm:space-x-3 w-full sm:w-auto">
          <Button
            onClick={loadReports}
            variant="secondary"
            size="sm"
            disabled={loadingReports}
            className="flex-1 sm:flex-none"
          >
            Refresh
          </Button>
          <Button onClick={exportReports} variant="secondary" size="sm" className="flex-1 sm:flex-none">
            <Download className="h-4 w-4 mr-2" />
            <span className="sm:hidden">Export</span>
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <div className="flex items-center">
            <div className="h-10 w-10 sm:h-12 sm:w-12 bg-blue-100 rounded-lg flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
              <FileText className="h-6 w-6 text-blue-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Total Reports</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900">{totalReports}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <div className="flex items-center">
            <div className="h-10 w-10 sm:h-12 sm:w-12 bg-green-100 rounded-lg flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
              <TrendingUp className="h-6 w-6 text-green-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Improving</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900">{betterReports}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <div className="flex items-center">
            <div className="h-10 w-10 sm:h-12 sm:w-12 bg-red-100 rounded-lg flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
              <TrendingDown className="h-6 w-6 text-red-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Concerning</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900">{worseReports}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200 col-span-2 lg:col-span-1">
          <div className="flex items-center">
            <div className="h-10 w-10 sm:h-12 sm:w-12 bg-amber-100 rounded-lg flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
              <Calendar className="h-6 w-6 text-amber-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Alerts Sent</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900">{alertedReports}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Filters</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Input
            label="Search Patient"
            icon={Search}
            placeholder="Search by patient name or disease..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Patient</label>
            <select
              value={selectedPatient}
              onChange={(e) => setSelectedPatient(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Patients</option>
              {patients.map(patient => (
                <option key={patient.id} value={patient.id}>
                  {patient.name} - {patient.disease || (patient.diseases?.[0]) || 'Unknown'}
                </option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Date</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Symptoms</label>
            <select
              value={filterSymptoms}
              onChange={(e) => setFilterSymptoms(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Symptoms</option>
              <option value="better">Better</option>
              <option value="same">Same</option>
              <option value="worse">Worse</option>
            </select>
          </div>
        </div>
      </div>

      {/* Reports List */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-4 sm:p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">Patient Reports ({filteredReports.length})</h3>
            {loadingReports && (
              <div className="flex items-center text-sm text-gray-600">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                <span className="hidden sm:inline">Loading...</span>
              </div>
            )}
          </div>
        </div>

        <div className="divide-y divide-gray-200">
          {loadingReports ? (
            <div className="p-12 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading reports...</p>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Reports Found</h3>
              <p className="text-gray-600">No reports match your current filters.</p>
            </div>
          ) : (
            filteredReports.map((report) => {
              // Properly handle patient lookup for NGO reports
              const patient = patients.find(p => {
                const patientId = p.id || p._id;
                const reportPatientId = typeof report.patientId === 'string' 
                  ? report.patientId 
                  : report.patientId?._id || report.patientId?.id;
                return patientId === reportPatientId;
              }) || report.patientId;
              
              return (
                <div key={report.id || report._id} className="p-4 sm:p-6 hover:bg-gray-50 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-3 gap-1 sm:gap-0 mb-3">
                        <h4 className="font-medium text-gray-900">{patient?.name || 'Unknown Patient'}</h4>
                        <span className="text-sm text-gray-500 hidden sm:inline">•</span>
                        <span className="text-sm text-gray-600">{patient?.disease || patient?.diseases?.[0] || 'Unknown'}</span>
                        <span className="text-sm text-gray-500 hidden sm:inline">•</span>
                        <span className="text-sm text-gray-600">
                          {new Date(report.createdAt || report.date).toLocaleDateString()} at {new Date(report.createdAt || report.date).toLocaleTimeString()}
                        </span>
                        {report.ngoAlerted && (
                          <span className="px-2 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-medium w-fit">
                            🚨 NGO Alerted
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-2 sm:space-x-3 mb-3 flex-wrap gap-2">
                        {getSymptomIcon(report.symptoms)}
                        <span className={`px-3 py-1 rounded-full text-sm font-medium border ${getSymptomColor(report.symptoms)}`}>
                          Feeling {report.symptoms}
                        </span>
                        {report.severity && (
                          <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                            report.severity <= 3 ? 'bg-green-100 text-green-800' :
                            report.severity <= 6 ? 'bg-yellow-100 text-yellow-800' :
                            report.severity <= 8 ? 'bg-orange-100 text-orange-800' : 'bg-red-100 text-red-800'
                          }`}>
                            Severity: {report.severity}/10
                          </div>
                        )}
                      </div>

                      {report.notes && (
                        <div className="mb-3">
                          <p className="text-sm font-medium text-gray-700">Patient Notes:</p>
                          <p className="text-sm text-gray-600 mt-1 bg-gray-50 p-2 sm:p-3 rounded-lg">
                            "{report.notes}"
                          </p>
                        </div>
                      )}

                      {report.aiResponse && (
                        <div>
                          <p className="text-sm font-medium text-gray-700">AI Response:</p>
                          <p className="text-sm text-gray-600 mt-1 bg-blue-50 p-2 sm:p-3 rounded-lg border border-blue-200 leading-relaxed">
                            {report.aiResponse}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}