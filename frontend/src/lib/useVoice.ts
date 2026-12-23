"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  synthesizeVoice,
  transcribeVoice,
  type VoiceLanguage,
} from "@/lib/voice";

export type VoiceSettings = {
  language: VoiceLanguage;
  voiceEnabled: boolean;
  autoSpeak: boolean;
};

const DEFAULTS: VoiceSettings = {
  language: "auto",
  voiceEnabled: true,
  autoSpeak: true,
};

const MAX_SPEECH_CHARS = 5000; // same limit as the backend

function readSettings(): VoiceSettings {
  // Older builds saved "en-US" / "bn-BD".
  const saved = localStorage.getItem("nexus-language")?.slice(0, 2);

  return {
    language: saved === "en" || saved === "bn" ? saved : "auto",
    voiceEnabled: localStorage.getItem("nexus-voice") !== "false",
    autoSpeak: localStorage.getItem("nexus-auto-speak") !== "false",
  };
}

export function useVoiceSettings() {
  const [settings, setSettings] = useState<VoiceSettings>(DEFAULTS);
  const settingsRef = useRef<VoiceSettings>(DEFAULTS);

  useEffect(() => {
    settingsRef.current = readSettings();
    setSettings(settingsRef.current);
  }, []);

  const updateSettings = useCallback((change: Partial<VoiceSettings>) => {
    const next = { ...settingsRef.current, ...change };
    settingsRef.current = next;
    setSettings(next);
    localStorage.setItem("nexus-language", next.language);
    localStorage.setItem("nexus-voice", String(next.voiceEnabled));
    localStorage.setItem("nexus-auto-speak", String(next.autoSpeak));
  }, []);

  return { settings, settingsRef, updateSettings };
}

export function useVoice(onTranscript: (text: string) => void) {
  const { settings, settingsRef, updateSettings } = useVoiceSettings();

  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [voiceError, setVoiceError] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const busyRef = useRef(false); // from mic request until transcript is back
  const sessionRef = useRef(0); // bumped to discard a recording
  const speechRef = useRef(0); // bumped to discard pending speech
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const stopSpeaking = useCallback(() => {
    speechRef.current += 1;
    playerRef.current?.pause();
    playerRef.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    async (text: string, options: { auto?: boolean } = {}) => {
      const { voiceEnabled, autoSpeak } = settingsRef.current;
      if (!voiceEnabled || (options.auto && !autoSpeak)) return;

      stopSpeaking();
      const id = speechRef.current;
      setVoiceError("");
      setSpeaking(true);

      try {
        // Voice is chosen from the text, not the recognition language.
        const blob = await synthesizeVoice(
          text.slice(0, MAX_SPEECH_CHARS),
          "auto"
        );
        if (id !== speechRef.current) return;

        urlRef.current = URL.createObjectURL(blob);
        const player = new Audio(urlRef.current);
        playerRef.current = player;
        player.onended = stopSpeaking;
        player.onerror = () => {
          stopSpeaking();
          setVoiceError("Unable to play NEXUS voice.");
        };
        await player.play();
      } catch (error) {
        if (id !== speechRef.current) return;
        stopSpeaking();
        setVoiceError(
          error instanceof Error ? error.message : "Voice playback failed."
        );
      }
    },
    [settingsRef, stopSpeaking]
  );

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, []);

  const cancelRecording = useCallback(() => {
    sessionRef.current += 1;
    busyRef.current = false;
    stopRecording();
    setTranscribing(false);
  }, [stopRecording]);

  const startRecording = useCallback(async () => {
    if (busyRef.current || !settingsRef.current.voiceEnabled) return;
    busyRef.current = true;

    const session = ++sessionRef.current;
    setVoiceError("");
    stopSpeaking();

    let media: MediaStream | null = null;

    try {
      media = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // Cancelled while the permission prompt was open.
      if (session !== sessionRef.current) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }

      const active = media;
      const recorder = new MediaRecorder(active);
      const chunks: Blob[] = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };

      recorder.onstop = async () => {
        active.getTracks().forEach((track) => track.stop());
        setRecording(false);
        setStream(null);
        if (session !== sessionRef.current) return;

        setTranscribing(true);

        try {
          const blob = new Blob(chunks, { type: recorder.mimeType });
          if (blob.size === 0) throw new Error("No audio was recorded.");

          const result = await transcribeVoice(
            blob,
            settingsRef.current.language
          );
          if (session === sessionRef.current) {
            onTranscriptRef.current(result.transcript);
          }
        } catch (error) {
          if (session === sessionRef.current) {
            setVoiceError(
              error instanceof Error
                ? error.message
                : "Speech recognition failed."
            );
          }
        } finally {
          if (session === sessionRef.current) {
            busyRef.current = false;
            setTranscribing(false);
          }
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setStream(active);
      setRecording(true);
    } catch (error) {
      media?.getTracks().forEach((track) => track.stop());
      if (session !== sessionRef.current) return;
      busyRef.current = false;

      const name = error instanceof DOMException ? error.name : "";
      setVoiceError(
        name === "NotAllowedError"
          ? "Microphone permission was denied. Allow it and try again."
          : name === "NotFoundError"
          ? "No microphone was found."
          : "Unable to start the microphone."
      );
    }
  }, [settingsRef, stopSpeaking]);

  // Turning voice off stops everything at once.
  useEffect(() => {
    if (!settings.voiceEnabled) {
      cancelRecording();
      stopSpeaking();
    }
  }, [settings.voiceEnabled, cancelRecording, stopSpeaking]);

  // Release the microphone and audio when leaving the page.
  useEffect(
    () => () => {
      cancelRecording();
      stopSpeaking();
    },
    [cancelRecording, stopSpeaking]
  );

  return {
    settings,
    updateSettings,
    recording,
    transcribing,
    speaking,
    stream,
    voiceError,
    startRecording,
    stopRecording,
    cancelRecording,
    speak,
    stopSpeaking,
  };
}
