"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, AudioLines, Bot, Brain, Cpu, FileText, Globe, MessageSquare, Mic, Monitor, RefreshCw, Trash2, Zap, type LucideIcon } from "lucide-react";
import { useSystemStatus } from "@/lib/hooks/useSystemStatus";
import { apiJson } from "@/lib/api/config";
import { formatTime, type Conversation } from "@/lib/useChat";
import { ConfirmDialog } from "@/components/shared/Modal";
import "./dashboard.css";

const actions: { title: string; detail: string; href: string; icon: LucideIcon }[] = [
  { title: "Start AI Chat", detail: "Ask, explore and create", href: "/chat", icon: MessageSquare },
  { title: "Voice Assistant", detail: "Speak with NEXUS", href: "/voice", icon: Mic },
  { title: "Analyze Document", detail: "Explore your local files", href: "/documents", icon: FileText },
  { title: "System Automation", detail: "Manage desktop tasks", href: "/automation", icon: Zap },
];
const capabilities: { title: string; icon: LucideIcon; href: string }[] = [
  { title: "AI Chat", icon: Bot, href: "/chat" }, { title: "Web Intelligence", icon: Globe, href: "/settings" },
  { title: "Voice Interaction", icon: AudioLines, href: "/voice" }, { title: "Document Intelligence", icon: FileText, href: "/documents" },
  { title: "Memory", icon: Brain, href: "/memory" }, { title: "Desktop Automation", icon: Monitor, href: "/automation" },
];

function CoreVisual({ online }: { online: boolean }) {
  return <div className={"dash-core" + (online ? " core-online" : "")} aria-hidden="true">
    <div className="core-halo"/>
    <svg viewBox="0 0 260 260" className="core-svg">
      <defs>
        <linearGradient id="core-line" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#00D9FF"/><stop offset=".55" stopColor="#176BFF"/><stop offset="1" stopColor="#9B6BFF"/></linearGradient>
      </defs>
      <g fill="none" stroke="url(#core-line)">
        <circle cx="130" cy="130" r="120" opacity=".22"/>
        <circle cx="130" cy="130" r="112" strokeDasharray="1 5" strokeWidth="3" opacity=".65"/>
        <circle cx="130" cy="130" r="101" strokeWidth="1" opacity=".35"/>
        <g className="core-orbit"><circle cx="130" cy="130" r="103" strokeWidth="2.5" strokeDasharray="108 15 36 490" opacity=".85"/><circle cx="130" cy="27" r="3" fill="#00d9ff"/></g>
        <circle cx="130" cy="130" r="86" strokeWidth="1" strokeDasharray="60 8 12 14" opacity=".65"/>
        <circle cx="130" cy="130" r="73" strokeWidth="1" opacity=".55"/>
        <path d="M130 72 180 101v58l-50 29-50-29v-58l50-29Z" strokeWidth="1.5"/>
        <path d="M104 151v-42l10-6 30 42v-39l11-6v42l-11 7-30-42v38Z" strokeWidth="2.5" fill="#10354b"/>
      </g>
      <g fill="#00d9ff"><circle cx="44" cy="63" r="2.5"/><circle cx="233" cy="164" r="2"/><circle cx="71" cy="222" r="2"/></g>
    </svg>
  </div>;
}

