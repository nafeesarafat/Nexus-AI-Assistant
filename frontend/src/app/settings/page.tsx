"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft, AudioLines, Bot, Check, ChevronDown, CircleHelp, Cpu, Globe2,
  Layers3, Mic, Monitor, PanelLeftClose, PanelLeftOpen, RotateCcw, Settings2, SlidersHorizontal, Sparkles,
  Volume2, type LucideIcon,
} from "lucide-react";
import { NexusMark } from "@/components/NexusMark";
import { WorkspaceMenu } from "@/components/WorkspaceMenu";
import { apiJson } from "@/lib/api/config";
import { getVoiceStatus, type VoiceLanguage, type VoiceStatusResult } from "@/lib/voice";
import { useVoiceSettings } from "@/lib/useVoice";
import {
  readWorkspacePreferences, saveWorkspacePreferences, workspaceDefaults,
  type WorkspacePreferences,
} from "@/lib/workspacePreferences";
import "./settings.css";

type Section = "general" | "ai" | "voice" | "intelligence" | "desktop";
type Runtime = {
  web_search_enabled: boolean;
  search_result_limit: number;
  memory_enabled: boolean;
  history_messages: number;
  temperature: number;
  context_size: number;
};
type Status = {
  backend: string;
  ollama: string;
  model: string;
  model_available: boolean;
  installed_models: string[];
  web_search: { enabled: boolean; available: boolean };
};
const sections: { id: Section; label: string; detail: string; icon: LucideIcon }[] = [
  { id: "general", label: "General", detail: "Appearance and behavior", icon: SlidersHorizontal },
  { id: "ai", label: "AI configuration", detail: "Model and generation", icon: Bot },
  { id: "voice", label: "Voice", detail: "Speech and playback", icon: Mic },
  { id: "intelligence", label: "Intelligence", detail: "Search and memory", icon: Sparkles },
  { id: "desktop", label: "Desktop", detail: "Application integration", icon: Monitor },
];
const descriptions: Record<Section, string> = {
  general: "Personalize the appearance and everyday behavior of your workspace.",
  ai: "Inspect your local model connection and tune response generation.",
  voice: "Manage speech recognition, playback, and available voices.",
  intelligence: "Configure how search and saved context inform responses.",
  desktop: "Review application startup and desktop integration.",
};

const request = apiJson;

function Card({ icon: Icon, title, description, children }: {
  icon: LucideIcon; title: string; description: string; children: React.ReactNode;
}) {
  return <section className="sp-card">
    <div className="sp-card-heading"><span className="sp-card-icon"><Icon size={19}/></span>
      <div><h2>{title}</h2><p>{description}</p></div>
    </div>
    <div className="sp-card-content">{children}</div>
  </section>;
}
function Row({ title, detail, children }: { title: string; detail: string; children: React.ReactNode }) {
  return <div className="sp-row"><div className="sp-row-copy"><h3>{title}</h3><p>{detail}</p></div><div className="sp-row-control">{children}</div></div>;
}
function Select({ label, value, options, onChange, disabled = false }: {
  label: string; value: string; options: { value: string; label: string }[];
  onChange: (value: string) => void; disabled?: boolean;
}) {
  const choices = options.some(o => o.value === value) ? options : [...options, { value, label: value }];
  return <div className="sp-select"><select aria-label={label} value={value} onChange={e => onChange(e.target.value)} disabled={disabled}>
    {choices.map(o => <option value={o.value} key={o.value}>{o.label}</option>)}
  </select><ChevronDown size={15}/></div>;
}
function Toggle({ label, checked, onChange, disabled = false }: {
  label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} disabled={disabled}
    className={"sp-toggle" + (checked ? " on" : "")} onClick={() => onChange(!checked)}><span/></button>;
}
function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "good" | "neutral" | "warn" }) {
  return <span className={"sp-badge " + tone}><i/>{children}</span>;
}
const startOptions = [
  { value: "home", label: "Command center" }, { value: "chat", label: "AI Chat" }, { value: "voice", label: "Voice studio" },
];

