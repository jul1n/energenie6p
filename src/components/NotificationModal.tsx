import { Bell, X } from 'lucide-react';

interface NotificationModalProps {
    onClose: () => void;
}

export function NotificationModal({ onClose }: NotificationModalProps) {
    // Mock notifications for now
    const notifications = [
        { id: 1, title: 'Bienvenue !', message: 'Bienvenue sur EnerGénie6P v2.0', date: 'Aujourd\'hui', read: true },
        { id: 2, title: 'Sauvegarde Cloud', message: 'La synchro automatique est active.', date: 'Il y a 2 min', read: false },
    ];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in p-4" onClick={onClose}>
            <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col max-h-[80vh]" onClick={e => e.stopPropagation()}>

                {/* Header */}
                <div className="px-6 py-4 bg-gray-50 dark:bg-gray-700/50 flex justify-between items-center border-b border-gray-100 dark:border-gray-700">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <Bell className="text-purple-500" size={24} />
                        Notifications
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-1 text-gray-400 hover:text-gray-800 dark:hover:text-white transition-colors"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Content */}
                <div className="p-4 overflow-y-auto space-y-3">
                    {notifications.length > 0 ? (
                        notifications.map(notif => (
                            <div key={notif.id} className={`p-4 rounded-2xl border ${notif.read ? 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700' : 'bg-purple-50 dark:bg-purple-900/10 border-purple-100 dark:border-purple-900'}`}>
                                <div className="flex justify-between items-start mb-1">
                                    <h3 className={`font-bold text-sm ${notif.read ? 'text-gray-700 dark:text-gray-300' : 'text-purple-700 dark:text-purple-300'}`}>
                                        {notif.title}
                                    </h3>
                                    <span className="text-xs text-gray-400">{notif.date}</span>
                                </div>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {notif.message}
                                </p>
                            </div>
                        ))
                    ) : (
                        <div className="flex flex-col items-center justify-center py-10 text-gray-400 text-center">
                            <Bell size={48} className="mb-4 opacity-20" />
                            <p>Aucune notification</p>
                        </div>
                    )}

                    <div className="pt-4 border-t border-gray-100 dark:border-gray-700 text-center">
                        <p className="text-xs text-gray-400">
                            Pour configurer les rappels, allez dans <span className="font-bold">Paramètres ⚙️</span>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
