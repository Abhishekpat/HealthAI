const { GoogleGenerativeAI } = require("@google/generative-ai");

class ImageAnalysisService {
  constructor() {
    // Initialize Google Gemini AI for image analysis
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      generationConfig: {
        maxOutputTokens: 1000,
        temperature: 0.2, // Lower temperature for more consistent medical analysis
        topP: 0.8,
        topK: 40
      }
    });
  }

  async analyzePatientImage(patient, description, bodyPart, symptoms, urgencyLevel) {
    try {
      // Since we can't actually analyze images in this demo, we'll provide 
      // intelligent text-based analysis based on the patient's description
      const prompt = this.buildImageAnalysisPrompt(patient, description, bodyPart, symptoms, urgencyLevel);

      const completion = await this.model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }]
      });

      const analysisText = completion.response.text();
      
      // Parse the AI response into structured data
      return this.parseAnalysisResponse(analysisText, urgencyLevel);

    } catch (error) {
      console.error("❌ Image analysis error:", error);
      return this.getFallbackAnalysis(description, bodyPart, symptoms, urgencyLevel);
    }
  }

  buildImageAnalysisPrompt(patient, description, bodyPart, symptoms, urgencyLevel) {
    return `
You are a medical AI assistant analyzing a patient's health concern based on their description.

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

ANALYSIS REQUIREMENTS:
Provide a structured analysis in the following format:

**DESCRIPTION:**
[Brief summary of the concern based on patient's description]

**POSSIBLE CONDITIONS:**
[List 2-3 possible conditions that could match the description, considering the patient's existing condition]

**RECOMMENDED ACTIONS:**
[List 3-5 specific actions the patient should take]

**URGENCY ASSESSMENT:**
[Rate as: low, medium, high, or urgent - with brief justification]

**CONFIDENCE:**
[Rate your confidence in this assessment from 1-100]

IMPORTANT GUIDELINES:
- Consider the patient's existing ${patient.disease} condition
- Be conservative with urgency assessments
- Always recommend consulting healthcare provider for serious concerns
- Provide practical, actionable advice
- Consider medication interactions with current treatments
- If symptoms suggest emergency (severe pain, difficulty breathing, chest pain, severe bleeding), rate as URGENT
`;
  }

  parseAnalysisResponse(analysisText, fallbackUrgency) {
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
          // Content line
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
      console.error('Error parsing AI analysis:', error);
      return this.getFallbackAnalysis('', '', [], fallbackUrgency);
    }
  }

  getFallbackAnalysis(description, bodyPart, symptoms, urgencyLevel) {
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

  formatMedications(medications) {
    if (!medications || medications.length === 0) return "None prescribed";
    
    return medications.map(med => 
      `${med.name} (${med.dosage}) - ${med.schedule}`
    ).join("; ");
  }

  async generateDoctorRecommendations(patient, imageReport, doctorExperience = 'general') {
    try {
      const prompt = `
You are assisting a healthcare provider in responding to a patient's image report.

PATIENT PROFILE:
- Name: ${patient.name}
- Disease: ${patient.disease}
- Age: ${patient.age || "Not specified"}
- Current Medications: ${this.formatMedications(patient.medications)}

PATIENT'S REPORT:
- Description: "${imageReport.patientDescription}"
- Body Part: ${imageReport.bodyPart || "Not specified"}
- Symptoms: ${imageReport.symptoms.join(", ") || "None specified"}
- Urgency Level: ${imageReport.urgencyLevel}

AI ANALYSIS:
- Possible Conditions: ${imageReport.aiAnalysis?.possibleConditions?.join(", ") || "Not available"}
- AI Recommendations: ${imageReport.aiAnalysis?.recommendedActions?.join(", ") || "Not available"}

Please provide:

**HOME REMEDIES:**
[List 3-5 safe home remedies the patient can try]

**DOCTOR RECOMMENDATIONS:**
[List 3-5 specific medical recommendations]

**VISIT REQUIRED:**
[YES or NO - whether patient needs to visit clinic/hospital]

Focus on safe, evidence-based recommendations appropriate for the patient's condition.
`;

      const completion = await this.model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }]
      });

      const responseText = completion.response.text();
      return this.parseDoctorRecommendations(responseText);

    } catch (error) {
      console.error("❌ Doctor recommendation generation error:", error);
      return this.getFallbackDoctorRecommendations();
    }
  }

  parseDoctorRecommendations(responseText) {
    const lines = responseText.split('\n').filter(line => line.trim());
    
    let homeRemedies = [];
    let doctorRecommendations = [];
    let requiresVisit = false;
    let currentSection = '';

    for (const line of lines) {
      const trimmedLine = line.trim();
      
      if (trimmedLine.includes('HOME REMEDIES:')) {
        currentSection = 'remedies';
      } else if (trimmedLine.includes('DOCTOR RECOMMENDATIONS:')) {
        currentSection = 'recommendations';
      } else if (trimmedLine.includes('VISIT REQUIRED:')) {
        requiresVisit = trimmedLine.toLowerCase().includes('yes');
      } else if (trimmedLine && trimmedLine.startsWith('-')) {
        const item = trimmedLine.replace(/^-\s*/, '');
        if (currentSection === 'remedies') {
          homeRemedies.push(item);
        } else if (currentSection === 'recommendations') {
          doctorRecommendations.push(item);
        }
      }
    }

    return {
      homeRemedies: homeRemedies.length > 0 ? homeRemedies : this.getFallbackDoctorRecommendations().homeRemedies,
      doctorRecommendations: doctorRecommendations.length > 0 ? doctorRecommendations : this.getFallbackDoctorRecommendations().doctorRecommendations,
      requiresVisit
    };
  }

  getFallbackDoctorRecommendations() {
    return {
      homeRemedies: [
        'Apply cold compress for 15-20 minutes if there is swelling',
        'Keep the affected area elevated when possible',
        'Take over-the-counter pain relief as directed',
        'Keep the area clean and dry',
        'Get adequate rest and stay hydrated'
      ],
      doctorRecommendations: [
        'Continue taking prescribed medications as directed',
        'Monitor symptoms for any changes or worsening',
        'Document symptoms with photos if condition changes',
        'Follow up if symptoms persist beyond 48 hours',
        'Seek immediate care if symptoms become severe'
      ],
      requiresVisit: false
    };
  }
}

module.exports = new ImageAnalysisService();