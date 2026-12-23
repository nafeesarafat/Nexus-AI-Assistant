"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity, ArrowUpRight, AudioLines, ChevronDown, CircleAlert,
  Globe2, Headphones, MessageSquareText, Mic, MicOff, Play,
  RotateCcw, SlidersHorizontal, Square, Trash2, Volume2, Waves,
} from "lucide-react";
import { NexusMark } from "@/components/NexusMark";
import { WorkspaceMenu } from "@/components/WorkspaceMenu";
import VoiceOrb, { type StudioState } from "@/components/VoiceOrb";
import { getVoiceStatus, synthesizeVoice, transcribeVoice, type VoiceLanguage, type VoiceStatusResult } from "@/lib/voice";
import "./voice-studio.css";

type Entry = { id: number; text: string; time: Date; kind: "recording" | "playback"; language: string };
const labels: Record<StudioState, { title: string; description: string }> = {
  standby: { title: "Ready for input", description: "Start listening to capture your voice." },
  listening: { title: "Listening now", description: "Speak naturally. Stop when you’re finished." },
  processing: { title: "Processing audio", description: "Your recording is being transcribed." },
  speaking: { title: "Voice playback", description: "Generated speech is playing." },
  error: { title: "Voice needs attention", description: "Check the message below and try again." },
};
const timeLabel = (date: Date) => date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function VoiceStudio() {
  const [state, setState] = useState<StudioState>("standby");
  const [service, setService] = useState<VoiceStatusResult | null>(null);
  const [connection, setConnection] = useState<"checking" | "online" | "offline">("checking");
  const [language, setLanguage] = useState<VoiceLanguage>("auto");
  const [voice, setVoice] = useState<VoiceLanguage>("auto");
  const [muted, setMuted] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState("");
  const [speechPending, setSpeechPending] = useState(false);
  const [check, setCheck] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const media = useRef<MediaStream | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const objectUrl = useRef<string | null>(null);
  const operation = useRef<AbortController | null>(null);
  const session = useRef(0);
  const mutedRef = useRef(false);
  const nextId = useRef(0);
  const transcriptEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("nexus-language")?.slice(0, 2);
    if (saved === "en" || saved === "bn") setLanguage(saved);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setConnection("checking");
    getVoiceStatus(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setService(result);
      setConnection(result.status === "available" ? "online" : "offline");
    }).catch(() => {
      if (!controller.signal.aborted) { setService(null); setConnection("offline"); }
    });
    return () => controller.abort();
  }, [check]);

  const releaseMedia = useCallback(() => {
    media.current?.getTracks().forEach(track => track.stop());
    media.current = null;
    setStream(null);
  }, []);
  const releasePlayer = useCallback(() => {
    if (player.current) {
      player.current.onended = null;
      player.current.onerror = null;
      player.current.pause();
      player.current.removeAttribute("src");
      player.current.load();
      player.current = null;
    }
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
  }, []);

  useEffect(() => () => {
    session.current++;
    operation.current?.abort();
    if (recorder.current) {
      recorder.current.onstop = null;
      recorder.current.ondataavailable = null;
      recorder.current.onerror = null;
      if (recorder.current.state !== "inactive") recorder.current.stop();
    }
    media.current?.getTracks().forEach(track => track.stop());
    releasePlayer();
  }, [releasePlayer]);

  useEffect(() => { transcriptEnd.current?.scrollIntoView({ block: "nearest" }); }, [entries]);

  const fail = (message: string) => { setError(message); setState("error"); };
  const addEntry = (text: string, kind: Entry["kind"], lang: string) => {
    const entry = { id: ++nextId.current, text, kind, language: lang, time: new Date() };
    setEntries(previous => [...previous, entry]);
  };
  const stopPlayback = () => {
    session.current++;
    operation.current?.abort();
    releasePlayer();
    setSpeechPending(false);
    setState("standby");
  };

  const start = async () => {
    if (requesting || state === "listening" || state === "processing" || speechPending) return;
    const current = ++session.current;
    operation.current?.abort();
    releasePlayer();
    setError("");
    setRequesting(true);
    let acquired: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
        throw new Error("Microphone recording requires a supported browser and a secure context.");
      acquired = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (current !== session.current) { acquired.getTracks().forEach(t => t.stop()); return; }
      acquired.getAudioTracks().forEach(track => { track.enabled = !mutedRef.current; });
      media.current = acquired;
      setStream(acquired);
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]
        .find(type => MediaRecorder.isTypeSupported(type));
      const rec = mimeType ? new MediaRecorder(acquired, { mimeType }) : new MediaRecorder(acquired);
      const chunks: Blob[] = [];
      rec.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      rec.onerror = () => {
        if (current !== session.current) return;
        session.current++;
        releaseMedia();
        fail("Recording failed. Check your microphone and try again.");
      };
      rec.onstop = async () => {
        releaseMedia();
        if (current !== session.current) return;
        const blob = new Blob(chunks, { type: rec.mimeType });
        if (!blob.size) { fail("No audio was recorded. Please try again."); return; }
        if (service && blob.size > service.max_audio_size_mb * 1024 * 1024) {
          fail("Recording exceeds the service’s " + service.max_audio_size_mb + " MB limit."); return;
        }
        setState("processing");
        const controller = new AbortController();
        operation.current = controller;
        try {
          const result = await transcribeVoice(blob, language, controller.signal);
          if (current !== session.current) return;
          if (!result.transcript?.trim()) throw new Error("No speech could be recognized.");
          addEntry(result.transcript.trim(), "recording", result.language);
          setState("standby");
        } catch (cause) {
          if (current === session.current && !controller.signal.aborted)
            fail(cause instanceof Error ? cause.message : "Transcription failed.");
        }
      };
      recorder.current = rec;
      rec.start();
      setState("listening");
    } catch (cause) {
      acquired?.getTracks().forEach(t => t.stop());
      releaseMedia();
      if (current !== session.current) return;
      const name = cause instanceof Error ? cause.name : "";
      fail(name === "NotAllowedError" || name === "PermissionDeniedError"
        ? "Microphone permission was denied. Allow microphone access in your browser settings and try again."
        : name === "NotFoundError" ? "No microphone was found. Connect a microphone and try again."
        : cause instanceof Error ? cause.message : "Unable to access the microphone.");
    } finally {
      if (current === session.current) setRequesting(false);
    }
  };

  const stop = () => {
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  };
  const toggleMute = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    media.current?.getAudioTracks().forEach(track => { track.enabled = !next; });
  };
  const play = async (text: string, isDraft = false) => {
    const clean = text.trim();
    if (!clean || state === "listening" || state === "processing" || requesting || speechPending) return;
    const current = ++session.current;
    operation.current?.abort();
    releasePlayer();
    const controller = new AbortController();
    operation.current = controller;
    setError("");
    setSpeechPending(true);
    setState("processing");
    try {
      const blob = await synthesizeVoice(clean, voice, controller.signal);
      if (current !== session.current) return;
      const url = URL.createObjectURL(blob);
      objectUrl.current = url;
      const audio = new Audio(url);
      player.current = audio;
      audio.onended = () => { releasePlayer(); setState("standby"); };
      audio.onerror = () => { releasePlayer(); fail("Unable to play the generated audio."); };
      await audio.play();
      if (current !== session.current) return;
      if (isDraft) { addEntry(clean, "playback", voice); setDraft(""); }
      setState("speaking");
    } catch (cause) {
      if (current !== session.current || controller.signal.aborted) return;
      releasePlayer();
      fail(cause instanceof Error ? cause.message : "Speech playback failed.");
    } finally {
      if (current === session.current) setSpeechPending(false);
    }
  };
  const busy = state === "listening" || state === "processing" || requesting;
  const statusText = state === "listening" ? "Listening" : state === "processing" ? "Processing" : state === "speaking" ? "Speaking" : state === "error" ? "Error" : "Standby";

  return <div className="vs-page">
    <header className="vs-header">
      <WorkspaceMenu/>
      <a href="/" className="vs-brand" aria-label="NEXUS home"><NexusMark size={38}/><span>NEXUS <b>AI</b></span></a>
      <span className="vs-header-divider"/>
      <span className="vs-breadcrumb">Workspace <span>/</span> <strong>Voice studio</strong></span>
      <div className="vs-header-right">
        <button className={"vs-connection " + connection} onClick={() => setCheck(n => n + 1)} title="Refresh voice service status">
          <i/><span className="vs-connection-long">{connection === "online" ? "Voice service online" : connection === "checking" ? "Connecting" : "Voice service offline"}</span>
          <span className="vs-connection-short">{connection === "online" ? "Online" : connection === "checking" ? "Connecting" : "Offline"}</span><RotateCcw size={13}/>
        </button>
        <a href="/chat" className="vs-chat-link">Open chat <ArrowUpRight size={15}/></a>
      </div>
    </header>

    <main className="vs-main">
      <div className="vs-intro">
        <div className="vs-eyebrow"><span className="vs-eyebrow-line"/> AUDIO WORKSPACE</div>
        <h1>Voice studio<span className="vs-title-dot">.</span></h1>
        <p>Capture, transcribe, and play back voice in your workspace.</p>
      </div>

      <div className="vs-grid">
        <div className="vs-left">
          <section className={"vs-visual-panel vs-theme-" + state} aria-label="Voice visualization">
            <div className="vs-panel-top">
              <div className="vs-panel-heading"><span className="vs-icon-box"><Activity size={18}/></span><div><h2>Audio visualization</h2><p>Real-time voice field</p></div></div>
              <div className={"vs-state-badge vs-badge-" + state}><i/>{statusText}</div>
            </div>
            <div className="vs-field">
              <span className="vs-coordinate vs-coordinate-left">IN <b>01</b></span>
              <span className="vs-coordinate vs-coordinate-right">OUT <b>02</b></span>
              <VoiceOrb state={state} stream={stream}/>
            </div>
            <div className="vs-action-area">
              <div className="vs-state-copy" aria-live="polite"><h3>{requesting ? "Waiting for permission" : labels[state].title}</h3><p>{requesting ? "Allow microphone access to continue." : labels[state].description}</p></div>
              <div className="vs-actions">
                <button className="vs-primary" onClick={state === "listening" ? stop : start} disabled={requesting || state === "processing" || speechPending}>
                  {state === "listening" ? <Square size={17} fill="currentColor"/> : <Mic size={18}/>}
                  {state === "listening" ? "Stop listening" : requesting ? "Requesting access" : "Start listening"}
                </button>
                <button className={"vs-icon-button" + (muted ? " is-muted" : "")} onClick={toggleMute} aria-label={muted ? "Unmute microphone" : "Mute microphone"} title={muted ? "Unmute microphone" : "Mute microphone"} aria-pressed={muted}>
                  {muted ? <MicOff size={19}/> : <Mic size={19}/>}
                </button>
                {(state === "speaking" || speechPending) && <button className="vs-icon-button" onClick={stopPlayback} title="Stop playback" aria-label="Stop playback"><Square size={17}/></button>}
              </div>
              {muted && <p className="vs-muted-note">Microphone muted</p>}
              {error && <div className="vs-error" role="alert"><CircleAlert size={17}/><span>{error}</span></div>}
            </div>
          </section>

          <section className="vs-settings">
            <div className="vs-section-title"><span className="vs-icon-box"><SlidersHorizontal size={17}/></span><div><h2>Voice settings</h2><p>Recognition and playback preferences</p></div></div>
            <div className="vs-select-grid">
              <label><span><Globe2 size={15}/> Recognition language</span>
                <div className="vs-select"><select value={language} onChange={e => setLanguage(e.target.value as VoiceLanguage)} disabled={busy}>
                  <option value="auto">Auto detect</option><option value="en">English</option><option value="bn">বাংলা · Bangladesh</option>
                </select><ChevronDown size={15}/></div>
              </label>
              <label><span><Headphones size={15}/> Playback voice</span>
                <div className="vs-select"><select value={voice} onChange={e => setVoice(e.target.value as VoiceLanguage)} disabled={busy || speechPending}>
                  <option value="auto">Automatic · Piper</option>
                  <option value="en" disabled={service?.text_to_speech.english_available === false}>English · Piper</option>
                  <option value="bn" disabled={service?.text_to_speech.bengali_available === false}>বাংলা · Piper</option>
                </select><ChevronDown size={15}/></div>
              </label>
            </div>
          </section>
        </div>

        <section className="vs-transcript">
          <div className="vs-transcript-header">
            <div className="vs-panel-heading"><span className="vs-icon-box"><MessageSquareText size={18}/></span><div><h2>Conversation</h2><p>Live transcript</p></div></div>
            <button className="vs-small-button" onClick={() => setEntries([])} disabled={!entries.length} title="Clear transcript" aria-label="Clear transcript"><Trash2 size={17}/></button>
          </div>
          <div className="vs-transcript-body" aria-live="polite">
            {!entries.length ? <div className="vs-empty">
              <div className="vs-empty-art"><div className="vs-empty-inner"><AudioLines size={30}/></div></div>
              <h3>No transcript yet</h3>
              <p>Start listening to see your spoken words appear here.</p>
            </div> : entries.map(entry => <article className="vs-entry" key={entry.id}>
              <div className="vs-entry-meta"><span><i/>{entry.kind === "recording" ? "You" : "Playback"}</span><time>{timeLabel(entry.time)}</time></div>
              <p>{entry.text}</p>
              <button onClick={() => void play(entry.text)} disabled={busy || speechPending || state === "speaking"}><Volume2 size={14}/> Play voice</button>
            </article>)}
            <div ref={transcriptEnd}/>
          </div>
          <div className="vs-composer">
            <div className="vs-composer-heading"><span><Volume2 size={16}/> Speech playback</span><span className="vs-piper-tag">PIPER</span></div>
            <label className="vs-sr-only" htmlFor="vs-speech-text">Text to play</label>
            <textarea id="vs-speech-text" value={draft} onChange={e => setDraft(e.target.value)} maxLength={5000} placeholder="Type text to hear it spoken…" rows={3}/>
            <button className="vs-play-button" disabled={!draft.trim() || busy || speechPending || state === "speaking"} onClick={() => void play(draft, true)}><Play size={15} fill="currentColor"/> Play speech</button>
          </div>
        </section>
      </div>
      <footer className="vs-footer"><span><Waves size={15}/> NEXUS Voice Studio</span><span>{service ? service.speech_to_text.engine + " / " + service.text_to_speech.engine : "Voice service " + connection}</span></footer>
    </main>
  </div>;
}
