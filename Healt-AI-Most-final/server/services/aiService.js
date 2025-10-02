const { GoogleGenerativeAI } = require("@google/generative-ai");

class AIService {
  constructor() {
    // Initialize Google Gemini AI
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      generationConfig: {
        maxOutputTokens: 800,
        temperature: 0.3,
        topP: 0.8,
        topK: 40
      }
    });
  }

  async getHealthRecommendation(patient, symptomReport, recentHistory = []) {
    try {
      const userMessage = symptomReport.notes || symptomReport.symptoms;
      const messageMode = this.detectMessageMode(userMessage);

      if (messageMode === "health") {
        return this.handleHealthQuery(patient, symptomReport, recentHistory);
      } else {
        return this.handleGeneralQuery(patient, symptomReport, recentHistory);
      }
    } catch (error) {
      console.error("❌ Gemini API error:", error);
      return this.getFallbackRecommendation(patient, symptomReport);
    }
  }

  detectMessageMode(message) {
    const messageLower = (message || "").toLowerCase().trim();

    // Health-related keywords (expanded list)
    const healthKeywords = [
      // Symptoms and feelings
      "feel", "feeling", "pain", "hurt", "ache", "dizzy", "nausea", "fever", "cough", "tired",
      "weak", "headache", "chest pain", "shortness of breath", "difficulty breathing", "swelling",
      "rash", "vomiting", "diarrhea", "constipation", "bleeding", "numbness", "tingling",
      "blurred vision", "fatigue", "appetite", "sleep", "insomnia", "anxiety", "depression",
      "stress", "mood", "energy", "weight", "thirst", "urination", "bowel", "stomach",
      
      // Medications and treatment
      "medication", "medicine", "pill", "dose", "tablet", "injection", "insulin",
      "metformin", "rifampicin", "isoniazid", "lisinopril", "take my", "forgot my", "missed my",
      "should i take", "side effect", "drug", "prescription", "pharmacy", "dosage",
      
      // Conditions and diseases
      "diabetes", "tuberculosis", "hypertension", "blood pressure", "blood sugar",
      "tb", "hiv", "malaria", "asthma", "heart disease", "kidney disease", "cancer",
      "infection", "virus", "bacteria", "covid", "flu", "cold",
      
      // Healthcare and monitoring
      "treatment", "therapy", "check my", "monitor", "test", "appointment", "doctor", 
      "hospital", "emergency", "urgent", "health", "medical", "clinic", "nurse", 
      "healthcare", "symptoms", "diagnosis", "condition", "disease", "illness",
      
      // Lifestyle and health management
      "diet for", "exercise for", "food for", "eating with", "drinking with", 
      "sleep with", "stress with", "work with my condition", "healthy", "nutrition",
      "workout", "physical activity", "smoking", "alcohol", "water intake"
    ];

    // Check if message contains health keywords
    const hasHealthKeywords = healthKeywords.some(keyword =>
      messageLower.includes(keyword) ||
      new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(messageLower)
    );

    return hasHealthKeywords ? "health" : "general";
  }

  async handleHealthQuery(patient, symptomReport, recentHistory) {
    const userMessage = symptomReport.notes || symptomReport.symptoms;
    const prompt = this.buildHealthPrompt(patient, userMessage, recentHistory);

    const completion = await this.model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }]
    });

    const recommendation = completion.response.text();
    const analysis = this.analyzeUrgency(symptomReport, patient.disease);

    return {
      recommendation: this.formatHealthResponse(recommendation, patient),
      priority: analysis.priority,
      shouldAlertDoctor: analysis.shouldAlert,
      suggestedActions: analysis.actions,
      confidence: this.calculateConfidence(symptomReport, patient),
      responseType: "health"
    };
  }

  async handleGeneralQuery(patient, symptomReport, recentHistory) {
    const userMessage = symptomReport.notes || symptomReport.symptoms;
    const prompt = this.buildGeneralPrompt(userMessage, patient);

    const completion = await this.model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }]
    });

    const recommendation = completion.response.text();

    return {
      recommendation: this.formatGeneralResponse(recommendation),
      priority: "normal",
      shouldAlertDoctor: false,
      suggestedActions: [],
      confidence: 90,
      responseType: "general"
    };
  }

  buildHealthPrompt(patient, userMessage, recentHistory) {
    const isShortQuery = userMessage.split(" ").length <= 8;

    if (isShortQuery) {
      return `
You are HealthAI, a smart and empathetic AI assistant for ${patient.name}.

PATIENT PROFILE:
- Disease: ${patient.disease}
- Age: ${patient.age || "Not specified"}
- Gender: ${patient.gender || "Not specified"}
- Medications: ${this.formatMedications(patient.medications)}
- Allergies: ${patient.allergies?.join(", ") || "None"}

The patient asked: "${userMessage}"

Give a direct, helpful answer in 2-3 sentences. Be warm and personalized.`;
    }

    const historyText = recentHistory.length > 0
      ? `Recent reports: ${recentHistory.map(h =>
          `${new Date(h.createdAt || h.date).toLocaleDateString()}: ${h.symptoms} (severity: ${h.severity || "N/A"}) - ${h.notes}`
        ).join("; ")}`
      : "No recent history available.";

    return `
You are HealthAI, a smart and empathetic AI assistant specialized in helping ${patient.name} manage their health.

PATIENT PROFILE:
- Name: ${patient.name}
- Disease: ${patient.disease}
- Age: ${patient.age || "Not specified"}
- Gender: ${patient.gender || "Not specified"}
- Medications: ${this.formatMedications(patient.medications)}
- Allergies: ${patient.allergies?.join(", ") || "None"}

CURRENT SITUATION:
- Message: "${userMessage}"
- Date: ${new Date().toLocaleDateString()}

RECENT HISTORY:
${historyText}

RESPONSE FORMAT (use this structure for health questions):

**Understanding Your Situation:**
[Acknowledge their concern with empathy]

**What This Means for Your ${patient.disease}:**
[Explain the significance in context of their condition]

**Immediate Action Steps:**
1. [Specific action 1]
2. [Specific action 2]
3. [Specific action 3]
4. [Medication reminder if relevant]
5. [Follow-up guidance]

**When to Seek Help:**
[Clear criteria for contacting doctor or emergency care]

Be warm, empathetic, and medically cautious. Personalize everything to their specific condition and medications.`;
  }

  buildGeneralPrompt(userMessage, patient) {
    const isSimpleQuery = userMessage.split(" ").length <= 5;

    return `
You are HealthAI, a smart and friendly AI assistant talking to ${patient.name}.

The user asked: "${userMessage}"

This is NOT a health question, so answer it naturally and conversationally like a helpful AI assistant would.

${isSimpleQuery ? 
  'Give a direct, concise answer in 1-2 sentences.' : 
  'Answer thoroughly but conversationally. Be engaging and helpful.'
}

Examples of good responses:
- Math questions: Show brief steps, clear final answer
- General knowledge: Give the fact first, then 1-2 context points
- Jokes: Be lighthearted and appropriate
- Small talk: Be natural and friendly
- Technology: Explain clearly without being overly technical

Be warm, accurate, and engaging. Don't mention that this isn't health-related - just answer naturally.`;
  }

  formatMedications(medications) {
    if (!medications || medications.length === 0) return "None prescribed";
    
    return medications.map(med => 
      `${med.name} (${med.dosage}) - ${med.schedule} at ${med.timeOfDay?.join(", ") || "unspecified times"}`
    ).join("; ");
  }

  formatHealthResponse(response, patient) {
    // Clean up any formatting issues and ensure proper structure
    return response.trim();
  }

  formatGeneralResponse(response) {
    // Clean up the response for general queries
    return response.trim();
  }

  calculateConfidence(symptomReport, patient) {
    let confidence = 80;
    if (patient.medications?.length) confidence += 5;
    if (patient.allergies?.length) confidence += 5;
    if (symptomReport.severity) confidence += 5;
    if (symptomReport.notes?.length > 10) confidence += 5;
    return Math.min(confidence, 95);
  }

  analyzeUrgency(symptomReport, disease) {
    const { symptoms, notes, severity } = symptomReport;
    const notesLower = (notes || "").toLowerCase();
    let priority = "normal";
    let shouldAlert = false;
    let actions = ["Continue prescribed medications", "Monitor symptoms", "Contact doctor if worsening"];

    // Check for urgent symptoms
    const urgentSymptoms = [
      "chest pain", "difficulty breathing", "shortness of breath", "can't breathe",
      "severe bleeding", "unconscious", "fainting", "fainted", "seizure",
      "severe headache", "vision loss", "can't see", "stroke", "heart attack",
      "severe abdominal pain", "vomiting blood", "blood in stool"
    ];

    const hasUrgentSymptoms = urgentSymptoms.some(symptom => 
      notesLower.includes(symptom)
    );

    if (severity >= 9 || hasUrgentSymptoms) {
      priority = "urgent";
      shouldAlert = true;
      actions = [
        "Seek immediate emergency medical attention",
        "Call emergency services or go to nearest hospital",
        "Do not delay treatment",
        "Bring your medication list and medical history"
      ];
    } else if (severity >= 7 || symptoms === 'worse') {
      priority = "high";
      shouldAlert = true;
      actions = [
        "Contact your healthcare provider today",
        "Continue taking prescribed medications",
        "Monitor symptoms closely",
        "Seek immediate care if symptoms worsen"
      ];
    } else if (severity >= 5) {
      priority = "medium";
      shouldAlert = false;
      actions = [
        "Continue prescribed medications",
        "Monitor symptoms",
        "Contact doctor if symptoms persist or worsen",
        "Maintain healthy lifestyle habits"
      ];
    }

    return { priority, shouldAlert, actions };
  }

  getFallbackRecommendation(patient, symptomReport) {
    return {
      recommendation: `Hi ${patient.name}! I'm having some technical difficulties right now. For health concerns, please continue taking your prescribed medications and contact your healthcare provider if you have urgent questions. For other questions, please try asking again in a moment.`,
      priority: "normal",
      shouldAlertDoctor: false,
      suggestedActions: ["Continue prescribed medications", "Contact healthcare provider if urgent"],
      confidence: 75,
      responseType: "fallback"
    };
  }

  async analyzePatientImage(patient, description, bodyPart, symptoms, urgencyLevel) {
    try {
      const prompt = this.buildImageAnalysisPrompt(patient, description, bodyPart, symptoms, urgencyLevel);

      const completion = await this.model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }]
      });

      const analysisText = completion.response.text();
      return this.parseImageAnalysis(analysisText, urgencyLevel);

    } catch (error) {
      console.error("❌ Image analysis error:", error);
      return this.getFallbackImageAnalysis(description, bodyPart, symptoms, urgencyLevel);
    }
  }

  buildImageAnalysisPrompt(patient, description, bodyPart, symptoms, urgencyLevel) {
    return `
You are a medical AI assistant analyzing a patient's health concern based on their description and symptoms.

PATIENT PROFILE:
- Name: ${patient.name}
- Disease: ${patient.disease}
- Age: ${patient.age || "Not specified"}
- Gender: ${patient.gender || "Not specified"}
- Current Medications: ${this.formatMedications(patient.medications)}

PATIENT'S CONCERN:
- Description: "${description}"
- Body Part Affected: ${bodyPart || "Not specified"}
- Reported Symptoms: ${symptoms.join(", ") || "None specified"}
- Patient's Urgency Assessment: ${urgencyLevel}

Provide a structured analysis in this format:

**DESCRIPTION:**
[Brief summary of the concern]

**POSSIBLE CONDITIONS:**
[List 2-3 possible conditions]

**RECOMMENDED ACTIONS:**
[List 3-5 specific actions]

**URGENCY ASSESSMENT:**
[Rate as: low, medium, high, or urgent]

**CONFIDENCE:**
[Rate confidence 1-100]

Consider the patient's existing ${patient.disease} condition and current medications.
Be conservative with urgency assessments and always recommend consulting healthcare provider for serious concerns.
`;
  }

  parseImageAnalysis(analysisText, fallbackUrgency) {
    try {
      const lines = analysisText.split('\n').filter(line => line.trim());
      
      let description = '';
      let possibleConditions = [];
      let recommendedActions = [];
      let urgencyAssessment = fallbackUrgency;
      let confidence = 75;

      let currentSection = '';
      
      for (const line of lines) {
        const trimmedLine = line.trim();
        
        if (trimmedLine.includes('DESCRIPTION:')) {
          currentSection = 'description';
          description = trimmedLine.replace(/\*\*DESCRIPTION:\*\*/, '').trim();
        } else if (trimmedLine.includes('POSSIBLE CONDITIONS:')) {
          currentSection = 'conditions';
        } else if (trimmedLine.includes('RECOMMENDED ACTIONS:')) {
          currentSection = 'actions';
        } else if (trimmedLine.includes('URGENCY ASSESSMENT:')) {
          currentSection = 'urgency';
          const urgencyText = trimmedLine.replace(/\*\*URGENCY ASSESSMENT:\*\*/, '').toLowerCase();
          if (urgencyText.includes('urgent')) urgencyAssessment = 'urgent';
          else if (urgencyText.includes('high')) urgencyAssessment = 'high';
          else if (urgencyText.includes('medium')) urgencyAssessment = 'medium';
          else if (urgencyText.includes('low')) urgencyAssessment = 'low';
        } else if (trimmedLine.includes('CONFIDENCE:')) {
          const confidenceMatch = trimmedLine.match(/(\d+)/);
          if (confidenceMatch) {
            confidence = Math.min(100, Math.max(0, parseInt(confidenceMatch[1])));
          }
        } else if (trimmedLine && !trimmedLine.startsWith('**')) {
          if (currentSection === 'description' && !description) {
            description = trimmedLine;
          } else if (currentSection === 'conditions' && trimmedLine.startsWith('-')) {
            possibleConditions.push(trimmedLine.replace(/^-\s*/, ''));
          } else if (currentSection === 'actions' && trimmedLine.startsWith('-')) {
            recommendedActions.push(trimmedLine.replace(/^-\s*/, ''));
          }
        }
      }

      return {
        description: description || 'AI analysis of patient concern',
        possibleConditions: possibleConditions.length > 0 ? possibleConditions : ['Requires medical evaluation'],
        recommendedActions: recommendedActions.length > 0 ? recommendedActions : [
          'Continue prescribed medications',
          'Monitor symptoms closely',
          'Contact healthcare provider if symptoms worsen'
        ],
        urgencyAssessment,
        confidence,
        analysisAt: new Date()
      };

    } catch (error) {
      console.error('Error parsing image analysis:', error);
      return this.getFallbackImageAnalysis('', '', [], fallbackUrgency);
    }
  }

  getFallbackImageAnalysis(description, bodyPart, symptoms, urgencyLevel) {
    return {
      description: `Patient reported concern: ${description || 'Health issue requiring attention'}`,
      possibleConditions: [
        'Requires medical evaluation',
        'May be related to existing condition',
        'Could be medication side effect'
      ],
      recommendedActions: [
        'Continue taking prescribed medications as directed',
        'Monitor symptoms and note any changes',
        'Contact healthcare provider for proper evaluation',
        'Seek immediate medical attention if symptoms worsen'
      ],
      urgencyAssessment: urgencyLevel || 'medium',
      confidence: 60,
      analysisAt: new Date()
    };
  }
}

module.exports = new AIService();