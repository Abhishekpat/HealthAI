import React, { useEffect, useState, useRef } from "react";
import { Globe, ChevronDown } from "lucide-react";

interface Language {
  code: string;
  name: string;
  flag: string;
}

const languages: Language[] = [
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "hi", name: "हिन्दी (Hindi)", flag: "🇮🇳" },
  { code: "bn", name: "বাংলা (Bengali)", flag: "🇮🇳" },
  { code: "te", name: "తెలుగు (Telugu)", flag: "🇮🇳" },
  { code: "mr", name: "मराठी (Marathi)", flag: "🇮🇳" },
  { code: "ta", name: "தமிழ் (Tamil)", flag: "🇮🇳" },
  { code: "ur", name: "اردو (Urdu)", flag: "🇮🇳" },
  { code: "gu", name: "ગુજરાતી (Gujarati)", flag: "🇮🇳" },
  { code: "kn", name: "ಕನ್ನಡ (Kannada)", flag: "🇮🇳" },
  { code: "ml", name: "മലയാളം (Malayalam)", flag: "🇮🇳" },
  { code: "or", name: "ଓଡ଼ିଆ (Odia)", flag: "🇮🇳" },
  { code: "pa", name: "ਪੰਜਾਬੀ (Punjabi)", flag: "🇮🇳" },
  { code: "as", name: "অসমীয়া (Assamese)", flag: "🇮🇳" },
  { code: "ne", name: "नेपाली (Nepali)", flag: "🇳🇵" },
  { code: "si", name: "සිංහල (Sinhala)", flag: "🇱🇰" },
  { code: "my", name: "မြန်မာ (Myanmar)", flag: "🇲🇲" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
  { code: "it", name: "Italiano", flag: "🇮🇹" },
  { code: "pt", name: "Português", flag: "🇵🇹" },
  { code: "ru", name: "Русский", flag: "🇷🇺" },
  { code: "zh", name: "中文", flag: "🇨🇳" },
  { code: "ja", name: "日本語", flag: "🇯🇵" },
  { code: "ko", name: "한국어", flag: "🇰🇷" },
  { code: "ar", name: "العربية", flag: "🇸🇦" },
  { code: "sw", name: "Kiswahili", flag: "🇰🇪" },
  { code: "am", name: "አማርኛ", flag: "🇪🇹" },
  { code: "yo", name: "Yorùbá", flag: "🇳🇬" },
  { code: "ha", name: "Hausa", flag: "🇳🇬" },
];

interface LanguageSelectorProps {
  variant?: "dropdown" | "compact";
  className?: string;
}

