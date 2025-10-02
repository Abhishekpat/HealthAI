import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserPlus, 
  Bell, 
  BarChart3, 
  MessageSquare,
  AlertTriangle,
  FileText,
  Menu,
  X,
  Activity,
  User,
  Camera
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  alertCount: number;
}

interface QuickStats {
  activePatients: number;
  todayReports: number;
  avgAdherence: number;
  loading: boolean;
}

export default function Sidebar({ activeTab, onTabChange, alertCount }: SidebarProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [quickStats, setQuickStats] = useState<QuickStats>({
    activePatients: 0,
    todayReports: 0,
    avgAdherence: 0,
    loading: true
  });

  const menuItems = [
    {
      id: 'doctor-profile',
      label: 'Doctor Profile',
      icon: User,
      description: 'Your profile and performance analytics'
    },
    {
      id: 'patients',
      label: 'Patients List',
      icon: Users,
      description: 'View and manage all patients'
    },
    {
      id: 'add-patient',
      label: 'Add Patient',
      icon: UserPlus,
      description: 'Register new patient'
    },
    {
      id: 'alerts',
      label: 'Alerts',
      icon: AlertTriangle,
      description: 'Patient alerts and notifications',
      badge: alertCount > 0 ? alertCount : undefined
    },
    {
      id: 'reminders',
      label: 'Reminders',
      icon: Bell,
      description: 'Medication reminder settings'
    },
    {
      id: 'ai-recommendations',
      label: 'AI Insights',
      icon: MessageSquare,
      description: 'AI recommendations for patients'
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: BarChart3,
      description: 'Health trends and reports'
    },
    {
      id: 'reports',
      label: 'Daily Reports',
      icon: FileText,
      description: 'Patient symptom reports'
    },
    {
      id: 'image-reports',
      label: 'Image Reports',
      icon: Camera,
      description: 'Patient-submitted medical images'
    },
    
    // {
    //   id: 'risk-assessment',
    //   label: 'Risk Assessment',
    //   icon: Activity,
    //   description: 'Patient risk analysis and interventions'
    // }
  ];

  useEffect(() => {
    loadQuickStats();
    const interval = setInterval(loadQuickStats, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadQuickStats = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const headers = { Authorization: `Bearer ${token}` };

      const [patientsRes, reportsRes] = await Promise.all([
        fetch('/api/patients', { headers }),
        fetch('/api/reports', { headers })
      ]);

      if (patientsRes.ok && reportsRes.ok) {
        const patientsData = await patientsRes.json();
        const reportsData = await reportsRes.json();

        const activePatients = Array.isArray(patientsData) 
          ? patientsData.filter(p => p.isActive !== false && !p.treatmentCompleted).length
          : 0;

        const today = new Date().toDateString();
        const todayReports = reportsData.filter((report: any) => 
          new Date(report.createdAt || report.date).toDateString() === today
        ).length;

        const avgAdherence = Array.isArray(patientsData) && patientsData.length > 0
          ? Math.round(patientsData.reduce((sum: number, p: any) => sum + (p.adherenceRate || 0), 0) / patientsData.length)
          : 0;

        setQuickStats({
          activePatients,
          todayReports,
          avgAdherence,
          loading: false
        });
      }
    } catch (error) {
      console.error('Error loading quick stats:', error);
      setQuickStats(prev => ({ ...prev, loading: false }));
    }
  };

  const handleMenuItemClick = (itemId: string) => {
    onTabChange(itemId);
    setIsMobileMenuOpen(false);
  };

  const MobileMenuToggle = () => (
    <button
      onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
      className="lg:hidden fixed top-3 left-3 z-50 p-2 bg-white rounded-lg shadow-lg border border-gray-200"
    >
      {isMobileMenuOpen ? (
        <X className="h-5 w-5 text-gray-600" />
      ) : (
        <Menu className="h-5 w-5 text-gray-600" />
      )}
    </button>
  );

  const SidebarContent = () => (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900">Doctor Dashboard</h2>
        <p className="text-sm text-gray-600 mt-1">Patient Management System</p>
      </div>

      {/* Navigation */}
      <nav className="p-4 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          
          return (
            <button
              key={item.id}
              onClick={() => handleMenuItemClick(item.id)}
              className={`w-full flex items-center p-3 rounded-xl transition-all duration-200 group ${
                isActive
                  ? 'bg-blue-50 border-2 border-blue-200 text-blue-700'
                  : 'hover:bg-gray-50 border-2 border-transparent text-gray-700 hover:text-gray-900'
              }`}
            >
              <div className={`p-2 rounded-lg mr-3 ${
                isActive 
                  ? 'bg-blue-100' 
                  : 'bg-gray-100 group-hover:bg-gray-200'
              }`}>
                <Icon className={`h-5 w-5 ${
                  isActive ? 'text-blue-600' : 'text-gray-600'
                }`} />
              </div>
              
              <div className="flex-1 text-left">
                <div className="flex items-center justify-between">
                  <p className={`font-medium ${
                    isActive ? 'text-blue-900' : 'text-gray-900'
                  }`}>
                    {item.label}
                  </p>
                  {item.badge && (
                    <span className="bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full min-w-[20px] text-center">
                      {item.badge}
                    </span>
                  )}
                </div>
                <p className={`text-xs mt-1 ${
                  isActive ? 'text-blue-600' : 'text-gray-500'
                }`}>
                  {item.description}
                </p>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Quick Stats (normal flow, visible only when scrolled to bottom) */}
      <div className="p-4 border-t border-gray-200">
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-gray-900">Quick Stats</h3>
            {quickStats.loading && (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            )}
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Active Patients</span>
              <span className="font-medium text-gray-900">
                {quickStats.loading ? 'Loading...' : quickStats.activePatients}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Today's Reports</span>
              <span className="font-medium text-gray-900">
                {quickStats.loading ? 'Loading...' : quickStats.todayReports}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Avg. Adherence</span>
              <span className={`font-medium ${
                quickStats.avgAdherence >= 90 ? 'text-green-600' :
                quickStats.avgAdherence >= 70 ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {quickStats.loading ? 'Loading...' : `${quickStats.avgAdherence}%`}
              </span>
            </div>
          </div>
          {!quickStats.loading && (
            <div className="mt-3 pt-3 border-t border-blue-200">
              <p className="text-xs text-blue-600">
                Last updated: {new Date().toLocaleTimeString()}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Toggle */}
      <MobileMenuToggle />

      {/* Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black bg-opacity-50 z-40"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Desktop Sidebar */}
      <div className="hidden lg:flex w-72 xl:w-80 bg-white border-r border-gray-200 h-full">
        <SidebarContent />
      </div>

      {/* Mobile Sidebar */}
      <div className={`lg:hidden fixed top-0 left-0 h-full w-72 bg-white border-r border-gray-200 z-50 transform transition-transform duration-300 ease-in-out ${
        isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <SidebarContent />
      </div>
    </>
  );
}
