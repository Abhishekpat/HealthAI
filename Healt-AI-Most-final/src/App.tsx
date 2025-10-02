import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { PatientProvider } from './contexts/PatientContext';
import { LanguageProvider } from './components/common/LanguageProvider';
import LoginForm from './components/auth/LoginForm';
import RegisterForm from './components/auth/RegisterForm';
import PatientDashboard from './components/patient/PatientDashboard';
import NGODashboard from './components/ngo/NGODashboard';
import LoadingSpinner from './components/common/LoadingSpinner';
import GoogleTranslate from './googleTranslate';

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginForm />} />
        <Route path="/register" element={<RegisterForm />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <PatientProvider>
      <Routes>
        {user.role === 'patient' ? (
          <>
            <Route path="/dashboard" element={<PatientDashboard />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </>
        ) : (
          <>
            <Route path="/ngo-dashboard" element={<NGODashboard />} />
            <Route path="*" element={<Navigate to="/ngo-dashboard" replace />} />
          </>
        )}
      </Routes>
    </PatientProvider>
  );
}

function App() {
  return (
    <Router>
      <LanguageProvider>
        <AuthProvider>
          <GoogleTranslate />
          
          <div className="font-poppins min-h-screen bg-gray-50">
            <AppContent />
          </div>
        </AuthProvider>
      </LanguageProvider>
    </Router>
  );
}

export default App;