export default function LanguageSelector({
  variant = "dropdown",
  className = "",
}: LanguageSelectorProps) {
  const [currentLanguage, setCurrentLanguage] = useState<Language>(languages[0]);
  const [isOpen, setIsOpen] = useState(false);
  const [isTranslateReady, setIsTranslateReady] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  const translationInProgress = useRef(false);
  const initializationAttempted = useRef(false);

  // Check when Google Translate is ready
  useEffect(() => {
    if (initializationAttempted.current) return;

    const checkTranslateReady = () => {
      try {
        if (
          window.google &&
          window.google.translate &&
          window.google.translate.TranslateElement
        ) {
          setIsTranslateReady(true);
          console.log("✅ Google Translate is ready");
          return true;
        }
        return false;
      } catch {
        return false;
      }
    };

    const initWithRetry = (attempts = 0) => {
      if (attempts > 20) {
        initializationAttempted.current = true;
        return;
      }
      if (checkTranslateReady()) {
        initializationAttempted.current = true;
        return;
      }
      setTimeout(() => initWithRetry(attempts + 1), 500);
    };

    initWithRetry();
  }, []);

  // ✅ Trigger translation and manage cookies
  const triggerGoogleTranslate = (languageCode: string) => {
    if (!isTranslateReady) {
      console.warn("⚠️ Google Translate not ready yet");
      return;
    }
    if (translationInProgress.current) return;

    const selectElement = document.querySelector(".goog-te-combo") as HTMLSelectElement;
    if (!selectElement) {
      console.warn("⚠️ Google Translate select element not found");
      return;
    }

    translationInProgress.current = true;
    setIsTranslating(true);

    if (languageCode === "en") {
      console.log("🔄 Resetting Google Translate to English (original language)");

      // Reset dropdown
      selectElement.value = "";
      selectElement.dispatchEvent(new Event("change"));

      // ✅ Force cookie to English
      document.cookie =
        "googtrans=/en; path=/; expires=Fri, 31 Dec 9999 23:59:59 GMT;";

      // ✅ Reload page so the cookie takes effect
      window.location.reload();
    } else {
      console.log(`🌐 Translating to: ${languageCode}`);
      selectElement.value = languageCode;
      selectElement.dispatchEvent(new Event("change"));

      // ✅ Update cookie for selected language
      document.cookie = `googtrans=/en/${languageCode}; path=/; expires=Fri, 31 Dec 9999 23:59:59 GMT;`;
    }

    setTimeout(() => {
      translationInProgress.current = false;
      setIsTranslating(false);
    }, 2000);
  };

  // Change language
  const changeLanguage = (language: Language) => {
    if (translationInProgress.current) return;

    console.log(`🌍 Language selected: ${language.name}`);
    setCurrentLanguage(language);
    setIsOpen(false);

    try {
      localStorage.setItem("preferredLanguage", language.code);
    } catch {}

    document.documentElement.lang = language.code;
    const rtlLanguages = ["ar", "ur"];
    document.documentElement.dir = rtlLanguages.includes(language.code)
      ? "rtl"
      : "ltr";

    triggerGoogleTranslate(language.code);
  };

  // Load saved language
  useEffect(() => {
    if (!isTranslateReady) return;

    const savedLanguage = localStorage.getItem("preferredLanguage");
    if (savedLanguage && savedLanguage !== currentLanguage.code) {
      const lang = languages.find((l) => l.code === savedLanguage);
      if (lang) {
        setCurrentLanguage(lang);
        triggerGoogleTranslate(savedLanguage);
      }
    }
  }, [isTranslateReady]);

  if (variant === "compact") {
    return (
      <div className={`relative ${className}`}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          disabled={isTranslating}
          className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <Globe className="h-4 w-4" />
          <span className="text-lg">{currentLanguage.flag}</span>
          <span className="hidden sm:inline font-medium">
            {currentLanguage.code.toUpperCase()}
          </span>
          <ChevronDown className="h-3 w-3" />
        </button>

        {isOpen && (
          <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-80 overflow-y-auto">
            <div className="p-2">
              {languages.map((language) => (
                <button
                  key={language.code}
                  onClick={() => changeLanguage(language)}
                  className={`w-full flex items-center space-x-3 px-3 py-2 text-sm rounded-md ${
                    currentLanguage.code === language.code
                      ? "bg-blue-50 text-blue-700"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span className="text-lg">{language.flag}</span>
                  <span className="flex-1 text-left">{language.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <label className="block text-sm font-medium text-gray-700">
        Language / भाषा / Idioma / Langue
      </label>
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          disabled={isTranslating}
          className="w-full flex items-center justify-between px-4 py-3 border border-gray-300 rounded-lg bg-white hover:bg-gray-50"
        >
          <div className="flex items-center space-x-3">
            <span className="text-xl">{currentLanguage.flag}</span>
            <span className="font-medium text-gray-900">
              {currentLanguage.name}
            </span>
          </div>
          <ChevronDown className="h-5 w-5 text-gray-400" />
        </button>

        {isOpen && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-64 overflow-y-auto">
            <div className="p-2">
              {languages.map((language) => (
                <button
                  key={language.code}
                  onClick={() => changeLanguage(language)}
                  className={`w-full flex items-center space-x-3 px-3 py-2 text-sm rounded-md ${
                    currentLanguage.code === language.code
                      ? "bg-blue-50 text-blue-700"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span className="text-lg">{language.flag}</span>
                  <span className="flex-1 text-left">{language.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Extend Window interface
declare global {
  interface Window {
    google: any;
    googleTranslateElementInit: () => void;
  }
}
