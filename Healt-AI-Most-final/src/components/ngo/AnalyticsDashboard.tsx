import React from 'react';
import { TrendingUp, Users, Pill, Calendar, Download, BarChart3 } from 'lucide-react';
import { usePatients } from '../../contexts/PatientContext';
import Button from '../common/Button';

export default function AnalyticsDashboard() {
  const { patients, dailyReports } = usePatients();

  // Calculate analytics
  const totalPatients = patients.length;
  const totalReports = dailyReports.length;
  const avgAdherence = patients.length > 0 
    ? Math.round(patients.reduce((sum, p) => sum + p.adherenceRate, 0) / patients.length) 
    : 0;

  // Disease distribution
  const diseaseStats = patients.reduce((acc, patient) => {
    acc[patient.disease] = (acc[patient.disease] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Weekly symptom trends
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - i);
    return date.toISOString().split('T')[0];
  }).reverse();

  const weeklyTrends = last7Days.map(date => {
    const dayReports = dailyReports.filter(r => r.date.split('T')[0] === date);
    return {
      date,
      better: dayReports.filter(r => r.symptoms === 'better').length,
      same: dayReports.filter(r => r.symptoms === 'same').length,
      worse: dayReports.filter(r => r.symptoms === 'worse').length,
      total: dayReports.length
    };
  });

  const exportData = () => {
    const csvData = patients.map(patient => {
      const reports = dailyReports.filter(r => r.patientId === patient.id);
      const lastReport = reports[reports.length - 1];
      
      return {
        Name: patient.name,
        Age: patient.age,
        Gender: patient.gender,
        Disease: patient.disease,
        AdherenceRate: `${patient.adherenceRate}%`,
        LastReport: lastReport ? new Date(lastReport.date).toLocaleDateString() : 'N/A',
        LastSymptoms: lastReport?.symptoms || 'N/A',
        TotalReports: reports.length
      };
    });

    const csvContent = [
      Object.keys(csvData[0] || {}).join(','),
      ...csvData.map(row => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `health-report-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      {/* Header with Export */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <h2 className="text-xl font-semibold text-gray-900">Analytics Overview</h2>
        <Button onClick={exportData} variant="secondary" size="sm">
          <Download className="h-4 w-4 mr-2" />
          Export Report
        </Button>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-4 sm:p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm">Total Patients</p>
              <p className="text-2xl sm:text-3xl font-bold">{totalPatients}</p>
            </div>
            <Users className="h-6 w-6 sm:h-8 sm:w-8 text-blue-200 flex-shrink-0" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-xl p-4 sm:p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-100 text-sm">Avg. Adherence</p>
              <p className="text-2xl sm:text-3xl font-bold">{avgAdherence}%</p>
            </div>
            <Pill className="h-6 w-6 sm:h-8 sm:w-8 text-green-200 flex-shrink-0" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-purple-500 to-purple-600 rounded-xl p-4 sm:p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-purple-100 text-sm">Total Reports</p>
              <p className="text-2xl sm:text-3xl font-bold">{totalReports}</p>
            </div>
            <Calendar className="h-6 w-6 sm:h-8 sm:w-8 text-purple-200 flex-shrink-0" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-xl p-4 sm:p-6 text-white sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-orange-100 text-sm">This Week</p>
              <p className="text-2xl sm:text-3xl font-bold">{weeklyTrends.reduce((sum, day) => sum + day.total, 0)}</p>
            </div>
            <BarChart3 className="h-6 w-6 sm:h-8 sm:w-8 text-orange-200 flex-shrink-0" />
          </div>
        </div>
      </div>

      {/* Disease Distribution */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Disease Distribution</h3>
        
        <div className="space-y-4">
          {Object.entries(diseaseStats).map(([disease, count]) => (
            <div key={disease} className="flex items-center justify-between gap-3">
              <div className="flex items-center">
                <div className="w-3 h-3 sm:w-4 sm:h-4 bg-blue-500 rounded mr-2 sm:mr-3 flex-shrink-0"></div>
                <span className="font-medium text-gray-900 text-sm sm:text-base truncate">{disease}</span>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-20 sm:w-32 h-2 bg-gray-200 rounded-full">
                  <div 
                    className="h-2 bg-blue-500 rounded-full transition-all duration-500"
                    style={{ width: `${(count / totalPatients) * 100}%` }}
                  />
                </div>
                <span className="text-sm font-medium text-gray-600 w-6 sm:w-8 text-right">{count}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Weekly Trends */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Weekly Symptom Trends</h3>
        
        <div className="space-y-3">
          {weeklyTrends.map((day) => (
            <div key={day.date} className="flex items-center">
              <div className="w-20 text-sm font-medium text-gray-700">
                {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })}
              </div>
              
              <div className="flex-1 mx-4">
                <div className="flex h-6 bg-gray-200 rounded-full overflow-hidden">
                  {day.total > 0 && (
                    <>
                      <div 
                        className="bg-green-500"
                        style={{ width: `${(day.better / day.total) * 100}%` }}
                        title={`${day.better} better`}
                      />
                      <div 
                        className="bg-gray-400"
                        style={{ width: `${(day.same / day.total) * 100}%` }}
                        title={`${day.same} same`}
                      />
                      <div 
                        className="bg-red-500"
                        style={{ width: `${(day.worse / day.total) * 100}%` }}
                        title={`${day.worse} worse`}
                      />
                    </>
                  )}
                </div>
              </div>

              <div className="w-16 text-right text-sm text-gray-600">
                {day.total} reports
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center space-x-8 mt-6 pt-6 border-t border-gray-200">
          <div className="flex items-center">
            <div className="w-3 h-3 bg-green-500 rounded mr-2"></div>
            <span className="text-sm text-gray-600">Better</span>
          </div>
          <div className="flex items-center">
            <div className="w-3 h-3 bg-gray-400 rounded mr-2"></div>
            <span className="text-sm text-gray-600">Same</span>
          </div>
          <div className="flex items-center">
            <div className="w-3 h-3 bg-red-500 rounded mr-2"></div>
            <span className="text-sm text-gray-600">Worse</span>
          </div>
        </div>
      </div>
    </div>
  );
}