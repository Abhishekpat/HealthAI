import React, { useState } from 'react';
import { LogOut, MessageCircle, Pill, TrendingUp, Calendar, UserCheck, Camera } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usePatients } from '../../contexts/PatientContext';
import MedicationReminders from './MedicationReminders';
import SymptomTracker from './SymptomTracker';
import AIChat from './AIChat';
import ProgressChart from './ProgressChart';
import DoctorInfo from './DoctorInfo';
import ImageReports from './ImageReports';
import Button from '../common/Button';
import LanguageSelector from '../common/LanguageSelector';

export default function PatientDashboard() {
  const { user, logout } = useAuth();
  const { currentPatient } = usePatients();
  const [activeTab, setActiveTab] = useState<'chat' | 'medications' | 'symptoms' | 'progress' | 'doctor' | 'images'>('chat');

  const tabs = [
    { id: 'chat', label: 'AI Assistant', icon: MessageCircle },
    { id: 'medications', label: 'Medications', icon: Pill },
    { id: 'symptoms', label: 'Track Symptoms', icon: Calendar },
    { id: 'images', label: 'Image Reports', icon: Camera },
    { id: 'progress', label: 'Progress', icon: TrendingUp },
    { id: 'doctor', label: 'Doctor Info', icon: UserCheck },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="h-8 w-8 sm:h-10 sm:w-10 bg-blue-600 rounded-lg flex items-center justify-center mr-2 sm:mr-3">
                <MessageCircle className="h-4 w-4 sm:h-6 sm:w-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-gray-900">HealthAI</h1>
                <p className="text-xs sm:text-sm text-gray-600">Welcome back, {user?.name}</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 sm:space-x-3">
              <LanguageSelector variant="compact" />
              <Button
                variant="secondary"
                size="sm"
                onClick={logout}
                className="flex items-center"
              >
                <LogOut className="h-3 w-3 sm:h-4 sm:w-4 sm:mr-2" />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <nav className="flex space-x-2 sm:space-x-8 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center py-3 sm:py-4 px-2 sm:px-1 border-b-2 font-medium text-xs sm:text-sm transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5 mr-1 sm:mr-2" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">
                    {tab.id === 'chat' ? 'AI' : 
                     tab.id === 'medications' ? 'Meds' : 
                     tab.id === 'symptoms' ? 'Track' : 
                     tab.id === 'images' ? 'Images' :
                     tab.id === 'progress' ? 'Progress' : 'Doctor'}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">
        {currentPatient ? (
          <>
            {activeTab === 'chat' && <AIChat patient={currentPatient} />}
            {activeTab === 'medications' && <MedicationReminders patient={currentPatient} />}
            {activeTab === 'symptoms' && <SymptomTracker patient={currentPatient} />}
            {activeTab === 'images' && <ImageReports patient={currentPatient} />}
            {activeTab === 'progress' && <ProgressChart patient={currentPatient} />}
            {activeTab === 'doctor' && <DoctorInfo patient={currentPatient} />}
          </>
        ) : (
          <div className="bg-white rounded-xl p-8 text-center">
            <div className="max-w-md mx-auto">
              <div className="h-16 w-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Calendar className="h-8 w-8 text-amber-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Loading Your Profile</h3>
              <p className="text-gray-600 mb-6">
                Please wait while we load your health information. If this persists, contact your health worker for assistance.
              </p>
              <Button onClick={() => window.location.href = '/login'}>
                Return to Login
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}