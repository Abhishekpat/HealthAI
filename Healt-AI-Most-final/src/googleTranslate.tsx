import { useEffect, useRef } from "react";

export default function GoogleTranslate() {
  const translateRef = useRef<HTMLDivElement>(null);
  const initializationAttempted = useRef<boolean>(false);
  const scriptLoaded = useRef<boolean>(false);

  useEffect(() => {


    //   document.cookie = "googtrans=/en; path=/; expires=Fri, 31 Dec 9999 23:59:59 GMT;";
    // Prevent multiple initialization attempts
    if (initializationAttempted.current) return;
    initializationAttempted.current = true;

    // Check if script is already loaded
    const existingScript = document.querySelector('script[src*="translate.google.com"]');
    if (existingScript || scriptLoaded.current) {
      console.log('✅ Google Translate script already loaded');
      return;
    }

    // Define the init function with error handling
    (window as any).googleTranslateElementInit = () => {
      try {
        // Additional safety check
        if (!window.google || !window.google.translate || !window.google.translate.TranslateElement) {
          console.warn('⚠️ Google Translate API not fully loaded');
          return;
        }

        // Only initialize if we have a valid ref
        if (!translateRef.current) {
          console.warn('⚠️ Translate ref not available');
          return;
        }

        new (window as any).google.translate.TranslateElement(
          {
            pageLanguage: "en",
            includedLanguages: "hi,es,fr,de,it,pt,ru,zh,ja,ko,ar,sw,am,yo,ha,bn,te,mr,ta,ur,gu,kn,ml,or,pa,as,ne,si,my",
            layout: (window as any).google.translate.TranslateElement.InlineLayout.SIMPLE,
            autoDisplay: false,
            multilanguagePage: true,
            gaTrack: false,
            gaId: null,
            // Add callback to handle translation events
            onTranslateElementLoad: () => {
              console.log("✅ Google Translate element loaded");
            }
          },
          translateRef.current
        );
        
        // Enhanced CSS injection to hide Google Translate UI and handle reset
        setTimeout(() => {
          const style = document.createElement('style');
          style.textContent = `
            .goog-te-banner-frame,
            .goog-te-ftab,
            .goog-te-balloon-frame,
            iframe[src*="translate.google.com"],
            body > .skiptranslate,
            body > iframe[name="goog-te-banner-frame"] {
              display: none !important;
              visibility: hidden !important;
              height: 0 !important;
              width: 0 !important;
            }
            body {
              top: 0px !important;
              position: static !important;
            }
            
            /* Enhanced translation reset styles */
            .goog-te-combo {
              display: none !important;
            }
            
            /* Ensure proper language reset */
            html[lang="en"] .goog-text-highlight {
              background-color: transparent !important;
              box-shadow: none !important;
            }
            
            /* Force English direction */
            html[lang="en"] {
              direction: ltr !important;
            }
            
            html[lang="en"] body {
              direction: ltr !important;
            }
          `;
          document.head.appendChild(style);
          
          // Add event listener for translation changes
          const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
              if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                const target = mutation.target as HTMLElement;
                if (target.classList.contains('translated-ltr') || target.classList.contains('translated-rtl')) {
                  console.log("🌐 Translation state changed");
                  
                  // Check if we need to reset to English
                  const savedLang = localStorage.getItem('preferredLanguage');
                  if (savedLang === 'en' && target.classList.contains('translated-ltr')) {
                    console.log("🔄 Detected English reset needed");
                    setTimeout(() => {
                      const select = document.querySelector('.goog-te-combo') as HTMLSelectElement;
                      if (select && select.value !== '') {
                        select.value = '';
                        select.dispatchEvent(new Event('change'));
                      }
                    }, 100);
                  }
                }
              }
            });
          });
          
          observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class', 'lang']
          });
        }, 1000);
        
        console.log('✅ Google Translate initialized successfully (hidden)');
      } catch (error) {
        console.error('❌ Error initializing Google Translate:', error);
      }
    };

    // Load the script with error handling
    const loadScript = () => {
      try {
        const script = document.createElement("script");
        script.src = "//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
        script.async = true;
        script.defer = true;
        
        script.onload = () => {
          scriptLoaded.current = true;
          console.log('✅ Google Translate script loaded');
        };
        
        script.onerror = (error) => {
          console.error('❌ Failed to load Google Translate script:', error);
          scriptLoaded.current = false;
        };
        
        document.head.appendChild(script);
      } catch (error) {
        console.error('❌ Error loading Google Translate script:', error);
      }
    };

    // Load script with a small delay to ensure DOM is ready
    setTimeout(loadScript, 100);

    return () => {
      // Clean up function when component unmounts
      try {
        const existingScript = document.querySelector('script[src*="translate.google.com"]');
        if (existingScript && existingScript.parentNode) {
          existingScript.parentNode.removeChild(existingScript);
        }
        
        // Clean up global function
        if ((window as any).googleTranslateElementInit) {
          delete (window as any).googleTranslateElementInit;
        }
        
        scriptLoaded.current = false;
        initializationAttempted.current = false;
      } catch (error) {
        console.warn('⚠️ Error during cleanup:', error);
      }
    };
  }, []);

  // Hide the Google Translate widget completely
  return <div ref={translateRef} className="hidden" style={{ display: 'none' }} />;
}