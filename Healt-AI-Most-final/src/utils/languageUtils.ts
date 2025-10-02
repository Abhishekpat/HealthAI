// Language utility functions for the HealthAI platform

export interface Language {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  direction: 'ltr' | 'rtl';
}

export const supportedLanguages: Language[] = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸', direction: 'ltr' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳', direction: 'ltr' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', flag: '🇮🇳', direction: 'ltr' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', flag: '🇮🇳', direction: 'ltr' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', flag: '🇮🇳', direction: 'ltr' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', flag: '🇮🇳', direction: 'ltr' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', flag: '🇮🇳', direction: 'rtl' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', flag: '🇮🇳', direction: 'ltr' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', flag: '🇮🇳', direction: 'ltr' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', flag: '🇮🇳', direction: 'ltr' },
  { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', flag: '🇮🇳', direction: 'ltr' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', flag: '🇮🇳', direction: 'ltr' },
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', flag: '🇮🇳', direction: 'ltr' },
  { code: 'ne', name: 'Nepali', nativeName: 'नेपाली', flag: '🇳🇵', direction: 'ltr' },
  { code: 'si', name: 'Sinhala', nativeName: 'සිංහල', flag: '🇱🇰', direction: 'ltr' },
  { code: 'my', name: 'Myanmar', nativeName: 'မြန်မာ', flag: '🇲🇲', direction: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸', direction: 'ltr' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷', direction: 'ltr' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪', direction: 'ltr' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹', direction: 'ltr' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', flag: '🇵🇹', direction: 'ltr' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', flag: '🇷🇺', direction: 'ltr' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', flag: '🇨🇳', direction: 'ltr' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', flag: '🇯🇵', direction: 'ltr' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', flag: '🇰🇷', direction: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦', direction: 'rtl' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', flag: '🇰🇪', direction: 'ltr' },
  { code: 'am', name: 'Amharic', nativeName: 'አማርኛ', flag: '🇪🇹', direction: 'ltr' },
  { code: 'yo', name: 'Yoruba', nativeName: 'Yorùbá', flag: '🇳🇬', direction: 'ltr' },
  { code: 'ha', name: 'Hausa', nativeName: 'Hausa', flag: '🇳🇬', direction: 'ltr' }
];

export const getLanguageByCode = (code: string): Language | undefined => {
  return supportedLanguages.find(lang => lang.code === code);
};

export const isRTLLanguage = (languageCode: string): boolean => {
  const language = getLanguageByCode(languageCode);
  return language?.direction === 'rtl';
};

export const applyLanguageDirection = (languageCode: string) => {
  const isRTL = isRTLLanguage(languageCode);
  
  // Update document direction
  document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
  document.documentElement.lang = languageCode;
  
  // Update body classes for CSS targeting
  if (isRTL) {
    document.body.classList.add('rtl-support');
    document.body.classList.remove('ltr-support');
  } else {
    document.body.classList.add('ltr-support');
    document.body.classList.remove('rtl-support');
  }
};

export const triggerGoogleTranslate = (targetLanguage: string) => {
  if (!window.google || !window.google.translate) {
    console.warn('Google Translate not loaded yet');
    return false;
  }

  try {
    const selectElement = document.querySelector('.goog-te-combo') as HTMLSelectElement;
    if (selectElement) {
      selectElement.value = targetLanguage;
      selectElement.dispatchEvent(new Event('change'));
      return true;
    }
  } catch (error) {
    console.error('Error triggering Google Translate:', error);
  }
  
  return false;
};

export const resetTranslation = () => {
  return triggerGoogleTranslate('en');
};

// Health-specific translations for common terms
export const healthTerms = {
  en: {
    medication: 'Medication',
    symptoms: 'Symptoms',
    better: 'Better',
    worse: 'Worse',
    same: 'Same',
    taken: 'Taken',
    missed: 'Missed',
    reminder: 'Reminder',
    patient: 'Patient',
    doctor: 'Doctor',
    treatment: 'Treatment',
    adherence: 'Adherence'
  },
  es: {
    medication: 'Medicamento',
    symptoms: 'Síntomas',
    better: 'Mejor',
    worse: 'Peor',
    same: 'Igual',
    taken: 'Tomado',
    missed: 'Perdido',
    reminder: 'Recordatorio',
    patient: 'Paciente',
    doctor: 'Doctor',
    treatment: 'Tratamiento',
    adherence: 'Adherencia'
  },
  fr: {
    medication: 'Médicament',
    symptoms: 'Symptômes',
    better: 'Mieux',
    worse: 'Pire',
    same: 'Pareil',
    taken: 'Pris',
    missed: 'Manqué',
    reminder: 'Rappel',
    patient: 'Patient',
    doctor: 'Docteur',
    treatment: 'Traitement',
    adherence: 'Adhérence'
  },
  sw: {
    medication: 'Dawa',
    symptoms: 'Dalili',
    better: 'Vizuri',
    worse: 'Mbaya',
    same: 'Sawa',
    taken: 'Nimechukua',
    missed: 'Sikuchukua',
    reminder: 'Ukumbusho',
    patient: 'Mgonjwa',
    doctor: 'Daktari',
    treatment: 'Matibabu',
    adherence: 'Kufuata'
  }
};

export const getHealthTerm = (term: string, languageCode: string): string => {
  const terms = healthTerms[languageCode as keyof typeof healthTerms];
  return terms?.[term as keyof typeof terms] || healthTerms.en[term as keyof typeof healthTerms.en] || term;
};