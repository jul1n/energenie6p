import React from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { X } from 'lucide-react';

interface LevelLadderModalProps {
    onClose: () => void;
}

export const LevelLadderModal: React.FC<LevelLadderModalProps> = ({ onClose }) => {
    const { user } = useAuthStore();
    const currentLevel = user?.stats?.level || 1;
    const currentXp = user?.stats?.xp || 0;

    // Calculate XP needed for next level: Level^2 * 100
    const nextLevelXp = Math.pow(currentLevel + 1, 2) * 100;
    const prevLevelXp = Math.pow(currentLevel, 2) * 100;
    const progress = Math.min(100, Math.max(0, ((currentXp - prevLevelXp) / (nextLevelXp - prevLevelXp)) * 100));

    // Generate a range of levels to show (e.g., current - 2 to current + 3)
    const levelsToShow = [];
    for (let i = Math.max(1, currentLevel - 2); i <= currentLevel + 3; i++) {
        levelsToShow.push(i);
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" onClick={onClose}>
            <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden relative" onClick={e => e.stopPropagation()}>

                {/* Header */}
                <div className="bg-gradient-to-r from-yellow-400 to-orange-500 p-6 text-white text-center relative">
                    <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors">
                        <X size={20} />
                    </button>
                    <h2 className="text-3xl font-black mb-1">Niveau {currentLevel}</h2>
                    <p className="opacity-90 font-medium">{currentXp} XP Total</p>
                </div>

                {/* Content */}
                <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">

                    {/* Progress Bar */}
                    <div className="mb-6">
                        <div className="flex justify-between text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">
                            <span>Niveau {currentLevel}</span>
                            <span>{Math.floor(nextLevelXp - currentXp)} XP restants</span>
                            <span>Niveau {currentLevel + 1}</span>
                        </div>
                        <div className="h-4 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-yellow-400 to-orange-500 transition-all duration-1000 ease-out" style={{ width: `${progress}%` }} />
                        </div>
                    </div>

                    {/* Ladder */}
                    <div className="space-y-3 relative">
                        {/* Connecting Line */}
                        <div className="absolute left-6 top-4 bottom-4 w-1 bg-gray-100 dark:bg-gray-700 rounded-full" />

                        {levelsToShow.map(lvl => {
                            const isCurrent = lvl === currentLevel;
                            const isPast = lvl < currentLevel;
                            const xpReq = Math.pow(lvl, 2) * 100;

                            return (
                                <div key={lvl} className={`relative flex items-center gap-4 p-3 rounded-xl border-2 transition-all ${isCurrent
                                        ? 'bg-yellow-50 border-yellow-400 dark:bg-yellow-900/20 dark:border-yellow-600 scale-105 shadow-md z-10'
                                        : isPast
                                            ? 'bg-gray-50 border-gray-100 dark:bg-gray-800/50 dark:border-gray-700 opacity-70'
                                            : 'bg-white border-dashed border-gray-200 dark:bg-gray-800 dark:border-gray-700 opacity-60'
                                    }`}>

                                    {/* Circle Indicator */}
                                    <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-lg z-10 shadow-sm shrink-0 ${isCurrent ? 'bg-gradient-to-br from-yellow-400 to-orange-500 text-white' :
                                            isPast ? 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400' :
                                                'bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-600 text-gray-300'
                                        }`}>
                                        {lvl}
                                    </div>

                                    {/* Text */}
                                    <div className="flex-1">
                                        <h3 className={`font-bold ${isCurrent ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>
                                            {isCurrent ? "Niveau Actuel" : isPast ? "Terminé" : "À débloquer"}
                                        </h3>
                                        <p className="text-xs text-gray-400">
                                            Requis: {xpReq} XP
                                        </p>
                                    </div>

                                    {isPast && <div className="text-green-500 font-bold">✓</div>}
                                    {!isPast && !isCurrent && <div className="text-gray-300 text-xl">🔒</div>}
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="p-4 bg-gray-50 dark:bg-gray-900/50 text-center text-xs text-gray-400">
                    Continuez d'apprendre pour grimper ! 🚀
                </div>
            </div>
        </div>
    );
};
