import React from 'react';
import { TrendingUp, Calendar, Heart, Minus, TrendingDown } from 'lucide-react';
import { usePatients } from '../../contexts/PatientContext';

interface PatientProfile {
  id: string;
  name: string;
  disease: string;
  diseases?: string[];
}

interface ProgressChartProps {
  patient: PatientProfile;
}

export default function ProgressChart({ patient }: ProgressChartProps) {
  const { getPatientReports } = usePatients();
  const reports = getPatientReports(patient.id);

  // Calculate progress metrics
  const totalReports = reports.length;
  const betterDays = reports.filter(r => r.symptoms === 'better').length;
  const worseDays = reports.filter(r => r.symptoms === 'worse').length;
  const stableDays = totalReports - betterDays - worseDays;
  const improvementRate = totalReports > 0 ? Math.round((betterDays / totalReports) * 100) : 0;

  // Generate last 7 days data for chart
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - i);
    return date.toISOString().split('T')[0];
  }).reverse();

  const chartData = last7Days.map(date => {
    const report = reports.find(r => r.date.split('T')[0] === date);
    return {
      date,
      symptoms: report?.symptoms || null,
      score:
        report?.symptoms === 'better'
          ? 3
          : report?.symptoms === 'same'
          ? 2
          : report?.symptoms === 'worse'
          ? 1
          : 0,
    };
  });

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <div className="flex items-center">
            <div className="h-10 w-10 sm:h-12 sm:w-12 bg-blue-100 rounded-lg flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
              <Calendar className="h-6 w-6 text-blue-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Days Tracked</p>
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
              <p className="text-xs sm:text-sm font-medium text-gray-600">Improvement Rate</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900">{improvementRate}%</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
          <div className="flex items-center">
            <div className="h-10 w-10 sm:h-12 sm:w-12 bg-purple-100 rounded-lg flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
              <Heart className="h-6 w-6 text-purple-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-600">Overall Health</p>
              <p
                className={`text-xl sm:text-2xl font-bold ${
                  improvementRate >= 70
                    ? 'text-green-600'
                    : improvementRate >= 40
                    ? 'text-yellow-600'
                    : 'text-red-600'
                }`}
              >
                {improvementRate >= 70
                  ? 'Good'
                  : improvementRate >= 40
                  ? 'Fair'
                  : 'Needs Attention'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Chart */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-6">7-Day Progress Overview</h3>

        <div className="space-y-4">
          {chartData.map(day => {
            const isToday = day.date === new Date().toISOString().split('T')[0];
            return (
              <div
                key={day.date}
                className={`flex items-center p-2 sm:p-3 rounded-lg ${
                  isToday ? 'bg-blue-50 border border-blue-200' : 'bg-gray-50'
                }`}
              >
                <div className="w-16 sm:w-24 text-xs sm:text-sm font-medium text-gray-700">
                  <span className="block sm:hidden">
                    {new Date(day.date).toLocaleDateString('en-US', {
                      weekday: 'short',
                      day: 'numeric',
                    })}
                  </span>
                  <span className="hidden sm:block">
                    {new Date(day.date).toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                  {isToday && (
                    <span className="text-blue-600 text-xs block sm:inline sm:ml-1">(Today)</span>
                  )}
                </div>

                <div className="flex-1 mx-2 sm:mx-4">
                  <div className="h-6 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        day.symptoms === 'better'
                          ? 'bg-green-500'
                          : day.symptoms === 'same'
                          ? 'bg-gray-400'
                          : day.symptoms === 'worse'
                          ? 'bg-red-500'
                          : 'bg-gray-200'
                      }`}
                      style={{ width: day.score > 0 ? `${(day.score / 3) * 100}%` : '10%' }}
                    />
                  </div>
                </div>

                <div className="w-12 sm:w-20 text-right">
                  {day.symptoms ? (
                    <div className="flex items-center justify-end">
                      <div className="hidden sm:block mr-1">
                        {day.symptoms === 'better' && (
                          <TrendingUp className="h-4 w-4 text-green-600" />
                        )}
                        {day.symptoms === 'same' && <Minus className="h-4 w-4 text-gray-600" />}
                        {day.symptoms === 'worse' && (
                          <TrendingDown className="h-4 w-4 text-red-600" />
                        )}
                      </div>
                      <span
                        className={`text-xs sm:text-sm font-medium ${
                          day.symptoms === 'better'
                            ? 'text-green-600'
                            : day.symptoms === 'same'
                            ? 'text-gray-600'
                            : 'text-red-600'
                        }`}
                      >
                        <span className="sm:hidden">
                          {day.symptoms === 'better'
                            ? '↑'
                            : day.symptoms === 'worse'
                            ? '↓'
                            : '→'}
                        </span>
                        <span className="hidden sm:inline">{day.symptoms}</span>
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs sm:text-sm text-gray-400">
                      <span className="sm:hidden">-</span>
                      <span className="hidden sm:inline">No data</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Insights */}
      <div className="bg-white rounded-xl p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Health Insights</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">Symptom Trends</h4>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-green-600">Better days</span>
                <span className="font-medium">{betterDays} days</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Stable days</span>
                <span className="font-medium">{stableDays} days</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-red-600">Concerning days</span>
                <span className="font-medium">{worseDays} days</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">AI Recommendations</h4>
            <div className="space-y-2 text-xs sm:text-sm text-gray-600">
              {improvementRate >= 70 ? (
                <p>🎉 Excellent progress! Keep following your treatment plan.</p>
              ) : improvementRate >= 40 ? (
                <p>📈 You’re on track. Try to maintain consistency in habits and medication.</p>
              ) : (
                <p>⚠️ Your health worker has been notified. Please maintain medication adherence.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}