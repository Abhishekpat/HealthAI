import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  Upload, 
  Image as ImageIcon, 
  Send, 
  Clock, 
  CheckCircle, 
  AlertTriangle,
  Eye,
  MessageSquare,
  Stethoscope,
  Home,
  Calendar,
  X,
  RefreshCw,
  FileImage,
  Zap
} from 'lucide-react';
import Button from '../common/Button';

interface PatientProfile {
  id: string;
  _id?: string;
  name: string;
  disease: string;
  diseases?: string[];
}

interface ImageReportsProps {
  patient: PatientProfile;
}

interface ImageReport {
  _id: string;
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
  doctorId: {
    name: string;
    ngoName: string;
  };
}

export default function ImageReports({ patient }: ImageReportsProps) {
  const [imageReports, setImageReports] = useState<ImageReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Form state
  const [description, setDescription] = useState('');
  const [urgencyLevel, setUrgencyLevel] = useState('medium');
  const [bodyPart, setBodyPart] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>(['']);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadImageReports();
    // Set up polling for real-time updates
    const interval = setInterval(loadImageReports, 15000);
    return () => clearInterval(interval);
  }, []);

  const loadImageReports = async () => {
    try {
      const response = await fetch('/api/images/patient', {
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

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        setError('Image file must be smaller than 10MB');
        return;
      }

      // Validate file type
      if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
        setError('Please select a JPEG, PNG, or WebP image file');
        return;
      }

      setSelectedImage(file);
      setError('');

      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const addSymptom = () => {
    setSymptoms([...symptoms, '']);
  };

  const removeSymptom = (index: number) => {
    setSymptoms(symptoms.filter((_, i) => i !== index));
  };

  const updateSymptom = (index: number, value: string) => {
    const newSymptoms = [...symptoms];
    newSymptoms[index] = value;
    setSymptoms(newSymptoms);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedImage) {
      setError('Please select an image to upload');
      return;
    }

    if (!description.trim()) {
      setError('Please provide a description of your concern');
      return;
    }

    setUploading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('image', selectedImage);
      formData.append('description', description.trim());
      formData.append('urgencyLevel', urgencyLevel);
      formData.append('bodyPart', bodyPart);
      formData.append('symptoms', JSON.stringify(symptoms.filter(s => s.trim())));

      const response = await fetch('/api/images/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        setSuccess('Image uploaded successfully! Your doctor will review it soon.');
        
        // Reset form
        setSelectedImage(null);
        setImagePreview(null);
        setDescription('');
        setUrgencyLevel('medium');
        setBodyPart('');
        setSymptoms(['']);
        setShowUploadForm(false);
        
        // Reload reports
        loadImageReports();
        
        setTimeout(() => setSuccess(''), 5000);
      } else {
        const errorData = await response.json();
        setError(errorData.message || 'Failed to upload image');
      }
    } catch (error) {
      console.error('Error uploading image:', error);
      setError('Network error occurred. Please try again.');
    } finally {
      setUploading(false);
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

  const formatStatus = (status: string) => {
    switch (status) {
      case 'submitted':
        return 'Submitted';
      case 'ai_analyzed':
        return 'AI Analyzed';
      case 'doctor_reviewed':
        return 'Doctor Reviewed';
      case 'resolved':
        return 'Resolved';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Image Reports</h2>
          <p className="text-gray-600 mt-1">Upload images for medical consultation when you can't visit the doctor</p>
        </div>
        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <Button
            onClick={loadImageReports}
            variant="secondary"
            size="sm"
            disabled={loading}
            className="flex-1 sm:flex-none"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button
            onClick={() => setShowUploadForm(true)}
            className="flex-1 sm:flex-none"
          >
            <Camera className="h-4 w-4 mr-2" />
            Upload Image
          </Button>
        </div>
      </div>

      {/* Success/Error Messages */}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center">
            <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
            <p className="text-green-700">{success}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <AlertTriangle className="h-5 w-5 text-red-600 mr-2" />
              <p className="text-red-700">{error}</p>
            </div>
            <button onClick={() => setError('')} className="text-red-600 hover:text-red-800">×</button>
          </div>
        </div>
      )}

      {/* Upload Form Modal */}
      {showUploadForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h3 className="text-xl font-semibold text-gray-900">Upload Medical Image</h3>
              <button
                onClick={() => {
                  setShowUploadForm(false);
                  setSelectedImage(null);
                  setImagePreview(null);
                  setError('');
                }}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Image Upload */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Upload Image
                </label>
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-400 transition-colors cursor-pointer"
                >
                  {imagePreview ? (
                    <div className="space-y-3">
                      <img 
                        src={imagePreview} 
                        alt="Preview" 
                        className="max-h-48 mx-auto rounded-lg shadow-md"
                      />
                      <p className="text-sm text-gray-600">Click to change image</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <Upload className="h-12 w-12 text-gray-400 mx-auto" />
                      <div>
                        <p className="text-gray-600">Click to upload an image</p>
                        <p className="text-sm text-gray-500">JPEG, PNG, or WebP (max 10MB)</p>
                      </div>
                    </div>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleImageSelect}
                  className="hidden"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Describe your concern *
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  required
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Please describe what you're experiencing, when it started, and any pain or discomfort..."
                />
              </div>

              {/* Body Part and Urgency */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Body Part Affected
                  </label>
                  <select
                    value={bodyPart}
                    onChange={(e) => setBodyPart(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select body part</option>
                    <option value="head">Head</option>
                    <option value="neck">Neck</option>
                    <option value="chest">Chest</option>
                    <option value="back">Back</option>
                    <option value="arm">Arm</option>
                    <option value="hand">Hand</option>
                    <option value="abdomen">Abdomen</option>
                    <option value="leg">Leg</option>
                    <option value="foot">Foot</option>
                    <option value="skin">Skin (general)</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Urgency Level
                  </label>
                  <select
                    value={urgencyLevel}
                    onChange={(e) => setUrgencyLevel(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="low">Low - Can wait a few days</option>
                    <option value="medium">Medium - Should be seen soon</option>
                    <option value="high">High - Needs attention today</option>
                    <option value="urgent">Urgent - Immediate attention needed</option>
                  </select>
                </div>
              </div>

              {/* Symptoms */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Symptoms (Optional)
                </label>
                {symptoms.map((symptom, index) => (
                  <div key={index} className="flex items-center space-x-2 mb-2">
                    <input
                      type="text"
                      value={symptom}
                      onChange={(e) => updateSymptom(index, e.target.value)}
                      placeholder="e.g., pain, swelling, redness"
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    {symptoms.length > 1 && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => removeSymptom(index)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addSymptom}
                >
                  Add Symptom
                </Button>
              </div>

              {/* Submit Button */}
              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setShowUploadForm(false);
                    setSelectedImage(null);
                    setImagePreview(null);
                    setError('');
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  loading={uploading}
                  disabled={!selectedImage || !description.trim()}
                >
                  <Send className="h-4 w-4 mr-2" />
                  Submit Report
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Reports List */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-4 sm:p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Your Image Reports ({imageReports.length})</h3>
        </div>

        <div className="divide-y divide-gray-200">
          {loading ? (
            <div className="p-12 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading your image reports...</p>
            </div>
          ) : imageReports.length === 0 ? (
            <div className="p-12 text-center">
              <ImageIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Image Reports Yet</h3>
              <p className="text-gray-600 mb-4">
                Upload images when you need medical consultation but can't visit the doctor.
              </p>
              <Button onClick={() => setShowUploadForm(true)}>
                <Camera className="h-4 w-4 mr-2" />
                Upload First Image
              </Button>
            </div>
          ) : (
            imageReports.map((report) => (
              <div key={report._id} className="p-4 sm:p-6 hover:bg-gray-50 transition-colors">
                <div className="flex flex-col lg:flex-row gap-4 lg:gap-6">
                  {/* Image */}
                  <div className="flex-shrink-0">
                    <img
                      src={`/api/images/serve/${report.imageFileName}`}
                      alt="Medical report"
                      className="w-full lg:w-32 h-32 object-cover rounded-lg border border-gray-200"
                    />
                  </div>

                  {/* Content */}
                  <div className="flex-1 space-y-4">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center space-x-3">
                        {getStatusIcon(report.status)}
                        <div>
                          <h4 className="font-medium text-gray-900">
                            {report.bodyPart ? `${report.bodyPart.charAt(0).toUpperCase() + report.bodyPart.slice(1)} Issue` : 'Medical Concern'}
                          </h4>
                          <p className="text-sm text-gray-600">
                            {new Date(report.createdAt).toLocaleDateString()} at {new Date(report.createdAt).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(report.priority)}`}>
                          {report.priority.charAt(0).toUpperCase() + report.priority.slice(1)}
                        </span>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(report.status)}`}>
                          {formatStatus(report.status)}
                        </span>
                      </div>
                    </div>

                    {/* Patient Description */}
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-sm font-medium text-gray-700 mb-1">Your Description:</p>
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

                    {/* AI Analysis */}
                    {report.aiAnalysis && (
                      <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                        <div className="flex items-center mb-2">
                          <Zap className="h-5 w-5 text-purple-600 mr-2" />
                          <h5 className="font-medium text-purple-900">AI Analysis</h5>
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

                    {/* Doctor Response */}
                    {report.doctorFeedback ? (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div className="flex items-center mb-3">
                          <Stethoscope className="h-5 w-5 text-blue-600 mr-2" />
                          <h5 className="font-medium text-blue-900">Doctor's Response</h5>
                          <span className="ml-2 text-xs text-blue-600">
                            {new Date(report.doctorResponseAt).toLocaleDateString()}
                          </span>
                        </div>
                        
                        <div className="space-y-3 text-sm">
                          <div>
                            <p className="font-medium text-blue-800">Medical Assessment:</p>
                            <p className="text-blue-700">{report.doctorFeedback}</p>
                          </div>
                          
                          {report.homeRemedies.length > 0 && (
                            <div>
                              <p className="font-medium text-blue-800 flex items-center">
                                <Home className="h-4 w-4 mr-1" />
                                Home Remedies:
                              </p>
                              <ul className="list-disc list-inside text-blue-700 space-y-1">
                                {report.homeRemedies.map((remedy, index) => (
                                  <li key={index}>{remedy}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          
                          {report.doctorRecommendations.length > 0 && (
                            <div>
                              <p className="font-medium text-blue-800">Medical Recommendations:</p>
                              <ul className="list-disc list-inside text-blue-700 space-y-1">
                                {report.doctorRecommendations.map((rec, index) => (
                                  <li key={index}>{rec}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          
                          {report.requiresVisit && (
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                              <div className="flex items-center">
                                <AlertTriangle className="h-4 w-4 text-amber-600 mr-2" />
                                <p className="text-amber-800 font-medium">
                                  Doctor recommends an in-person visit
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                        <div className="flex items-center">
                          <Clock className="h-5 w-5 text-amber-600 mr-2" />
                          <p className="text-amber-800">
                            Waiting for doctor's review. You'll be notified when they respond.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Information Panel */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl p-4 sm:p-6 border border-blue-200">
        <div className="flex items-start space-x-4">
          <div className="h-10 w-10 sm:h-12 sm:w-12 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <FileImage className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-2">How Image Reports Work</h3>
            <div className="space-y-2 text-sm text-gray-700">
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                <span>Upload clear images of your medical concern with detailed description</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
                <span>AI provides immediate preliminary analysis and recommendations</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                <span>Your doctor reviews the image and provides personalized feedback</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                <span>Receive home remedies and medical recommendations</span>
              </div>
            </div>
            <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-amber-800 text-sm">
                <strong>Important:</strong> This feature is for non-emergency consultations. 
                For severe symptoms or emergencies, please call emergency services or visit the nearest hospital immediately.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}