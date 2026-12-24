import React from 'react';
import { clsx } from 'clsx';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface FlashcardProps {
    question: string;
    answer: string;
    isFlipped: boolean;
    onFlip: () => void;
}

export const Flashcard: React.FC<FlashcardProps> = ({ question, answer, isFlipped, onFlip }) => {
    return (
        <div
            className="w-full max-w-md h-80 perspective-1000 cursor-pointer group"
            onClick={onFlip}
        >
            <div className={clsx(
                "relative w-full h-full transition-transform duration-500 transform-style-3d",
                isFlipped ? "rotate-y-180" : ""
            )}>
                {/* Front */}
                <div aria-hidden={isFlipped} className="absolute w-full h-full backface-hidden bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg flex items-center justify-center p-6 bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-900 transform rotate-0 overflow-y-auto">
                    <div className="prose prose-sm dark:prose-invert max-w-none text-center">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{question}</ReactMarkdown>
                    </div>
                    <div className="absolute bottom-4 text-xs font-bold tracking-widest text-gray-400 dark:text-gray-500 uppercase">
                        Question
                    </div>
                </div>

                {/* Back : masquée aux lecteurs d'écran tant que la carte n'est pas retournée */}
                <div aria-hidden={!isFlipped} aria-live="polite" className="absolute w-full h-full backface-hidden rotate-y-180 bg-white dark:bg-gray-800 border-2 border-primary dark:border-primary/50 rounded-2xl shadow-xl flex items-center justify-center p-6 overflow-y-auto">
                    <div className="prose prose-lg dark:prose-invert max-w-none text-center text-gray-700 dark:text-gray-200 leading-relaxed">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{answer}</ReactMarkdown>
                    </div>
                    <div className="absolute bottom-4 text-xs font-bold tracking-widest text-primary dark:text-primary/80 uppercase">
                        Réponse
                    </div>
                </div>
            </div>
        </div>
    );
};
