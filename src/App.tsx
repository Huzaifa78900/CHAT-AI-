import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, 
  MicOff, 
  Send, 
  Plus, 
  Trash2, 
  Settings, 
  Clipboard, 
  Check, 
  RotateCcw, 
  Download, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  Keyboard, 
  BrainCircuit, 
  X, 
  Menu, 
  History, 
  MessageSquare, 
  HelpCircle,
  LogOut,
  ChevronRight,
  Info
} from 'lucide-react';
import { Message, ChatSession, PERSONALITIES, PersonalityId, AppSettings } from './types';
import { streamAssistantResponse } from './services/gemini';
import { useSpeech } from './hooks/useSpeech';
import { useSoundEffects } from './hooks/useSoundEffects';
import Waveform from './components/Waveform';
import MarkdownParser from './components/MarkdownParser';

const LOCAL_STORAGE_SESSION_KEY = 'aura_sessions';
const LOCAL_STORAGE_SETTINGS_KEY = 'aura_settings_v1';

export default function App() {
  // --- STATE ---
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [inputText, setInputText] = useState<string>('');
  
  // App settings state
  const [settings, setSettings] = useState<AppSettings>({
    personality: 'friendly',
    model: 'gemini-3-flash-preview',
    voiceUri: '',
    speechRate: 1.0,
    speechPitch: 1.0,
    isMuted: false,
    soundEffects: true,
    theme: 'dark',
    autoSpeak: true,
  });

  // UI States
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  
  // Real-time voice interaction state
  const [status, setStatus] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>('idle');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // --- SOUNDS ---
  const { playSound } = useSoundEffects(settings.soundEffects);

  // --- SPEECH SYSTEM CONNECT ---
  const {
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
  } = useSpeech({
    onTranscriptComplete: (text) => {
      playSound('un-chirp');
      handleUserSubmit(text);
    },
    onListeningStateChange: (listening) => {
      if (listening) {
        setStatus('listening');
      } else {
        setStatus(prev => prev === 'listening' ? 'idle' : prev);
      }
    },
    onSpeakingStateChange: (speaking) => {
      if (speaking) {
        setStatus('speaking');
      } else {
        setStatus(prev => prev === 'speaking' ? 'idle' : prev);
      }
    }
  });

  // Sync settings hooks
  useEffect(() => {
    setCurrentVoiceUri(settings.voiceUri);
    setSpeechRate(settings.speechRate);
    setSpeechPitch(settings.speechPitch);
    setIsMuted(settings.isMuted);
    setAutoSpeak(settings.autoSpeak);
  }, [settings]);

  // Load state from localStorage on startup
  useEffect(() => {
    const savedSessions = localStorage.getItem(LOCAL_STORAGE_SESSION_KEY);
    const savedSettings = localStorage.getItem(LOCAL_STORAGE_SETTINGS_KEY);

    if (savedSettings) {
      try {
        const parsedSettings = JSON.parse(savedSettings);
        setSettings(parsedSettings);
      } catch (e) {
        console.error('Error loading settings from localStorage', e);
      }
    }

    if (savedSessions) {
      try {
        const parsedSessions: ChatSession[] = JSON.parse(savedSessions);
        setSessions(parsedSessions);
        if (parsedSessions.length > 0) {
          setActiveSessionId(parsedSessions[0].id);
        }
      } catch (e) {
        console.error('Error loading sessions from localStorage', e);
      }
    }
  }, []);

  // Save changes to localStorage
  const saveSessionsToLocalStorage = (newSessions: ChatSession[]) => {
    setSessions(newSessions);
    localStorage.setItem(LOCAL_STORAGE_SESSION_KEY, JSON.stringify(newSessions));
  };

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    const updatedSettings = { ...settings, [key]: value };
    setSettings(updatedSettings);
    localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(updatedSettings));
  };

  // Ensure an active session is loaded
  useEffect(() => {
    if (!activeSessionId && sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    }
  }, [sessions, activeSessionId]);

  // Always scroll chat block to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [sessions, activeSessionId, isGenerating, status]);

  // Handle voice synthesis status overrides 
  useEffect(() => {
    if (isSynthesizing) {
      setStatus('speaking');
    } else {
      setStatus(prev => prev === 'speaking' ? 'idle' : prev);
    }
  }, [isSynthesizing]);

  // Keyboard Shortcuts implementation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Space / Voice shortcut: Ctrl+Space starts mic
      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault();
        playSound('click');
        if (status === 'listening') {
          stopListening();
        } else {
          startListening();
        }
      }
      // Mute toggle: Ctrl+Shift+M
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyM') {
        e.preventDefault();
        playSound('click');
        updateSetting('isMuted', !settings.isMuted);
      }
      // Escape stops any vocal output
      if (e.code === 'Escape') {
        if (status === 'speaking') {
          playSound('click');
          stopSpeaking();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, settings, playSound]);

  // Retrieve current active conversation messages
  const activeSession = sessions.find(s => s.id === activeSessionId);
  const currentMessages = activeSession ? activeSession.messages : [];

  // --- ACTION HANDLERS ---

  const handleCreateNewChat = () => {
    playSound('click');
    const personality = PERSONALITIES[settings.personality];
    const newSession: ChatSession = {
      id: `session_${Date.now()}`,
      title: `${personality.name} Conversation`,
      messages: [
        {
          id: `greet_${Date.now()}`,
          role: 'model',
          text: personality.greeting,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isSpoken: true
        }
      ],
      updatedAt: new Date().toISOString()
    };

    const updated = [newSession, ...sessions];
    saveSessionsToLocalStorage(updated);
    setActiveSessionId(newSession.id);
  };

  const handleClearSessions = () => {
    if (confirm('Are you sure you want to clear your entire conversation database?')) {
      playSound('error');
      localStorage.removeItem(LOCAL_STORAGE_SESSION_KEY);
      setSessions([]);
      setActiveSessionId('');
    }
  };

  const handleDeleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    playSound('click');
    const filtered = sessions.filter(s => s.id !== sessionId);
    saveSessionsToLocalStorage(filtered);
    if (activeSessionId === sessionId) {
      if (filtered.length > 0) {
        setActiveSessionId(filtered[0].id);
      } else {
        setActiveSessionId('');
      }
    }
  };

  const handleSelectSession = (sessionId: string) => {
    playSound('click');
    setActiveSessionId(sessionId);
    stopSpeaking();
  };

  const handlePersonalityChange = (personalityId: PersonalityId) => {
    playSound('click');
    updateSetting('personality', personalityId);
    
    // Auto-create a brand new chat pre-configured to this personality's system instructions
    const personality = PERSONALITIES[personalityId];
    const newSession: ChatSession = {
      id: `session_${Date.now()}`,
      title: `${personality.name} Session`,
      messages: [
        {
          id: `greet_${Date.now()}`,
          role: 'model',
          text: personality.greeting,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isSpoken: true
        }
      ],
      updatedAt: new Date().toISOString()
    };

    const updated = [newSession, ...sessions];
    saveSessionsToLocalStorage(updated);
    setActiveSessionId(newSession.id);

    // Read welcome message asynchronously
    setTimeout(() => {
      speakText(personality.greeting);
    }, 400);
  };

  /**
   * Main text pipeline submit logic.
   * Feeds inputs to the Gemini Streaming model and aggregates outputs.
   */
  const handleUserSubmit = async (customText?: string) => {
    const textToSend = (customText || inputText).trim();
    if (!textToSend || isGenerating) return;

    if (status === 'speaking') {
      stopSpeaking();
    }

    setInputText('');
    playSound('click');

    let targetSessionId = activeSessionId;
    let targetSessions = [...sessions];

    // If there are no sessions, create one on the fly
    if (!targetSessionId) {
      const personality = PERSONALITIES[settings.personality];
      const initialSession: ChatSession = {
        id: `session_${Date.now()}`,
        title: textToSend.substring(0, 24) + '...',
        messages: [],
        updatedAt: new Date().toISOString()
      };
      targetSessions = [initialSession];
      targetSessionId = initialSession.id;
    }

    // Append user's message
    const userMessage: Message = {
      id: `user_${Date.now()}`,
      role: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    // Find our session of choice
    const sessionIndex = targetSessions.findIndex(s => s.id === targetSessionId);
    let session = targetSessions[sessionIndex];
    
    // Update model target title if it was default
    if (session.messages.length === 0 || session.messages[0].id.startsWith('greet_')) {
      session.title = textToSend.length > 28 ? textToSend.substring(0, 28) + '...' : textToSend;
    }

    session.messages = [...session.messages, userMessage];
    session.updatedAt = new Date().toISOString();

    // Push state and save
    targetSessions[sessionIndex] = session;
    // Bring to top of heap
    targetSessions = [
      session,
      ...targetSessions.filter(s => s.id !== targetSessionId)
    ];
    saveSessionsToLocalStorage(targetSessions);
    setActiveSessionId(targetSessionId);

    // Call API with loading states
    setIsGenerating(true);
    setStatus('thinking');

    // Setup partial assistant response object
    const assistantMessageId = `assistant_${Date.now()}`;
    const placeholderMessage: Message = {
      id: assistantMessageId,
      role: 'model',
      text: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    session.messages = [...session.messages, placeholderMessage];
    saveSessionsToLocalStorage([...targetSessions]);

    let fullGeneratedText = '';

    try {
      const currentPersonality = PERSONALITIES[settings.personality];
      
      // Inject correct system guidance depending on currently selected AI agent
      const stream = streamAssistantResponse(
        session.messages.filter(m => m.id !== assistantMessageId), // pass everything except the blank placeholder
        currentPersonality.systemInstruction,
        settings.model
      );

      for await (const chunk of stream) {
        fullGeneratedText += chunk;
        
        // Live stream text inside the active bubble
        session.messages = session.messages.map(msg => {
          if (msg.id === assistantMessageId) {
            return { ...msg, text: fullGeneratedText };
          }
          return msg;
        });
        saveSessionsToLocalStorage([...targetSessions]);
      }

      // Successful completion
      setIsGenerating(false);
      setStatus('idle');
      playSound('notify');

      // Speak text results aloud automatically
      speakText(fullGeneratedText);

    } catch (err: any) {
      console.error(err);
      setIsGenerating(false);
      setStatus('idle');
      playSound('error');

      const fallbackText = err?.message || 'I encountered an unexpected connection error. Please make sure your API key in settings is current.';
      session.messages = session.messages.map(msg => {
        if (msg.id === assistantMessageId) {
          return { ...msg, text: `⚠️ Error: ${fallbackText}` };
        }
        return msg;
      });
      saveSessionsToLocalStorage([...targetSessions]);
    }
  };

  // Repeat user output synthesis on trigger clicks
  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMessageId(id);
    playSound('click');
    setTimeout(() => setCopiedMessageId(''), 2000);
  };

  const handleSpeakTextCustom = (text: string) => {
    playSound('click');
    speakText(text);
  };

  // Conversation Export/Download formats
  const handleExportConversation = (format: 'markdown' | 'json') => {
    playSound('click');
    if (!activeSession || activeSession.messages.length === 0) {
      alert('No messages to export.');
      return;
    }

    let fileContent = '';
    let mimeType = 'text/plain';
    let fileExtension = 'txt';

    if (format === 'markdown') {
      const p = PERSONALITIES[settings.personality];
      fileContent = `# Conversation Log with ${p.name} (${p.tagline})\n\n`;
      activeSession.messages.forEach(msg => {
        const title = msg.role === 'user' ? 'YOU' : p.name.toUpperCase();
        fileContent += `### [${msg.timestamp}] ${title}:\n${msg.text}\n\n---\n\n`;
      });
      mimeType = 'text/markdown';
      fileExtension = 'md';
    } else {
      fileContent = JSON.stringify(activeSession, null, 2);
      mimeType = 'application/json';
      fileExtension = 'json';
    }

    const blob = new Blob([fileContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `voice_assistant_session_${activeSession.id}.${fileExtension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activePersonaDetail = PERSONALITIES[settings.personality];

  // Theme support visual attributes
  const getBackgroundThemeClass = () => {
    if (settings.theme === 'light') {
      return 'bg-[#fcfcff] text-[#1a1429]';
    }
    if (settings.theme === 'nebula') {
      // Dynamic cosmos space background
      return 'bg-gradient-to-tr from-[#020008] via-[#0b031b] to-[#12052c] text-white';
    }
    // Standard sleek dark mode
    return 'bg-[#0a0516] text-white';
  };

  return (
    <div id="aura-root" className={`relative flex h-screen w-full font-sans overflow-hidden transition-colors duration-500 ${getBackgroundThemeClass()}`}>
      
      {/* Decorative Aurora Orbs (Vibrant Theme Elements) */}
      {settings.theme !== 'light' && (
        <>
          <div className={`absolute top-[-10%] left-[-10%] w-[45vw] h-[45vw] rounded-full filter blur-[120px] opacity-20 bg-gradient-to-tr ${activePersonaDetail.avatarColor} transition-all duration-700 pointer-events-none`} />
          <div className="absolute bottom-[-10%] right-[-10%] w-[35vw] h-[35vw] rounded-full filter blur-[100px] opacity-15 bg-gradient-to-r from-violet-600 to-fuchsia-600 pointer-events-none" />
        </>
      )}

      {/* --- SIDEBAR --- */}
      <aside 
        id="side-nav" 
        className={`fixed inset-y-0 left-0 z-40 flex flex-col w-80 border-r transition-all duration-300 md:relative md:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${
          settings.theme === 'light' 
            ? 'bg-[#f4f3f9] border-[#e2e0ed] text-slate-800' 
            : 'bg-black/30 backdrop-blur-xl border-white/5 text-slate-200'
        }`}
      >
        {/* Sidebar Header/Hero Identity */}
        <div className="p-6 flex items-center justify-between border-b border-white/5 select-none">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-lg bg-gradient-to-tr ${activePersonaDetail.avatarColor} transition-transform duration-500 hover:rotate-12`}>
              <BrainCircuit className="w-5 h-5 text-white animate-pulse" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-white flex items-center gap-1.5 leading-none">
                {activePersonaDetail.name} <span className="text-[9px] px-1.5 py-0.5 roundedbg-white/10 text-cyan-300 border border-white/10">v3.0</span>
              </div>
              <span className="text-[10px] text-slate-400 block mt-1 tracking-wide font-medium">{activePersonaDetail.tagline}</span>
            </div>
          </div>
          <button 
            onClick={() => { playSound('click'); setIsSidebarOpen(false); }}
            className="md:hidden p-1 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Controls Panel */}
        <div className="p-4 space-y-3">
          <button 
            onClick={handleCreateNewChat}
            className="w-full py-3 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-xl font-semibold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 active:scale-98 transition-all duration-300"
          >
            <Plus className="w-4 h-4" />
            New Dialogue
          </button>
        </div>

        {/* Dynamic Personality Toggle Row */}
        <div className="px-4 mb-4">
          <div className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider font-mono">Agent Personality</div>
          <div className="grid grid-cols-4 gap-1.5 bg-black/20 p-1 rounded-xl border border-white/5">
            {(Object.keys(PERSONALITIES) as PersonalityId[]).map((pId) => {
              const active = settings.personality === pId;
              const p = PERSONALITIES[pId];
              return (
                <button
                  key={pId}
                  onClick={() => handlePersonalityChange(pId)}
                  title={p.description}
                  className={`py-2 text-[10px] font-bold rounded-lg transition-all duration-300 capitalize text-center cursor-pointer ${
                    active 
                      ? `bg-gradient-to-tr ${p.avatarColor} text-white shadow-md font-extrabold scale-102` 
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Conversations History Stack */}
        <div className="flex-1 px-3 space-y-2 overflow-y-auto no-scrollbar pb-4">
          <div className="flex items-center justify-between px-2 text-xs font-bold text-slate-400 uppercase tracking-wider font-mono mb-2">
            <span className="flex items-center gap-1"><History className="w-3.5 h-3.5" /> Recent Dialogues</span>
            {sessions.length > 0 && (
              <button 
                onClick={handleClearSessions}
                className="hover:text-red-400 text-slate-500 transition-colors"
                title="Wipe conversation logs"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          
          {sessions.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400 italic">
              No recent dialogues saved. Speak or type some words to begin!
            </div>
          ) : (
            <div className="space-y-1">
              {sessions.map((sess) => {
                const isActive = sess.id === activeSessionId;
                return (
                  <div
                    key={sess.id}
                    onClick={() => handleSelectSession(sess.id)}
                    className={`group w-full p-2.5 rounded-xl text-sm flex items-center justify-between cursor-pointer transition-all duration-200 border ${
                      isActive 
                        ? 'bg-gradient-to-r from-violet-600/20 to-indigo-600/20 text-white border-violet-500/30 font-medium' 
                        : 'bg-white/0 hover:bg-white/5 text-slate-300 border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 overflow-hidden flex-1">
                      <MessageSquare className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                      <span className="truncate pr-2">{sess.title}</span>
                    </div>
                    <button
                      onClick={(e) => handleDeleteSession(sess.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-red-400 hover:bg-black/20 transition-all"
                      title="Delete dialogue"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar Footer Controls & Settings access */}
        <div className="p-4 border-t border-white/5 bg-slate-950/20 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 uppercase font-mono tracking-wider mb-1">
            <span>Core Model</span>
            <span className="text-cyan-400 font-bold">{settings.model.split('-')[1]}</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { playSound('click'); setShowSettingsModal(true); }}
              className="flex-1 py-2 px-3 text-xs bg-white/5 hover:bg-white/10 rounded-lg flex items-center justify-center gap-1.5 transition-colors text-white font-medium cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-300" />
              Settings
            </button>
            <button
              onClick={() => { playSound('click'); setShowShortcutsModal(true); }}
              className="py-2 px-3 bg-white/5 hover:bg-white/10 rounded-lg flex items-center justify-center transition-colors text-white cursor-pointer"
              title="Keyboard Shortcuts"
            >
              <Keyboard className="w-4 h-4 text-slate-300" />
            </button>
          </div>
        </div>
      </aside>

      {/* Sidebar mobile overlay background click catcher */}
      {isSidebarOpen && (
        <div 
          onClick={() => { playSound('click'); setIsSidebarOpen(false); }} 
          className="fixed inset-0 z-30 bg-black/60 md:hidden backdrop-blur-sm"
        />
      )}

      {/* --- MAIN INTERACTIVE WORKSPACE --- */}
      <main className="flex-1 flex flex-col relative h-full overflow-hidden">
        
        {/* Dynamic header row */}
        <header className="h-16 flex items-center justify-between px-6 bg-slate-900/10 backdrop-blur-md border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3">
            {/* Sidebar trigger */}
            <button
              onClick={() => { playSound('click'); setIsSidebarOpen(!isSidebarOpen); }}
              className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <div className={`w-2.5 h-2.5 rounded-full ${isGenerating ? 'bg-cyan-400 animate-ping' : 'bg-emerald-500'}`} />
              <span className="text-xs font-semibold tracking-tight text-white select-none">
                Gemini Quantum Engine <span className="text-indigo-400 font-bold">Online</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Rapid Controls */}
            <div className="flex items-center gap-1 bg-black/20 rounded-xl p-1 border border-white/5">
              <button
                onClick={() => { playSound('click'); updateSetting('theme', 'dark'); }}
                className={`p-1.5 rounded-lg text-xs transition-all ${
                  settings.theme === 'dark' ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Dark
              </button>
              <button
                onClick={() => { playSound('click'); updateSetting('theme', 'light'); }}
                className={`p-1.5 rounded-lg text-xs transition-all ${
                  settings.theme === 'light' ? 'bg-white/10 text-[#0a0516] font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Light
              </button>
              <button
                onClick={() => { playSound('click'); updateSetting('theme', 'nebula'); }}
                className={`p-1.5 rounded-lg text-xs transition-all ${
                  settings.theme === 'nebula' ? 'bg-white/10 text-pink-400 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Nebula
              </button>
            </div>

            {/* Quick manual Mute toggle */}
            <button
              onClick={() => { playSound('click'); updateSetting('isMuted', !settings.isMuted); }}
              className={`p-2 rounded-xl border transition-all duration-300 cursor-pointer ${
                settings.isMuted 
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-400 hover:bg-rose-500/25' 
                  : 'bg-white/5 border-white/10 text-indigo-400 hover:bg-white/10 hover:text-indigo-300'
              }`}
              title={settings.isMuted ? 'Voice output muted' : 'Voice output unmuted'}
            >
              {settings.isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* --- CHAT DIALOGUE SCROLL SURFACE --- */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6 no-scrollbar pb-32">
          
          {/* Missing API Key Warning banner instructions */}
          {!process.env.GEMINI_API_KEY && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 flex gap-3 text-amber-200 text-sm max-w-2xl mx-auto backdrop-blur-md animate-pulse">
              <Info className="w-5 h-5 flex-shrink-0 text-amber-400 mt-0.5" />
              <div>
                <p className="font-bold">Missing Gemini API Key</p>
                <p className="text-xs text-amber-300/80 mt-1">
                  API Key is missing from your environment. Please click on <strong>Settings &gt; Secrets</strong> panel in the upper-right corner of the Google AI Studio UI and populate the <code>GEMINI_API_KEY</code> field to activate live conversations.
                </p>
              </div>
            </div>
          )}

          {/* Greeting screen / suggestion prompts if current thread is dry */}
          {currentMessages.length === 0 ? (
            <div className="max-w-2xl mx-auto flex flex-col items-center justify-center text-center py-10 mt-10 space-y-6 select-none">
              <div className={`w-16 h-16 rounded-3xl bg-gradient-to-tr ${activePersonaDetail.avatarColor} flex items-center justify-center shadow-xl animate-bounce`}>
                <Sparkles className="w-8 h-8 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-black tracking-tight text-white capitalize">
                  Speak to {activePersonaDetail.name}
                </h2>
                <p className="text-slate-400 text-sm mt-2 max-w-md leading-relaxed">
                  How can I help you think, create, or relax today? Click on the floating microphone or select an option below:
                </p>
              </div>

              {/* Instant suggested query clickers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full mt-4">
                {[
                  { title: 'Explain the Dev Event Loop', desc: 'Use a creative coffee shop analogy', icon: '☕' },
                  { title: 'Tell me a crazy Space fact', desc: 'Surprise me with mindblown stats', icon: '🌌' },
                  { title: 'Guide me into deep focus', desc: 'Mindfulness tips to clear stress', icon: '🧘' },
                  { title: 'Write clean recursive script', desc: 'Quick algorithm builder setup', icon: '💻' },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleUserSubmit(item.title + ' ' + item.desc)}
                    className="p-4 bg-white/5 border border-white/10 hover:border-violet-500/40 hover:bg-white/10 rounded-2xl text-left cursor-pointer transition-all duration-300 hover:translate-y-[-2px] group"
                  >
                    <div className="text-base mb-1">{item.icon}</div>
                    <div className="text-sm font-bold text-white group-hover:text-violet-300">{item.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{item.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 max-w-3xl mx-auto">
              
              {/* Render dynamic chat history bubbles */}
              {currentMessages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                return (
                  <div 
                    key={msg.id || idx} 
                    className={`flex gap-4 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {/* Assistant Profile Avatar Bubble */}
                    {!isUser && (
                      <div className={`w-9 h-9 rounded-xl bg-gradient-to-tr ${activePersonaDetail.avatarColor} flex-shrink-0 flex items-center justify-center shadow-md select-none`}>
                        <Sparkles className="w-5 h-5 text-white" />
                      </div>
                    )}

                    <div className="flex flex-col gap-1 max-w-[85%]">
                      {/* Message Box */}
                      <div 
                        className={`px-5 py-3.5 rounded-2xl shadow-lg leading-relaxed ${
                          isUser
                            ? 'bg-gradient-to-tr from-violet-600 to-indigo-600 text-white rounded-tr-none'
                            : settings.theme === 'light'
                              ? 'bg-[#eae8f5] border border-slate-300/40 text-[#251b3d] rounded-tl-none'
                              : 'bg-white/10 border border-white/15 backdrop-blur-sm rounded-tl-none'
                        }`}
                      >
                        {/* Custom parser to correctly handle markdown layout */}
                        <MarkdownParser content={msg.text} />

                        {/* Interactive operations tools row (Only for AI replies) */}
                        {!isUser && msg.text && !msg.text.startsWith('⚠️') && (
                          <div className="mt-3.5 pt-2 flex items-center gap-3 border-t border-white/5">
                            <button
                              onClick={() => handleCopyMessage(msg.id, msg.text)}
                              className="text-[10px] text-slate-400 flex items-center gap-1 hover:text-white transition-colors"
                              title="Copy raw text response"
                            >
                              {copiedMessageId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-400" />
                                  Copied!
                                </>
                              ) : (
                                <>
                                  <Clipboard className="w-3 h-3" />
                                  Copy Text
                                </>
                              )}
                            </button>
                            <button
                              onClick={() => handleSpeakTextCustom(msg.text)}
                              className="text-[10px] text-slate-400 flex items-center gap-1 hover:text-white transition-colors"
                              title="Speak response aloud"
                            >
                              <Volume2 className="w-3 h-3" />
                              Speak Response
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Msg Timestamp */}
                      <span className={`text-[9px] text-slate-500 font-mono ${isUser ? 'text-right' : 'text-left'}`}>
                        {msg.timestamp}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* AI Thinking loader state animation */}
              {isGenerating && (
                <div className="flex gap-4 items-center pl-1 select-none">
                  <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0">
                    <div className="flex gap-1">
                      <div className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce duration-300" />
                      <div className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce duration-300 [animation-delay:0.1s]" />
                      <div className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce duration-300 [animation-delay:0.2s]" />
                    </div>
                  </div>
                  <span className="text-xs text-indigo-300 italic font-medium">Synthesizing intelligence...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* --- BOTTOM OPERATIONS AREA (WAVEFORM & DIRECT VOICE DRIVER) --- */}
        <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6 bg-gradient-to-t from-[#0a0516] via-[#0a0516]/95 to-transparent pointer-events-none">
          <div className="max-w-2xl mx-auto flex flex-col gap-3 pointer-events-auto">
            
            {/* Ambient Waveform Visualization pane */}
            <Waveform 
              status={status} 
              theme={settings.theme} 
              personalityColor={activePersonaDetail.avatarColor}
            />

            {/* Input elements bar */}
            <div className="relative flex items-center gap-3 bg-white/10 backdrop-blur-2xl border border-white/15 p-2 rounded-2xl shadow-2xl">
              
              {/* Optional Stop speaking controller */}
              {status === 'speaking' && (
                <button
                  onClick={() => { playSound('click'); stopSpeaking(); }}
                  className="p-2.5 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/25 flex items-center gap-1 cursor-pointer animate-pulse"
                  title="Stop assistant vocal speech synthesis"
                >
                  <VolumeX className="w-4 h-4" />
                  <span className="text-[10px] uppercase font-bold tracking-wider font-mono">Stop Speak</span>
                </button>
              )}

              {/* Text Area */}
              <input 
                type="text" 
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleUserSubmit();
                  }
                }}
                disabled={isGenerating}
                placeholder={`Tell ${activePersonaDetail.name} something or speak...`}
                className="flex-1 bg-transparent border-none outline-none text-sm placeholder-slate-400 text-white pl-3"
              />
              
              <div className="flex items-center gap-2">
                
                {/* Copious dialogue download format dropdowns helper */}
                {activeSession && activeSession.messages.length > 0 && (
                  <button
                    onClick={() => handleExportConversation('markdown')}
                    className="p-2.5 bg-white/5 hover:bg-white/10 rounded-xl transition-colors text-slate-300 hover:text-white border border-white/5"
                    title="Export conversation logs to Markdown"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                )}

                {/* --- CHROME MIC BUTTON --- */}
                <button 
                  onClick={() => {
                    playSound('click');
                    if (status === 'listening' || recognitionActive) {
                      stopListening();
                    } else {
                      startListening();
                    }
                  }}
                  className={`w-12 h-12 flex items-center justify-center rounded-xl shadow-lg active:scale-95 transition-all duration-300 border cursor-pointer ${
                    status === 'listening' || recognitionActive
                      ? 'bg-gradient-to-tr from-rose-600 via-pink-500 to-amber-500 hover:rotate-6 text-white border-white/20 animate-pulse'
                      : 'bg-gradient-to-tr from-pink-500 via-purple-500 to-indigo-500 text-white border-white/10'
                  }`}
                  title={status === 'listening' ? 'Mute/Stop Listening' : 'Speak Naturally via Voice'}
                >
                  {status === 'listening' ? <MicOff className="w-5 h-5 animate-bounce" /> : <Mic className="w-5 h-5" />}
                </button>

                {/* Send text button */}
                <button 
                  onClick={() => handleUserSubmit()}
                  disabled={isGenerating || !inputText.trim()}
                  className="p-3 bg-white/15 hover:bg-white/25 disabled:bg-white/5 disabled:text-slate-500 text-white rounded-xl transition-colors cursor-pointer"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* --- SETTINGS MODAL DIALOG --- */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
          <div className="bg-[#120b24] border border-white/10 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-indigo-400" />
                <h3 className="text-lg font-bold text-white">System Settings</h3>
              </div>
              <button 
                onClick={() => { playSound('click'); setShowSettingsModal(false); }}
                className="p-1 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body scrollable */}
            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto no-scrollbar">
              
              {/* Intelligent Speech Engine settings */}
              <div className="space-y-4">
                <div className="text-sm font-bold text-slate-300 font-mono uppercase tracking-wider">Voice Vocal Sound Synthesis</div>
                
                {/* Voice selecting dropdown */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-400">Select Speaking Persona Voice</label>
                  <select
                    value={settings.voiceUri}
                    onChange={(e) => updateSetting('voiceUri', e.target.value)}
                    className="w-full bg-black/30 border border-white/10 px-3 py-2 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    {voices.map((voice) => (
                      <option key={voice.voiceURI} value={voice.voiceURI} className="bg-[#120b24]">
                        {voice.name} ({voice.lang})
                      </option>
                    ))}
                    {voices.length === 0 && (
                      <option value="">Browser Default Voice</option>
                    )}
                  </select>
                </div>

                {/* Speed rate tuning */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-400">
                    <span>Audio Speed Rate</span>
                    <span className="text-cyan-400 font-mono">{settings.speechRate}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.6"
                    max="1.8"
                    step="0.1"
                    value={settings.speechRate}
                    onChange={(e) => updateSetting('speechRate', parseFloat(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                  <span className="text-[10px] text-slate-500 block">Configure how fast the assistant reads answers back.</span>
                </div>

                {/* Pitch tuning */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-400">
                    <span>Audio Pitch Tone</span>
                    <span className="text-cyan-400 font-mono">{settings.speechPitch}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="1.5"
                    step="0.1"
                    value={settings.speechPitch}
                    onChange={(e) => updateSetting('speechPitch', parseFloat(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>

                {/* Sound FX toggler */}
                <div className="flex items-center justify-between py-2 border-t border-b border-white/5">
                  <div>
                    <div className="text-xs font-semibold text-slate-300">Synthetic UI sound feedback dynamics</div>
                    <span className="text-[9px] text-slate-500">Chirp/beep responses on click events.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.soundEffects}
                    onChange={(e) => { playSound('click'); updateSetting('soundEffects', e.target.checked); }}
                    className="w-4 h-4 accent-indigo-500 cursor-pointer"
                  />
                </div>

                {/* Auto read responses check */}
                <div className="flex items-center justify-between py-2 border-b border-white/5">
                  <div>
                    <div className="text-xs font-semibold text-slate-300">Auto Speak Responses</div>
                    <span className="text-[9px] text-slate-500">Always vocalize replies instantly on generation.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoSpeak}
                    onChange={(e) => { playSound('click'); updateSetting('autoSpeak', e.target.checked); }}
                    className="w-4 h-4 accent-indigo-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Gemini Models Selector */}
              <div className="space-y-3">
                <div className="text-sm font-bold text-slate-300 font-mono uppercase tracking-wider">AI Engines Selection</div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-400">Change endpoint model</label>
                  <select
                    value={settings.model}
                    onChange={(e) => updateSetting('model', e.target.value)}
                    className="w-full bg-black/30 border border-white/10 px-3 py-2 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    <option value="gemini-3-flash-preview" className="bg-[#120b24]">Gemini 3 Flash (Fastest / Recommended)</option>
                    <option value="gemini-3.1-pro-preview" className="bg-[#120b24]">Gemini 3.1 Pro (Ultimate reasoning)</option>
                    <option value="gemini-3.1-flash-lite" className="bg-[#120b24]">Gemini 3.1 Flash Lite</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-black/30 border-t border-white/5 flex justify-end gap-3">
              <button
                onClick={() => { playSound('click'); setShowSettingsModal(false); }}
                className="px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-xs font-bold rounded-xl hover:from-violet-500 hover:to-indigo-500 transition-colors cursor-pointer"
              >
                Apply Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- SHORTCUTS MODAL --- */}
      {showShortcutsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
          <div className="bg-[#120b24] border border-white/10 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in face-in zoom-in-95 duration-200">
            <div className="px-6 py-5 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard className="w-5 h-5 text-indigo-400" />
                <h3 className="text-lg font-bold text-white">Keyboard Shortcuts</h3>
              </div>
              <button 
                onClick={() => { playSound('click'); setShowShortcutsModal(false); }}
                className="p-1 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="text-xs text-slate-400 leading-relaxed mb-2">
                Use these hotkeys anywhere in the application to communicate seamlessly with your voice helper:
              </div>

              <div className="space-y-2.5">
                {[
                  { keys: ['Ctrl', 'Space'], desc: 'Toggle vocal listening microphone (Start/Stop)' },
                  { keys: ['Ctrl', 'Shift', 'M'], desc: 'Toggle global audio sound output (Mute/Unmute)' },
                  { keys: ['Esc'], desc: 'Instantly cease all active assistant speech outputs' },
                  { keys: ['Enter'], desc: 'Send typed text query in search bar' },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between py-2 border-b border-white/5 text-xs">
                    <span className="text-slate-300 font-medium">{item.desc}</span>
                    <div className="flex gap-1">
                      {item.keys.map((k, kIdx) => (
                        <kbd key={kIdx} className="px-1.5 py-0.5 rounded bg-white/10 border border-white/20 text-white font-mono font-bold text-[10px]">
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 bg-black/30 border-t border-white/5 flex justify-end">
              <button
                onClick={() => { playSound('click'); setShowShortcutsModal(false); }}
                className="px-4 py-2 bg-white/5 border border-white/10 hover:bg-white/10 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Close Helper
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
