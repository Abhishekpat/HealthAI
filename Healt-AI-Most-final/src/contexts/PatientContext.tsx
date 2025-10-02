import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';

interface Medication {
  name: string;
  dosage: string;
  schedule: string;
  timeOfDay: string[];
}

interface PatientProfile {
  id: string;
  name: string;
  age: number;
  gender: string;
  disease: string;
  medications: Medication[];
  allergies: string[];
  lifestyle: {
    diet: string;
    exercise: string;
    smoking: boolean;
    alcohol: boolean;
  };
  adherenceRate: number;
  lastReport?: {
    date: string;
    symptoms: 'better' | 'worse' | 'same';
    notes: string;
  };
}

interface DailyReport {
  id: string;
  patientId: string;
  date: string;
  symptoms: 'better' | 'worse' | 'same';
  notes: string;
  aiResponse: string;
  ngoAlerted: boolean;
}

interface PatientContextType {
  patients: PatientProfile[];
  dailyReports: DailyReport[];
  currentPatient: PatientProfile | null;
  addPatient: (patient: Omit<PatientProfile, 'id' | 'adherenceRate'>) => Promise<void>;
  updatePatient: (id: string, updates: Partial<PatientProfile>) => Promise<void>;
  addDailyReport: (report: Omit<DailyReport, 'id'>) => Promise<void>;
  getPatientReports: (patientId: string) => DailyReport[];
  loading: boolean;
}

const PatientContext = createContext<PatientContextType | undefined>(undefined);

export function usePatients() {
  const context = useContext(PatientContext);
  if (context === undefined) {
    throw new Error('usePatients must be used within a PatientProvider');
  }
  return context;
}

export function PatientProvider({ children }: { children: ReactNode }) {
  const [patients, setPatients] = useState<PatientProfile[]>([]);
  const [dailyReports, setDailyReports] = useState<DailyReport[]>([]);
  const [currentPatient, setCurrentPatient] = useState<PatientProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setLoading(false);
        return;
      }

      const headers = { Authorization: `Bearer ${token}` };

      const [patientsRes, reportsRes] = await Promise.all([
        fetch('/api/patients', { headers }),
        fetch('/api/reports', { headers })
      ]);

      if (patientsRes.ok && reportsRes.ok) {
        let patientsData = await patientsRes.json();
        const reportsData = await reportsRes.json();
        
        // Handle different response formats for patients vs NGO
        const verifyRes = await fetch('/api/auth/verify', { headers });
        if (verifyRes.ok) {
          const userData = await verifyRes.json();
          const user = userData.user || userData;
          
          if (user.role === 'patient') {
            // For patients, wrap single patient in array for consistency
            if (!Array.isArray(patientsData)) {
              patientsData = [patientsData];
              setCurrentPatient(patientsData[0]);
            }
          }
        }
        
        setPatients(Array.isArray(patientsData) ? patientsData : []);
        setDailyReports(reportsData);
      } else {
        console.error('Failed to load data');
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const addPatient = async (patientData: Omit<PatientProfile, 'id' | 'adherenceRate'>) => {
    console.log('Adding patient:', patientData);
    
    try {
      const response = await fetch('/api/patients', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(patientData)
      });

      console.log('Add patient response status:', response.status);
      
      if (response.ok) {
        const newPatient = await response.json();
        console.log('Patient added successfully:', newPatient);
        setPatients(prev => [...prev, newPatient]);
        
        // Reload data to ensure consistency
        setTimeout(() => {
          loadData();
        }, 1000);
        
        return newPatient;
      } else {
        const errorText = await response.text();
        let errorMessage;
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || 'Failed to add patient';
        } catch {
          errorMessage = `Server error: ${response.status}`;
        }
        console.error('Add patient error:', errorMessage);
        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error('Network error adding patient:', error);
      throw error instanceof Error ? error : new Error('Network error occurred');
    }
  };

  const updatePatient = async (id: string, updates: Partial<PatientProfile>) => {
    try {
      console.log('Updating patient with ID:', id);
      console.log('Updates:', updates);
      
      const response = await fetch(`/api/patients/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(updates)
      });

      console.log('Update response status:', response.status);
      
      if (response.ok) {
        const updatedPatient = await response.json();
        console.log('Patient updated successfully:', updatedPatient);
        
        setPatients(prev => prev.map(p => {
          const patientId = p._id || p.id;
          return patientId === id ? { ...updatedPatient, id: patientId } : p;
        }));
        if (currentPatient?.id === id) {
          setCurrentPatient(updatedPatient);
        }
        return updatedPatient;
      } else {
        const errorText = await response.text();
        let errorMessage;
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || 'Failed to update patient';
        } catch {
          errorMessage = `Server error: ${response.status}`;
        }
        console.error('Update failed:', errorMessage);
        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error('Error updating patient:', error);
      throw error instanceof Error ? error : new Error('Network error occurred');
    }
  };

  const addDailyReport = async (reportData: Omit<DailyReport, 'id'>) => {
    // Add the report to local state immediately (if it's a simple object)
    if (typeof reportData === 'object' && reportData.patientId) {
      const newReport = {
        id: reportData.id || reportData._id || Date.now().toString(),
        ...reportData
      };
      setDailyReports(prev => [newReport, ...prev]);
    } else {
      // If it's a full report object from API, add it directly
      setDailyReports(prev => [reportData, ...prev]);
    }
    
    // Reload all data after a short delay to ensure consistency
    setTimeout(() => {
      loadData();
    }, 2000);
  };

  const getPatientReports = (patientId: string) => {
    return dailyReports.filter(report => 
      report.patientId === patientId || 
      report.patientId?._id === patientId
    ).sort((a, b) => 
      new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime()
    );
  };

  return (
    <PatientContext.Provider value={{
      patients,
      dailyReports,
      currentPatient,
      addPatient,
      updatePatient,
      addDailyReport,
      getPatientReports,
      loading
    }}>
      {children}
    </PatientContext.Provider>
  );
}