import React, { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, Brain, Copy, RefreshCw, Sparkles, Mic, MicOff, Volume2, VolumeX, Pause, Play, Languages, Waves,AlertCircle } from 'lucide-react';
import Button from '../common/Button';
import { useTextToSpeech } from '../../hooks/useTextToSpeech';
import { useSpeechRecognition, SUPPORTED_LANGUAGES } from '../../hooks/useSpeechRecognition';
import TextToSpeechButton from '../common/TextToSpeechButton';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  message: string;
  timestamp: Date;
  priority?: 'normal' | 'medium' | 'high' | 'urgent';
  confidence?: number;
  responseType?: 'urgent' | 'concerning' | 'encouraging' | 'informational' | 'fallback';
  suggestedActions?: string[];
}

interface PatientProfile {
  id: string;
  _id?: string;
  name: string;
  disease: string;
  diseases?: string[];
  medications: Array<{
    name: string;
    dosage: string;
    schedule: string;
    disease?: string;
  }>;
  age?: number;
  gender?: string;
}

interface AIChatProps {
  patient: PatientProfile;
}

export default function AIChat({ patient }: AIChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  
  // Text-to-speech hook
  const {
    supported: ttsSupported
  } = useTextToSpeech({
    rate: 0.9, // Slightly slower for better comprehension
    pitch: 1,
    volume: 0.8
  });

  // Enhanced speech recognition hook with Indian language support
  const {
    isListening,
    transcript,
    interimTranscript,
    finalTranscript,
    error: speechError,
    supported: speechSupported,
    startListening,
    stopListening,
    resetTranscript,
    detectedLanguage
  } = useSpeechRecognition({
    continuous: true,
    interimResults: true,
    onResult: (text, isFinal) => {
      if (isFinal) {
        // Add the final transcript to input value
        setInputValue(prev => {
          const newValue = prev + (prev ? ' ' : '') + text;
          return newValue;
        });
      }
    },
    onError: (errorMessage) => {
      console.error('🎤 Speech recognition error:', errorMessage);
    },
    onStart: () => {
      console.log('🎤 Speech recognition started');
    },
    onEnd: () => {
      console.log('🎤 Speech recognition ended');
    }
  });
  useEffect(() => {
    // Get available voices safely
if (ttsSupported) {
  let availableVoices = window.speechSynthesis.getVoices();

  // If voices aren't loaded yet, listen for the event
  if (availableVoices.length === 0) {
    window.speechSynthesis.onvoiceschanged = () => {
      availableVoices = window.speechSynthesis.getVoices();
    };
  }

  if (availableVoices.length > 0) {
    const preferredVoice = availableVoices.find(voice =>
      voice.lang.startsWith('en') &&
      (voice.name.includes('Google') || voice.name.includes('Microsoft') || voice.localService)
    ) || availableVoices.find(voice => voice.lang.startsWith('en'));

    if (preferredVoice) {
  // Optionally: pass this to your hook if it supports setting voices
  console.log("Selected voice:", preferredVoice.name);
}
  }
}

    
    if (!patient?.id && !patient?._id) return;
    
    const welcomeMessage: Message = {
      id: '1',
      sender: 'ai',
      message: `Hi ${patient.name}! 👋 I'm HealthAI, your smart and empathetic AI assistant.

I can help you with **anything you need**:
• 🏥 **Health questions** - medication advice, symptoms, ${patient.disease} management
• 🧮 **General questions** - math, facts, technology, or just casual conversation
• 💬 **Chat naturally** - I'm here to be helpful and friendly!

What would you like to know or talk about today?`,
      timestamp: new Date(),
      priority: 'normal',
      confidence: 95,
      responseType: 'informational'
    };
    setMessages([welcomeMessage]);
  }, [patient]);

  // Update input value when speech recognition provides new text
  useEffect(() => {
    if (finalTranscript) {
      // The transcript is already being added in the onResult callback
      // Reset the speech recognition transcript after adding to input
      setTimeout(() => {
        resetTranscript();
      }, 100);
    }
  }, [finalTranscript, resetTranscript]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

const toggleSpeechRecognition = () => {
  if (!speechSupported) {
    alert('Speech recognition is not supported in your browser. Please use Chrome, Safari, or Edge for voice input.');
    return;
  }

  if (isListening) {
    stopListening();
  } else {
    startListening();
  }
};


  const handleSpeechRecognitionToggle = () => {
    if (!speechSupported) {
      alert('Speech recognition is not supported in your browser. Please use Chrome, Safari, or Edge for voice input.');
      return;
    }
    
    toggleSpeechRecognition();
  };

  const sendMessage = async () => {
    if (!inputValue.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      sender: 'user',
      message: inputValue,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setLoading(true);
    setIsTyping(true);

    // Simulate typing delay for better UX
    setTimeout(() => setIsTyping(false), 1000);

    try {
      const response = await fetch('/api/ai/recommendation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          patientId: patient.id || patient._id,
          message: inputValue,
          patientProfile: patient
        })
      });

      const data = await response.json();
      
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        message: data.recommendation,
        timestamp: new Date(),
        priority: data.priority || 'normal',
        confidence: data.confidence || 85,
        responseType: data.responseType || 'informational',
        suggestedActions: data.suggestedActions || []
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        message: `I apologize, ${patient.name}. I'm experiencing technical difficulties. Please continue your prescribed medications and contact your healthcare provider for urgent concerns.`,
        timestamp: new Date(),
        priority: 'normal',
        responseType: 'fallback'
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const copyMessage = async (message: string) => {
    try {
      await navigator.clipboard.writeText(message);
    } catch (error) {
      console.error('Failed to copy message:', error);
    }
  };

  const getMessageIcon = (message: Message) => {
    if (message.sender === 'user') {
      return <User className="h-4 w-4 text-white" />;
    }
    return <Bot className="h-4 w-4 text-blue-600" />;
  };

  const formatMessage = (text: string) => {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br />');
  };

  const quickPrompts = [
    "How are my symptoms today?",
    "Tell me about my medications",
    "What's 25 × 4?",
    "Tell me a joke!"
  ];

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden max-w-4xl mx-auto">
      {/* Compact Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-4 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-8 w-8 bg-white bg-opacity-20 rounded-lg flex items-center justify-center">
              <Brain className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold">HealthAI Assistant</h2>
              <p className="text-blue-100 text-xs sm:text-sm">Smart • Empathetic • Helpful</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <div className="h-2 w-2 bg-green-400 rounded-full"></div>
            <span className="text-xs sm:text-sm text-blue-100">Online</span>
          </div>
        </div>
      </div>

      {/* Compact Messages Container */}
      <div className="h-80 sm:h-96 overflow-y-auto p-3 sm:p-4 space-y-3 bg-gray-50">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`flex max-w-[85%] sm:max-w-xs lg:max-w-md ${message.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              {/* Compact Avatar */}
              <div className={`flex-shrink-0 ${message.sender === 'user' ? 'ml-2' : 'mr-2'}`}>
                <div className={`h-6 w-6 sm:h-7 sm:w-7 rounded-full flex items-center justify-center ${
                  message.sender === 'user' ? 'bg-blue-600' : 'bg-white border border-gray-200'
                }`}>
                  {getMessageIcon(message)}
                </div>
              </div>

              {/* Compact Message Content */}
              <div className={`px-2 sm:px-3 py-2 rounded-lg shadow-sm ${
                message.sender === 'user' 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-white border border-gray-200 text-gray-900'
              }`}>
                <div 
                  className="text-xs sm:text-sm leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: formatMessage(message.message) }}
                />

                {/* Compact Metadata */}
                <div className={`flex items-center justify-between mt-2 pt-2 border-t ${
                  message.sender === 'user' 
                    ? 'border-blue-500 border-opacity-30' 
                    : 'border-gray-100'
                }`}>
                  <span className={`text-xs ${
                    message.sender === 'user' ? 'text-blue-100' : 'text-gray-500'
                  }`}>
                    {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  
                  {message.sender === 'ai' && message.confidence && (
                    <div className="flex items-center space-x-1">
                      <Sparkles className="h-3 w-3 text-blue-500" />
                      <span className="text-xs text-blue-600 font-medium">
                        {message.confidence}%
                      </span>
                    </div>
                  )}

                  {message.sender === 'ai' && (
                    <div className="flex items-center space-x-1">
                      {/* Text-to-Speech Button */}
                      <TextToSpeechButton
                        text={message.message}
                        messageId={message.id}
                        variant="icon"
                      />
                      
                      {/* Copy Button */}
                      <button
                        onClick={() => copyMessage(message.message)}
                        className="p-1 rounded hover:bg-gray-100 transition-colors"
                        title="Copy message"
                      >
                        <Copy className="h-3 w-3 text-gray-400" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* Compact Typing Indicator */}
        {(loading || isTyping) && (
          <div className="flex justify-start">
            <div className="flex">
              <div className="mr-2">
                <div className="h-6 w-6 sm:h-7 sm:w-7 bg-white border border-gray-200 rounded-full flex items-center justify-center">
                  <Brain className="h-4 w-4 text-blue-600 animate-pulse" />
                </div>
              </div>
              <div className="px-2 sm:px-3 py-2 bg-white border border-gray-200 rounded-lg">
                <div className="flex items-center space-x-2">
                  <div className="flex space-x-1">
                    <div className="h-1.5 w-1.5 bg-blue-400 rounded-full animate-bounce"></div>
                    <div className="h-1.5 w-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="h-1.5 w-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                  <span className="text-xs text-blue-600">Analyzing...</span>
                </div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

            <span>HealthAI Online</span>
      {messages.length <= 1 && (
        <div className="px-3 sm:px-4 py-3 bg-white border-t border-gray-200">
          <span className="hidden lg:inline">Ask me anything!</span>
          {ttsSupported && (
            <div className="mb-3 p-2 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center space-x-2">
                <Volume2 className="h-4 w-4 text-blue-600" />
                <p className="text-xs text-blue-800">
                  <strong>Audio Features:</strong> Click speaker icons to hear AI replies • Click mic to record voice in any Indian language
                </p>
              </div>
            </div>
          )}
          {speechSupported && !ttsSupported && (
            <div className="mb-3 p-2 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center space-x-2">
                <Mic className="h-4 w-4 text-green-600" />
                <p className="text-xs text-green-800">
                  <strong>Voice Input Available:</strong> Click the microphone to record your question in any Indian language
                </p>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {quickPrompts.map((prompt, index) => (
              <button
                key={index}
                onClick={() => setInputValue(prompt)}
                className="text-left p-2 text-xs text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-md transition-colors border border-gray-200"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Input Area */}
      <div className="p-3 sm:p-4 bg-white border-t border-gray-200">
        <div className="flex space-x-2 sm:space-x-3">
          <div className="flex-1">
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={`Ask me anything - health questions, math, general knowledge...`}
              rows={window.innerWidth < 640 ? 1 : 2}
              className="w-full resize-none border border-gray-300 rounded-lg px-2 sm:px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all placeholder-gray-400 text-xs sm:text-sm"
              disabled={loading}
            />
          </div>
          
          <div className="flex flex-col space-y-1 sm:space-y-2">
            {/* Speech Recognition Button */}
            {speechSupported && (
              <Button
                type="button"
                onClick={handleSpeechRecognitionToggle}
                disabled={loading}
                variant={isListening ? "danger" : "secondary"}
                className={`px-2 sm:px-3 py-2 h-auto relative ${isListening ? 'animate-pulse bg-red-100 border-red-300' : ''}`}
                size="sm"
                title={isListening ? "Stop recording" : "Start voice recording"}
              >
                {isListening ? (
                  <div className="flex items-center">
                    <MicOff className="h-3 w-3 sm:h-4 sm:w-4" />
                    <Waves className="h-2 w-2 sm:h-3 sm:w-3 ml-1 animate-bounce" />
                  </div>
                ) : (
                  <Mic className="h-3 w-3 sm:h-4 sm:w-4" />
                )}
              </Button>
            )}
            
            {/* Send Button */}
            <Button
              onClick={sendMessage}
              disabled={!inputValue.trim() || loading}
              className="px-3 sm:px-4 py-2 h-auto"
              loading={loading}
              size="sm"
            >
              <Send className="h-3 w-3 sm:h-4 sm:w-4" />
            </Button>
            
            {/* Clear Chat Button */}
            {messages.length > 1 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setMessages(messages.slice(0, 1));
                  setInputValue('');
                }}
                className="px-1 sm:px-2 py-1"
                title="Clear chat"
              >
                <RefreshCw className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>

        {/* Enhanced Speech Recognition Status */}
        {isListening && (
          <div className="mt-2 sm:mt-3 space-y-2">
            <div className="flex items-center justify-center space-x-2 text-xs sm:text-sm text-red-600">
              <div className="flex space-x-1">
                <div className="h-2 w-2 bg-red-500 rounded-full animate-bounce"></div>
                <div className="h-2 w-2 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="h-2 w-2 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
              <span className="font-medium">🎤 Recording... Click mic to stop</span>
            </div>
            
            {/* Language Detection Display */}
            {detectedLanguage && (
              <div className="flex items-center justify-center space-x-2 text-xs text-purple-600">
                <Languages className="h-3 w-3" />
                <span>
                  Language detected: {SUPPORTED_LANGUAGES.find(l => l.code === detectedLanguage)?.native || detectedLanguage}
                </span>
              </div>
            )}
            
            {/* Live Transcript Display */}
            {(interimTranscript || finalTranscript) && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 sm:p-3">
                <div className="flex items-start space-x-2">
                  <Mic className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm text-blue-800 font-medium mb-1">Live Transcript:</p>
                    <p className="text-xs sm:text-sm text-blue-700">
                      {finalTranscript}
                      {interimTranscript && (
                        <span className="text-blue-500 italic">{interimTranscript}</span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        
        {/* Speech Recognition Error Display */}
        {speechError && (
          <div className="mt-2 sm:mt-3 bg-red-50 border border-red-200 rounded-lg p-2 sm:p-3">
            <div className="flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs sm:text-sm text-red-800 font-medium">Speech Recognition Error:</p>
                <p className="text-xs sm:text-sm text-red-700">{speechError}</p>
              </div>
            </div>
          </div>
        )}

        {/* Compact Footer */}
        <div className="mt-2 sm:mt-3 flex flex-col lg:flex-row items-center justify-between text-xs text-gray-500 space-y-1 lg:space-y-0">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1">
              <div className="h-1.5 w-1.5 bg-green-500 rounded-full"></div>
              <span>AI Active</span>
            </div>
            <span className="hidden lg:inline">•</span>
            <span className="hidden lg:inline">Powered by Google Gemini</span>
            {ttsSupported && (
              <>
                <span className="hidden lg:inline">•</span>
                <div className="flex items-center space-x-1">
                  <Volume2 className="h-3 w-3 text-purple-500" />
                  <span className="hidden lg:inline">Text-to-speech available</span>
                  <span className="lg:hidden">TTS</span>
                </div>
              </>
            )}
            {speechSupported && (
              <>
                <span className="hidden lg:inline">•</span>
                <div className="flex items-center space-x-1">
                  <Languages className="h-3 w-3 text-green-500" />
                  <span className="hidden lg:inline">Multi-language voice input</span>
                  <span className="lg:hidden">Voice ({SUPPORTED_LANGUAGES.length} langs)</span>
                </div>
              </>
            )}
          </div>
          <span className="text-center lg:text-right">
            <span className="hidden lg:inline">
              Press Enter to send
              {speechSupported ? ' • Click mic to record voice' : ''}
              {ttsSupported ? ' • Click speaker to hear AI replies' : ''}
            </span>
            <span className="lg:hidden">
              Enter to send{speechSupported ? ' • Mic for voice' : ''}
            </span>
          </span>
        </div>
        
        {/* Supported Languages Info */}
        {speechSupported && !isListening && (
          <div className="mt-3 p-2 sm:p-3 bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg">
            <div className="flex items-start space-x-2">
              <Languages className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-medium text-green-800 mb-1">
                  🌐 Multi-Language Voice Support Available
                </p>
                <p className="text-xs text-green-700">
                  Speak in any of these languages: English, Hindi, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati, Punjabi, Malayalam, Odia, Assamese, Urdu, Nepali, Sinhala, Myanmar
                </p>
                <p className="text-xs text-green-600 mt-1">
                  ✨ Language will be detected automatically as you speak
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}