export default function Home() {
  const { status, voice, connection, refresh } = useSystemStatus();
  const [now, setNow] = useState<Date | null>(null);
  const [history, setHistory] = useState<Conversation[]>([]);
  const [historyState, setHistoryState] = useState<"loading" | "ready" | "error">("loading");
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState<Conversation | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { setNow(new Date()); const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    const controller = new AbortController();
    setHistoryState("loading");
    apiJson<{ conversations: Conversation[] }>("/api/conversations", { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) { setHistory(data.conversations); setHistoryState("ready"); } })
      .catch(() => { if (!controller.signal.aborted) setHistoryState("error"); });
    return () => controller.abort();
  }, [revision]);
  async function remove() {
    if (!pending) return;
    try { await apiJson("/api/conversations/" + pending.id, { method: "DELETE" }); setPending(null); setError(""); setRevision(n => n + 1); window.dispatchEvent(new Event("nexus-history-changed")); }
    catch (e) { setError(e instanceof Error ? e.message : "Delete failed."); setPending(null); }
  }
  const greeting = now ? now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening" : "Welcome";
  const services = [
    { label: "AI Engine", value: connection === "connected" ? "Connected" : connection, good: connection === "connected", icon: Activity },
    { label: "Ollama", value: status?.ollama || (connection === "loading" ? "Loading" : "Unavailable"), good: status?.ollama === "online", icon: Cpu },
    { label: "Active Model", value: status?.model || "Unavailable", good: !!status?.model_available, icon: Bot },
    { label: "Voice Engine", value: voice ? voice.status : connection === "loading" ? "Loading" : "Unavailable", good: voice?.status === "available", icon: AudioLines },
    { label: "Web Search", value: status ? status.web_search.available ? "Available" : "Unavailable" : "Unknown", good: !!status?.web_search.available, icon: Globe },
  ];
  return <main className="dashboard">
    <section className="dash-hero">
      <div className="dash-hero-copy">
        <div className="dash-eyebrow"><span/> NEXUS COMMAND CENTER</div>
        <h1>{greeting}<span className="dash-period">.</span></h1>
        <p>Your personal AI command center.</p>
        <div className="dash-meta">
          <span>{now?.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) || "Local date"}</span>
          <b/>
          <span>{now?.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) || "Local time"}</span>
        </div>
        <div className="dash-availability"><i className={status?.model_available && status.ollama === "online" ? "good" : ""}/>{status?.model_available && status.ollama === "online" ? "AI ready" : connection === "loading" ? "Checking availability" : "AI unavailable"}</div>
      </div>
      <div className="dash-core-wrap"><CoreVisual online={!!status?.model_available}/><span>AI CORE · {status?.model_available ? "STANDBY" : "OFFLINE"}</span></div>
    </section>
    <section className="dash-section">
      <div className="dash-section-head"><div><div className="dash-kicker">WORKSPACE</div><h2>Quick actions</h2></div></div>
      <div className="dash-actions">{actions.map(({ title, detail, href, icon: Icon }) => <Link href={href} key={title} className="dash-action">
        <span className="dash-action-icon"><Icon size={21} strokeWidth={1.7}/></span><ArrowRight className="dash-arrow" size={17}/>
        <strong>{title}</strong><small>{detail}</small>
      </Link>)}</div>
    </section>
    <section className="dash-section">
      <div className="dash-section-head"><div><div className="dash-kicker">LIVE SERVICES</div><h2>System status</h2></div>
        <button className="dash-refresh" onClick={refresh}><RefreshCw size={15}/> Refresh</button></div>
      <div className="dash-services">{services.map(({ label, value, good, icon: Icon }) => <div className="dash-service" key={label}>
        <Icon size={18} strokeWidth={1.7}/><span>{label}</span><strong><i className={good ? "good" : ""}/>{value}</strong>
      </div>)}</div>
    </section>
    <section className="dash-section">
      <div className="dash-section-head"><div><div className="dash-kicker">HISTORY</div><h2>Recent conversations</h2></div><Link className="dash-refresh" href="/chat">Open chat <ArrowRight size={15}/></Link></div>
      <div className="dash-history">
        {historyState === "loading" ? <p>Loading conversations…</p> : historyState === "error" ? <p>History unavailable. <button onClick={() => setRevision(n => n + 1)}>Retry</button></p> :
          !history.length ? <p>No saved conversations yet. Start a chat to begin.</p> :
          history.slice(0, 5).map(c => <div className="dash-history-row" key={c.id}>
            <a href={"/chat?id=" + c.id}><MessageSquare size={18}/><span><strong>{c.title}</strong><small>{c.last_message || "No messages yet"}</small></span><time>{formatTime(c.updated_at)}</time></a>
            <button aria-label={"Delete " + c.title} onClick={() => setPending(c)}><Trash2 size={16}/></button>
          </div>)}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
    <section className="dash-section"><div className="dash-section-head"><div><div className="dash-kicker">FEATURES</div><h2>NEXUS capabilities</h2></div></div>
      <div className="dash-capabilities">{capabilities.map(({ title, icon: Icon, href }) => <Link href={href} key={title}><Icon size={17}/>{title}</Link>)}</div>
    </section>
    <ConfirmDialog open={!!pending} onClose={() => setPending(null)} onConfirm={() => void remove()} title="Delete conversation?">{pending?.title}</ConfirmDialog>
  </main>;
}
