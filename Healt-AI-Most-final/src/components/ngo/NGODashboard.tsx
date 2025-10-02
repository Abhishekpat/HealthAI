import React, { useState } from 'react';
import { LogOut, Heart } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usePatients } from '../../contexts/PatientContext';
import Sidebar from './Sidebar';
import PatientList from './PatientList';
import AlertsPanel from './AlertsPanel';
import AnalyticsDashboard from './AnalyticsDashboard';
import AddPatientModal from './AddPatientModal';
import RemindersPanel from './RemindersPanel';
import AIRecommendationsPanel from './AIRecommendationsPanel';
import ReportsPanel from './ReportsPanel';
import ImageReportsPanel from './ImageReportsPanel';
;
import DoctorProfilePanel from './DoctorProfilePanel';
import Button from '../common/Button';
import LanguageSelector from '../common/LanguageSelector';

export default function NGODashboard() {
  const { user, logout } = useAuth();
  const { patients, dailyReports } = usePatients();
  const [activeTab, setActiveTab] = useState<string>('patients');
  const [showAddPatient, setShowAddPatient] = useState(false);

  // Calculate active alerts
  const activeAlerts = dailyReports.filter(r => 
    r.ngoAlerted && 
    new Date(r.date).toDateString() === new Date().toDateString()
  ).length;

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'add-patient') {
      setShowAddPatient(true);
    }
  };

  const renderContent = () => {
    switch (activeTab) {

        case 'doctor-profile':
        return <DoctorProfilePanel />;
      
      case 'patients':
        return <PatientList />;
      case 'alerts':
        return <AlertsPanel />;
      case 'analytics':
        return <AnalyticsDashboard />;
      case 'reminders':
        return <RemindersPanel />;
      case 'ai-recommendations':
        return <AIRecommendationsPanel />;
      case 'reports':
        return <ReportsPanel />;
      case 'image-reports':
        return <ImageReportsPanel />;
    
      default:
        return <PatientList />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 relative z-30">
        <div className="px-3 sm:px-4 lg:px-6">
          <div className="flex justify-between items-center h-14 sm:h-16 lg:ml-0 ml-12">
            <div className="flex items-center min-w-0 flex-1 mr-2">
              <div className="h-8 w-8 sm:h-10 sm:w-10 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
                <Heart className="h-4 w-4 sm:h-5 sm:w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-lg lg:text-xl font-bold text-gray-900 truncate">HealthAI Platform</h1>
                <p className="text-xs sm:text-sm text-gray-600 truncate">{user?.name} • Health Worker</p>
              </div>
            </div>
            <div className="flex items-center space-x-1 sm:space-x-2 lg:space-x-3 flex-shrink-0">
              <LanguageSelector variant="compact" />
              <Button
                variant="secondary"
                size="sm"
                onClick={logout}
                className="flex items-center whitespace-nowrap px-2 sm:px-3"
              >
                <LogOut className="h-3 w-3 sm:h-4 sm:w-4 sm:mr-2" />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex h-[calc(100vh-4rem)]">
        {/* Sidebar */}
        <Sidebar 
          activeTab={activeTab} 
          onTabChange={handleTabChange}
          alertCount={activeAlerts}
        />

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto lg:ml-0">
          {renderContent()}
        </div>
      </div>

      {/* Add Patient Modal */}
      {showAddPatient && (
        <AddPatientModal onClose={() => {
          setShowAddPatient(false);
          setActiveTab('patients');
        }} />
      )}
    </div>
  );
}

