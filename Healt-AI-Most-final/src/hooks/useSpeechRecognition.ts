import React, { useState, useRef, useCallback, useEffect } from 'react';


interface SpeechRecognitionOptions {
  continuous?: boolean;
  interimResults?: boolean;
  maxAlternatives?: number;
  onResult?: (transcript: string, isFinal: boolean) => void;
  onError?: (error: string) => void;
  onStart?: () => void;
  onEnd?: () => void;
}

interface SpeechRecognitionReturn {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  finalTranscript: string;
  error: string | null;
  supported: boolean;
  startListening: () => void;
  stopListening: () => void;
  resetTranscript: () => void;
  detectedLanguage: string | null;
}

// Supported Indian languages with their speech recognition codes
const SUPPORTED_LANGUAGES = [
  { code: 'en-IN', name: 'English (India)', native: 'English' },
  { code: 'hi-IN', name: 'Hindi', native: 'हिन्दी' },
  { code: 'ta-IN', name: 'Tamil', native: 'தமிழ்' },
  { code: 'te-IN', name: 'Telugu', native: 'తెలుగు' },
  { code: 'kn-IN', name: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'bn-IN', name: 'Bengali', native: 'বাংলা' },
  { code: 'mr-IN', name: 'Marathi', native: 'मराठी' },
  { code: 'gu-IN', name: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'pa-IN', name: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { code: 'ml-IN', name: 'Malayalam', native: 'മലയാളം' },
  { code: 'or-IN', name: 'Odia', native: 'ଓଡ଼ିଆ' },
  { code: 'as-IN', name: 'Assamese', native: 'অসমীয়া' },
  { code: 'ur-IN', name: 'Urdu', native: 'اردو' },
  { code: 'ne-NP', name: 'Nepali', native: 'नेपाली' },
  { code: 'si-LK', name: 'Sinhala', native: 'සිංහල' },
  { code: 'my-MM', name: 'Myanmar', native: 'မြန်မာ' }
];

export function useSpeechRecognition(options: SpeechRecognitionOptions = {}): SpeechRecognitionReturn {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);
  const [detectedLanguage, setDetectedLanguage] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const currentLanguageIndex = useRef(0);
  const isManualStop = useRef(false);

  // Check for speech recognition support
  React.useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSupported(true);
      
      // Initialize speech recognition
      const recognition = new SpeechRecognition();
      recognition.continuous = options.continuous ?? true;
      recognition.interimResults = options.interimResults ?? true;
      recognition.maxAlternatives = options.maxAlternatives ?? 1;
      
      // Start with English (India) as default
      recognition.lang = SUPPORTED_LANGUAGES[0].code;
      
      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
        isManualStop.current = false;
        console.log(`🎤 Speech recognition started with language: ${recognition.lang}`);
        options.onStart?.();
      };
      
      recognition.onresult = (event: any) => {
        let interim = '';
        let final = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          
          if (event.results[i].isFinal) {
            final += transcript;
          } else {
            interim += transcript;
          }
        }
        
        setInterimTranscript(interim);
        
        if (final) {
          setFinalTranscript(prev => prev + final);
          setTranscript(prev => prev + final);
          
          // Detect language based on script/content
          const detectedLang = detectLanguageFromText(final);
          if (detectedLang && detectedLang !== recognition.lang) {
            setDetectedLanguage(detectedLang);
            console.log(`🌐 Language detected: ${detectedLang}`);
          }
          
          options.onResult?.(final, true);
        } else if (interim) {
          options.onResult?.(interim, false);
        }
      };
      
      recognition.onerror = (event: any) => {
        console.error('🎤 Speech recognition error:', event.error);
        
        let errorMessage = 'Speech recognition error occurred';
        
        switch (event.error) {
          case 'not-allowed':
            errorMessage = 'Microphone access denied. Please allow microphone access and try again.';
            break;
          case 'no-speech':
            // Don't treat no-speech as an error for continuous recording
            if (!options.continuous) {
              errorMessage = 'No speech detected. Please try speaking again.';
            } else {
              console.log('🎤 No speech detected, continuing to listen...');
              return; // Don't set error for continuous mode
            }
            break;
          case 'audio-capture':
            errorMessage = 'Microphone not available. Please check your microphone connection.';
            break;
          case 'network':
            errorMessage = 'Network error occurred. Please check your internet connection.';
            break;
          case 'language-not-supported':
            // Try next language in the list
            if (currentLanguageIndex.current < SUPPORTED_LANGUAGES.length - 1) {
              currentLanguageIndex.current++;
              const nextLang = SUPPORTED_LANGUAGES[currentLanguageIndex.current];
              console.log(`🌐 Trying next language: ${nextLang.name} (${nextLang.code})`);
              recognition.lang = nextLang.code;
              
              // Restart with new language
              setTimeout(() => {
                if (!isManualStop.current) {
                  recognition.start();
                }
              }, 100);
              return;
            } else {
              errorMessage = 'Language not supported. Please try speaking in English or another supported language.';
            }
            break;
          default:
            errorMessage = `Speech recognition error: ${event.error}`;
        }
        
        setError(errorMessage);
        setIsListening(false);
        options.onError?.(errorMessage);
      };
      
      recognition.onend = () => {
        console.log('🎤 Speech recognition ended');
        setIsListening(false);
        
        // If not manually stopped and continuous mode, restart
        if (!isManualStop.current && options.continuous && !error) {
          console.log('🔄 Restarting speech recognition for continuous mode');
          setTimeout(() => {
            try {
              recognition.start();
            } catch (err) {
              console.error('🎤 Error restarting recognition:', err);
            }
          }, 100);
        }
        
        options.onEnd?.();
      };
      
      recognitionRef.current = recognition;
    } else {
      setSupported(false);
      console.warn('🎤 Speech recognition not supported in this browser');
    }
  }, [options.continuous, options.interimResults, options.maxAlternatives]);

  const startListening = useCallback(() => {
    if (!supported || !recognitionRef.current) {
      setError('Speech recognition is not supported in your browser. Please use Chrome, Safari, or Edge.');
      return;
    }
    
    if (isListening) {
      console.warn('🎤 Speech recognition already active');
      return;
    }
    
    try {
      setError(null);
      setTranscript('');
      setInterimTranscript('');
      setFinalTranscript('');
      setDetectedLanguage(null);
      currentLanguageIndex.current = 0;
      isManualStop.current = false;
      
      // Start with the first supported language
      recognitionRef.current.lang = SUPPORTED_LANGUAGES[0].code;
      recognitionRef.current.start();
    } catch (err: any) {
      console.error('🎤 Error starting speech recognition:', err);
      setError('Failed to start speech recognition. Please try again.');
    }
  }, [supported, isListening]);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current || !isListening) {
      return;
    }
    
    try {
      isManualStop.current = true;
      recognitionRef.current.stop();
      console.log('🎤 Speech recognition stopped manually');
    } catch (err: any) {
      console.error('🎤 Error stopping speech recognition:', err);
    }
  }, [isListening]);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
    setFinalTranscript('');
    setDetectedLanguage(null);
    setError(null);
  }, []);

  return {
    isListening,
    transcript,
    interimTranscript,
    finalTranscript,
    error,
    supported,
    startListening,
    stopListening,
    resetTranscript,
    detectedLanguage
  };
}

