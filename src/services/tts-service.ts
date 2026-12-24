import { useSettingsStore } from '../store/useSettingsStore';

// Mock Voice for Gemini to play nice with SpeechSynthesisVoice interface
const createGeminiVoice = (name: string, lang: string): SpeechSynthesisVoice => ({
    default: false,
    lang,
    localService: false,
    name,
    voiceURI: name
} as unknown as SpeechSynthesisVoice);

/** Audio Gemini en cours, et numéro de la dernière demande : une réponse tardive ne doit pas parler. */
let playing: HTMLAudioElement | null = null;
let lastRequest = 0;

/** Certains modèles renvoient du son brut (« audio/l16 »), que le navigateur ne lit pas sans en-tête WAV. */
export function pcmToWav(pcm: Uint8Array, sampleRate: number): Uint8Array<ArrayBuffer> {
    const wav = new Uint8Array(44 + pcm.length);
    const view = new DataView(wav.buffer);
    const ascii = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    ascii(0, 'RIFF');
    view.setUint32(4, 36 + pcm.length, true);
    ascii(8, 'WAVEfmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    ascii(36, 'data');
    view.setUint32(40, pcm.length, true);
    wav.set(pcm, 44);
    return wav;
}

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
        this.cancel();
        const request = lastRequest;

        // Check if user specifically selected Gemini
        const isGemini = voiceName?.includes('Gemini');

        if (isGemini) {
            const { aiProviders } = useSettingsStore.getState();
            const geminiProvider = aiProviders.find(p => p.id === 'gemini');
            if (geminiProvider?.apiKey) {
                try {
                    await this.speakWithGemini(text, geminiProvider.apiKey, voiceName, rate, request, onEnd);
                    return;
                } catch (err) {
                    console.error("Gemini TTS Error", err);
                    if (request !== lastRequest) return;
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
        lastRequest++;
        playing?.pause();
        playing = null;
        window.speechSynthesis.cancel();
    },

    async speakWithGemini(text: string, apiKey: string, voiceName: string | null, rate: number, request: number, onEnd?: () => void) {
        // Gemini TTS with prompt-based style control
        const MODEL = 'gemini-3.8-flash-tts';
        const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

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
            "Kore": "Say the following in a firm and steady way.",
            "Orus": "Say the following in a firm and authoritative way.",
            "Aoede": "Say the following in a breezy and light way.",
            "Zephyr": "Say the following in a bright and cheerful way.",
            "Autonoe": "Say the following in a bright and clear way.",
            "Iapetus": "Say the following in a clear and articulate way.",
            "Erinome": "Say the following in a clear and precise way.",
            "Algieba": "Say the following in a smooth and gentle way.",
            "Despina": "Say the following in a smooth and soft way.",
            "Achernar": "Say the following in a soft and tender way.",
            "Gacrux": "Say the following in a warm and friendly way.",
            "Charon": "Say the following in an informative and professional way.",
            "Schedar": "Say the following in an even and balanced way.",
            "Achird": "Say the following in a friendly and approachable way.",
            "Algenib": "Say the following in a gravelly and authoritative way.",
            "Callirrhoe": "Say the following in an easy-going and casual way.",
            "Umbriel": "Say the following in an easy-going and relaxed way.",
            "Enceladus": "Say the following in a breathy and soft way.",
            "Leda": "Say the following in a youthful and energetic way."
        };

        // Un ancien réglage peut nommer une voix qui n'existe pas chez Google.
        if (!voiceStyles[selectedVoice]) selectedVoice = "Aoede";
        stylePrompt = voiceStyles[selectedVoice];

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

        const response = await fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const err = await response.text();
            console.error('❌ Gemini API Error:', err);
            throw new Error(`Gemini API Error: ${err}`);
        }

        const data = await response.json();
        const part = data.candidates?.[0]?.content?.parts?.[0];

        const { mimeType, data: audioData } = part?.inlineData || {};
        if (!mimeType?.startsWith('audio') || !audioData) throw new Error("No audio data received from Gemini.");
        if (request !== lastRequest) return; // la carte a changé pendant la demande

        let audioSrc = `data:${mimeType};base64,${audioData}`;
        if (/^audio\/(l16|pcm)/i.test(mimeType)) {
            const pcm = Uint8Array.from(atob(audioData), c => c.charCodeAt(0));
            const sampleRate = Number(/rate=(\d+)/.exec(mimeType)?.[1]) || 24000;
            audioSrc = URL.createObjectURL(new Blob([pcmToWav(pcm, sampleRate)], { type: 'audio/wav' }));
        }
        const audio = new Audio(audioSrc);
        audio.playbackRate = rate;
        audio.onended = () => {
            if (audioSrc.startsWith('blob:')) URL.revokeObjectURL(audioSrc);
            if (onEnd) onEnd();
        };
        playing = audio;
        await audio.play();
    }
};
