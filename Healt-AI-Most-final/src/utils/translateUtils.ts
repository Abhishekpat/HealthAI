// Translation utilities with safeguards against infinite recursion

let translationInProgress = false;
let lastTranslatedLang: string | null = null;

export function translateToLanguage(lang: string, retries = 3) {
  // Prevent infinite recursion
  if (translationInProgress) {
    console.warn("⚠️ Translation already in progress, skipping");
    return false;
  }

  // Allow English to always execute (for reset functionality)
  if (lastTranslatedLang === lang && lang !== 'en') {
    console.log(`⚠️ Already translated to ${lang}, skipping`);
    return false;
  }

  function tryTranslate(attempt = 1) {
    try {
      const select = document.querySelector<HTMLSelectElement>(".goog-te-combo");

      if (select) {
        // Check if already at target language
        if (select.value === lang) {
          // For English, force reset even if already selected
          if (lang === 'en') {
            console.log(`🔄 Forcing English reset even though already selected`);
            select.value = "";
            select.dispatchEvent(new Event("change"));
            
            // Force page reload as backup for English
            setTimeout(() => {
              if (document.documentElement.lang !== 'en') {
                console.log("🔄 Force reloading page for English reset");
                window.location.reload();
              }
            }, 2000);
          } else {
            console.log(`✅ Already in ${lang}`);
          }
          lastTranslatedLang = lang;
          return true;
        }

        // Set translation in progress
        translationInProgress = true;

        if (lang === 'en') {
          console.log(`🔄 Resetting to English (attempt ${attempt})`);
          select.value = ""; // Reset to original language
        } else {
          console.log(`🌐 Switching language to: ${lang} (attempt ${attempt})`);
          select.value = lang;
        }
        
        select.dispatchEvent(new Event("change"));
        
        // Update tracking
        lastTranslatedLang = lang;

        // Reset flag after delay (longer for English to allow reload)
        setTimeout(() => {
          translationInProgress = false;
        }, lang === 'en' ? 3000 : 2000);

        return true;
      } else {
        if (attempt <= retries) {
          console.warn(`⚠️ Google Translate select element not found (attempt ${attempt}/${retries})`);
          setTimeout(() => tryTranslate(attempt + 1), 1000);
        } else {
          console.error("❌ Failed to find Google Translate select element after all retries");
          translationInProgress = false;
        }
        return false;
      }
    } catch (error) {
      console.error("❌ Error in tryTranslate:", error);
      translationInProgress = false;
      return false;
    }
  }

  return tryTranslate();
}

// Reset translation state (useful for debugging)
export function resetTranslationState() {
  translationInProgress = false;
  lastTranslatedLang = null;
  console.log("🔄 Translation state reset");
}

// Check if translation is currently in progress
export function isTranslationInProgress() {
  return translationInProgress;
}