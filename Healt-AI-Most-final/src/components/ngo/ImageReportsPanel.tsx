import React, { useState, useEffect } from 'react';
import { 
  Image as ImageIcon, 
  Eye, 
  MessageSquare, 
  Clock, 
  CheckCircle, 
  AlertTriangle,
  Stethoscope,
  Home,
  Send,
  RefreshCw,
  Filter,
  Search,
  Calendar,
  Zap,
  User,
  Phone,
  Mail
} from 'lucide-react';
import Button from '../common/Button';
import ImageReportModal from './ImageReportModal';

interface ImageReport {
  _id: string;
  patientId: {
    _id: string;
    name: string;
    disease: string;
    phone: string;
    age: number;
    gender: string;
  };
  imageUrl: string;
  imageFileName: string;
  patientDescription: string;
  urgencyLevel: string;
  bodyPart: string;
  symptoms: string[];
  doctorFeedback: string;
  homeRemedies: string[];
  doctorRecommendations: string[];
  requiresVisit: boolean;
  doctorResponseAt?: string;
  aiAnalysis: {
    description: string;
    possibleConditions: string[];
    recommendedActions: string[];
    urgencyAssessment: string;
    confidence: number;
  };
  status: string;
  priority: string;
  isRead: boolean;
  createdAt: string;
}

