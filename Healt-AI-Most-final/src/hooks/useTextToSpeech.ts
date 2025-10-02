import { useState, useEffect, useRef } from 'react';

interface UseTextToSpeechOptions {
  rate?: number;
  pitch?: number;
  volume?: number;
  voice?: SpeechSynthesisVoice | null;
}

interface UseTextToSpeechReturn {
  speak: (text: string) => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  speaking: boolean;
  supported: boolean;
  voices: SpeechSynthesisVoice[];
  setVoice: (voice: SpeechSynthesisVoice | null) => void;
  setRate: (rate: number) => void;
  setPitch: (pitch: number) => void;
  setVolume: (volume: number) => void;
}

export function useTextToSpeech(options: UseTextToSpeechOptions = {}): UseTextToSpeechReturn {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [rate, setRate] = useState(options.rate || 1);
  const [pitch, setPitch] = useState(options.pitch || 1);
  const [volume, setVolume] = useState(options.volume || 1);
  
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      setSupported(true);
      
      // Load voices
      const loadVoices = () => {
        const availableVoices = speechSynthesis.getVoices();
        setVoices(availableVoices);
        
        // Try to find a good default voice
        if (!selectedVoice && availableVoices.length > 0) {
          // Prefer English voices
          const englishVoice = availableVoices.find(voice => 
            voice.lang.startsWith('en') && voice.localService
          ) || availableVoices.find(voice => voice.lang.startsWith('en'));
          
          setSelectedVoice(englishVoice || availableVoices[0]);
        }
      };

      loadVoices();
      
      // Some browsers load voices asynchronously
      if (speechSynthesis.onvoiceschanged !== undefined) {
        speechSynthesis.onvoiceschanged = loadVoices;
      }
    }
  }, [selectedVoice]);

  const speak = (text: string) => {
    if (!supported) {
      console.warn('Text-to-speech not supported in this browser');
      return;
    }

    // Stop any current speech
    stop();

    // Clean the text for better speech synthesis
    const cleanText = text
      .replace(/\*\*(.*?)\*\*/g, '$1') // Remove markdown bold
      .replace(/\*(.*?)\*/g, '$1') // Remove markdown italic
      .replace(/#{1,6}\s/g, '') // Remove markdown headers
      .replace(/\n+/g, '. ') // Replace line breaks with pauses
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();

    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Set voice properties
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;

    // Set up event listeners
    utterance.onstart = () => {
      setSpeaking(true);
    };

    utterance.onend = () => {
      setSpeaking(false);
      utteranceRef.current = null;
    };

    utterance.onerror = (event) => {
      console.error('Speech synthesis error:', event.error);
      setSpeaking(false);
      utteranceRef.current = null;
    };

    utterance.onpause = () => {
      setSpeaking(false);
    };

    utterance.onresume = () => {
      setSpeaking(true);
    };

    utteranceRef.current = utterance;
    speechSynthesis.speak(utterance);
  };

  const stop = () => {
    if (supported) {
      speechSynthesis.cancel();
      setSpeaking(false);
      utteranceRef.current = null;
    }
  };

  const pause = () => {
    if (supported && speaking) {
      speechSynthesis.pause();
    }
  };

  const resume = () => {
    if (supported && utteranceRef.current) {
      speechSynthesis.resume();
    }
  };

  const setVoice = (voice: SpeechSynthesisVoice | null) => {
    setSelectedVoice(voice);
  };

  return {
    speak,
    stop,
    pause,
    resume,
    speaking,
    supported,
    voices,
    setVoice,
    setRate,
    setPitch,
    setVolume
  };
}