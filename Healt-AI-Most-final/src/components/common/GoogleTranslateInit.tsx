import { useEffect } from 'react';

export default function GoogleTranslateInit() {
  useEffect(() => {
    // Initialize Google Translate when component mounts
    const initializeGoogleTranslate = () => {
      // Check if script is already loaded
      if (document.querySelector('script[src*="translate.google.com"]')) {
        return;
      }

      // Add Google Translate script
      const script = document.createElement('script');
      script.type = 'text/javascript';
      script.src = '//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);

      // Define the initialization function globally
      (window as any).googleTranslateElementInit = () => {
        if (window.google && window.google.translate) {
          try {
            new window.google.translate.TranslateElement(
              {
                pageLanguage: 'en',
                includedLanguages: 'en,hi,bn,te,mr,ta,ur,gu,kn,ml,or,pa,as,ne,si,my,es,fr,de,it,pt,ru,zh,ja,ko,ar,sw,am,yo,ha',
                layout: window.google.translate.TranslateElement.InlineLayout.SIMPLE,
                autoDisplay: false,
                multilanguagePage: true
              },
              'google_translate_element'
            );
            console.log('✅ Google Translate initialized successfully');
          } catch (error) {
            console.error('❌ Error initializing Google Translate:', error);
          }
        }
      };
    };

    // Initialize with a small delay to ensure DOM is ready
    setTimeout(initializeGoogleTranslate, 100);

    // Cleanup function
    return () => {
      // Remove the global function when component unmounts
      if ((window as any).googleTranslateElementInit) {
        delete (window as any).googleTranslateElementInit;
      }
    };
  }, []);

  return null; // This component doesn't render anything
}

// Extend Window interface for TypeScript
declare global {
  interface Window {
    google: any;
    googleTranslateElementInit: () => void;
  }
}