import { useState, useEffect, useRef } from 'react';

export interface UseSpeechProps {
  onTranscriptComplete: (text: string) => void;
  onListeningStateChange: (isListening: boolean) => void;
  onSpeakingStateChange: (isSpeaking: boolean) => void;
}

export function useSpeech({
  onTranscriptComplete,
  onListeningStateChange,
  onSpeakingStateChange,
}: UseSpeechProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [recognitionSupported, setRecognitionSupported] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [currentVoiceUri, setCurrentVoiceUri] = useState<string>('');
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [speechPitch, setSpeechPitch] = useState<number>(1.0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [recognitionActive, setRecognitionActive] = useState<boolean>(false);

  const recognitionRef = useRef<any>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Initialize Speech Synthesis Voices
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);

      // Select a good natural default voice if noneselected
      if (availableVoices.length > 0 && !currentVoiceUri) {
        // Look for Google US English or standard premium voices
        const defaultVoice =
          availableVoices.find(v => v.name.includes('Google') && v.lang.startsWith('en')) ||
          availableVoices.find(v => v.lang.startsWith('en-US')) ||
          availableVoices.find(v => v.lang.startsWith('en')) ||
          availableVoices[0];
        
        if (defaultVoice) {
          setCurrentVoiceUri(defaultVoice.voiceURI);
        }
      }
    };

    loadVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, [currentVoiceUri]);

  // Initialize Speech Recognition API
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      setRecognitionSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setRecognitionActive(true);
        onListeningStateChange(true);
      };

      recognition.onresult = (event: any) => {
        const resultText = event.results[0][0].transcript;
        if (resultText && resultText.trim()) {
          onTranscriptComplete(resultText.trim());
        }
      };

      recognition.onerror = (event: any) => {
        console.error('Speech recognition error event:', event.error);
        setRecognitionActive(false);
        onListeningStateChange(false);
      };

      recognition.onend = () => {
        setRecognitionActive(false);
        onListeningStateChange(false);
      };

      recognitionRef.current = recognition;
    } else {
      console.warn('SpeechRecognition API not supported in this browser.');
    }
  }, [onTranscriptComplete, onListeningStateChange]);

  // Clean speaking on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Voice Input Actions
  const startListening = () => {
    if (isSynthesizing) {
      stopSpeaking();
    }
    
    if (recognitionRef.current) {
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.warn('Could not start recognition (might already be running):', e);
      }
    } else {
      alert('Speech input recognition is not supported on this browser or platform. Try typing instead!');
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        console.warn('Could not stop recognition:', e);
      }
    }
  };

  // Voice Output Actions
  const speakText = (text: string) => {
    if (isMuted || !autoSpeak || typeof window === 'undefined' || !window.speechSynthesis) return;

    // First clear any ongoing speaking to avoid overlapping speak queues
    window.speechSynthesis.cancel();

    // Text preprocessing: remove markdown syntax and bullet asterisks so it reads natively as friendly speech
    let cleanText = text
      .replace(/[\*\_\`\#]/g, '') // strip md bolding, italics, headings
      .replace(/\s*[0-9]+\.\s*/g, ' ') // convert list numbers to smooth text
      .replace(/\-\s*/g, '') // convert bullet asterisks
      .trim();

    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Assign selected voice
    if (currentVoiceUri) {
      const selectedVoice = voices.find(v => v.voiceURI === currentVoiceUri);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
    }

    utterance.rate = speechRate;
    utterance.pitch = speechPitch;

    utterance.onstart = () => {
      setIsSynthesizing(true);
      onSpeakingStateChange(true);
    };

    utterance.onend = () => {
      setIsSynthesizing(false);
      onSpeakingStateChange(false);
    };

    utterance.onerror = (e) => {
      console.error('SpeechSynthesis error:', e);
      setIsSynthesizing(false);
      onSpeakingStateChange(false);
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsSynthesizing(false);
      onSpeakingStateChange(false);
    }
  };

  return {
    voices,
    recognitionSupported,
    isSynthesizing,
    recognitionActive,
    currentVoiceUri,
    setCurrentVoiceUri,
    speechRate,
    setSpeechRate,
    speechPitch,
    setSpeechPitch,
    isMuted,
    setIsMuted,
    autoSpeak,
    setAutoSpeak,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
