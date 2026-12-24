import { useState, useEffect } from 'react';
import { Plus, Trash2, Save, ArrowLeft, Image } from 'lucide-react';
import { useDeckStore, Card } from '../store/useDeckStore';

interface EditDeckScreenProps {
    deckId: string;
    onBack: () => void;
}

export const EditDeckScreen: React.FC<EditDeckScreenProps> = ({ deckId, onBack }) => {
    const { editDeck } = useDeckStore(); // We don't need getDeck if we use selector
    const deck = useDeckStore(state => state.decks.find(d => d.id === deckId));

    // Local state
    const [title, setTitle] = useState(deck?.title || '');
    const [cards, setCards] = useState<Card[]>(deck?.cards || []);
    const [initialCards] = useState<Card[]>(deck?.cards || []);

    const [editingCardId, setEditingCardId] = useState<string | null>(null);
    const [editQuestion, setEditQuestion] = useState('');
    const [editAnswer, setEditAnswer] = useState('');

    useEffect(() => {
        if (deck) {
            // Only update if cards are empty (initial load) or we want to force sync?
            // actually, if we are editing locally, we might NOT want to sync from store on every change 
            // unless we want to reflect external changes?
            // For now, let's just initialize.
        }
    }, []); // Run once or when needed. Actually, maybe we don't need this useEffect if we initialize in useState.

    // But if deck is undefined initially (async?), useState might init with undefined/empty.
    // If deck loads later, we need to update cards.
    useEffect(() => {
        if (deck && cards.length === 0 && (deck.cards?.length || 0) > 0) {
            setCards(deck.cards || []);
            setTitle(deck.title);
        }
    }, [deck]);

    if (!deck) return <div>Deck introuvable</div>;

    const handleSaveDeck = () => {
        editDeck(deckId, title, cards, initialCards);
        onBack();
    };

    const handleUpdateCard = (id: string) => {
        setCards(cards.map(c =>
            c.id === id ? { ...c, question: editQuestion, answer: editAnswer } : c
        ));
        setEditingCardId(null);
    };

    const startEditing = (card: Card) => {
        setEditingCardId(card.id);
        setEditQuestion(card.question);
        setEditAnswer(card.answer);
    };

    const deleteCard = (id: string) => {
        if (confirm('Supprimer cette carte ?')) {
            setCards(cards.filter(c => c.id !== id));
        }
    };

    const addNewCard = () => {
        const newCard: Card = {
            id: crypto.randomUUID(),
            question: 'Nouvelle question',
            answer: 'Nouvelle réponse',
            interval: 0,
            repetition: 0,
            easeFactor: 2.5
        };
        setCards([...cards, newCard]);
        startEditing(newCard);
    };

    // Image Logic

    const [activeField, setActiveField] = useState<'question' | 'answer'>('question');

    const triggerImageUpload = (field: 'question' | 'answer') => {
        setActiveField(field);
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e) => handleImageSelected(e as any);
        input.click();
    };

    const handleImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            const base64 = await resizeImage(file);
            const markdownImage = `\n![Image](${base64})\n`;

            if (activeField === 'question') {
                setEditQuestion(prev => prev + markdownImage);
            } else {
                setEditAnswer(prev => prev + markdownImage);
            }
        }
    };

    const resizeImage = (file: File): Promise<string> => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (e) => {
                const img = new window.Image();
                img.src = e.target?.result as string;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 500; // Limit width
                    const scale = MAX_WIDTH / img.width;
                    // Only scale down
                    if (scale < 1) {
                        canvas.width = MAX_WIDTH;
                        canvas.height = img.height * scale;
                    } else {
                        canvas.width = img.width;
                        canvas.height = img.height;
                    }

                    const ctx = canvas.getContext('2d');
                    ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', 0.7)); // Compress
                };
            };
        });
    };

    return (
        <div className="p-6 max-w-4xl mx-auto h-full flex flex-col">
            <header className="flex justify-between items-center mb-6">
                <button onClick={onBack} className="flex items-center gap-2 text-gray-600 hover:text-black">
                    <ArrowLeft size={20} />
                    Retour
                </button>
                <div className="flex gap-2">
                    <button
                        onClick={handleSaveDeck}
                        className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl font-bold shadow-sm hover:bg-primaryDark transition-colors"
                    >
                        <Save size={18} />
                        Enregistrer
                    </button>
                </div>
            </header>

            <div className="space-y-6 flex-1 overflow-y-auto pb-20">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <label className="block text-sm font-bold text-gray-700 mb-2">Titre du paquet</label>
                    <input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full text-lg border-gray-300 rounded-lg shadow-sm focus:border-primary focus:ring-primary"
                    />
                </div>

                <div className="flex justify-between items-center">
                    <h3 className="text-xl font-bold text-gray-800">Cartes ({cards.length})</h3>
                    <button onClick={addNewCard} className="flex items-center gap-2 text-primary font-bold hover:bg-primary/10 px-3 py-1 rounded-lg transition-colors">
                        <Plus size={18} />
                        Ajouter une carte
                    </button>
                </div>

                <div className="grid gap-4">
                    {cards.map((card) => (
                        <div key={card.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex gap-4 animate-fade-in">
                            {editingCardId === card.id ? (
                                <div className="flex-1 space-y-3">
                                    <div className="space-y-1">
                                        <div className="flex justify-between">
                                            <label className="text-xs font-bold text-gray-500 uppercase">Question</label>
                                            <button onClick={() => triggerImageUpload('question')} className="text-xs text-primary font-bold flex items-center gap-1 hover:underline">
                                                <Image size={14} /> Ajouter Image
                                            </button>
                                        </div>
                                        <textarea
                                            value={editQuestion}
                                            onChange={(e) => setEditQuestion(e.target.value)}
                                            className="w-full border-gray-300 rounded-lg shadow-sm focus:border-primary focus:ring-primary font-mono text-sm leading-relaxed"
                                            rows={3}
                                            placeholder="Texte ou Markdown..."
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex justify-between">
                                            <label className="text-xs font-bold text-gray-500 uppercase">Réponse</label>
                                            <button onClick={() => triggerImageUpload('answer')} className="text-xs text-primary font-bold flex items-center gap-1 hover:underline">
                                                <Image size={14} /> Ajouter Image
                                            </button>
                                        </div>
                                        <textarea
                                            value={editAnswer}
                                            onChange={(e) => setEditAnswer(e.target.value)}
                                            className="w-full border-gray-300 rounded-lg shadow-sm focus:border-primary focus:ring-primary font-mono text-sm leading-relaxed"
                                            rows={3}
                                            placeholder="Texte ou Markdown..."
                                        />
                                    </div>
                                    <div className="flex justify-end gap-2 text-sm">
                                        <button onClick={() => setEditingCardId(null)} className="text-gray-500 font-bold px-3 py-1 hover:bg-gray-100 rounded-lg">Annuler</button>
                                        <button onClick={() => handleUpdateCard(card.id)} className="bg-green-500 text-white font-bold px-3 py-1 rounded-lg hover:bg-green-600">OK</button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="flex-1 cursor-pointer" onClick={() => startEditing(card)}>
                                        <p className="font-bold text-gray-900 mb-1">{card.question}</p>
                                        <p className="text-sm text-gray-500">{card.answer}</p>
                                    </div>
                                    <button
                                        onClick={() => deleteCard(card.id)}
                                        className="text-gray-300 hover:text-red-500 transition-colors self-start"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
