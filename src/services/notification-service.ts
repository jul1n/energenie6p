
export const NotificationService = {
    async requestPermission(): Promise<NotificationPermission> {
        if (!('Notification' in window)) {
            console.error('This browser does not support desktop notification');
            return 'denied';
        }
        const permission = await Notification.requestPermission();
        return permission;
    },

    sendLocalNotification(title: string, options?: NotificationOptions) {
        if (Notification.permission === 'granted') {
            new Notification(title, options);
        } else {
            console.warn('Notification permission not granted');
        }
    },

    // Simulate scheduling a notification (In a real PWA this would use the Notification Trigger API or Push API)
    scheduleReminder(seconds: number) {
        setTimeout(() => {
            this.sendLocalNotification("C'est l'heure de réviser !", {
                body: "Vous avez des cartes à revoir.",
                icon: `${import.meta.env.BASE_URL}pwa-192x192.png`,
                badge: `${import.meta.env.BASE_URL}pwa-192x192.png`
            });
        }, seconds * 1000);
    }
};
