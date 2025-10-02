import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';

interface LanguageContextType {
  currentLanguage: string;
  setLanguage: (languageCode: string) => void;
  isTranslating: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

interface LanguageProviderProps {
  children: ReactNode;
}

export function LanguageProvider({ children }: LanguageProviderProps) {
  const [currentLanguage, setCurrentLanguage] = useState('en');
  const [isTranslating, setIsTranslating] = useState(false);

  useEffect(() => {
    // Load saved language preference
    const savedLanguage = localStorage.getItem('preferredLanguage');
    if (savedLanguage) {
      setCurrentLanguage(savedLanguage);
    }

    // Listen for Google Translate events
    const handleTranslateStart = () => setIsTranslating(true);
    const handleTranslateEnd = () => setIsTranslating(false);

    // Add event listeners for translation state
    document.addEventListener('translatestart', handleTranslateStart);
    document.addEventListener('translateend', handleTranslateEnd);

    return () => {
      document.removeEventListener('translatestart', handleTranslateStart);
      document.removeEventListener('translateend', handleTranslateEnd);
    };
  }, []);

  const setLanguage = (languageCode: string) => {
    setCurrentLanguage(languageCode);
    localStorage.setItem('preferredLanguage', languageCode);
    
    // Update document language attribute
    document.documentElement.lang = languageCode;
    
    // Set RTL direction for Arabic and other RTL languages
    const rtlLanguages = ['ar', 'he', 'fa', 'ur'];
    if (rtlLanguages.includes(languageCode)) {
      document.documentElement.dir = 'rtl';
      document.body.classList.add('rtl-support');
      document.body.classList.remove('ltr-support');
    } else {
      document.documentElement.dir = 'ltr';
      document.body.classList.add('ltr-support');
      document.body.classList.remove('rtl-support');
    }
  };

  return (
    <LanguageContext.Provider value={{
      currentLanguage,
      setLanguage,
      isTranslating
    }}>
      {children}
    </LanguageContext.Provider>
  );
}