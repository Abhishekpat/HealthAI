import React, { useState } from 'react';
import { Volume2, VolumeX, Settings } from 'lucide-react';
import { useTextToSpeech } from '../../hooks/useTextToSpeech';
import Button from './Button';

interface TextToSpeechButtonProps {
  text: string;
  messageId: string;
  variant?: 'icon' | 'button';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export default function TextToSpeechButton({ 
  text, 
  messageId, 
  variant = 'icon', 
  size = 'sm',
  className = '' 
}: TextToSpeechButtonProps) {
  const [currentSpeakingId, setCurrentSpeakingId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  
  const {
    speak,
    stop,
    speaking,
    supported,
    voices,
    setVoice,
    setRate,
    setPitch,
    setVolume
  } = useTextToSpeech();

  const handleSpeak = () => {
    if (speaking && currentSpeakingId === messageId) {
      // Stop current speech
      stop();
      setCurrentSpeakingId(null);
    } else {
      // Start new speech
      stop(); // Stop any current speech first
      setCurrentSpeakingId(messageId);
      speak(text);
    }
  };

  // Reset speaking state when speech ends
  React.useEffect(() => {
    if (!speaking) {
      setCurrentSpeakingId(null);
    }
  }, [speaking]);

  if (!supported) {
    return null; // Don't render if not supported
  }

  const isCurrentlySpeaking = speaking && currentSpeakingId === messageId;

  if (variant === 'button') {
    return (
      <div className={`relative ${className}`}>
        <Button
          onClick={handleSpeak}
          variant="secondary"
          size={size}
          className={`${isCurrentlySpeaking ? 'bg-blue-100 border-blue-300' : ''}`}
        >
          {isCurrentlySpeaking ? (
            <VolumeX className="h-4 w-4 mr-2 text-blue-600" />
          ) : (
            <Volume2 className="h-4 w-4 mr-2" />
          )}
          {isCurrentlySpeaking ? 'Stop' : 'Listen'}
        </Button>
        
        {/* Settings Button */}
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="ml-2 p-1 rounded hover:bg-gray-100 transition-colors"
          title="Speech settings"
        >
          <Settings className="h-3 w-3 text-gray-400" />
        </button>

        {/* Settings Panel */}
        {showSettings && (
          <div className="absolute top-full right-0 mt-2 w-64 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-4">
            <h4 className="font-medium text-gray-900 mb-3">Speech Settings</h4>
            
            {/* Voice Selection */}
            <div className="mb-3">
              <label className="block text-xs font-medium text-gray-700 mb-1">Voice</label>
              <select
                onChange={(e) => {
                  const voice = voices.find(v => v.name === e.target.value);
                  setVoice(voice || null);
                }}
                className="w-full text-xs border border-gray-300 rounded px-2 py-1"
              >
                {voices.map((voice) => (
                  <option key={voice.name} value={voice.name}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </div>

            {/* Rate Control */}
            <div className="mb-3">
              <label className="block text-xs font-medium text-gray-700 mb-1">Speed</label>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                defaultValue="0.9"
                onChange={(e) => setRate(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Volume Control */}
            <div className="mb-3">
              <label className="block text-xs font-medium text-gray-700 mb-1">Volume</label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                defaultValue="0.8"
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>

            <button
              onClick={() => setShowSettings(false)}
              className="w-full text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded transition-colors"
            >
              Close
            </button>
          </div>
        )}
      </div>
    );
  }

  // Icon variant (default)
  return (
    <button
      onClick={handleSpeak}
      className={`p-1 rounded transition-colors ${
        isCurrentlySpeaking
          ? 'bg-blue-100 hover:bg-blue-200'
          : 'hover:bg-gray-100'
      } ${className}`}
      title={isCurrentlySpeaking ? 'Stop speaking' : 'Read message aloud'}
    >
      {isCurrentlySpeaking ? (
        <VolumeX className="h-3 w-3 text-blue-600" />
      ) : (
        <Volume2 className="h-3 w-3 text-gray-400 hover:text-blue-600" />
      )}
    </button>
  );
}