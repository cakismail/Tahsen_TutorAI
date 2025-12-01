import React from 'react';
import { LearningMode, ConnectionState } from '../types';
import { GraduationCap, School, Activity } from 'lucide-react';

interface ModeSelectorProps {
  currentMode: LearningMode;
  onModeChange: (mode: LearningMode) => void;
  connectionState: ConnectionState;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({ currentMode, onModeChange, connectionState }) => {
  const isLocked = connectionState === ConnectionState.CONNECTED || connectionState === ConnectionState.CONNECTING;

  const modes = [
    {
      id: LearningMode.BEGINNER,
      icon: GraduationCap,
      label: 'Pemula',
      tooltip: 'Belajar kosakata dasar, perkenalan, dan frasa sehari-hari dengan santai.'
    },
    {
      id: LearningMode.ROLEPLAY,
      icon: School,
      label: 'Role-play',
      tooltip: 'Simulasi percakapan di situasi nyata seperti di kelas atau pasar.'
    },
    {
      id: LearningMode.TEST,
      icon: Activity,
      label: 'Tes Adaptif',
      tooltip: 'Uji kemampuanmu! Tingkat kesulitan menyesuaikan jawabanmu.'
    },
  ];

  return (
    <div className="flex gap-2 w-full mb-6">
      {modes.map((m) => {
        const Icon = m.icon;
        const isSelected = currentMode === m.id;
        return (
          <div key={m.id} className="relative flex-1 group">
            <button
              onClick={() => onModeChange(m.id)}
              disabled={isLocked}
              className={`
                w-full flex flex-col items-center p-2.5 rounded-xl transition-all duration-200 border-2
                ${isSelected
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-md transform scale-[1.02]'
                  : 'bg-white border-slate-100 text-slate-400 hover:border-emerald-200 hover:bg-slate-50'}
                ${isLocked ? 'opacity-50 cursor-not-allowed grayscale' : 'cursor-pointer active:scale-95'}
              `}
            >
              <Icon className={`w-5 h-5 mb-1.5 ${isSelected ? 'text-emerald-600' : 'text-slate-400'}`} />
              <span className={`text-[10px] font-bold uppercase tracking-wide ${isSelected ? 'text-emerald-800' : 'text-slate-500'}`}>{m.label}</span>
            </button>
            
            {/* Tooltip */}
            <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-32 bg-slate-800 text-white text-[10px] p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-30 shadow-xl text-center leading-tight hidden sm:block">
              {m.tooltip}
              <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
            </div>
          </div>
        );
      })}
    </div>
  );
};