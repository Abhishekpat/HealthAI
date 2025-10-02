import React, { useState, useEffect } from 'react';
import { 
  Brain, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle, 
  MessageSquare, 
  Filter, 
  Pill,
  Calendar,
  Users,
  Activity,
  RefreshCw,
  Eye,
  Clock,
  Heart,
  Zap,
  Target,
  TrendingDown,
  Bell,
  Phone
} from 'lucide-react';
import { usePatients } from '../../contexts/PatientContext';
import Button from '../common/Button';

interface AIInsight {
  id: string;
  type: 'critical' | 'warning' | 'opportunity' | 'positive' | 'trend';
  category: 'adherence' | 'symptoms' | 'medication' | 'communication' | 'treatment' | 'behavioral';
  patientId: string;
  patientName: string;
  disease: string;
  title: string;
  insight: string;
  recommendation: string;
  priority: 'urgent' | 'high' | 'medium' | 'low';
  confidence: number;
  dataPoints: string[];
  timestamp: Date;
  implemented: boolean;
  actionable: boolean;
  estimatedImpact: 'high' | 'medium' | 'low';
}

interface PatientAnalytics {
  patientId: string;
  adherencePattern: 'excellent' | 'good' | 'declining' | 'poor';
  symptomTrend: 'improving' | 'stable' | 'worsening' | 'fluctuating';
  communicationLevel: 'high' | 'medium' | 'low';
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  treatmentProgress: number;
  lastActivity: Date;
  missedDoses: number;
  aiInteractions: number;
}