export default function ImageReportsPanel() {
  const [imageReports, setImageReports] = useState<ImageReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<ImageReport | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    loadImageReports();
    loadStats();
    // Set up polling for real-time updates
    const interval = setInterval(() => {
      loadImageReports();
      loadStats();
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const loadImageReports = async () => {
    try {
      const response = await fetch('/api/images/doctor', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const reports = await response.json();
        setImageReports(reports);
      } else {
        console.error('Failed to load image reports');
      }
    } catch (error) {
      console.error('Error loading image reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await fetch('/api/images/stats', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const statsData = await response.json();
        setStats(statsData);
      }
    } catch (error) {
      console.error('Error loading image report stats:', error);
    }
  };

  const handleViewReport = (report: ImageReport) => {
    setSelectedReport(report);
    setShowModal(true);
    
    // Mark as read if not already read
    if (!report.isRead) {
      markAsRead(report._id);
    }
  };

  const markAsRead = async (reportId: string) => {
    try {
      await fetch(`/api/images/${reportId}/read`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });

      // Update local state
      setImageReports(prev => prev.map(report => 
        report._id === reportId 
          ? { ...report, isRead: true, readAt: new Date().toISOString() }
          : report
      ));
    } catch (error) {
      console.error('Error marking report as read:', error);
    }
  };

  const handleSaveResponse = async (reportId: string, responseData: any) => {
    try {
      const response = await fetch(`/api/images/${reportId}/respond`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(responseData)
      });

      if (response.ok) {
        const updatedReport = await response.json();
        
        // Update local state
        setImageReports(prev => prev.map(report => 
          report._id === reportId ? updatedReport : report
        ));
        
        setShowModal(false);
        setSelectedReport(null);
        
        // Reload data to ensure consistency
        loadImageReports();
        loadStats();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to save response');
      }
    } catch (error) {
      console.error('Error saving doctor response:', error);
      throw error;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'doctor_reviewed':
      case 'resolved':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'ai_analyzed':
        return <Zap className="h-5 w-5 text-purple-600" />;
      default:
        return <Clock className="h-5 w-5 text-amber-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'doctor_reviewed':
      case 'resolved':
        return 'bg-green-50 border-green-200 text-green-800';
      case 'ai_analyzed':
        return 'bg-purple-50 border-purple-200 text-purple-800';
      default:
        return 'bg-amber-50 border-amber-200 text-amber-800';
    }
  };

  const getPriorityColor = (priority: string) => {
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

  // Apply filters
  const filteredReports = imageReports.filter(report => {
    // Status filter
    if (statusFilter !== 'all' && report.status !== statusFilter) {
      return false;
    }

    // Priority filter
    if (priorityFilter !== 'all' && report.priority !== priorityFilter) {
      return false;
    }

    // Search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      const patientName = report.patientId.name.toLowerCase();
      const description = report.patientDescription.toLowerCase();
      const bodyPart = report.bodyPart.toLowerCase();
      
      if (!patientName.includes(searchLower) && 
          !description.includes(searchLower) && 
          !bodyPart.includes(searchLower)) {
        return false;
      }
    }

    return true;
  });

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Patient Image Reports</h2>
          <p className="text-gray-600 mt-1">Review patient-submitted medical images and provide feedback</p>
        </div>
        <Button
          onClick={loadImageReports}
          variant="secondary"
          size="sm"
          disabled={loading}
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          <div className="bg-white rounded-xl p-4 border border-gray-200">
            <div className="flex items-center">
              <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3 flex-shrink-0">
                <ImageIcon className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Total Reports</p>
                <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-gray-200">
            <div className="flex items-center">
              <div className="h-10 w-10 bg-amber-100 rounded-lg flex items-center justify-center mr-3 flex-shrink-0">
                <Eye className="h-6 w-6 text-amber-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Unread</p>
                <p className="text-2xl font-bold text-gray-900">{stats.unread}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-gray-200">
            <div className="flex items-center">
              <div className="h-10 w-10 bg-red-100 rounded-lg flex items-center justify-center mr-3 flex-shrink-0">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Urgent</p>
                <p className="text-2xl font-bold text-gray-900">{stats.urgent}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-gray-200 col-span-2 lg:col-span-1">
            <div className="flex items-center">
              <div className="h-10 w-10 bg-green-100 rounded-lg flex items-center justify-center mr-3 flex-shrink-0">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Reviewed</p>
                <p className="text-2xl font-bold text-gray-900">
                  {stats.byStatus?.find((s: any) => s._id === 'doctor_reviewed')?.count || 0}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <Filter className="h-5 w-5 mr-2 text-blue-600" />
          Filters
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by patient name, description..."
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="ai_analyzed">AI Analyzed</option>
            <option value="doctor_reviewed">Doctor Reviewed</option>
            <option value="resolved">Resolved</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Reports List */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-4 sm:p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">
            Image Reports ({filteredReports.length})
          </h3>
        </div>

        <div className="divide-y divide-gray-200">
          {loading ? (
            <div className="p-12 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading image reports...</p>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="p-12 text-center">
              <ImageIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Image Reports Found</h3>
              <p className="text-gray-600">
                {searchTerm || statusFilter !== 'all' || priorityFilter !== 'all' 
                  ? 'No reports match your current filters.'
                  : 'No patients have submitted image reports yet.'
                }
              </p>
            </div>
          ) : (
            filteredReports.map((report) => (
              <div key={report._id} className={`p-4 sm:p-6 hover:bg-gray-50 transition-colors ${!report.isRead ? 'bg-blue-50' : ''}`}>
                <div className="flex flex-col lg:flex-row gap-4 lg:gap-6">
                  {/* Image Thumbnail */}
                  <div className="flex-shrink-0">
                    <img
                      src={`/api/images/serve/${report.imageFileName}`}
                      alt="Medical report"
                      className="w-full lg:w-24 h-24 object-cover rounded-lg border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={() => handleViewReport(report)}
                    />
                  </div>

                  {/* Content */}
                  <div className="flex-1 space-y-3">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center space-x-3">
                        {getStatusIcon(report.status)}
                        <div>
                          <h4 className="font-medium text-gray-900 flex items-center">
                            {report.patientId.name}
                            {!report.isRead && (
                              <span className="ml-2 h-2 w-2 bg-blue-500 rounded-full"></span>
                            )}
                          </h4>
                          <p className="text-sm text-gray-600">
                            {report.bodyPart ? `${report.bodyPart.charAt(0).toUpperCase() + report.bodyPart.slice(1)} • ` : ''}
                            {new Date(report.createdAt).toLocaleDateString()} at {new Date(report.createdAt).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(report.priority)}`}>
                          {report.priority.charAt(0).toUpperCase() + report.priority.slice(1)}
                        </span>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(report.status)}`}>
                          {report.status === 'doctor_reviewed' ? 'Reviewed' : 
                           report.status === 'ai_analyzed' ? 'AI Analyzed' : 'Submitted'}
                        </span>
                      </div>
                    </div>

                    {/* Patient Info */}
                    <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                      <div className="flex items-center">
                        <User className="h-4 w-4 mr-1" />
                        Age {report.patientId.age}, {report.patientId.gender}
                      </div>
                      <div className="flex items-center">
                        <Stethoscope className="h-4 w-4 mr-1" />
                        {report.patientId.disease}
                      </div>
                      <div className="flex items-center">
                        <Phone className="h-4 w-4 mr-1" />
                        {report.patientId.phone}
                      </div>
                    </div>

                    {/* Description */}
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-sm font-medium text-gray-700 mb-1">Patient's Description:</p>
                      <p className="text-sm text-gray-600">{report.patientDescription}</p>
                      {report.symptoms.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {report.symptoms.map((symptom, index) => (
                            <span key={index} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                              {symptom}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* AI Analysis Preview */}
                    {report.aiAnalysis && (
                      <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                        <div className="flex items-center mb-2">
                          <Zap className="h-4 w-4 text-purple-600 mr-2" />
                          <span className="text-sm font-medium text-purple-800">AI Analysis</span>
                          <span className="ml-2 px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded-full">
                            {report.aiAnalysis.confidence}% confidence
                          </span>
                        </div>
                        <p className="text-sm text-purple-700 line-clamp-2">
                          {report.aiAnalysis.description}
                        </p>
                      </div>
                    )}

                    {/* Doctor Response Status */}
                    {report.doctorFeedback ? (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                            <span className="text-sm font-medium text-green-800">Response Provided</span>
                          </div>
                          <span className="text-xs text-green-600">
                            {new Date(report.doctorResponseAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-green-700 mt-1 line-clamp-2">
                          {report.doctorFeedback}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                        <div className="flex items-center">
                          <Clock className="h-4 w-4 text-amber-600 mr-2" />
                          <span className="text-sm font-medium text-amber-800">Awaiting Your Response</span>
                        </div>
                      </div>
                    )}

                    {/* Action Button */}
                    <div className="flex justify-end">
                      <Button
                        onClick={() => handleViewReport(report)}
                        size="sm"
                        variant={report.doctorFeedback ? "secondary" : "primary"}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        {report.doctorFeedback ? 'View Details' : 'Review & Respond'}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Image Report Modal */}
      {showModal && selectedReport && (
        <ImageReportModal
          report={selectedReport}
          onClose={() => {
            setShowModal(false);
            setSelectedReport(null);
          }}
          onSave={handleSaveResponse}
        />
      )}

      {/* Information Panel */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl p-4 sm:p-6 border border-blue-200">
        <div className="flex items-start space-x-4">
          <div className="h-10 w-10 sm:h-12 sm:w-12 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <Stethoscope className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-2">Image Report Workflow</h3>
            <div className="space-y-2 text-sm text-gray-700">
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                <span>Patients upload images with detailed descriptions of their concerns</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
                <span>AI provides preliminary analysis and recommendations</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                <span>You review the image and provide medical feedback</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                <span>Patients receive your response with home remedies and recommendations</span>
              </div>
            </div>
            <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-amber-800 text-sm">
                <strong>Note:</strong> Always prioritize urgent cases and recommend in-person visits when necessary. 
                This system supplements but does not replace proper medical examination.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}