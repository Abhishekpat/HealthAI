import React, { useState } from 'react';
import { 
  X, 
  Save, 
  Stethoscope, 
  Home, 
  AlertTriangle, 
  Zap, 
  User, 
  Calendar,
  Plus,
  Trash2,
  Phone,
  Mail,
  CheckCircle,
  Clock
} from 'lucide-react';
import Button from '../common/Button';

interface ImageReportModalProps {
  report: {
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
    createdAt: string;
  };
  onClose: () => void;
  onSave: (reportId: string, responseData: any) => Promise<void>;
}

export default function ImageReportModal({ report, onClose, onSave }: ImageReportModalProps) {
  const [doctorFeedback, setDoctorFeedback] = useState(report.doctorFeedback || '');
  const [homeRemedies, setHomeRemedies] = useState<string[]>(
    report.homeRemedies.length > 0 ? report.homeRemedies : ['']
  );
  const [doctorRecommendations, setDoctorRecommendations] = useState<string[]>(
    report.doctorRecommendations.length > 0 ? report.doctorRecommendations : ['']
  );
  const [requiresVisit, setRequiresVisit] = useState(report.requiresVisit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    if (!doctorFeedback.trim()) {
      setError('Please provide medical feedback');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const responseData = {
        doctorFeedback: doctorFeedback.trim(),
        homeRemedies: homeRemedies.filter(remedy => remedy.trim()),
        doctorRecommendations: doctorRecommendations.filter(rec => rec.trim()),
        requiresVisit
      };

      await onSave(report._id, responseData);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to save response');
    } finally {
      setSaving(false);
    }
  };

  const addHomeRemedy = () => {
    setHomeRemedies([...homeRemedies, '']);
  };

  const removeHomeRemedy = (index: number) => {
    setHomeRemedies(homeRemedies.filter((_, i) => i !== index));
  };

  const updateHomeRemedy = (index: number, value: string) => {
    const newRemedies = [...homeRemedies];
    newRemedies[index] = value;
    setHomeRemedies(newRemedies);
  };

  const addRecommendation = () => {
    setDoctorRecommendations([...doctorRecommendations, '']);
  };

  const removeRecommendation = (index: number) => {
    setDoctorRecommendations(doctorRecommendations.filter((_, i) => i !== index));
  };

  const updateRecommendation = (index: number, value: string) => {
    const newRecommendations = [...doctorRecommendations];
    newRecommendations[index] = value;
    setDoctorRecommendations(newRecommendations);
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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-6xl w-full max-h-[95vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Medical Image Report</h2>
            <p className="text-sm text-gray-600 mt-1">Patient: {report.patientId.name}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Error Display */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-center">
                <AlertTriangle className="h-5 w-5 text-red-600 mr-2" />
                <p className="text-red-700">{error}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column - Image and Patient Info */}
            <div className="space-y-6">
              {/* Medical Image */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Medical Image</h3>
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <img
                    src={`/api/images/serve/${report.imageFileName}`}
                    alt="Medical report"
                    className="w-full h-64 sm:h-80 object-contain bg-gray-50"
                  />
                </div>
              </div>

              {/* Patient Information */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
                  <User className="h-5 w-5 mr-2 text-blue-600" />
                  Patient Information
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Name:</span>
                    <span className="font-medium text-gray-900">{report.patientId.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Age:</span>
                    <span className="font-medium text-gray-900">{report.patientId.age} years</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Gender:</span>
                    <span className="font-medium text-gray-900">{report.patientId.gender}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Condition:</span>
                    <span className="font-medium text-gray-900">{report.patientId.disease}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Phone:</span>
                    <span className="font-medium text-gray-900">{report.patientId.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Priority:</span>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(report.priority)}`}>
                      {report.priority.charAt(0).toUpperCase() + report.priority.slice(1)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Patient's Report */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-semibold text-gray-900 mb-3">Patient's Report</h4>
                <div className="space-y-3 text-sm">
                  <div>
                    <p className="font-medium text-gray-700">Description:</p>
                    <p className="text-gray-600">{report.patientDescription}</p>
                  </div>
                  
                  {report.bodyPart && (
                    <div>
                      <p className="font-medium text-gray-700">Body Part:</p>
                      <p className="text-gray-600">{report.bodyPart}</p>
                    </div>
                  )}
                  
                  {report.symptoms.length > 0 && (
                    <div>
                      <p className="font-medium text-gray-700">Symptoms:</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {report.symptoms.map((symptom, index) => (
                          <span key={index} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                            {symptom}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <div>
                    <p className="font-medium text-gray-700">Submitted:</p>
                    <p className="text-gray-600">
                      {new Date(report.createdAt).toLocaleDateString()} at {new Date(report.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* AI Analysis */}
              {report.aiAnalysis && (
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                  <div className="flex items-center mb-3">
                    <Zap className="h-5 w-5 text-purple-600 mr-2" />
                    <h4 className="font-semibold text-gray-900">AI Analysis</h4>
                    <span className="ml-2 px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded-full">
                      {report.aiAnalysis.confidence}% confidence
                    </span>
                  </div>
                  
                  <div className="space-y-3 text-sm">
                    <div>
                      <p className="font-medium text-purple-800">Assessment:</p>
                      <p className="text-purple-700">{report.aiAnalysis.description}</p>
                    </div>
                    
                    {report.aiAnalysis.possibleConditions.length > 0 && (
                      <div>
                        <p className="font-medium text-purple-800">Possible Conditions:</p>
                        <ul className="list-disc list-inside text-purple-700 space-y-1">
                          {report.aiAnalysis.possibleConditions.map((condition, index) => (
                            <li key={index}>{condition}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    
                    {report.aiAnalysis.recommendedActions.length > 0 && (
                      <div>
                        <p className="font-medium text-purple-800">AI Recommendations:</p>
                        <ul className="list-disc list-inside text-purple-700 space-y-1">
                          {report.aiAnalysis.recommendedActions.map((action, index) => (
                            <li key={index}>{action}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column - Doctor Response Form */}
            <div className="space-y-6">
              {/* Medical Feedback */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Medical Assessment *
                </label>
                <textarea
                  value={doctorFeedback}
                  onChange={(e) => setDoctorFeedback(e.target.value)}
                  rows={4}
                  required
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Provide your medical assessment of the patient's condition based on the image and description..."
                />
              </div>

              {/* Home Remedies */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-medium text-gray-700 flex items-center">
                    <Home className="h-4 w-4 mr-2 text-green-600" />
                    Home Remedies
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={addHomeRemedy}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add
                  </Button>
                </div>
                {homeRemedies.map((remedy, index) => (
                  <div key={index} className="flex items-center space-x-2 mb-2">
                    <input
                      type="text"
                      value={remedy}
                      onChange={(e) => updateHomeRemedy(index, e.target.value)}
                      placeholder="e.g., Apply cold compress for 15-20 minutes"
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    {homeRemedies.length > 1 && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => removeHomeRemedy(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              {/* Medical Recommendations */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-medium text-gray-700 flex items-center">
                    <Stethoscope className="h-4 w-4 mr-2 text-blue-600" />
                    Medical Recommendations
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={addRecommendation}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add
                  </Button>
                </div>
                {doctorRecommendations.map((recommendation, index) => (
                  <div key={index} className="flex items-center space-x-2 mb-2">
                    <input
                      type="text"
                      value={recommendation}
                      onChange={(e) => updateRecommendation(index, e.target.value)}
                      placeholder="e.g., Continue current medications as prescribed"
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    {doctorRecommendations.length > 1 && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => removeRecommendation(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              {/* Visit Requirement */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    id="requiresVisit"
                    checked={requiresVisit}
                    onChange={(e) => setRequiresVisit(e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <label htmlFor="requiresVisit" className="text-sm font-medium text-amber-800 flex items-center">
                    <AlertTriangle className="h-4 w-4 mr-2" />
                    Patient needs to visit clinic/hospital
                  </label>
                </div>
                <p className="text-xs text-amber-700 mt-2 ml-7">
                  Check this if the condition requires in-person examination or treatment
                </p>
              </div>

              {/* Quick Contact Actions */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="font-medium text-gray-900 mb-3">Quick Actions</h4>
                <div className="flex space-x-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => window.open(`tel:${report.patientId.phone}`)}
                    className="flex-1"
                  >
                    <Phone className="h-4 w-4 mr-2" />
                    Call Patient
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => window.open(`sms:${report.patientId.phone}`)}
                    className="flex-1"
                  >
                    <Mail className="h-4 w-4 mr-2" />
                    Send SMS
                  </Button>
                </div>
              </div>

              {/* Response Status */}
              {report.doctorResponseAt ? (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center">
                    <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
                    <div>
                      <p className="font-medium text-green-800">Response Already Provided</p>
                      <p className="text-sm text-green-700">
                        Responded on {new Date(report.doctorResponseAt).toLocaleDateString()} at {new Date(report.doctorResponseAt).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <div className="flex items-center">
                    <Clock className="h-5 w-5 text-amber-600 mr-2" />
                    <div>
                      <p className="font-medium text-amber-800">Awaiting Your Response</p>
                      <p className="text-sm text-amber-700">
                        Patient submitted {Math.floor((Date.now() - new Date(report.createdAt).getTime()) / (1000 * 60 * 60))} hours ago
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                <Button
                  variant="secondary"
                  onClick={onClose}
                >
                  {report.doctorResponseAt ? 'Close' : 'Cancel'}
                </Button>
                {!report.doctorResponseAt && (
                  <Button
                    onClick={handleSave}
                    loading={saving}
                    disabled={!doctorFeedback.trim()}
                  >
                    <Save className="h-4 w-4 mr-2" />
                    Send Response to Patient
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}