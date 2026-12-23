"use client";

import { ConfirmDialog } from "@/components/shared/Modal";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight, AudioLines, BookOpen, Check, ChevronRight,
  CircleAlert, Copy, FileSearch, FileText, Globe, Lightbulb, Menu, MessageSquare,
  Mic, PanelLeftClose, Paperclip, PenLine, Plus, RotateCcw, Search,
  Settings, Square, Trash2, Volume2, VolumeX, X, Zap, Brain, type LucideIcon
} from "lucide-react";
import { formatTime, useChat, type Stage } from "@/lib/useChat";
import { API_URL } from "@/lib/api/config";
import { useVoice } from "@/lib/useVoice";
import DocumentPicker, { type PickedFile } from "@/components/DocumentPicker";
import ChatMarkdown from "@/components/ChatMarkdown";
import { NexusArtwork, NexusMark } from "@/components/NexusMark";

const navigation: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "AI Chat", href: "/chat", icon: MessageSquare },
  { label: "Documents", href: "/documents", icon: FileText },
  { label: "Memory", href: "/memory", icon: Brain },
  { label: "Voice Assistant", href: "/voice", icon: AudioLines },
  { label: "Automation", href: "/automation", icon: Zap },
];
const prompts: { title: string; description: string; icon: LucideIcon; color: string; prompt: string }[] = [
  { title: "Brainstorm ideas", description: "Explore ideas and possibilities", icon: Lightbulb, color: "violet", prompt: "Help me brainstorm ideas for " },
  { title: "Write or edit", description: "Draft, refine, or summarize text", icon: PenLine, color: "blue", prompt: "Help me write " },
  { title: "Explain a concept", description: "Break down a complex topic", icon: BookOpen, color: "teal", prompt: "Explain " },
  { title: "Analyze a document", description: "Find insights in your files", icon: FileSearch, color: "amber", prompt: "Summarize the key points of this document." },
];
const stageText: Record<Stage, string> = {
  thinking: "Thinking", searching: "Searching the web", processing: "Processing document", generating: "Generating response",
};
function domain(url: string) {
  try { const u = new URL(url); return ["http:", "https:"].includes(u.protocol) ? u.hostname.replace(/^www\./, "") : ""; } catch { return ""; }
}
function dateGroup(value: string) {
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  return date >= today ? "Today" : date >= yesterday ? "Yesterday" : "Earlier";
}

