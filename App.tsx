import React, { useRef, useEffect } from 'react';
import { LearningMode, ConnectionState } from './types';
import { useGeminiLive } from './hooks/useGeminiLive';
import { Visualizer } from './components/Visualizer';
import { Mic, MicOff, Power, Loader2, Star, MessageCircle, CheckCircle } from 'lucide-react';

function App() {
  const { connect, disconnect, connectionState, messages, volume } = useGeminiLive({ mode: LearningMode.BEGINNER });
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleToggleConnection = () => {
    if (connectionState === ConnectionState.CONNECTED || connectionState === ConnectionState.CONNECTING) {
      disconnect();
    } else {
      connect();
    }
  };

  const isConnected = connectionState === ConnectionState.CONNECTED;
  const isConnecting = connectionState === ConnectionState.CONNECTING;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center relative overflow-hidden">
      
      {/* Decorative Background Elements */}
      <div className="absolute top-0 left-0 w-full h-64 bg-gradient-to-b from-indigo-600 to-indigo-500 rounded-b-[3rem] shadow-lg z-0"></div>
      <div className="absolute top-12 right-8 opacity-10 text-white">
         <svg width="120" height="120" viewBox="0 0 100 100" fill="currentColor">
            <path d="M50 0 L100 50 L50 100 L0 50 Z" />
         </svg>
      </div>

      {/* Header */}
      <header className="z-10 pt-8 pb-4 text-center text-white w-full max-w-md px-4">
        <h1 className="font-arabic text-4xl mb-1">تحسين</h1>
        <h2 className="text-xl font-bold tracking-wide opacity-90">TAHSEEN</h2>
        <p className="text-indigo-100 text-sm mt-1">Teman Belajar Bahasa Arab AI</p>
      </header>

      {/* Main Card */}
      <main className="z-10 flex-1 w-full max-w-md bg-white rounded-t-3xl shadow-xl flex flex-col items-center overflow-hidden border-x border-t border-slate-100">
        
        {/* Controls Section */}
        <div className="w-full p-6 flex flex-col items-center bg-white z-20 shadow-sm">
          
          {/* Visualizer Area */}
          <div className="relative w-full h-24 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-center overflow-hidden mb-6">
            {isConnected ? (
               <Visualizer volume={volume} isActive={true} />
            ) : (
              <div className="text-slate-300 text-sm font-medium flex items-center gap-2">
                <MicOff className="w-4 h-4" />
                <span>Tutor Siap. Tekan Mulai.</span>
              </div>
            )}
          </div>

          {/* Main Action Button */}
          <button
            onClick={handleToggleConnection}
            className={`
              group relative flex items-center justify-center w-20 h-20 rounded-full shadow-lg transition-all duration-300
              ${isConnected 
                ? 'bg-red-500 hover:bg-red-600 text-white ring-4 ring-red-100' 
                : isConnecting
                  ? 'bg-slate-200 text-slate-500 cursor-wait'
                  : 'bg-indigo-500 hover:bg-indigo-600 text-white ring-4 ring-indigo-100 hover:scale-105'}
            `}
          >
            {isConnecting ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : isConnected ? (
              <Power className="w-8 h-8" />
            ) : (
              <Mic className="w-8 h-8" />
            )}
          </button>
          
          <p className="text-xs text-slate-400 mt-4 font-medium">
            {isConnected ? 'Sedang Mendengarkan...' : isConnecting ? 'Menghubungkan...' : 'Tekan Mic untuk Mulai'}
          </p>
        </div>

        {/* Transcript / Chat Area */}
        <div className="flex-1 w-full bg-slate-50 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && !isConnected && (
             <div className="flex flex-col items-center justify-center h-32 text-slate-400 mt-2 text-center px-8">
                <p className="text-sm">Tekan tombol mikrofon untuk memulai latihan.</p>
                <p className="text-xs mt-2 opacity-70">Gunakan headphone untuk pengalaman terbaik.</p>
             </div>
          )}

          {messages.map((msg) => (
            <div 
              key={msg.id} 
              className={`flex w-full flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              {/* Message Bubble */}
              <div 
                className={`
                  max-w-[85%] p-3.5 rounded-2xl text-sm shadow-sm relative
                  ${msg.role === 'user' 
                    ? 'bg-indigo-500 text-white rounded-br-none' 
                    : 'bg-white text-slate-700 rounded-bl-none border border-slate-100'}
                `}
              >
                <p className={/[\u0600-\u06FF]/.test(msg.text) ? 'font-arabic text-lg leading-loose text-right' : ''}>
                  {msg.text}
                </p>
                {!msg.isFinal && (
                   <span className="inline-block w-1.5 h-1.5 bg-current rounded-full animate-pulse ml-1"/>
                )}
              </div>

              {/* Evaluation Card */}
              {msg.evaluation && (
                <div className="mt-2 w-[85%] bg-white rounded-xl p-3 border border-indigo-100 shadow-sm animate-fade-in-up">
                  <div className="flex items-center justify-between mb-2 border-b border-slate-50 pb-2">
                     <div className="flex items-center gap-1.5">
                        <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                        <span className="font-bold text-slate-700">{msg.evaluation.score}</span>
                     </div>
                     <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Evaluasi</span>
                  </div>
                  
                  <div className="space-y-2">
                    {/* Feedback */}
                    <div className="bg-slate-50 p-2 rounded-lg">
                       <div className="flex items-start gap-2 mb-1">
                          <MessageCircle className="w-3 h-3 text-indigo-500 mt-1" />
                          <div className="flex-1">
                            <p className="font-arabic text-right text-slate-800 text-base leading-relaxed">{msg.evaluation.feedback_ar}</p>
                            <p className="text-xs text-slate-500 mt-1 italic">{msg.evaluation.feedback_id}</p>
                          </div>
                       </div>
                    </div>

                    {/* Correction */}
                    {msg.evaluation.correction && msg.evaluation.correction !== 'No correction' && (
                      <div className="flex items-start gap-2 pl-1">
                        <CheckCircle className="w-3 h-3 text-indigo-500 mt-1" />
                         <div className="flex-1">
                            <span className="text-[10px] text-slate-400 uppercase font-bold block mb-0.5">Perbaikan</span>
                            <p className="font-arabic text-indigo-700 text-base">{msg.evaluation.correction}</p>
                         </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </main>
    </div>
  );
}

export default App;