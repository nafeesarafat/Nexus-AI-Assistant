
import { API_URL } from "@/lib/api/config";

export type VoiceLanguage = "auto" | "en" | "bn";

export interface TranscriptionResult {
    success: boolean;
    transcript: string;
    language: string;
    language_probability: number;
}

export interface VoiceStatusResult {
    status: string;
    speech_to_text: {
        engine: string;
        model: string;
    };
    text_to_speech: {
        engine: string;
        english_available: boolean;
        bengali_available: boolean;
    };
    max_audio_size_mb: number;
}

/**
 * Convert a recorded audio Blob into text through Whisper.
 */
export async function transcribeVoice(
    audioBlob: Blob,
    language: VoiceLanguage = "auto",
    signal?: AbortSignal
): Promise<TranscriptionResult> {
    const formData = new FormData();

    let extension = "webm";

    if (audioBlob.type.includes("mp4")) {
        extension = "m4a";
    } else if (audioBlob.type.includes("ogg")) {
        extension = "ogg";
    } else if (audioBlob.type.includes("wav")) {
        extension = "wav";
    }

    formData.append(
        "audio",
        audioBlob,
        `nexus-recording.${extension}`
    );

    formData.append("language", language);

    const response = await fetch(
        `${API_URL}/api/voice/transcribe`,
        {
            method: "POST",
            body: formData,
            signal,
        }
    );

    if (!response.ok) {
        const data = await response.json().catch(() => null);

        throw new Error(
            data?.detail || "Voice transcription failed."
        );
    }

    return response.json();
}

/**
 * Convert text into WAV audio using Piper.
 */
export async function synthesizeVoice(
    text: string,
    language: VoiceLanguage = "auto",
    signal?: AbortSignal
): Promise<Blob> {
    const response = await fetch(
        `${API_URL}/api/voice/speak`,
        {
            method: "POST",
            signal,
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                text,
                language,
            }),
        }
    );

    if (!response.ok) {
        const data = await response.json().catch(() => null);

        throw new Error(
            data?.detail || "Voice synthesis failed."
        );
    }

    return response.blob();
}

/**
 * Check backend voice availability.
 */
export async function getVoiceStatus(signal?: AbortSignal): Promise<VoiceStatusResult> {
    const response = await fetch(
        `${API_URL}/api/voice/status`,
        {
            cache: "no-store",
            signal,
        }
    );

    if (!response.ok) {
        throw new Error("Unable to check voice service.");
    }

    return response.json();
}