// Helper function to detect language from text content
function detectLanguageFromText(text: string): string | null {
  const cleanText = text.trim().toLowerCase();
  
  // Simple language detection based on character patterns
  // This is a basic implementation - in production, you might want to use a more sophisticated library
  
  // Devanagari script (Hindi, Marathi, Nepali)
  if (/[\u0900-\u097F]/.test(text)) {
    if (/[क-ह]/.test(text)) return 'hi-IN'; // Hindi
    if (/[अ-ह]/.test(text)) return 'mr-IN'; // Marathi (overlaps with Hindi, basic detection)
    return 'hi-IN'; // Default to Hindi for Devanagari
  }
  
  // Bengali script
  if (/[\u0980-\u09FF]/.test(text)) {
    return 'bn-IN';
  }
  
  // Tamil script
  if (/[\u0B80-\u0BFF]/.test(text)) {
    return 'ta-IN';
  }
  
  // Telugu script
  if (/[\u0C00-\u0C7F]/.test(text)) {
    return 'te-IN';
  }
  
  // Kannada script
  if (/[\u0C80-\u0CFF]/.test(text)) {
    return 'kn-IN';
  }
  
  // Malayalam script
  if (/[\u0D00-\u0D7F]/.test(text)) {
    return 'ml-IN';
  }
  
  // Gujarati script
  if (/[\u0A80-\u0AFF]/.test(text)) {
    return 'gu-IN';
  }
  
  // Gurmukhi script (Punjabi)
  if (/[\u0A00-\u0A7F]/.test(text)) {
    return 'pa-IN';
  }
  
  // Odia script
  if (/[\u0B00-\u0B7F]/.test(text)) {
    return 'or-IN';
  }
  
  // Arabic script (Urdu)
  if (/[\u0600-\u06FF]/.test(text)) {
    return 'ur-IN';
  }
  
  // Sinhala script
  if (/[\u0D80-\u0DFF]/.test(text)) {
    return 'si-LK';
  }
  
  // Myanmar script
  if (/[\u1000-\u109F]/.test(text)) {
    return 'my-MM';
  }
  
  // Default to English for Latin script
  return 'en-IN';
}

export { SUPPORTED_LANGUAGES };