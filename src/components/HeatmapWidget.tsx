
import React from 'react';

interface HeatmapProps {
    history?: Record<string, number>; // "YYYY-MM-DD": count
}

export const HeatmapWidget: React.FC<HeatmapProps> = ({ history = {} }) => {
    // Generate last 365 days (52 weeks)
    const today = new Date();
    const weeks: { date: string; count: number }[][] = [];

    // Start from 52 weeks ago (approx)
    // Align to Sunday of 52 weeks ago
    const endDate = new Date(today);
    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - (16 * 7)); // Show last ~16 weeks (4 months)

    // Adjust start date to Sunday
    const startDay = startDate.getDay();
    startDate.setDate(startDate.getDate() - startDay);

    let currentDate = new Date(startDate);

    for (let w = 0; w < 17; w++) {
        const week: { date: string; count: number }[] = [];
        for (let d = 0; d < 7; d++) {
            const dateStr = currentDate.toISOString().split('T')[0];
            const count = history[dateStr] || 0;
            week.push({ date: dateStr, count });
            currentDate.setDate(currentDate.getDate() + 1);

            if (currentDate > endDate && d === endDate.getDay()) break; // Stop exactly at today
        }
        weeks.push(week);
        if (currentDate > endDate) break;
    }

    const getColor = (count: number) => {
        if (count === 0) return 'bg-gray-200 dark:bg-gray-700';
        if (count < 5) return 'bg-green-300 dark:bg-green-900/60';
        if (count < 10) return 'bg-green-400 dark:bg-green-700/80';
        if (count < 20) return 'bg-green-500 dark:bg-green-600';
        return 'bg-green-600 dark:bg-green-500';
    };

    return (
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-x-auto">
            <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">Activité de Révision</h3>
            <div className="flex gap-1 min-w-max">
                {weeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-1">
                        {week.map((day) => (
                            <div
                                key={day.date}
                                className={`w-3 h-3 rounded-sm ${getColor(day.count)} transition-colors`}
                                title={`${day.date}: ${day.count} cartes`}
                            />
                        ))}
                    </div>
                ))}
            </div>
            <div className="flex items-center gap-2 mt-2 text-xs text-gray-400">
                <span>Moins</span>
                <div className="w-3 h-3 bg-gray-200 dark:bg-gray-700 rounded-sm"></div>
                <div className="w-3 h-3 bg-green-300 dark:bg-green-900/60 rounded-sm"></div>
                <div className="w-3 h-3 bg-green-600 dark:bg-green-500 rounded-sm"></div>
                <span>Plus</span>
            </div>
        </div>
    );
};
