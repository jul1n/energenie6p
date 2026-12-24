import React from 'react';
import { X, Camera, Trophy, Flame, BookOpen, Star } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { HeatmapWidget } from './HeatmapWidget';

interface ProfileModalProps {
    onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ onClose }) => {
    const { user } = useAuthStore();
    const stats = user?.stats || { totalReviews: 0, currentStreak: 0, score: 0, lastStudyDate: '', xp: 0, level: 1 };

    const handleUpdateAvatar = () => {
        const url = prompt("Entrez l'URL de votre nouvelle image de profil :", user?.avatar);
        if (url) {
            useAuthStore.setState(s => s.user ? ({ user: { ...s.user, avatar: url, avatarEdited: true } }) : {});
        }
    };

    const badges = [
        {
            id: 'first_step',
            name: 'Premier Pas',
            desc: 'Avoir révisé au moins une carte',
            icon: 'assets/badge_first_step.png',
            unlocked: stats.totalReviews > 0
        },
        {
            id: 'on_fire',
            name: 'En Feu',
            desc: 'Série de 7 jours consécutifs',
            icon: 'assets/badge_on_fire.png',
            unlocked: stats.currentStreak >= 7
        },
        {
            id: 'scholar',
            name: 'Érudit',
            desc: 'Avoir révisé 50 cartes',
            icon: 'assets/badge_scholar.png',
            unlocked: stats.totalReviews >= 50
        }
    ];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in p-4" onClick={onClose}>
            <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>

                {/* Header / Cover */}
                <div className="h-32 bg-gradient-to-r from-purple-500 to-indigo-600 relative">
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 p-2 bg-black/20 text-white rounded-full hover:bg-black/40 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Profile Info */}
                <div className="px-6 pb-6 mt-1 flex flex-col items-center overflow-y-auto">
                    {/* Avatar */}
                    <div className="relative group mb-4 -mt-16">
                        <img
                            src={user?.avatar}
                            alt="Avatar"
                            className="w-24 h-24 rounded-full border-4 border-white dark:border-gray-800 shadow-md object-cover bg-gray-200"
                        />
                        <button
                            onClick={handleUpdateAvatar}
                            className="absolute bottom-0 right-0 p-2 bg-primary text-white rounded-full shadow-lg hover:scale-110 transition-transform"
                            title="Changer la photo"
                        >
                            <Camera size={16} />
                        </button>
                    </div>

                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{user?.username}</h2>
                    <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">{user?.email}</p>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-3 gap-3 w-full mb-8">
                        <div className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-xl text-center">
                            <BookOpen className="w-5 h-5 mx-auto text-blue-500 mb-1" />
                            <div className="font-bold text-gray-800 dark:text-white">{stats.totalReviews}</div>
                            <div className="text-[10px] text-gray-500 dark:text-gray-400 uppercase font-bold">Révisions</div>
                        </div>
                        <div className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-xl text-center">
                            <Flame className={`w-5 h-5 mx-auto mb-1 ${stats.currentStreak >= 3 ? 'text-orange-500' : 'text-gray-400'}`} />
                            <div className="font-bold text-gray-800 dark:text-white">{stats.currentStreak} J</div>
                            <div className="text-[10px] text-gray-500 dark:text-gray-400 uppercase font-bold">Série</div>
                        </div>
                        <div className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-xl text-center">
                            <Star className="w-5 h-5 mx-auto text-yellow-500 mb-1" />
                            <div className="font-bold text-gray-800 dark:text-white">{stats.score}</div>
                            <div className="text-[10px] text-gray-500 dark:text-gray-400 uppercase font-bold">Points</div>
                        </div>
                    </div>

                    {/* XP Progress Section */}
                    <div className="w-full mb-8">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-sm font-bold text-gray-700 dark:text-gray-300">Niveau {stats.level || 1}</span>
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                                {stats.xp || 0} XP
                            </span>
                        </div>
                        <div className="w-full h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                            {(() => {
                                const level = stats.level || 1;
                                const currentXp = stats.xp || 0;
                                const prevLevelSeq = 5 * (level - 1);
                                const nextLevelSeq = 5 * level;
                                const prevLevelXp = prevLevelSeq * prevLevelSeq;
                                const nextLevelXp = nextLevelSeq * nextLevelSeq;
                                const progress = Math.min(100, Math.max(0, ((currentXp - prevLevelXp) / (nextLevelXp - prevLevelXp)) * 100));

                                return (
                                    <div
                                        className="h-full bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full transition-all duration-500"
                                        style={{ width: `${progress}%` }}
                                    />
                                );
                            })()}
                        </div>
                        <div className="text-right mt-1">
                            <span className="text-[10px] text-gray-400">Prochain niveau dans {Math.ceil((5 * (stats.level || 1)) ** 2 - (stats.xp || 0))} XP</span>
                        </div>
                    </div>

                    {/* Badges Section */}
                    <div className="w-full">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                            <Trophy className="text-yellow-500" size={20} />
                            Badges
                        </h3>
                        <div className="space-y-3">
                            {badges.map(badge => (
                                <div
                                    key={badge.id}
                                    className={`flex items-center gap-4 p-3 rounded-xl border transition-all ${badge.unlocked
                                        ? 'bg-gradient-to-br from-yellow-50 to-orange-50 dark:from-gray-700 dark:to-gray-700 border-yellow-200 dark:border-gray-600'
                                        : 'bg-gray-50 dark:bg-gray-800 border-gray-100 dark:border-gray-700 opacity-60 grayscale'
                                        }`}
                                >
                                    <div className="w-12 h-12 flex-shrink-0 bg-white dark:bg-gray-600 rounded-full flex items-center justify-center p-1 shadow-sm">
                                        <img src={badge.icon} alt={badge.name} className="w-full h-full object-contain" />
                                    </div>
                                    <div>
                                        <div className="font-bold text-gray-800 dark:text-white flex items-center gap-2">
                                            {badge.name}
                                            {badge.unlocked && <span className="text-xs bg-yellow-400 text-yellow-900 px-1.5 py-0.5 rounded-full">Obtenu</span>}
                                        </div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{badge.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Activity Heatmap */}
                    <div className="w-full mt-6 mb-4">
                        <HeatmapWidget history={user?.stats?.history} />
                    </div>
                </div>
            </div>
        </div>
    );
};