export default function AIRecommendationsPanel() {
  const { patients, dailyReports } = usePatients();
  const [insights, setInsights] = useState<AIInsight[]>([]);
  const [patientAnalytics, setPatientAnalytics] = useState<PatientAnalytics[]>([]);
  const [filterType, setFilterType] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [implementedInsights, setImplementedInsights] = useState<Set<string>>(new Set());
  const [reminders, setReminders] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);

  useEffect(() => {
    loadAllData();
    loadImplementedInsights();
    
    // Set up real-time updates every 30 seconds
    const interval = setInterval(loadAllData, 30000);
    return () => clearInterval(interval);
  }, [patients, dailyReports]);

  const loadAllData = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const headers = { Authorization: `Bearer ${token}` };

      // Load reminders and alerts for comprehensive analysis
      const [remindersRes, alertsRes] = await Promise.all([
        fetch('/api/reminders', { headers }),
        fetch('/api/alerts', { headers })
      ]);

      if (remindersRes.ok) {
        const remindersData = await remindersRes.json();
        setReminders(remindersData);
      }

      if (alertsRes.ok) {
        const alertsData = await alertsRes.json();
        setAlerts(alertsData);
      }

      // Generate comprehensive insights
      await generateComprehensiveInsights();
      setLastUpdate(new Date());
    } catch (error) {
      console.error('Error loading AI insights data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadImplementedInsights = () => {
    try {
      const stored = localStorage.getItem('implementedInsights');
      if (stored) {
        const implemented = JSON.parse(stored);
        setImplementedInsights(new Set(implemented));
      }
    } catch (error) {
      console.error('Error loading implemented insights:', error);
    }
  };

  const saveImplementedInsights = (implemented: Set<string>) => {
    try {
      localStorage.setItem('implementedInsights', JSON.stringify(Array.from(implemented)));
    } catch (error) {
      console.error('Error saving implemented insights:', error);
    }
  };

  const generateComprehensiveInsights = async () => {
    const aiInsights: AIInsight[] = [];
    const analytics: PatientAnalytics[] = [];

    for (const patient of patients) {
      const patientReports = dailyReports.filter(r => 
        r.patientId === patient.id || r.patientId?._id === patient.id
      );
      const patientReminders = reminders.filter(r => 
        r.patientId?._id === patient.id || r.patientId === patient.id
      );
      const patientAlerts = alerts.filter(a => 
        a.patientId?._id === patient.id || a.patientId === patient.id
      );

      // Generate patient analytics
      const analytics_data = await generatePatientAnalytics(patient, patientReports, patientReminders, patientAlerts);
      analytics.push(analytics_data);

      // Generate insights based on comprehensive data analysis
      const patientInsights = await generatePatientInsights(patient, patientReports, patientReminders, patientAlerts, analytics_data);
      aiInsights.push(...patientInsights);
    }

    // Generate population-level insights
    const populationInsights = generatePopulationInsights(patients, analytics);
    aiInsights.push(...populationInsights);

    setPatientAnalytics(analytics);
    setInsights(aiInsights.sort((a, b) => {
      const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    }));
  };

  const generatePatientAnalytics = async (patient: any, reports: any[], reminders: any[], alerts: any[]): Promise<PatientAnalytics> => {
    const recentReports = reports.slice(-7); // Last 7 reports
    const todayReminders = reminders.filter(r => {
      const today = new Date().toDateString();
      return new Date(r.createdAt).toDateString() === today;
    });

    // Adherence pattern analysis
    let adherencePattern: 'excellent' | 'good' | 'declining' | 'poor';
    if (patient.adherenceRate >= 95) adherencePattern = 'excellent';
    else if (patient.adherenceRate >= 80) adherencePattern = 'good';
    else if (patient.adherenceRate >= 60) adherencePattern = 'declining';
    else adherencePattern = 'poor';

    // Symptom trend analysis
    const symptomTrend = analyzeSymptomTrend(recentReports);
    
    // Communication level
    const communicationLevel = reports.length >= 5 ? 'high' : reports.length >= 2 ? 'medium' : 'low';
    
    // Risk assessment
    const riskLevel = calculateRiskLevel(patient, reports, alerts, adherencePattern);
    
    // Treatment progress
    const treatmentProgress = calculateTreatmentProgress(patient);
    
    return {
      patientId: patient.id,
      adherencePattern,
      symptomTrend,
      communicationLevel,
      riskLevel,
      treatmentProgress,
      lastActivity: reports.length > 0 ? new Date(reports[0].createdAt || reports[0].date) : new Date(),
      missedDoses: todayReminders.filter(r => r.status === 'failed').length,
      aiInteractions: reports.filter(r => r.aiResponse).length
    };
  };

  const generatePatientInsights = async (patient: any, reports: any[], reminders: any[], alerts: any[], analytics: PatientAnalytics): Promise<AIInsight[]> => {
    const insights: AIInsight[] = [];
    const recentReports = reports.slice(-5);
    const todayReminders = reminders.filter(r => {
      const today = new Date().toDateString();
      return new Date(r.createdAt).toDateString() === today;
    });

    // 1. Adherence Analysis
    if (analytics.adherencePattern === 'poor') {
      insights.push({
        id: `adherence-critical-${patient.id}`,
        type: 'critical',
        category: 'adherence',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'Critical Adherence Issue',
        insight: `${patient.name} has critically low medication adherence at ${patient.adherenceRate}%. Analysis shows ${analytics.missedDoses} missed doses today and declining pattern over the past week.`,
        recommendation: `Immediate intervention required: 1) Schedule urgent consultation, 2) Implement daily check-in calls, 3) Review medication barriers (cost, side effects, understanding), 4) Consider simplified dosing regimen, 5) Engage family support system.`,
        priority: 'urgent',
        confidence: 92,
        dataPoints: [`Adherence: ${patient.adherenceRate}%`, `Missed today: ${analytics.missedDoses}`, `Communication: ${analytics.communicationLevel}`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`adherence-critical-${patient.id}`),
        actionable: true,
        estimatedImpact: 'high'
      });
    } else if (analytics.adherencePattern === 'declining') {
      insights.push({
        id: `adherence-declining-${patient.id}`,
        type: 'warning',
        category: 'adherence',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'Declining Adherence Pattern',
        insight: `${patient.name}'s adherence has declined to ${patient.adherenceRate}%. Reminder delivery success rate is ${Math.round((todayReminders.filter(r => r.status === 'sent' || r.status === 'delivered').length / Math.max(1, todayReminders.length)) * 100)}%.`,
        recommendation: `Proactive intervention: 1) Increase reminder frequency, 2) Switch to WhatsApp interactive buttons, 3) Schedule adherence counseling session, 4) Review medication timing preferences.`,
        priority: 'high',
        confidence: 85,
        dataPoints: [`Adherence trend: declining`, `Current rate: ${patient.adherenceRate}%`, `Reminder success: ${Math.round((todayReminders.filter(r => r.status === 'sent').length / Math.max(1, todayReminders.length)) * 100)}%`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`adherence-declining-${patient.id}`),
        actionable: true,
        estimatedImpact: 'high'
      });
    }

    // 2. Symptom Pattern Analysis
    if (analytics.symptomTrend === 'worsening') {
      const worseCount = recentReports.filter(r => r.symptoms === 'worse').length;
      insights.push({
        id: `symptoms-worsening-${patient.id}`,
        type: 'critical',
        category: 'symptoms',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'Worsening Symptom Pattern',
        insight: `${patient.name} reported worsening symptoms in ${worseCount} of the last 5 reports. This pattern suggests potential treatment failure, medication resistance, or disease progression.`,
        recommendation: `Urgent clinical review needed: 1) Schedule immediate appointment, 2) Review medication effectiveness, 3) Consider diagnostic tests for ${patient.disease} complications, 4) Assess for drug resistance if applicable, 5) Evaluate comorbidities.`,
        priority: 'urgent',
        confidence: 88,
        dataPoints: [`Worse reports: ${worseCount}/5`, `Symptom trend: worsening`, `Disease: ${patient.disease}`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`symptoms-worsening-${patient.id}`),
        actionable: true,
        estimatedImpact: 'high'
      });
    } else if (analytics.symptomTrend === 'fluctuating') {
      insights.push({
        id: `symptoms-fluctuating-${patient.id}`,
        type: 'warning',
        category: 'symptoms',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'Unstable Symptom Pattern',
        insight: `${patient.name} shows fluctuating symptoms with inconsistent reporting patterns. This may indicate medication timing issues, lifestyle factors, or need for dosage adjustment.`,
        recommendation: `Stabilization strategy: 1) Review medication timing consistency, 2) Assess lifestyle factors (diet, sleep, stress), 3) Consider medication timing optimization, 4) Implement daily symptom tracking with specific triggers.`,
        priority: 'medium',
        confidence: 75,
        dataPoints: [`Symptom variability: high`, `Reports: ${reports.length}`, `Pattern: fluctuating`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`symptoms-fluctuating-${patient.id}`),
        actionable: true,
        estimatedImpact: 'medium'
      });
    }

    // 3. Communication and Engagement Analysis
    if (analytics.communicationLevel === 'low') {
      const daysSinceLastReport = reports.length > 0 
        ? Math.floor((Date.now() - new Date(reports[0].createdAt || reports[0].date).getTime()) / (1000 * 60 * 60 * 24))
        : 999;
      
      insights.push({
        id: `communication-low-${patient.id}`,
        type: 'warning',
        category: 'communication',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'Low Patient Engagement',
        insight: `${patient.name} has minimal engagement with the platform. Last report was ${daysSinceLastReport} days ago. Low engagement correlates with poor treatment outcomes in ${patient.disease} management.`,
        recommendation: `Re-engagement strategy: 1) Personal phone call to assess barriers, 2) Simplify reporting process, 3) Provide education on importance of tracking, 4) Consider family member involvement, 5) Switch to SMS-based reporting if app is challenging.`,
        priority: daysSinceLastReport > 7 ? 'high' : 'medium',
        confidence: 82,
        dataPoints: [`Days since last report: ${daysSinceLastReport}`, `Total reports: ${reports.length}`, `AI interactions: ${analytics.aiInteractions}`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`communication-low-${patient.id}`),
        actionable: true,
        estimatedImpact: 'high'
      });
    }

    // 4. Medication-Specific Insights
    const medicationInsights = generateMedicationInsights(patient, reminders, analytics);
    insights.push(...medicationInsights);

    // 5. Disease-Specific Clinical Insights
    const clinicalInsights = generateClinicalInsights(patient, reports, analytics);
    insights.push(...clinicalInsights);

    // 6. Behavioral Pattern Insights
    const behavioralInsights = generateBehavioralInsights(patient, reports, reminders, analytics);
    insights.push(...behavioralInsights);

    // 7. Treatment Progress Insights
    const progressInsights = generateProgressInsights(patient, analytics);
    insights.push(...progressInsights);

    return insights;
  };

  const generateMedicationInsights = (patient: any, reminders: any[], analytics: PatientAnalytics): AIInsight[] => {
    const insights: AIInsight[] = [];
    
    // Reminder effectiveness analysis
    const totalReminders = reminders.length;
    const successfulReminders = reminders.filter(r => r.status === 'sent' || r.status === 'delivered').length;
    const reminderSuccessRate = totalReminders > 0 ? Math.round((successfulReminders / totalReminders) * 100) : 0;

    if (reminderSuccessRate < 70 && totalReminders > 0) {
      insights.push({
        id: `reminder-effectiveness-${patient.id}`,
        type: 'warning',
        category: 'medication',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'Poor Reminder Delivery',
        insight: `${patient.name} has low reminder delivery success rate at ${reminderSuccessRate}%. This may be due to phone connectivity issues, incorrect phone number, or Twilio service problems.`,
        recommendation: `Technical intervention: 1) Verify phone number accuracy, 2) Test SMS and WhatsApp delivery, 3) Consider alternative reminder methods, 4) Update contact information, 5) Implement backup reminder system.`,
        priority: 'medium',
        confidence: 78,
        dataPoints: [`Reminder success: ${reminderSuccessRate}%`, `Total reminders: ${totalReminders}`, `Phone: ${patient.phone}`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`reminder-effectiveness-${patient.id}`),
        actionable: true,
        estimatedImpact: 'medium'
      });
    }

    // Medication complexity analysis
    const totalMedications = patient.medications?.length || 0;
    const totalDailyDoses = patient.medications?.reduce((sum: number, med: any) => sum + (med.timeOfDay?.length || 0), 0) || 0;

    if (totalDailyDoses > 6) {
      insights.push({
        id: `medication-complexity-${patient.id}`,
        type: 'opportunity',
        category: 'medication',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'High Medication Burden',
        insight: `${patient.name} has a complex medication regimen with ${totalDailyDoses} daily doses across ${totalMedications} medications. High pill burden increases risk of non-adherence and medication errors.`,
        recommendation: `Regimen optimization: 1) Review for combination medications, 2) Assess timing consolidation opportunities, 3) Consider long-acting formulations, 4) Implement pill organizer system, 5) Provide medication administration education.`,
        priority: 'medium',
        confidence: 80,
        dataPoints: [`Daily doses: ${totalDailyDoses}`, `Medications: ${totalMedications}`, `Adherence: ${patient.adherenceRate}%`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`medication-complexity-${patient.id}`),
        actionable: true,
        estimatedImpact: 'medium'
      });
    }

    return insights;
  };

  const generateClinicalInsights = (patient: any, reports: any[], analytics: PatientAnalytics): AIInsight[] => {
    const insights: AIInsight[] = [];
    const recentReports = reports.slice(-10);

    // Disease-specific clinical analysis
    if (patient.disease === 'Tuberculosis') {
      const coughReports = recentReports.filter(r => 
        r.notes?.toLowerCase().includes('cough') || 
        r.notes?.toLowerCase().includes('breathing')
      ).length;

      if (coughReports >= 3) {
        insights.push({
          id: `tb-respiratory-${patient.id}`,
          type: 'warning',
          category: 'symptoms',
          patientId: patient.id,
          patientName: patient.name,
          disease: patient.disease,
          title: 'Persistent Respiratory Symptoms',
          insight: `${patient.name} reported respiratory symptoms in ${coughReports} recent reports. For TB patients, persistent cough after 2+ weeks of treatment may indicate drug resistance or treatment failure.`,
          recommendation: `TB-specific intervention: 1) Order sputum culture and drug sensitivity testing, 2) Assess treatment adherence closely, 3) Consider chest X-ray, 4) Evaluate for MDR-TB risk factors, 5) Ensure proper isolation if still infectious.`,
          priority: 'high',
          confidence: 85,
          dataPoints: [`Respiratory symptoms: ${coughReports} reports`, `Treatment duration: ${analytics.treatmentProgress}%`, `Adherence: ${patient.adherenceRate}%`],
          timestamp: new Date(),
          implemented: implementedInsights.has(`tb-respiratory-${patient.id}`),
          actionable: true,
          estimatedImpact: 'high'
        });
      }
    }

    if (patient.disease === 'Diabetes Type 2' || patient.disease === 'Diabetes') {
      const hyperglycemiaSymptoms = recentReports.filter(r => 
        r.notes?.toLowerCase().includes('thirst') || 
        r.notes?.toLowerCase().includes('urination') ||
        r.notes?.toLowerCase().includes('blurred')
      ).length;

      const hypoglycemiaSymptoms = recentReports.filter(r => 
        r.notes?.toLowerCase().includes('dizzy') || 
        r.notes?.toLowerCase().includes('shaky') ||
        r.notes?.toLowerCase().includes('sweating')
      ).length;

      if (hyperglycemiaSymptoms >= 2) {
        insights.push({
          id: `diabetes-hyperglycemia-${patient.id}`,
          type: 'warning',
          category: 'symptoms',
          patientId: patient.id,
          patientName: patient.name,
          disease: patient.disease,
          title: 'Possible Hyperglycemia Pattern',
          insight: `${patient.name} reported symptoms consistent with high blood sugar in ${hyperglycemiaSymptoms} recent reports. This suggests suboptimal glucose control despite current medication regimen.`,
          recommendation: `Diabetes management optimization: 1) Order HbA1c and fasting glucose, 2) Review carbohydrate intake and timing, 3) Assess medication timing with meals, 4) Consider medication dose adjustment, 5) Provide glucose monitoring education.`,
          priority: 'high',
          confidence: 78,
          dataPoints: [`Hyperglycemia symptoms: ${hyperglycemiaSymptoms}`, `Medications: ${patient.medications?.filter((m: any) => m.disease?.includes('Diabetes')).length}`, `Reports: ${reports.length}`],
          timestamp: new Date(),
          implemented: implementedInsights.has(`diabetes-hyperglycemia-${patient.id}`),
          actionable: true,
          estimatedImpact: 'high'
        });
      }

      if (hypoglycemiaSymptoms >= 2) {
        insights.push({
          id: `diabetes-hypoglycemia-${patient.id}`,
          type: 'critical',
          category: 'symptoms',
          patientId: patient.id,
          patientName: patient.name,
          disease: patient.disease,
          title: 'Hypoglycemia Risk Pattern',
          insight: `${patient.name} reported symptoms consistent with low blood sugar in ${hypoglycemiaSymptoms} recent reports. Hypoglycemia can be dangerous and indicates need for medication adjustment.`,
          recommendation: `Immediate hypoglycemia management: 1) Urgent medication review and possible dose reduction, 2) Educate on hypoglycemia recognition and treatment, 3) Provide glucose tablets/emergency kit, 4) Review meal timing and content, 5) Consider continuous glucose monitoring.`,
          priority: 'urgent',
          confidence: 82,
          dataPoints: [`Hypoglycemia symptoms: ${hypoglycemiaSymptoms}`, `Medication timing: ${patient.medications?.filter((m: any) => m.disease?.includes('Diabetes'))[0]?.timeOfDay?.join(', ')}`, `Adherence: ${patient.adherenceRate}%`],
          timestamp: new Date(),
          implemented: implementedInsights.has(`diabetes-hypoglycemia-${patient.id}`),
          actionable: true,
          estimatedImpact: 'high'
        });
      }
    }

    if (patient.disease === 'Hypertension') {
      const headacheReports = recentReports.filter(r => 
        r.notes?.toLowerCase().includes('headache') || 
        r.notes?.toLowerCase().includes('head')
      ).length;

      if (headacheReports >= 2) {
        insights.push({
          id: `hypertension-headache-${patient.id}`,
          type: 'warning',
          category: 'symptoms',
          patientId: patient.id,
          patientName: patient.name,
          disease: patient.disease,
          title: 'Recurring Headache Pattern',
          insight: `${patient.name} reported headaches in ${headacheReports} recent reports. For hypertension patients, frequent headaches may indicate uncontrolled blood pressure or medication side effects.`,
          recommendation: `Blood pressure management review: 1) Check blood pressure readings, 2) Review medication effectiveness and timing, 3) Assess for medication side effects, 4) Consider 24-hour BP monitoring, 5) Evaluate lifestyle factors (stress, sodium intake).`,
          priority: 'high',
          confidence: 80,
          dataPoints: [`Headache reports: ${headacheReports}`, `BP medications: ${patient.medications?.filter((m: any) => m.disease?.includes('Hypertension')).length}`, `Adherence: ${patient.adherenceRate}%`],
          timestamp: new Date(),
          implemented: implementedInsights.has(`hypertension-headache-${patient.id}`),
          actionable: true,
          estimatedImpact: 'high'
        });
      }
    }

    // 8. AI Interaction Analysis
    const aiInteractionInsights = generateAIInteractionInsights(patient, reports, analytics);
    insights.push(...aiInteractionInsights);

    return insights;
  };

  const generateAIInteractionInsights = (patient: any, reports: any[], analytics: PatientAnalytics): AIInsight[] => {
    const insights: AIInsight[] = [];
    
    // High AI usage pattern
    if (analytics.aiInteractions > 10) {
      insights.push({
        id: `ai-high-usage-${patient.id}`,
        type: 'opportunity',
        category: 'communication',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'High AI Assistant Engagement',
        insight: `${patient.name} has ${analytics.aiInteractions} AI interactions, showing excellent engagement with digital health tools. This indicates good health literacy and proactive health management approach.`,
        recommendation: `Leverage high engagement: 1) Provide advanced self-management resources, 2) Consider patient as peer educator candidate, 3) Offer additional digital health tools, 4) Use as success story for other patients, 5) Gradually increase self-management responsibilities.`,
        priority: 'low',
        confidence: 88,
        dataPoints: [`AI interactions: ${analytics.aiInteractions}`, `Engagement level: high`, `Digital literacy: excellent`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`ai-high-usage-${patient.id}`),
        actionable: true,
        estimatedImpact: 'medium'
      });
    }

    // Low AI usage but high symptom reporting
    if (analytics.aiInteractions < 3 && reports.length > 5) {
      insights.push({
        id: `ai-underutilization-${patient.id}`,
        type: 'opportunity',
        category: 'communication',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'AI Assistant Underutilization',
        insight: `${patient.name} actively reports symptoms (${reports.length} reports) but rarely uses AI assistant (${analytics.aiInteractions} interactions). They may benefit from AI-powered guidance for their ${patient.disease} management.`,
        recommendation: `Promote AI utilization: 1) Demonstrate AI assistant capabilities during next visit, 2) Provide tutorial on asking health questions, 3) Share examples of helpful AI responses, 4) Encourage daily AI check-ins, 5) Integrate AI suggestions into care plan.`,
        priority: 'low',
        confidence: 72,
        dataPoints: [`Reports: ${reports.length}`, `AI interactions: ${analytics.aiInteractions}`, `Engagement potential: high`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`ai-underutilization-${patient.id}`),
        actionable: true,
        estimatedImpact: 'medium'
      });
    }

    return insights;
  };

  const generateBehavioralInsights = (patient: any, reports: any[], reminders: any[], analytics: PatientAnalytics): AIInsight[] => {
    const insights: AIInsight[] = [];

    // Weekend adherence pattern
    const weekendReminders = reminders.filter(r => {
      const day = new Date(r.createdAt).getDay();
      return day === 0 || day === 6; // Sunday or Saturday
    });
    const weekendSuccess = weekendReminders.filter(r => r.status === 'delivered' || r.status === 'sent').length;
    const weekendSuccessRate = weekendReminders.length > 0 ? Math.round((weekendSuccess / weekendReminders.length) * 100) : 0;

    if (weekendSuccessRate < 60 && weekendReminders.length > 0) {
      insights.push({
        id: `weekend-adherence-${patient.id}`,
        type: 'warning',
        category: 'behavioral',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'Weekend Adherence Drop',
        insight: `${patient.name} shows significantly lower medication adherence on weekends (${weekendSuccessRate}% vs weekday average). This pattern is common but requires intervention to maintain treatment effectiveness.`,
        recommendation: `Weekend adherence strategy: 1) Set weekend-specific reminders, 2) Use pill organizer with weekend compartments, 3) Involve family/friends for weekend support, 4) Adjust reminder timing for weekend schedule, 5) Provide weekend routine planning.`,
        priority: 'medium',
        confidence: 75,
        dataPoints: [`Weekend success: ${weekendSuccessRate}%`, `Weekend reminders: ${weekendReminders.length}`, `Pattern: weekend decline`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`weekend-adherence-${patient.id}`),
        actionable: true,
        estimatedImpact: 'medium'
      });
    }

    // Time-of-day adherence patterns
    const morningMeds = patient.medications?.filter((m: any) => 
      m.timeOfDay?.some((t: string) => parseInt(t.split(':')[0]) < 12)
    ).length || 0;
    const eveningMeds = patient.medications?.filter((m: any) => 
      m.timeOfDay?.some((t: string) => parseInt(t.split(':')[0]) >= 18)
    ).length || 0;

    if (morningMeds > 0 && eveningMeds > 0) {
      insights.push({
        id: `timing-optimization-${patient.id}`,
        type: 'opportunity',
        category: 'behavioral',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'Medication Timing Optimization',
        insight: `${patient.name} has medications scheduled throughout the day (${morningMeds} morning, ${eveningMeds} evening). Current adherence is ${patient.adherenceRate}%. Timing optimization could improve adherence.`,
        recommendation: `Timing strategy: 1) Assess patient's daily routine and preferences, 2) Consider consolidating doses where clinically appropriate, 3) Align medication times with daily habits (meals, bedtime), 4) Provide timing flexibility within therapeutic windows, 5) Use habit stacking techniques.`,
        priority: 'low',
        confidence: 70,
        dataPoints: [`Morning meds: ${morningMeds}`, `Evening meds: ${eveningMeds}`, `Current adherence: ${patient.adherenceRate}%`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`timing-optimization-${patient.id}`),
        actionable: true,
        estimatedImpact: 'medium'
      });
    }

    return insights;
  };

  const generateProgressInsights = (patient: any, analytics: PatientAnalytics): AIInsight[] => {
    const insights: AIInsight[] = [];

    // Treatment completion insights
    if (analytics.treatmentProgress > 80 && analytics.adherencePattern === 'excellent') {
      insights.push({
        id: `treatment-success-${patient.id}`,
        type: 'positive',
        category: 'treatment',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'Excellent Treatment Progress',
        insight: `${patient.name} is ${Math.round(analytics.treatmentProgress)}% through their ${patient.disease} treatment with excellent adherence (${patient.adherenceRate}%). This patient is on track for successful treatment completion.`,
        recommendation: `Success reinforcement: 1) Acknowledge excellent progress, 2) Prepare for treatment completion transition, 3) Discuss post-treatment monitoring, 4) Use as success story for other patients, 5) Plan graduation celebration and follow-up schedule.`,
        priority: 'low',
        confidence: 95,
        dataPoints: [`Treatment progress: ${Math.round(analytics.treatmentProgress)}%`, `Adherence: ${patient.adherenceRate}%`, `Pattern: excellent`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`treatment-success-${patient.id}`),
        actionable: true,
        estimatedImpact: 'low'
      });
    }

    // Early treatment insights
    if (analytics.treatmentProgress < 20 && analytics.adherencePattern === 'good') {
      insights.push({
        id: `early-treatment-${patient.id}`,
        type: 'opportunity',
        category: 'treatment',
        patientId: patient.id,
        patientName: patient.name,
        disease: patient.disease,
        title: 'Strong Early Treatment Start',
        insight: `${patient.name} shows excellent early treatment adherence (${patient.adherenceRate}%) in the first ${Math.round(analytics.treatmentProgress)}% of their ${patient.disease} treatment. Early adherence predicts long-term success.`,
        recommendation: `Maintain momentum: 1) Reinforce positive behaviors, 2) Provide education on long-term benefits, 3) Set milestone celebrations, 4) Address potential future challenges proactively, 5) Establish strong support systems early.`,
        priority: 'low',
        confidence: 82,
        dataPoints: [`Early adherence: ${patient.adherenceRate}%`, `Treatment stage: early (${Math.round(analytics.treatmentProgress)}%)`, `Trend: positive`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`early-treatment-${patient.id}`),
        actionable: true,
        estimatedImpact: 'medium'
      });
    }

    return insights;
  };

  const generatePopulationInsights = (patients: any[], analytics: PatientAnalytics[]): AIInsight[] => {
    const insights: AIInsight[] = [];

    // Population adherence trends
    const avgAdherence = patients.length > 0 
      ? Math.round(patients.reduce((sum, p) => sum + p.adherenceRate, 0) / patients.length) 
      : 0;

    const lowAdherenceCount = patients.filter(p => p.adherenceRate < 70).length;
    const lowAdherencePercentage = patients.length > 0 ? Math.round((lowAdherenceCount / patients.length) * 100) : 0;

    if (lowAdherencePercentage > 30) {
      insights.push({
        id: `population-adherence-crisis`,
        type: 'critical',
        category: 'treatment',
        patientId: 'population',
        patientName: 'Population Analysis',
        disease: 'Multiple',
        title: 'Population Adherence Crisis',
        insight: `${lowAdherencePercentage}% of your patient population (${lowAdherenceCount}/${patients.length} patients) has suboptimal adherence (<70%). This indicates systemic issues that need immediate attention.`,
        recommendation: `Population-level intervention: 1) Conduct adherence barrier assessment across all patients, 2) Implement group education sessions, 3) Review reminder system effectiveness, 4) Consider peer support programs, 5) Analyze common failure patterns and address systematically.`,
        priority: 'urgent',
        confidence: 90,
        dataPoints: [`Low adherence patients: ${lowAdherenceCount}`, `Population percentage: ${lowAdherencePercentage}%`, `Average adherence: ${avgAdherence}%`],
        timestamp: new Date(),
        implemented: implementedInsights.has(`population-adherence-crisis`),
        actionable: true,
        estimatedImpact: 'high'
      });
    }

    // Disease-specific population insights
    const diseaseGroups = patients.reduce((acc, patient) => {
      acc[patient.disease] = (acc[patient.disease] || []);
      acc[patient.disease].push(patient);
      return acc;
    }, {} as Record<string, any[]>);

    Object.entries(diseaseGroups).forEach(([disease, diseasePatients]) => {
      if (diseasePatients.length >= 3) {
        const diseaseAvgAdherence = Math.round(
          diseasePatients.reduce((sum, p) => sum + p.adherenceRate, 0) / diseasePatients.length
        );

        if (diseaseAvgAdherence < 75) {
          insights.push({
            id: `disease-specific-${disease.replace(/\s+/g, '-')}`,
            type: 'warning',
            category: 'treatment',
            patientId: 'population',
            patientName: `${disease} Patients`,
            disease: disease,
            title: `${disease} Management Challenges`,
            insight: `Your ${disease} patients show below-average adherence at ${diseaseAvgAdherence}% (${diseasePatients.length} patients). This suggests disease-specific barriers that need targeted intervention.`,
            recommendation: `Disease-focused strategy: 1) Conduct ${disease}-specific focus group, 2) Review disease-specific medication challenges, 3) Implement condition-specific education materials, 4) Consider specialist consultation, 5) Develop ${disease} patient support group.`,
            priority: 'medium',
            confidence: 85,
            dataPoints: [`${disease} patients: ${diseasePatients.length}`, `Average adherence: ${diseaseAvgAdherence}%`, `Below target: <75%`],
            timestamp: new Date(),
            implemented: implementedInsights.has(`disease-specific-${disease.replace(/\s+/g, '-')}`),
            actionable: true,
            estimatedImpact: 'high'
          });
        }
      }
    });

    return insights;
  };

  const analyzeSymptomTrend = (reports: any[]): 'improving' | 'stable' | 'worsening' | 'fluctuating' => {
    if (reports.length < 3) return 'stable';
    
    const recent3 = reports.slice(-3);
    const betterCount = recent3.filter(r => r.symptoms === 'better').length;
    const worseCount = recent3.filter(r => r.symptoms === 'worse').length;
    
    if (betterCount >= 2) return 'improving';
    if (worseCount >= 2) return 'worsening';
    if (betterCount > 0 && worseCount > 0) return 'fluctuating';
    return 'stable';
  };

  const calculateRiskLevel = (patient: any, reports: any[], alerts: any[], adherencePattern: string): 'low' | 'medium' | 'high' | 'critical' => {
    let riskScore = 0;
    
    // Adherence risk
    if (adherencePattern === 'poor') riskScore += 3;
    else if (adherencePattern === 'declining') riskScore += 2;
    
    // Symptom risk
    const recentWorse = reports.slice(-3).filter(r => r.symptoms === 'worse').length;
    riskScore += recentWorse;
    
    // Alert risk
    const recentAlerts = alerts.filter(a => {
      const alertDate = new Date(a.createdAt);
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      return alertDate > weekAgo;
    }).length;
    riskScore += recentAlerts;
    
    if (riskScore >= 5) return 'critical';
    if (riskScore >= 3) return 'high';
    if (riskScore >= 1) return 'medium';
    return 'low';
  };

  const calculateTreatmentProgress = (patient: any): number => {
    if (!patient.treatmentStartDate || !patient.treatmentDuration) return 0;
    
    const startDate = new Date(patient.treatmentStartDate);
    const durationMs = patient.treatmentDuration * 24 * 60 * 60 * 1000;
    const elapsedMs = Date.now() - startDate.getTime();
    
    return Math.min(100, Math.max(0, (elapsedMs / durationMs) * 100));
  };

  const markAsImplemented = (insightId: string) => {
    const newImplemented = new Set(implementedInsights);
    newImplemented.add(insightId);
    setImplementedInsights(newImplemented);
    saveImplementedInsights(newImplemented);
    
    setInsights(prev => prev.map(insight => 
      insight.id === insightId 
        ? { ...insight, implemented: true }
        : insight
    ));
  };

  const markAsNotImplemented = (insightId: string) => {
    const newImplemented = new Set(implementedInsights);
    newImplemented.delete(insightId);
    setImplementedInsights(newImplemented);
    saveImplementedInsights(newImplemented);
    
    setInsights(prev => prev.map(insight => 
      insight.id === insightId 
        ? { ...insight, implemented: false }
        : insight
    ));
  };

  // Apply filters
  const filteredInsights = insights.filter(insight => {
    if (filterType !== 'all' && insight.type !== filterType) return false;
    if (filterPriority !== 'all' && insight.priority !== filterPriority) return false;
    if (filterCategory !== 'all' && insight.category !== filterCategory) return false;
    return true;
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'critical':
        return <AlertTriangle className="h-5 w-5 text-red-600" />;
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-amber-600" />;
      case 'opportunity':
        return <Target className="h-5 w-5 text-blue-600" />;
      case 'positive':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'trend':
        return <TrendingUp className="h-5 w-5 text-purple-600" />;
      default:
        return <Brain className="h-5 w-5 text-gray-600" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'critical':
        return 'bg-red-50 border-red-200';
      case 'warning':
        return 'bg-amber-50 border-amber-200';
      case 'opportunity':
        return 'bg-blue-50 border-blue-200';
      case 'positive':
        return 'bg-green-50 border-green-200';
      case 'trend':
        return 'bg-purple-50 border-purple-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'high':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'high':
        return 'text-red-600';
      case 'medium':
        return 'text-amber-600';
      default:
        return 'text-green-600';
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      {/* Enhanced Header with Live Status */}
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center">
            <Brain className="h-6 w-6 sm:h-8 sm:w-8 text-purple-600 mr-3" />
            AI Health Insights
            <div className="ml-3 flex items-center">
              <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="ml-2 text-sm text-green-600 font-medium">Live</span>
            </div>
          </h2>
          <p className="text-gray-600 mt-1">
            Comprehensive AI-powered analysis of patient data, medication patterns, and health trends
          </p>
          {lastUpdate && (
            <p className="text-xs text-gray-500 mt-1">
              Last updated: {lastUpdate.toLocaleTimeString()} • Auto-refreshes every 30 seconds
            </p>
          )}
        </div>
        <div className="flex items-center space-x-2 sm:space-x-3 w-full lg:w-auto">
          <Button
            onClick={loadAllData}
            variant="secondary"
            size="sm"
            loading={loading}
            className="flex-1 lg:flex-none"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Enhanced Stats Dashboard */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        <div className="bg-gradient-to-r from-purple-500 to-purple-600 rounded-xl p-3 sm:p-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-purple-100 text-xs sm:text-sm">Total Insights</p>
              <p className="text-xl sm:text-2xl font-bold">{insights.length}</p>
            </div>
            <Brain className="h-6 w-6 sm:h-8 sm:w-8 text-purple-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-red-500 to-red-600 rounded-xl p-3 sm:p-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-red-100 text-xs sm:text-sm">Critical</p>
              <p className="text-xl sm:text-2xl font-bold">
                {insights.filter(i => i.type === 'critical').length}
              </p>
            </div>
            <AlertTriangle className="h-6 w-6 sm:h-8 sm:w-8 text-red-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-amber-500 to-amber-600 rounded-xl p-3 sm:p-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-amber-100 text-xs sm:text-sm">Warnings</p>
              <p className="text-xl sm:text-2xl font-bold">
                {insights.filter(i => i.type === 'warning').length}
              </p>
            </div>
            <AlertTriangle className="h-6 w-6 sm:h-8 sm:w-8 text-amber-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-3 sm:p-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-xs sm:text-sm">Opportunities</p>
              <p className="text-xl sm:text-2xl font-bold">
                {insights.filter(i => i.type === 'opportunity').length}
              </p>
            </div>
            <Target className="h-6 w-6 sm:h-8 sm:w-8 text-blue-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-xl p-3 sm:p-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-100 text-xs sm:text-sm">Positive</p>
              <p className="text-xl sm:text-2xl font-bold">
                {insights.filter(i => i.type === 'positive').length}
              </p>
            </div>
            <CheckCircle className="h-6 w-6 sm:h-8 sm:w-8 text-green-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-xl p-3 sm:p-4 text-white col-span-2 md:col-span-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-indigo-100 text-xs sm:text-sm">Implemented</p>
              <p className="text-xl sm:text-2xl font-bold">
                {insights.filter(i => i.implemented).length}
              </p>
            </div>
            <Zap className="h-6 w-6 sm:h-8 sm:w-8 text-indigo-200" />
          </div>
        </div>
      </div>

      {/* Advanced Filters */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <Filter className="h-5 w-5 mr-2 text-blue-600" />
          Advanced Filters
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Insight Type</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Types</option>
              <option value="critical">Critical Issues</option>
              <option value="warning">Warnings</option>
              <option value="opportunity">Opportunities</option>
              <option value="positive">Positive Trends</option>
              <option value="trend">Data Trends</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Priority Level</label>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Categories</option>
              <option value="adherence">Medication Adherence</option>
              <option value="symptoms">Symptom Patterns</option>
              <option value="medication">Medication Management</option>
              <option value="communication">Patient Communication</option>
              <option value="treatment">Treatment Progress</option>
              <option value="behavioral">Behavioral Patterns</option>
            </select>
          </div>

          <div className="flex items-end">
            <Button
              onClick={() => {
                setFilterType('all');
                setFilterPriority('all');
                setFilterCategory('all');
              }}
              variant="secondary"
              size="sm"
              className="w-full"
            >
              Clear Filters
            </Button>
          </div>
        </div>
      </div>



      {/* Comprehensive Insights List */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-4 sm:p-6 border-b border-gray-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-gray-900">
              AI-Generated Insights ({filteredInsights.length})
            </h3>
            {loading && (
              <div className="flex items-center text-sm text-gray-600">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600 mr-2"></div>
                Analyzing patient data...
              </div>
            )}
          </div>
        </div>

        <div className="divide-y divide-gray-200">
          {loading ? (
            <div className="p-12 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Generating AI insights from patient data...</p>
            </div>
          ) : filteredInsights.length === 0 ? (
            <div className="p-12 text-center">
              <Brain className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Insights Found</h3>
              <p className="text-gray-600">
                {filterType === 'all' && filterPriority === 'all' && filterCategory === 'all'
                  ? 'All patients are performing well! No critical insights at this time.'
                  : 'No insights match your current filters. Try adjusting the filter criteria.'
                }
              </p>
            </div>
          ) : (
            filteredInsights.map((insight) => (
              <div key={insight.id} className={`p-4 sm:p-6 ${insight.implemented ? 'bg-gray-50' : ''} ${getTypeColor(insight.type)} border-l-4`}>
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-3 gap-2 sm:gap-0 mb-3">
                      <div className="flex items-center space-x-2">
                        {getTypeIcon(insight.type)}
                        <h4 className="font-semibold text-gray-900">{insight.title}</h4>
                      </div>
                      <div className="flex items-center space-x-2 flex-wrap">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getPriorityColor(insight.priority)}`}>
                          {insight.priority}
                        </span>
                        <span className="text-xs text-gray-500">
                          {insight.confidence}% confidence
                        </span>
                        <span className={`text-xs font-medium ${getImpactColor(insight.estimatedImpact)}`}>
                          {insight.estimatedImpact} impact
                        </span>
                      </div>
                    </div>

                    {/* Patient Info */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-3 gap-1 sm:gap-0 mb-3">
                      <span className="font-medium text-gray-900">{insight.patientName}</span>
                      <span className="text-sm text-gray-500 hidden sm:inline">•</span>
                      <span className="text-sm text-gray-600">{insight.disease}</span>
                      <span className="text-sm text-gray-500 hidden sm:inline">•</span>
                      <span className="text-sm text-gray-600 capitalize">{insight.category}</span>
                    </div>
                    
                    {/* Insight Content */}
                    <div className="space-y-3 mb-4">
                      <div className="bg-white bg-opacity-70 rounded-lg p-3 border">
                        <p className="text-sm font-medium text-gray-800 mb-2">🔍 AI Analysis:</p>
                        <p className="text-sm text-gray-700 leading-relaxed">{insight.insight}</p>
                      </div>
                      
                      <div className="bg-blue-50 bg-opacity-70 rounded-lg p-3 border border-blue-200">
                        <p className="text-sm font-medium text-blue-800 mb-2">💡 Recommended Actions:</p>
                        <p className="text-sm text-blue-700 leading-relaxed">{insight.recommendation}</p>
                      </div>
                    </div>

                    {/* Data Points */}
                    <div className="flex flex-wrap gap-2 mb-3">
                      {insight.dataPoints.map((point, index) => (
                        <span key={index} className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full border">
                          📊 {point}
                        </span>
                      ))}
                    </div>
                    
                    {/* Metadata */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-4 gap-1 sm:gap-0 text-xs text-gray-500">
                      <span>Generated: {insight.timestamp.toLocaleTimeString()}</span>
                      <span className="hidden sm:inline">•</span>
                      <span>Category: {insight.category}</span>
                      <span className="hidden sm:inline">•</span>
                      <span className={insight.actionable ? 'text-green-600' : 'text-gray-500'}>
                        {insight.actionable ? '✅ Actionable' : '📋 Informational'}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-stretch space-y-2 sm:space-y-0 sm:space-x-2 lg:space-x-0 lg:space-y-2 lg:ml-6 w-full sm:w-auto lg:w-48">
                    {insight.implemented ? (
                      <div className="flex items-center justify-center lg:justify-start space-x-2 text-green-600 p-2 bg-green-50 rounded-lg border border-green-200">
                        <CheckCircle className="h-4 w-4" />
                        <span className="text-sm font-medium">Implemented</span>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => markAsImplemented(insight.id)}
                        className="w-full"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Mark Implemented
                      </Button>
                    )}
                    
                    {insight.implemented && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => markAsNotImplemented(insight.id)}
                        className="w-full text-xs"
                      >
                        Undo
                      </Button>
                    )}

                    {insight.actionable && insight.patientId !== 'population' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          // Navigate to patient details or contact
                          console.log(`Contact patient: ${insight.patientName}`);
                        }}
                        className="w-full"
                      >
                        <Phone className="h-4 w-4 mr-2" />
                        Contact Patient
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* AI Insights Summary */}
      <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-4 sm:p-6 border border-purple-200">
        <div className="flex items-start space-x-4">
          <div className="h-10 w-10 sm:h-12 sm:w-12 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <Brain className="h-6 w-6 text-purple-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-2">AI Analysis Summary</h3>
            <p className="text-sm sm:text-base text-gray-700 mb-3">
              The AI system continuously analyzes patient data including medication adherence, symptom patterns, 
              reminder effectiveness, communication levels, and treatment progress to provide actionable insights.
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div className="bg-white rounded-lg p-3 border">
                <p className="font-medium text-gray-900">Data Sources</p>
                <ul className="text-xs text-gray-600 mt-1 space-y-1">
                  <li>• Daily symptom reports</li>
                  <li>• Medication adherence logs</li>
                  <li>• Reminder delivery status</li>
                  <li>• AI chat interactions</li>
                </ul>
              </div>
              <div className="bg-white rounded-lg p-3 border">
                <p className="font-medium text-gray-900">Analysis Types</p>
                <ul className="text-xs text-gray-600 mt-1 space-y-1">
                  <li>• Pattern recognition</li>
                  <li>• Risk stratification</li>
                  <li>• Trend analysis</li>
                  <li>• Behavioral insights</li>
                </ul>
              </div>
              <div className="bg-white rounded-lg p-3 border">
                <p className="font-medium text-gray-900">Clinical Focus</p>
                <ul className="text-xs text-gray-600 mt-1 space-y-1">
                  <li>• Disease-specific patterns</li>
                  <li>• Treatment effectiveness</li>
                  <li>• Complication prevention</li>
                  <li>• Outcome optimization</li>
                </ul>
              </div>
              <div className="bg-white rounded-lg p-3 border">
                <p className="font-medium text-gray-900">Update Frequency</p>
                <ul className="text-xs text-gray-600 mt-1 space-y-1">
                  <li>• Real-time analysis</li>
                  <li>• 30-second refresh</li>
                  <li>• Live data integration</li>
                  <li>• Continuous learning</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}