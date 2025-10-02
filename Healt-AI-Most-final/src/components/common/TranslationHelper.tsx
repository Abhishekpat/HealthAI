import React, { useEffect } from 'react';

interface TranslationHelperProps {
  targetLanguage?: string;
}

export default function TranslationHelper({ targetLanguage }: TranslationHelperProps) {
  useEffect(() => {
    if (!targetLanguage || targetLanguage === 'en') return;

    // Wait for Google Translate to be ready and apply translation
    const applyTranslation = () => {
      const selectElement = document.querySelector('.goog-te-combo') as HTMLSelectElement;
      if (selectElement) {
        selectElement.value = targetLanguage;
        selectElement.dispatchEvent(new Event('change'));
      }
    };

    // Try to apply translation with retries
    let retryCount = 0;
    const maxRetries = 10;
    
    const tryApplyTranslation = () => {
      if (window.google && window.google.translate) {
        const selectElement = document.querySelector('.goog-te-combo') as HTMLSelectElement;
        if (selectElement) {
          applyTranslation();
          return;
        }
      }
      
      retryCount++;
      if (retryCount < maxRetries) {
        setTimeout(tryApplyTranslation, 500);
      }
    };

    setTimeout(tryApplyTranslation, 1000);
  }, [targetLanguage]);

  return null;
}