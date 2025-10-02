import React, { useState, useEffect } from 'react';
import { AlertTriangle, Clock, TrendingDown, Pill, MessageSquare, CheckCircle } from 'lucide-react';
import { usePatients } from '../../contexts/PatientContext';
import Button from '../common/Button';

export default function AlertsPanel() {
  const { patients, dailyReports } = usePatients();
  const [alerts, setAlerts] = useState<any[]>([]);
  const [liveReports, setLiveReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAlerts();
    loadLiveReports();
    // Set up polling for real-time updates
    const interval = setInterval(() => {
      loadAlerts();
      loadLiveReports();
    }, 15000); // Check every 15 seconds
    return () => clearInterval(interval);
  }, []);

  const loadAlerts = async () => {
    try {
      const response = await fetch('/api/alerts', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const alertsData = await response.json();
        setAlerts(alertsData);
      }
    } catch (error) {
      console.error('Error loading alerts:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadLiveReports = async () => {
    try {
      const response = await fetch('/api/reports', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const reportsData = await response.json();
        setLiveReports(reportsData);
      }
    } catch (error) {
      console.error('Error loading live reports:', error);
    }
  };

  const markAlertAsRead = async (alertId: string) => {
    try {
      const response = await fetch(`/api/alerts/${alertId}/read`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        setAlerts(prev => prev.map(alert => 
          alert._id === alertId 
            ? { ...alert, isRead: true, readAt: new Date() }
            : alert
        ));
      }
    } catch (error) {
      console.error('Error marking alert as read:', error);
    }
  };

  // Generate alerts based on patient data
  const generateAlerts = () => {
    const alerts = [];

    // Check for patients with worsening symptoms
    patients.forEach(patient => {
      const reports = liveReports.filter(r => r.patientId === patient.id || r.patientId?._id === patient.id);
      const recentReports = reports.slice(-3);
      
      if (recentReports.some(r => r.symptoms === 'worse')) {
        alerts.push({
          id: `symptom-${patient.id}`,
          type: 'critical',
          icon: TrendingDown,
          title: 'Worsening Symptoms',
          patient: patient.name,
          message: `${patient.name} reported worsening ${patient.disease} symptoms`,
          timestamp: new Date(),
          priority: 'urgent'
        });
      }

      // Check for low adherence
      if (patient.adherenceRate < 70) {
        alerts.push({
          id: `adherence-${patient.id}`,
          type: 'warning',
          icon: Pill,
          title: 'Low Medication Adherence',
          patient: patient.name,
          message: `${patient.name} has ${patient.adherenceRate}% adherence rate`,
          timestamp: new Date(),
          priority: 'high'
        });
      }

      // Check for missed reports
      const lastReport = reports[reports.length - 1];
      const daysSinceLastReport = lastReport 
        ? Math.floor((Date.now() - new Date(lastReport.createdAt || lastReport.date).getTime()) / (1000 * 60 * 60 * 24))
        : 999;
      
      if (daysSinceLastReport > 2) {
        alerts.push({
          id: `report-${patient.id}`,
          type: 'warning',
          icon: MessageSquare,
          title: 'Missing Daily Reports',
          patient: patient.name,
          message: `${patient.name} hasn't submitted a report in ${daysSinceLastReport} days`,
          timestamp: new Date(),
          priority: 'medium'
        });
      }
    });

    return alerts.sort((a, b) => {
      const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
  };

  const legacyAlerts = generateAlerts();
  
  // Combine real alerts from API with legacy generated alerts
  const allAlerts = [
    ...alerts.map(alert => ({
      id: alert._id,
      type: alert.type === 'medication_missed' ? 'critical' : 
            alert.priority === 'urgent' ? 'critical' : 'warning',
      icon: alert.type === 'medication_missed' ? Pill : 
            alert.type === 'symptom_alert' ? TrendingDown : MessageSquare,
      title: alert.title,
      patient: alert.patientId?.name || 'Unknown',
      message: alert.message,
      timestamp: new Date(alert.createdAt),
      priority: alert.priority,
      isRead: alert.isRead,
      alertId: alert._id,
      aiRecommendation: alert.aiRecommendation
    })),
    ...legacyAlerts
  ].sort((a, b) => {
    const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });

  const getAlertStyle = (type: string) => {
    switch (type) {
      case 'critical':
        return 'border-l-red-500 bg-red-50 border border-red-200';
      case 'warning':
        return 'border-l-amber-500 bg-amber-50 border border-amber-200';
      default:
        return 'border-l-blue-500 bg-blue-50 border border-blue-200';
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="p-4 sm:p-6">
      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading alerts...</p>
        </div>
      ) : allAlerts.length === 0 ? (
        <div className="text-center py-12">
          <CheckCircle className="h-12 w-12 text-green-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">All Clear!</h3>
          <p className="text-gray-600">No active alerts. All patients are doing well.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-3">
            <h2 className="text-xl font-semibold text-gray-900">Active Alerts</h2>
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">{allAlerts.length} alerts</span>
              <div className="h-2 w-2 bg-red-500 rounded-full animate-pulse"></div>
            </div>
          </div>

          {allAlerts.map((alert) => {
            const Icon = alert.icon;
            return (
              <div key={alert.id} className={`border-l-4 rounded-r-xl p-3 sm:p-4 mb-4 ${getAlertStyle(alert.type)} ${alert.isRead ? 'opacity-60' : ''}`}>
                <div className="flex items-start">
                  <Icon className={`h-5 w-5 mt-0.5 mr-2 sm:mr-3 flex-shrink-0 ${
                    alert.type === 'critical' ? 'text-red-600' :
                    alert.type === 'warning' ? 'text-amber-600' : 'text-blue-600'
                  }`} />
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-1 gap-2">
                      <p className={`text-sm font-medium ${alert.isRead ? 'text-gray-600' : 'text-gray-900'}`}>
                        {alert.title}
                      </p>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getPriorityBadge(alert.priority)} w-fit`}>
                        {alert.priority}
                      </span>
                    </div>
                    
                    <p className={`text-sm mb-2 ${alert.isRead ? 'text-gray-600' : 'text-gray-700'}`}>
                      {alert.message}
                    </p>
                    
                    {alert.aiRecommendation && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 sm:p-3 mb-2">
                        <p className="text-xs sm:text-sm text-blue-800">
                          <strong>AI Recommendation:</strong> {alert.aiRecommendation}
                        </p>
                      </div>
                    )}
                    
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <p className="text-xs text-gray-500 truncate">
                        Patient: {alert.patient}
                      </p>
                      <div className="flex items-center justify-between sm:space-x-3">
                        <p className="text-xs text-gray-500">
                          {alert.timestamp.toLocaleTimeString()}
                        </p>
                        {alert.alertId && !alert.isRead && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => markAlertAsRead(alert.alertId)}
                            className="whitespace-nowrap"
                          >
                            <span className="sm:hidden">Read</span>
                            <span className="hidden sm:inline">Mark as Read</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}