import { useSettingsStore } from '../store/useSettingsStore';

// Mock Voice for Gemini to play nice with SpeechSynthesisVoice interface
const createGeminiVoice = (name: string, lang: string): SpeechSynthesisVoice => ({
    default: false,
    lang,
    localService: false,
    name,
    voiceURI: name
} as unknown as SpeechSynthesisVoice);

export const TtsService = {
    getVoices(): Promise<SpeechSynthesisVoice[]> {
        return new Promise((resolve) => {
            const browserVoices = window.speechSynthesis.getVoices();

            const getWithGemini = (bVoices: SpeechSynthesisVoice[]) => {
                const { aiProviders } = useSettingsStore.getState();
                const geminiProvider = aiProviders.find(p => p.id === 'gemini');

                if (geminiProvider && geminiProvider.enabled && geminiProvider.apiKey) {
                    const geminiVoice = createGeminiVoice('Gemini 2.5 Flash (AI)', 'fr-FR');
                    return [geminiVoice, ...bVoices];
                }
                return bVoices;
            };

            if (browserVoices.length > 0) {
                resolve(getWithGemini(browserVoices));
                return;
            }

            window.speechSynthesis.onvoiceschanged = () => {
                const updated = window.speechSynthesis.getVoices();
                resolve(getWithGemini(updated));
            };
        });
    },

    async speak(text: string, voiceName: string | null = null, rate: number = 1.0, onEnd?: () => void) {
        if (!text) return;
        window.speechSynthesis.cancel(); // Stop browser speech

        // Check if user specifically selected Gemini
        const isGemini = voiceName?.includes('Gemini');

        if (isGemini) {
            const { aiProviders } = useSettingsStore.getState();
            const geminiProvider = aiProviders.find(p => p.id === 'gemini');
            if (geminiProvider?.apiKey) {
                try {
                    await this.speakWithGemini(text, geminiProvider.apiKey, voiceName, onEnd);
                    return;
                } catch (err) {
                    console.error("Gemini TTS Error", err);
                    // Fallback will happen below if we don't return
                }
            }
        }

        // Standard Browser Logic
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = rate;

        if (voiceName) {
            const voices = window.speechSynthesis.getVoices();
            const voice = voices.find(v => v.name === voiceName);
            if (voice) utterance.voice = voice;
        }

        if (onEnd) {
            utterance.onend = onEnd;
        }

        window.speechSynthesis.speak(utterance);
    },

    cancel() {
        window.speechSynthesis.cancel();
    },

    async speakWithGemini(text: string, apiKey: string, voiceName: string | null, onEnd?: () => void) {
        // Use Gemini 2.5 TTS with prompt-based style control
        const MODEL = 'gemini-2.5-flash-preview-tts';
        const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`;

        // Extract voice name
        let selectedVoice = "Aoede";
        let stylePrompt = "Say the following in a clear and natural way.";

        if (voiceName && voiceName.startsWith('Gemini:')) {
            selectedVoice = voiceName.split(':')[1].trim();
        }

        // Map voice names to stylistic prompts
        const voiceStyles: Record<string, string> = {
            "Puck": "Say the following in an upbeat and energetic way.",
            "Fenrir": "Say the following in an excitable and enthusiastic way.",
            "Laomedeia": "Say the following in an upbeat and positive way.",
            "Sadachbia": "Say the following in a lively and animated way.",
            "Lysithea": "Say the following in a confident and assertive way.",
            "Kore": "Say the following in a firm and steady way.",
            "Adhara": "Say the following in a calm and composed way.",
            "Thebe": "Say the following in a calm and peaceful way.",
            "Elara": "Say the following in a calm and soothing way.",
            "Orus": "Say the following in a firm and authoritative way.",
            "Aoede": "Say the following in a breezy and light way.",
            "Zephyr": "Say the following in a bright and cheerful way.",
            "Autonoe": "Say the following in a bright and clear way.",
            "Larissa": "Say the following in a bright and engaging way.",
            "Iapetus": "Say the following in a clear and articulate way.",
            "Erinome": "Say the following in a clear and precise way.",
            "Algieba": "Say the following in a smooth and gentle way.",
            "Despina": "Say the following in a smooth and soft way.",
            "Achernar": "Say the following in a soft and tender way.",
            "Gacrux": "Say the following in a warm and friendly way.",
            "Thalassa": "Say the following in a mellow and relaxed way.",
            "Galatea": "Say the following in a mellow and soothing way.",
            "Charon": "Say the following in an informative and professional way.",
            "Schedar": "Say the following in an even and balanced way.",
            "Achird": "Say the following in a friendly and approachable way.",
            "Algenib": "Say the following in a gravelly and authoritative way.",
            "Callirrhoe": "Say the following in an easy-going and casual way.",
            "Umbriel": "Say the following in an easy-going and relaxed way.",
            "Enceladus": "Say the following in a breathy and soft way.",
            "Leda": "Say the following in a youthful and energetic way."
        };

        stylePrompt = voiceStyles[selectedVoice] || stylePrompt;

        console.log('🎤 Gemini 2.5 TTS Request:', {
            model: MODEL,
            voice: selectedVoice,
            prompt: stylePrompt,
            textLength: text.length
        });

        const payload = {
            contents: [{
                parts: [{
                    text: `${stylePrompt}\n\n${text}`
                }]
            }],
            generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: {
                            voiceName: selectedVoice
                        }
                    }
                }
            }
        };

        console.log('📤 Payload:', JSON.stringify(payload, null, 2));

        const response = await fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const err = await response.text();
            console.error('❌ Gemini API Error:', err);
            throw new Error(`Gemini API Error: ${err}`);
        }

        const data = await response.json();
        console.log('📥 Response structure:', {
            hasCandidates: !!data.candidates,
            candidatesCount: data.candidates?.length,
            firstPart: data.candidates?.[0]?.content?.parts?.[0]
        });

        const part = data.candidates?.[0]?.content?.parts?.[0];

        if (part?.inlineData?.mimeType?.startsWith('audio') && part?.inlineData?.data) {
            const audioData = part.inlineData.data;
            const audioSrc = `data:${part.inlineData.mimeType};base64,${audioData}`;
            console.log('✅ Audio received:', {
                mimeType: part.inlineData.mimeType,
                dataLength: audioData.length
            });
            const audio = new Audio(audioSrc);
            audio.onended = () => {
                if (onEnd) onEnd();
            };
            audio.play();
        } else {
            console.error('❌ No audio in response:', data);
            throw new Error("No audio data received from Gemini.");
        }
    }
};