export default function SettingsPage() {
  const [section, setSection] = useState<Section>("general");
  const [railExpanded, setRailExpanded] = useState(false);
  const [local, setLocal] = useState<WorkspacePreferences>(workspaceDefaults);
  const voice = useVoiceSettings();
  const [runtime, setRuntime] = useState<Runtime | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatusResult | null>(null);
  const [desktopBackend, setDesktopBackend] = useState<"checking" | "online" | "offline">("checking");
  const [desktop, setDesktop] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setLocal(readWorkspacePreferences());
    setDesktop(window.nexusDesktop?.isDesktop === true);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    setLoading(true); setFailure(""); setStatus(null); setRuntime(null); setVoiceStatus(null);
    setDesktopBackend("checking");
    const preferences = request<Runtime>("/api/settings", { signal })
      .then(setRuntime).catch(() => { if (!signal.aborted) setFailure("Backend preferences are unavailable. Check the connection and retry."); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    void preferences;
    request<Status>("/api/status", { signal }).then(setStatus).catch(() => {});
    getVoiceStatus(signal).then(setVoiceStatus).catch(() => {});
    request<{ success: boolean }>("/api/automation/system", { signal })
      .then(r => setDesktopBackend(r.success ? "online" : "offline"))
      .catch(() => { if (!signal.aborted) setDesktopBackend("offline"); });
    return () => controller.abort();
  }, [revision]);

  const saveLocal = (change: Partial<WorkspacePreferences>) => {
    const next = { ...local, ...change };
    try {
      saveWorkspacePreferences(next); setLocal(next); setNotice("Workspace preferences saved."); setFailure("");
    } catch { setFailure("Unable to save local preferences."); }
  };
  const saveRuntime = useCallback(async (change: Partial<Runtime>) => {
    setSaving(true); setFailure(""); setNotice("");
    try {
      const result = await request<Runtime>("/api/settings", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change),
      });
      setRuntime(result); setNotice("Backend preferences saved.");
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Unable to save preferences.");
    } finally { setSaving(false); }
  }, []);
  const selected = sections.find(s => s.id === section)!;
  const runtimeDisabled = !runtime || saving;
  const connection = runtime || status ? "Online" : loading ? "Checking" : "Offline";

  return <div className="sp-page">
    <header className="sp-header">
      <WorkspaceMenu/>
      <a className="sp-brand" href="/" aria-label="NEXUS home"><NexusMark size={38}/><span>NEXUS <b>AI</b></span></a>
      <span className="sp-divider"/>
      <span className="sp-crumb">Workspace <span>/</span> <strong>Settings</strong></span>
      <a className="sp-back" href="/chat"><ArrowLeft size={15}/> Back to workspace</a>
    </header>
    <div className={"sp-layout" + (railExpanded ? " sp-rail-expanded" : "")}>
      <aside className="sp-sidebar">
        <button className="sp-rail-toggle" onClick={() => setRailExpanded(v => !v)} aria-expanded={railExpanded} aria-label={railExpanded ? "Collapse settings navigation" : "Expand settings navigation"}>
          {railExpanded ? <PanelLeftClose size={19}/> : <PanelLeftOpen size={19}/>}
        </button>
        <div className="sp-sidebar-title"><span className="sp-sidebar-icon"><Settings2 size={21}/></span><div><h2>Settings</h2><p>Workspace preferences</p></div></div>
        <div className="sp-nav-label">CATEGORIES</div>
        <nav className="sp-nav" aria-label="Settings categories">
          {sections.map(({ id, label, detail, icon: Icon }) => <button key={id} title={label} aria-label={label} onClick={() => { setSection(id); setNotice(""); }}
            className={section === id ? "active" : ""} aria-current={section === id ? "page" : undefined}>
            <Icon size={19}/><span><strong>{label}</strong><small>{detail}</small></span>{section === id && <i/>}
          </button>)}
        </nav>
        <div className="sp-sidebar-bottom"><span className="sp-nav-label">CONNECTION</span>
          <div><Badge tone={connection === "Online" ? "good" : connection === "Offline" ? "warn" : "neutral"}>Backend {connection.toLowerCase()}</Badge></div>
          <button onClick={() => setRevision(n => n + 1)}><RotateCcw size={14}/> Refresh status</button>
        </div>
      </aside>
      <main className="sp-main">
        <div className="sp-content">
          <div className="sp-mobile-category">
            <label htmlFor="settings-category">Settings category</label>
            <select id="settings-category" value={section} onChange={e => { setSection(e.target.value as Section); setNotice(""); }}>
              {sections.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
          <div className="sp-intro">
            <div className="sp-eyebrow"><span/> WORKSPACE SETTINGS</div>
            <h1>{selected.label}</h1><p>{descriptions[section]}</p>
          </div>
          {failure && <div className="sp-message error" role="alert">{failure}<button onClick={() => setRevision(n => n + 1)}>Retry</button></div>}
          {notice && <div className="sp-message" role="status"><Check size={16}/>{notice}</div>}

          {section === "general" && <div className="sp-stack">
            <Card icon={Layers3} title="Appearance" description="Choose a color palette for your workspace.">
              <div className="sp-theme-grid">
                {(["midnight", "graphite"] as const).map(theme => <button key={theme}
                  className={"sp-theme " + (local.theme === theme ? "selected" : "")}
                  onClick={() => saveLocal({ theme })} aria-pressed={local.theme === theme}>
                  <span className={"sp-preview " + theme}><span className="sp-preview-rail"><i/><i/><i/></span><span className="sp-preview-main"><i/><i/><i/></span></span>
                  <span className="sp-theme-caption"><strong>{theme === "midnight" ? "Midnight" : "Graphite"}</strong><span className="sp-radio">{local.theme === theme && <Check size={12}/>}</span></span>
                </button>)}
              </div>
            </Card>
            <Card icon={SlidersHorizontal} title="Workspace behavior" description="Set defaults for this device.">
              <Row title="Startup page" detail="Open this page when a new workspace session starts.">
                <Select label="Startup page" value={local.startPage} options={startOptions} onChange={v => saveLocal({ startPage: v as WorkspacePreferences["startPage"] })}/>
              </Row>
              <Row title="Reduced motion" detail="Minimize interface animations and transitions.">
                <Toggle label="Reduced motion" checked={local.reducedMotion} onChange={v => saveLocal({ reducedMotion: v })}/>
              </Row>
              <Row title="Interface language" detail="The interface currently supports English. Voice recognition has its own language setting.">
                <span className="sp-value">English</span>
              </Row>
            </Card>
          </div>}

          {section === "ai" && <div className="sp-stack">
            <Card icon={Bot} title="Model connection" description="Live information from the local AI runtime.">
              <Row title="Backend connection" detail="FastAPI service connection."><Badge tone={connection === "Online" ? "good" : "warn"}>{connection}</Badge></Row>
              <Row title="Ollama connection" detail="Local model server status."><Badge tone={status?.ollama === "online" ? "good" : "warn"}>{status?.ollama || "Unknown"}</Badge></Row>
              <Row title="Current model" detail="Configured on the backend through OLLAMA_MODEL."><span className="sp-value">{status?.model || "Unavailable"}</span></Row>
              <Row title="Model availability" detail="Checks the configured model against installed models.">
                <Badge tone={status?.model_available ? "good" : "warn"}>{status ? status.model_available ? "Available" : "Unavailable" : "Unknown"}</Badge>
              </Row>
            </Card>
            <Card icon={Cpu} title="Generation" description="Applied to new Ollama responses.">
              <Row title="Temperature" detail="Higher values increase response variation.">
                <Select label="Temperature" value={String(runtime?.temperature ?? "")} disabled={runtimeDisabled}
                  options={[0, .35, .7, 1, 1.5, 2].map(n => ({ value: String(n), label: String(n) }))}
                  onChange={v => void saveRuntime({ temperature: Number(v) })}/>
              </Row>
              <Row title="Context size" detail="Maximum context window requested from Ollama, in tokens.">
                <Select label="Context size" value={String(runtime?.context_size ?? "")} disabled={runtimeDisabled}
                  options={[1024, 2048, 4096, 8192, 16384, 32768].map(n => ({ value: String(n), label: n.toLocaleString() + " tokens" }))}
                  onChange={v => void saveRuntime({ context_size: Number(v) })}/>
              </Row>
            </Card>
          </div>}

          {section === "voice" && <div className="sp-stack">
            <Card icon={AudioLines} title="Speech services" description="Availability reported by the voice backend.">
              <Row title="Speech recognition" detail={voiceStatus ? voiceStatus.speech_to_text.engine + " · model " + voiceStatus.speech_to_text.model : "Whisper configuration status."}>
                <Badge tone={voiceStatus ? "good" : "warn"}>{voiceStatus ? "Configured" : "Unknown"}</Badge>
              </Row>
              <Row title="Text to speech" detail={voiceStatus ? voiceStatus.text_to_speech.engine + " synthesis engine." : "Piper configuration status."}>
                <Badge tone={voiceStatus ? "good" : "warn"}>{voiceStatus ? "Configured" : "Unknown"}</Badge>
              </Row>
              <Row title="English voice" detail="Piper model file availability."><Badge tone={voiceStatus?.text_to_speech.english_available ? "good" : "warn"}>{voiceStatus ? voiceStatus.text_to_speech.english_available ? "Available" : "Unavailable" : "Unknown"}</Badge></Row>
              <Row title="Bengali voice" detail="Bangladesh Bengali Piper model file availability."><Badge tone={voiceStatus?.text_to_speech.bengali_available ? "good" : "warn"}>{voiceStatus ? voiceStatus.text_to_speech.bengali_available ? "Available" : "Unavailable" : "Unknown"}</Badge></Row>
            </Card>
            <Card icon={Volume2} title="Voice preferences" description="Defaults for voice input and chat playback on this device.">
              <Row title="Default voice language" detail="Language used for speech recognition.">
                <Select label="Default voice language" value={voice.settings.language}
                  options={[{ value: "auto", label: "Auto detect" }, { value: "en", label: "English" }, { value: "bn", label: "বাংলা · Bangladesh" }]}
                  onChange={v => { voice.updateSettings({ language: v as VoiceLanguage }); setNotice("Voice preferences saved."); }}/>
              </Row>
              <Row title="Voice enabled" detail="Allow voice input and playback in chat."><Toggle label="Voice enabled" checked={voice.settings.voiceEnabled}
                onChange={v => { voice.updateSettings({ voiceEnabled: v }); setNotice("Voice preferences saved."); }}/></Row>
              <Row title="Automatic speech" detail="Read chat responses aloud when voice is enabled."><Toggle label="Automatic speech" checked={voice.settings.autoSpeak}
                disabled={!voice.settings.voiceEnabled} onChange={v => { voice.updateSettings({ autoSpeak: v }); setNotice("Voice preferences saved."); }}/></Row>
            </Card>
          </div>}

          {section === "intelligence" && <div className="sp-stack">
            <Card icon={Globe2} title="Web search" description="Control live search for time-sensitive questions.">
              <Row title="Web search" detail="Allow the assistant to search when a question needs current information.">
                <Toggle label="Web search" checked={runtime?.web_search_enabled ?? false} disabled={runtimeDisabled}
                  onChange={v => void saveRuntime({ web_search_enabled: v })}/>
              </Row>
              <Row title="Search result limit" detail="Maximum number of results requested per search.">
                <Select label="Search result limit" value={String(runtime?.search_result_limit ?? "")} disabled={runtimeDisabled || !runtime?.web_search_enabled}
                  options={Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
                  onChange={v => void saveRuntime({ search_result_limit: Number(v) })}/>
              </Row>
            </Card>
            <Card icon={Layers3} title="Memory and history" description="Manage context supplied to the model.">
              <Row title="Use saved memory" detail="Include saved memories in responses. Turning this off keeps stored memories intact.">
                <Toggle label="Use saved memory" checked={runtime?.memory_enabled ?? false} disabled={runtimeDisabled}
                  onChange={v => void saveRuntime({ memory_enabled: v })}/>
              </Row>
              <Row title="Conversation context" detail="Maximum previous messages included in a response. Saved conversations remain available.">
                <Select label="Conversation context" value={String(runtime?.history_messages ?? "")} disabled={runtimeDisabled}
                  options={[1, 5, 10, 20, 30, 50].map(n => ({ value: String(n), label: n + " messages" }))}
                  onChange={v => void saveRuntime({ history_messages: Number(v) })}/>
              </Row>
            </Card>
          </div>}

          {section === "desktop" && <div className="sp-stack">
            <Card icon={Monitor} title="Application behavior" description="Launch preferences for this workspace.">
              <Row title="Launch page" detail="Page opened on a new workspace session.">
                <Select label="Launch page" value={local.startPage} options={startOptions} onChange={v => saveLocal({ startPage: v as WorkspacePreferences["startPage"] })}/>
              </Row>
              <Row title="Launch at sign-in" detail="Automatic operating-system startup is not managed by NEXUS."><span className="sp-value muted">Unavailable</span></Row>
            </Card>
            <Card icon={Settings2} title="Desktop integration" description="Runtime capabilities and automation availability.">
              <Row title="Desktop runtime" detail="Detected from the application environment."><Badge tone={desktop ? "good" : "neutral"}>{desktop ? "Electron" : "Browser"}</Badge></Row>
              <Row title="Automation service" detail="Local backend system-information service."><Badge tone={desktopBackend === "online" ? "good" : "warn"}>{desktopBackend}</Badge></Row>
              <Row title="Automation permissions" detail="Runtime permission preferences are not exposed by the backend."><span className="sp-value muted">Unavailable</span></Row>
            </Card>
          </div>}
          <div className="sp-footnote"><CircleHelp size={15}/><span>Workspace preferences are saved on this device. AI and intelligence preferences are saved by the backend.</span></div>
        </div>
      </main>
    </div>
  </div>;
}