function ChatWorkspace() {
  const params = useSearchParams();
  const initialId = useRef(params.get("id"));
  const [pendingDelete, setPendingDelete] = useState<{ id: number; title: string } | null>(null);
  const [input, setInput] = useState("");
  const [document, setDocument] = useState<PickedFile | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [model, setModel] = useState<string | null>(null);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [voiceMessage, setVoiceMessage] = useState("");
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const voice = useVoice(text => { setInput(v => v ? v + " " + text : text); textarea.current?.focus(); });
  const chat = useChat();
  const active = chat.conversations.find(c => c.id === chat.conversationId);

  useEffect(() => {
    if (initialId.current) {
      const id = Number(initialId.current);
      if (Number.isInteger(id) && id > 0) void chat.openConversation(id);
      initialId.current = null;
    }
  }, [chat.openConversation]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(API_URL + "/", { signal: controller.signal, cache: "no-store" })
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(d => { setModel(typeof d.model === "string" ? d.model : null); setConnected(true); })
      .catch(() => { if (!controller.signal.aborted) setConnected(false); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [chat.messages, chat.stage, chat.loadingChat]);
  useEffect(() => {
    const el = textarea.current;
    if (el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 160) + "px"; }
  }, [input]);
  useEffect(() => {
    if (voice.voiceError) setVoiceMessage(voice.voiceError);
  }, [voice.voiceError]);
  useEffect(() => {
    if (!voice.speaking) setPlayingIndex(null);
  }, [voice.speaking]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (chat.thinking) chat.stop();
        setPickerOpen(false); setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [chat.thinking, chat.stop]);

  function clearLocation() {
    if (window.location.search) window.history.replaceState(null, "", "/chat");
  }
  function startNew() {
    chat.newConversation(); clearLocation(); setInput(""); setDocument(null);
    setPickerOpen(false); setSidebarOpen(false); voice.stopSpeaking(); voice.cancelRecording();
  }
  function open(id: number) {
    clearLocation(); void chat.openConversation(id); setSidebarOpen(false); setInput(""); setDocument(null);
    setPickerOpen(false); voice.stopSpeaking(); voice.cancelRecording();
  }
  function send() {
    if (chat.send(input, { documentPath: document?.path })) {
      setInput(""); setDocument(null); setPickerOpen(false); setVoiceMessage(""); clearLocation();
    }
  }
  function choosePrompt(p: typeof prompts[number]) {
    setInput(p.prompt);
    if (p.title === "Analyze a document") setPickerOpen(true);
    textarea.current?.focus();
  }
  async function copyResponse(content: string, index: number) {
    try {
      await navigator.clipboard.writeText(content); setCopied(index);
      setTimeout(() => setCopied(null), 1800);
    } catch { setVoiceMessage("Clipboard access is unavailable."); }
  }
  function toggleMic() {
    setVoiceMessage("");
    if (!voice.settings.voiceEnabled) { setVoiceMessage("Enable voice in Settings to use the microphone."); return; }
    if (voice.recording) voice.stopRecording(); else void voice.startRecording();
  }
  function play(content: string, index: number) {
    if (voice.speaking && playingIndex === index) { voice.stopSpeaking(); return; }
    if (!voice.settings.voiceEnabled) { setVoiceMessage("Enable voice in Settings to play responses."); return; }
    setPlayingIndex(index); void voice.speak(content);
  }
  const visible = chat.conversations.filter(c => c.title.toLowerCase().includes(query.toLowerCase()));
  const empty = !chat.messages.length && !chat.loadingChat;
  return <div className="nx-workspace">
    <ConfirmDialog open={pendingDelete !== null} onClose={() => setPendingDelete(null)} title="Delete conversation?"
      onConfirm={() => { if (pendingDelete) void chat.removeConversation(pendingDelete.id); setPendingDelete(null); }}>
      {pendingDelete ? 'Delete "' + pendingDelete.title + '"? This cannot be undone.' : ""}
    </ConfirmDialog>
    {sidebarOpen && <button className="nx-scrim" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)}/>}
    <aside className={"nx-sidebar" + (sidebarOpen ? " nx-sidebar-open" : "")}>
      <div className="nx-brand">
          <Link href="/" className="nx-brand-link" aria-label="NEXUS home" onClick={() => setSidebarOpen(false)}>
          <NexusMark size={39}/>
          <div><strong>NEXUS</strong><span>AI WORKSPACE</span></div>
        </Link>
        <button className="nx-mobile-close nx-icon" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><PanelLeftClose size={18}/></button>
      </div>
      <button className="nx-new" onClick={startNew} aria-label="New conversation" title="New conversation"><Plus size={19}/> <span>New conversation</span></button>
      <div className="nx-side-section">
        <div className="nx-label">Workspace</div>
        <nav className="nx-nav" aria-label="Workspace navigation">
          {navigation.map(({ label, href, icon: Icon }) => <Link key={href} href={href} title={label} aria-label={label} onClick={() => setSidebarOpen(false)} className={href === "/chat" ? "nx-nav-active" : ""} aria-current={href === "/chat" ? "page" : undefined}>
            <Icon size={18}/><span>{label}</span>{href === "/chat" && <span className="nx-active-dot"/>}
          </Link>)}
        </nav>
      </div>
      <div className="nx-history">
        <div className="nx-history-heading"><span className="nx-label">Conversation history</span>
          <button className="nx-icon" onClick={() => { setSearchOpen(!searchOpen); setQuery(""); }} aria-label="Search conversations"><Search size={16}/></button>
        </div>
        {searchOpen && <input className="nx-history-search" autoFocus placeholder="Search conversations" value={query} onChange={e => setQuery(e.target.value)}/>}
        <div className="nx-history-scroll">
          {chat.loadingList && <LoadingSkeleton label="Loading history"/>}
          {!chat.loadingList && visible.length === 0 && <p className="nx-side-empty">{query ? "No matching conversations." : "Your conversations will appear here."}</p>}
          {(["Today", "Yesterday", "Earlier"] as const).map(group => {
            const items = visible.filter(c => dateGroup(c.updated_at) === group);
            return items.length > 0 && <div key={group} className="nx-history-group">
              <div className="nx-date-group">{group}</div>
              {items.map(c => <div className={"nx-history-item" + (chat.conversationId === c.id ? " selected" : "")} key={c.id}>
                <button className="nx-history-link" onClick={() => open(c.id)}><MessageSquare size={15}/><span>{c.title}</span></button>
                <button className="nx-delete" aria-label={"Delete " + c.title} onClick={() => setPendingDelete({ id: c.id, title: c.title })}><Trash2 size={14}/></button>
              </div>)}
            </div>;
          })}
        </div>
      </div>
      <div className="nx-side-bottom">
        <Link href="/settings" className="nx-settings"><span className="nx-settings-icon"><Settings size={19}/></span><span><strong>Workspace settings</strong><small>Preferences &amp; system</small></span><ChevronRight size={16}/></Link>
      </div>
    </aside>

    <section className="nx-main">
      <header className="nx-header">
        <div className="nx-breadcrumb">
          <button className="nx-mobile-menu nx-icon" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar"><Menu size={20}/></button>
          <button className="nx-tablet-menu nx-icon" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Expand navigation" aria-expanded={sidebarOpen}><Menu size={20}/></button>
          <span className="nx-crumb-parent">Workspace</span><ChevronRight size={15} className="nx-crumb-arrow"/>
          <strong>AI Chat</strong>
        </div>
        <div className="nx-header-right">
          <div className="nx-model" title="Configured local model"><span className="nx-model-icon"><Brain size={15}/></span><span>{model || "Local model"}</span></div>
          <span className="nx-header-divider"/>
          <span className="nx-connection"><i className={connected === true ? "online" : ""}/>{connected === null ? "Connecting" : connected ? "Connected" : "Offline"}</span>
        </div>
      </header>
      <div className="nx-scroll" ref={scroll}>
        {empty ? <div className="nx-welcome">
          <div className="nx-welcome-inner">
            <NexusArtwork/>
            <div className="nx-eyebrow"><span/> NEXUS AI ASSISTANT <span/></div>
            <h1>What can I help you with?</h1>
            <p className="nx-intro">Your intelligent workspace for ideas, answers, and everyday tasks.</p>
            <div className="nx-prompt-grid">
              {prompts.map(p => <button key={p.title} className="nx-prompt" onClick={() => choosePrompt(p)}>
                <span className={"nx-prompt-icon " + p.color}><p.icon size={21} strokeWidth={1.7}/></span>
                <span className="nx-prompt-text"><strong>{p.title}</strong><small>{p.description}</small></span>
                <ArrowRight className="nx-prompt-arrow" size={16}/>
              </button>)}
            </div>
          </div>
        </div> : <div className="nx-transcript">
          <div className="nx-thread-title"><span>Conversation</span><h1>{active?.title || "New conversation"}</h1></div>
          {chat.loadingChat && <LoadingSkeleton label="Loading conversation" variant="messages"/>}
          {chat.messages.map((m, i) => m.role === "user" ?
            <div className="nx-user-row" key={m.id || i}>
              <div className="nx-user-bubble"><div className="nx-user-content">{m.content}</div>{m.documentPath && <small><Paperclip size={13}/> Document attached</small>}</div>
              <time>{formatTime(m.createdAt)}</time>
              {m.failure && <div className="nx-failure"><CircleAlert size={15}/> {m.failure} <button onClick={() => void chat.retry()} disabled={chat.thinking}><RotateCcw size={14}/> Retry</button></div>}
            </div> :
            <article className="nx-assistant" key={m.id || i}>
              <div className="nx-assistant-avatar"><NexusMark size={30}/></div>
              <div className="nx-assistant-body">
                <div className="nx-assistant-meta"><strong>NEXUS</strong><time>{formatTime(m.createdAt)}</time></div>
                <ChatMarkdown content={m.content} sources={m.sources}/>
                {m.note && <p className="nx-note">{m.note}</p>}
                {!!m.sources?.length && <div className="nx-sources"><div><Globe size={15}/> Sources</div>
                  {m.sources.map((s, n) => domain(s.url) && <a href={s.url} target="_blank" rel="noreferrer" key={s.url + n}>
                    <span className="nx-source-num">{n + 1}</span><span><strong>{s.title}</strong><small>{domain(s.url)}</small></span><ArrowRight size={14}/>
                  </a>)}
                </div>}
                <div className="nx-actions">
                  <button onClick={() => void copyResponse(m.content, i)}>{copied === i ? <Check size={15}/> : <Copy size={15}/>} {copied === i ? "Copied" : "Copy"}</button>
                  {i === chat.messages.length - 1 && <button onClick={chat.regenerate} disabled={chat.thinking}><RotateCcw size={15}/> Regenerate</button>}
                  <button onClick={() => play(m.content, i)}>{voice.speaking && playingIndex === i ? <VolumeX size={15}/> : <Volume2 size={15}/>} {voice.speaking && playingIndex === i ? "Stop audio" : "Listen"}</button>
                </div>
              </div>
            </article>
          )}
          {chat.stage && <div className="nx-progress" role="status"><div className="nx-assistant-avatar"><NexusMark size={30}/></div><span className="nx-dots"><i/><i/><i/></span>{stageText[chat.stage]}…</div>}
        </div>}
      </div>
      <div className="nx-composer-area">
        <div className="nx-composer-wrap">
          {chat.error && <div className="nx-error" role="alert"><CircleAlert size={16}/> {chat.error}<button onClick={() => void chat.refreshConversations()}>Refresh</button></div>}
          {(voiceMessage || voice.recording || voice.transcribing) && <div className="nx-voice-status" role="status">
            <AudioLines size={15}/>{voice.recording ? "Listening… click the microphone to finish." : voice.transcribing ? "Transcribing audio…" : voiceMessage}
            {voiceMessage && <button onClick={() => setVoiceMessage("")} aria-label="Dismiss voice message"><X size={14}/></button>}
          </div>}
          {pickerOpen && <div className="nx-picker"><div><strong>Attach a document</strong><button className="nx-icon" onClick={() => setPickerOpen(false)} aria-label="Close documents"><X size={16}/></button></div>
            <DocumentPicker selected={document} onSelect={setDocument} open={pickerOpen} onOpenChange={setPickerOpen}/>
          </div>}
          <div className="nx-composer">
            {document && <div className="nx-attachment"><FileText size={14}/>{document.name}<button onClick={() => setDocument(null)} aria-label="Remove attachment"><X size={14}/></button></div>}
            <textarea ref={textarea} value={input} onChange={e => setInput(e.target.value)} rows={1}
              placeholder="Message NEXUS…" aria-label="Message NEXUS"
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !window.matchMedia("(pointer: coarse)").matches) { e.preventDefault(); if (!chat.thinking) send(); } }}/>
            <div className="nx-compose-tools">
              <div className="nx-tool-group">
                <button className={"nx-tool" + (pickerOpen ? " on" : "")} onClick={() => setPickerOpen(!pickerOpen)} title="Attach document" aria-label="Attach document"><Paperclip size={19}/></button>
                <span className="nx-tool-divider"/>
                <button className={"nx-tool" + (voice.recording ? " recording" : "")} onClick={toggleMic} disabled={chat.thinking || voice.transcribing} title={voice.recording ? "Stop recording" : "Voice input"} aria-label={voice.recording ? "Stop recording" : "Voice input"}>{voice.recording ? <Square size={17}/> : <Mic size={19}/>}</button>
                <span className="nx-voice-label">{voice.recording ? "Listening" : voice.transcribing ? "Transcribing" : "Voice input"}</span>
              </div>
              {chat.thinking ? <button className="nx-send" onClick={chat.stop} aria-label="Stop generation" title="Stop generation"><Square size={17} fill="currentColor"/></button>
                : <button className="nx-send" onClick={send} disabled={!input.trim()} aria-label="Send message" title="Send message"><ArrowRight size={20}/></button>}
            </div>
          </div>
          <div className="nx-composer-foot"><span className="nx-keyboard-hint"><kbd>Enter</kbd> to send <b>·</b> <kbd>Shift + Enter</kbd> for new line</span><span className="nx-touch-hint">Use the send button to submit</span><span className="nx-foot-brand"><span/> NEXUS workspace</span></div>
        </div>
      </div>
    </section>
  </div>;
}

export default function ChatPage() {
  return <Suspense fallback={<div className="nx-workspace nx-loading"><LoadingSkeleton label="Loading workspace" variant="messages"/></div>}><ChatWorkspace/></Suspense>;
}

