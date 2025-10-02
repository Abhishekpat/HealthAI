# HealthAI - Condition-Aware Health Platform

A comprehensive AI-powered health platform designed for NGOs and patients, providing personalized medication reminders and health recommendations based on specific medical conditions.

## 🎯 Features

### For Patients
- **AI Health Assistant**: Condition-aware chatbot providing personalized advice
- **Medication Reminders**: Smart scheduling with adherence tracking
- **Symptom Tracking**: Daily reports with progress visualization
- **Progress Monitoring**: Charts and insights for health trends

### For NGO Health Workers
- **Patient Management**: Comprehensive patient profiles and medication tracking
- **Real-time Alerts**: Automatic notifications for concerning symptoms
- **Analytics Dashboard**: Health trends and adherence monitoring
- **Reporting System**: Exportable patient data and progress reports

## 🛠 Tech Stack

- **Frontend**: React 18 + TypeScript + Tailwind CSS
- **Backend**: Node.js + Express
- **Database**: In-memory storage (production: MongoDB)
- **AI Engine**: Custom condition-aware logic + LLM integration ready
- **Authentication**: JWT-based with role management
- **UI/UX**: Poppins font, responsive design, accessibility compliant

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
npm run install:server
```

2. Start the development server:
```bash
npm run dev
```

The application will be available at `http://localhost:5173`
Backend API runs on `http://localhost:3001`

### Demo Accounts

**Patient Account:**
- Email: patient@demo.com
- Password: password123

**NGO Health Worker:**
- Email: ngo@demo.com  
- Password: password123

## 📋 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/verify` - Token verification

### Patients
- `GET /api/patients` - Get patients (role-based access)
- `POST /api/patients` - Add new patient (NGO only)
- `PUT /api/patients/:id` - Update patient profile
- `DELETE /api/patients/:id` - Remove patient (NGO only)

### Reports
- `GET /api/reports` - Get daily reports (filtered by role)
- `POST /api/reports` - Submit daily symptom report

### AI Recommendations
- `POST /api/ai/recommendation` - Get AI-powered health advice

## 🧠 AI Logic

The AI engine provides condition-specific recommendations:

### Tuberculosis (TB)
- Medication adherence emphasis
- Symptom-specific advice for cough/fever
- Drug resistance prevention guidance
- Nutritional recommendations

### Diabetes
- Blood sugar management tips
- Dietary guidance based on symptoms
- Exercise recommendations
- Hypoglycemia/hyperglycemia responses

### Hypertension
- Blood pressure monitoring advice
- Stress management techniques
- Dietary sodium guidance
- Emergency symptom recognition

### Safety Features
- No new prescriptions (only lifestyle advice)
- Automatic NGO alerts for concerning symptoms
- Evidence-based recommendations only
- Clear escalation protocols

## 🔒 Security & Privacy

- **Data Encryption**: All sensitive data encrypted at rest
- **Role-based Access**: Patients see only their data, NGOs see assigned patients
- **Secure Authentication**: JWT tokens with expiration
- **Privacy Compliance**: HIPAA-ready data handling practices

## 📱 Mobile Support

- **Progressive Web App**: Works offline with cached data
- **Responsive Design**: Optimized for mobile health workers
- **Touch-friendly Interface**: Large buttons and easy navigation
- **Accessibility**: WCAG 2.1 AA compliant

## 🏥 Disease Support

Currently supports:
- Tuberculosis (TB)
- Diabetes (Type 1 & 2)
- Hypertension
- HIV/AIDS
- Malaria
- Extensible for additional conditions

## 📊 Analytics

- Patient adherence rates
- Symptom progression tracking
- Medication effectiveness insights
- NGO workload distribution
- Exportable reports (CSV/PDF)

## 🔄 Development

### Adding New Conditions

1. Update disease options in `AddPatientModal.tsx`
2. Add condition-specific logic in `server/routes/ai.js`
3. Create response templates in AI engine
4. Test with demo patients

### Extending AI Capabilities

The AI system is modular and can be extended with:
- External LLM integration (OpenAI/Claude)
- Machine learning models for prediction
- Integration with medical databases
- Custom rule engines per disease

## 🚀 Production Deployment

### Environment Variables
```env
JWT_SECRET=your-super-secret-jwt-key
MONGODB_URI=mongodb://localhost:27017/healthai
OPENAI_API_KEY=your-openai-key (optional)
TWILIO_SID=your-twilio-sid (for SMS)
```

### MongoDB Setup
Replace in-memory storage with MongoDB:
1. Install mongoose: `npm install mongoose`
2. Create models in `server/models/`
3. Update routes to use database operations
4. Set up proper indexes for performance

### Production Features to Add
- Email notifications
- SMS medication reminders via Twilio
- File upload for medical documents
- Integration with hospital management systems
- Multi-language support
- Offline data synchronization

## 📧 Support

For technical support or feature requests, contact the development team.

---

**Important**: This platform is designed to supplement, not replace, professional medical care. Always consult healthcare providers for medical decisions.