
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Square,
  Radio,
} from "lucide-react";

import VoiceVisualizer from "@/app/components/VoiceVisualizer";

import {
  transcribeVoice,
  synthesizeVoice,
  type VoiceLanguage,
} from "@/lib/voice";

type VoiceStatus =
  | "idle"
  | "listening"
  | "processing"
  | "speaking"
  | "error";

interface NexusVoiceProps {
  onTranscript: (text: string) => void;
  assistantText?: string;
  isBusy?: boolean;
}

export default function NexusVoice({
  onTranscript,
  assistantText = "",
  isBusy = false,
}: NexusVoiceProps) {
  const [status, setStatus] = useState<VoiceStatus>("idle");

  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(true);

  const [supported, setSupported] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [language, setLanguage] =
    useState<VoiceLanguage>("auto");

  const [mediaStream, setMediaStream] =
    useState<MediaStream | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);

  const streamRef = useRef<MediaStream | null>(null);

  const chunksRef = useRef<Blob[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const audioUrlRef = useRef<string | null>(null);

  const speechAbortRef = useRef<AbortController | null>(null);

  const lastSpokenTextRef = useRef("");

  const mountedRef = useRef(false);

  /* -----------------------------------------
     INITIALIZATION
  ------------------------------------------ */

  useEffect(() => {
    mountedRef.current = true;

    setSupported(
      Boolean(
        typeof navigator.mediaDevices?.getUserMedia === "function" &&
        typeof MediaRecorder !== "undefined"
      )
    );

    return () => {
      mountedRef.current = false;

      recorderRef.current?.stop();

      streamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      audioRef.current?.pause();

      speechAbortRef.current?.abort();

      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, []);

  /* -----------------------------------------
     RELEASE MICROPHONE
  ------------------------------------------ */

  const releaseMicrophone = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });

    streamRef.current = null;

    if (mountedRef.current) {
      setMediaStream(null);
    }
  }, []);

  /* -----------------------------------------
     STOP SPEECH
  ------------------------------------------ */

  const stopSpeaking = useCallback(() => {
    speechAbortRef.current?.abort();
    speechAbortRef.current = null;

    audioRef.current?.pause();

    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    if (mountedRef.current) {
      setStatus("idle");
    }
  }, []);

  /* -----------------------------------------
     PIPER TEXT TO SPEECH
  ------------------------------------------ */

  const speak = useCallback(
    async (text: string) => {
      const cleanText = text.trim();

      if (!cleanText || !voiceEnabled || !autoSpeak) {
        return;
      }

      stopSpeaking();

      const controller = new AbortController();

      speechAbortRef.current = controller;

      try {
        if (mountedRef.current) {
          setStatus("speaking");
          setErrorMessage("");
        }

        const audioBlob = await synthesizeVoice(
          cleanText,
          language
        );

        if (controller.signal.aborted) return;

        const audioUrl = URL.createObjectURL(audioBlob);

        audioUrlRef.current = audioUrl;

        const audio = new Audio(audioUrl);

        audioRef.current = audio;

        audio.onended = () => {
          if (audioUrlRef.current === audioUrl) {
            URL.revokeObjectURL(audioUrl);
            audioUrlRef.current = null;
          }

          audioRef.current = null;

          if (mountedRef.current) {
            setStatus("idle");
          }
        };

        audio.onerror = () => {
          if (audioUrlRef.current === audioUrl) {
            URL.revokeObjectURL(audioUrl);
            audioUrlRef.current = null;
          }

          audioRef.current = null;

          if (mountedRef.current) {
            setStatus("error");
            setErrorMessage("Unable to play generated voice.");
          }
        };

        await audio.play();
      } catch (error) {
        if (controller.signal.aborted) return;

        if (mountedRef.current) {
          setStatus("error");

          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Piper speech generation failed."
          );
        }
      }
    },
    [voiceEnabled, autoSpeak, language, stopSpeaking]
  );

  /* -----------------------------------------
     AUTO SPEAK ASSISTANT RESPONSE
  ------------------------------------------ */

  useEffect(() => {
    const text = assistantText.trim();

    if (
      !text ||
      isBusy ||
      !voiceEnabled ||
      !autoSpeak ||
      text === lastSpokenTextRef.current
    ) {
      return;
    }

    lastSpokenTextRef.current = text;

    void speak(text);
  }, [
    assistantText,
    isBusy,
    voiceEnabled,
    autoSpeak,
    speak,
  ]);

  /* -----------------------------------------
     START RECORDING
  ------------------------------------------ */

  const startListening = useCallback(async () => {
    if (isBusy || status === "listening") return;

    setErrorMessage("");

    stopSpeaking();

    if (!supported) {
      setErrorMessage(
        "Microphone recording is not supported."
      );

      setStatus("error");
      return;
    }

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;

      setMediaStream(stream);

      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ].find((type) => MediaRecorder.isTypeSupported(type));

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        chunksRef.current = [];

        if (!mountedRef.current) {
          releaseMicrophone();
          return;
        }

        if (blob.size === 0) {
          releaseMicrophone();
          setStatus("error");
          setErrorMessage("No audio was recorded.");
          return;
        }

        setStatus("processing");

        try {
          const result = await transcribeVoice(
            blob,
            language
          );

          if (!mountedRef.current) return;

          const transcript = result.transcript.trim();

          if (!transcript) {
            setStatus("error");
            setErrorMessage("No speech detected.");
            return;
          }

          setStatus("processing");

          onTranscript(transcript);
        } catch (error) {
          if (!mountedRef.current) return;

          setStatus("error");

          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Whisper transcription failed."
          );
        } finally {
          releaseMicrophone();
        }
      };

      recorder.onerror = () => {
        if (mountedRef.current) {
          setStatus("error");
          setErrorMessage("Microphone recording failed.");
        }

        releaseMicrophone();
      };

      recorderRef.current = recorder;

      recorder.start();

      setStatus("listening");
    } catch (error) {
      releaseMicrophone();

      setStatus("error");

      if (
        error instanceof DOMException &&
        error.name === "NotAllowedError"
      ) {
        setErrorMessage(
          "Microphone permission denied. Please allow access."
        );
      } else {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Unable to access microphone."
        );
      }
    }
  }, [
    isBusy,
    status,
    supported,
    language,
    onTranscript,
    stopSpeaking,
    releaseMicrophone,
  ]);

  /* -----------------------------------------
     STOP RECORDING
  ------------------------------------------ */

  const stopListening = useCallback(() => {
    const recorder = recorderRef.current;

    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
  }, []);

  /* -----------------------------------------
     VOICE TOGGLE
  ------------------------------------------ */

  const toggleVoice = useCallback(() => {
    if (voiceEnabled) {
      stopSpeaking();
    }

    setVoiceEnabled((previous) => !previous);
  }, [voiceEnabled, stopSpeaking]);

  /* -----------------------------------------
     STATUS LABEL
  ------------------------------------------ */

  const getStatusText = () => {
    switch (status) {
      case "listening":
        return "Listening...";

      case "processing":
        return "Whisper is processing audio...";

      case "speaking":
        return "NEXUS is speaking...";

      case "error":
        return "Voice error";

      default:
        return isBusy
          ? "Thinking..."
          : "Offline voice system ready";
    }
  };

  /* -----------------------------------------
     UI
  ------------------------------------------ */

  return (
    <section className="w-full max-w-xl rounded-2xl border border-cyan-500/20 bg-[#0b1220] p-5 text-white shadow-xl">

      {/* HEADER */}

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-cyan-500/10 p-3">
            <Radio className="h-6 w-6 text-cyan-400" />
          </div>

          <div>
            <h3 className="font-semibold tracking-wide">
              NEXUS Voice
            </h3>

            <p className="text-sm text-slate-400">
              {getStatusText()}
            </p>
          </div>
        </div>

        <span
          className={`h-3 w-3 rounded-full ${
            status === "listening"
              ? "animate-pulse bg-red-500"
              : status === "speaking"
              ? "animate-pulse bg-cyan-400"
              : status === "error"
              ? "bg-red-500"
              : "bg-emerald-500"
          }`}
        />
      </div>

      {/* LANGUAGE */}

      <div className="mt-5">
        <label
          htmlFor="nexus-voice-language"
          className="mb-2 block text-xs text-slate-400"
        >
          Voice Language
        </label>

        <select
          id="nexus-voice-language"
          value={language}
          onChange={(event) =>
            setLanguage(event.target.value as VoiceLanguage)
          }
          disabled={status === "listening" || status === "processing"}
          className="w-full rounded-xl border border-slate-700 bg-[#111A2A] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400"
        >
          <option value="auto">Auto Detect</option>
          <option value="en">English</option>
          <option value="bn">বাংলা</option>
        </select>
      </div>

      {/* MICROPHONE */}

      <div className="my-6 flex justify-center">
        <button
          type="button"
          onClick={
            status === "listening"
              ? stopListening
              : startListening
          }
          disabled={
            !supported ||
            isBusy ||
            status === "processing"
          }
          aria-label={
            status === "listening"
              ? "Stop listening"
              : "Start listening"
          }
          className={`flex h-24 w-24 items-center justify-center rounded-full border transition-all duration-300 ${
            status === "listening"
              ? "animate-pulse border-red-400 bg-red-500/20 text-red-400"
              : "border-cyan-400/40 bg-cyan-500/10 text-cyan-400 hover:scale-105 hover:bg-cyan-500/20"
          } disabled:cursor-not-allowed disabled:opacity-40`}
        >
          {status === "listening" ? (
            <MicOff size={36} />
          ) : (
            <Mic size={36} />
          )}
        </button>
      </div>

      {/* REAL MICROPHONE VISUALIZER */}

      <div className="mb-5 rounded-xl border border-white/5 bg-[#080F1B] p-3">
        <VoiceVisualizer
          active={status === "listening"}
          stream={mediaStream}
        />
      </div>

      <p className="mb-5 text-center text-xs text-slate-400">
        {supported
          ? "Press the microphone and speak to NEXUS."
          : "Microphone recording is not supported."}
      </p>

      {/* VOICE CONTROLS */}

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={toggleVoice}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 py-3 text-sm hover:bg-slate-800"
        >
          {voiceEnabled ? (
            <Volume2 size={17} />
          ) : (
            <VolumeX size={17} />
          )}

          {voiceEnabled ? "Voice On" : "Voice Off"}
        </button>

        <button
          type="button"
          onClick={() =>
            setAutoSpeak((previous) => !previous)
          }
          className="rounded-xl border border-slate-700 px-3 py-3 text-sm hover:bg-slate-800"
        >
          Auto Speak: {autoSpeak ? "On" : "Off"}
        </button>

        <button
          type="button"
          onClick={stopSpeaking}
          className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-red-500/20 px-3 py-3 text-sm text-red-400 hover:bg-red-500/10"
        >
          <Square size={15} />
          Stop Voice
        </button>
      </div>

      {/* ERROR */}

      {errorMessage && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-300"
        >
          {errorMessage}
        </p>
      )}

    </section>
  );
}
