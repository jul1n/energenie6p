import React, { useState, useRef } from 'react';
import { Download, Share2, Edit3, Trash2, MoreVertical, Languages } from 'lucide-react';
import { Deck } from '../store/useDeckStore';

interface DeckActionMenuProps {
    deck: Deck;
    onExport: (d: Deck) => void;
    onShare: (d: Deck) => void;
    onEdit: (d: Deck) => void;
    onDelete: (id: string) => void;
    onTranslate: (d: Deck) => void;
}

export const DeckActionMenu: React.FC<DeckActionMenuProps> = ({ deck, onExport, onShare, onEdit, onDelete, onTranslate }) => {
    const [isOpen, setIsOpen] = useState(false);
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);

    const handleMouseEnter = () => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        setIsOpen(true);
    };

    const handleMouseLeave = () => {
        timeoutRef.current = setTimeout(() => {
            setIsOpen(false);
        }, 500); // 500ms delay before closing
    };

    return (
        <div
            className="relative flex items-center"
            onClick={(e) => e.stopPropagation()}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
        >
            <div className={`absolute right-0 bottom-full mb-2 flex flex-col gap-1 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 p-1.5 rounded-xl shadow-xl transition-all duration-200 z-20 min-w-[140px] origin-bottom-right ${isOpen ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto' : 'opacity-0 translate-y-2 scale-95 pointer-events-none'}`}>
                <button
                    onClick={() => { setIsOpen(false); onExport(deck); }}
                    className="w-full text-left px-3 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg flex items-center gap-3 transition-colors"
                >
                    <Download size={16} />
                    <span>Exporter</span>
                </button>
                <button
                    onClick={() => { setIsOpen(false); onShare(deck); }}
                    className="w-full text-left px-3 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg flex items-center gap-3 transition-colors"
                >
                    <Share2 size={16} />
                    <span>Partager</span>
                </button>
                <button
                    onClick={() => { setIsOpen(false); onEdit(deck); }}
                    className="w-full text-left px-3 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg flex items-center gap-3 transition-colors"
                >
                    <Edit3 size={16} />
                    <span>Modifier</span>
                </button>

                <button
                    onClick={() => { setIsOpen(false); onTranslate(deck); }}
                    className="w-full text-left px-3 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-orange-50 dark:hover:bg-orange-900/20 hover:text-orange-600 dark:hover:text-orange-400 rounded-lg flex items-center gap-3 transition-colors"
                >
                    <Languages size={16} />
                    <span>Traduire</span>
                </button>

                <div className="h-px bg-gray-100 dark:bg-gray-700 my-1"></div>

                <button
                    onClick={() => { setIsOpen(false); onDelete(deck.id); }}
                    className="w-full text-left px-3 py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 rounded-lg flex items-center gap-3 transition-colors"
                >
                    <Trash2 size={16} />
                    <span>Supprimer</span>
                </button>
            </div>

            {/* Invisble bridge to prevent closing when moving cursor */}
            {isOpen && <div className="absolute bottom-full right-0 w-full h-4 bg-transparent z-10" />}

            <button className={`p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors ${isOpen ? 'bg-gray-100 dark:bg-gray-700 text-gray-600' : ''}`}>
                <MoreVertical size={20} />
            </button>
        </div>
    );
};
