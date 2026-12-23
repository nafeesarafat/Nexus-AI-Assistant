"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, Menu, Plus, Search, Settings2, UserRound, X, PanelLeftOpen, PanelLeftClose, MessageSquare, Trash2 } from "lucide-react";
import { NexusMark } from "@/components/NexusMark";
import { workspaceLinks } from "@/components/WorkspaceMenu";
import { Modal, ConfirmDialog } from "@/components/shared/Modal";
import { apiJson } from "@/lib/api/config";
import { useSystemStatus } from "@/lib/hooks/useSystemStatus";
import { applyWorkspacePreferences, readWorkspacePreferences } from "@/lib/workspacePreferences";
import type { Conversation } from "@/lib/useChat";
import "./app-shell.css";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, connection, refresh } = useSystemStatus();
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 701px) and (max-width: 900px)");
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [profile, setProfile] = useState(false);
  const [query, setQuery] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [historyState, setHistoryState] = useState<"loading" | "ready" | "error">("loading");
  const [pending, setPending] = useState<Conversation | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    applyWorkspacePreferences();
    window.addEventListener("storage", applyWorkspacePreferences);
    window.addEventListener("nexus-workspace-preferences", applyWorkspacePreferences);
    return () => {
      window.removeEventListener("storage", applyWorkspacePreferences);
      window.removeEventListener("nexus-workspace-preferences", applyWorkspacePreferences);
    };
  }, []);
  useEffect(() => {
    if (!pathname || sessionStorage.getItem("nexus-started")) return;
    sessionStorage.setItem("nexus-started", "true");
    const page = readWorkspacePreferences().startPage;
    if (pathname === "/" && page !== "home") router.replace("/" + page);
  }, [pathname, router]);
  useEffect(() => {
    const controller = new AbortController();
    setHistoryState("loading");
    apiJson<{ conversations: Conversation[] }>("/api/conversations", { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.conversations)) throw new Error();
        setConversations(data.conversations); setHistoryState("ready");
      }).catch(() => { if (!controller.signal.aborted) setHistoryState("error"); });
    return () => controller.abort();
  }, [pathname, revision]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); setSearch(true); setQuery("");
      }
      if (event.key === "Escape") { setDrawer(false); setProfile(false); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  async function remove() {
    if (!pending) return;
    try {
      await apiJson("/api/conversations/" + pending.id, { method: "DELETE" });
      setConversations(list => list.filter(c => c.id !== pending.id));
      setPending(null); setError(""); setRevision(n => n + 1);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to delete conversation."); setPending(null); }
  }
  useEffect(() => {
    const refreshHistory = () => setRevision(n => n + 1);
    window.addEventListener("nexus-history-changed", refreshHistory);
    return () => window.removeEventListener("nexus-history-changed", refreshHistory);
  }, []);
  const results = conversations.filter(c => c.title.toLowerCase().includes(query.toLowerCase()));
  const title = workspaceLinks.find(l => l.href === pathname)?.label || "Workspace";
  return <div className={"nexus-shell" + (compact ? " is-compact" : "") + (drawer ? " drawer-open" : "")}>
    {drawer && <button className="ns-scrim" aria-label="Close navigation" onClick={() => setDrawer(false)}/>}
    <aside className="ns-sidebar">
      <div className="ns-brand-row">
        <Link href="/" className="ns-brand" onClick={() => setDrawer(false)}><NexusMark size={39}/><span><strong>NEXUS</strong><small>AI WORKSPACE</small></span></Link>
        <button className="ns-rail" title={compact ? "Expand sidebar" : "Collapse sidebar"} aria-label={compact ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCompact(!compact)}>{compact ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button>
        <button className="ns-mobile-close" aria-label="Close navigation" onClick={() => setDrawer(false)}><X size={20}/></button>
      </div>
      <a className="ns-new" href="/chat" title="New chat" onClick={() => setDrawer(false)}><Plus size={19}/><span>New chat</span></a>
      <div className="ns-label">WORKSPACE</div>
      <nav className="ns-nav" aria-label="Workspace navigation">
        {workspaceLinks.map(({ label, href, icon: Icon }) => <Link href={href} key={href} title={label} aria-label={label} aria-current={pathname === href ? "page" : undefined} onClick={() => setDrawer(false)}><Icon size={19} strokeWidth={1.7}/><span>{label}</span>{pathname === href && <i/>}</Link>)}
      </nav>
      <div className="ns-history">
        <div className="ns-history-head"><span className="ns-label">RECENT CHATS</span><button title="Search conversations" aria-label="Search conversations" onClick={() => { setQuery(""); setSearch(true); }}><Search size={16}/></button></div>
        <div className="ns-history-list">
          {historyState === "loading" && <p>Loading history…</p>}
          {historyState === "error" && <p>History unavailable <button onClick={() => setRevision(n => n + 1)}>Retry</button></p>}
          {historyState === "ready" && !conversations.length && <p>No saved conversations yet.</p>}
          {conversations.map(c => <div className="ns-history-row" key={c.id}><a href={"/chat?id=" + c.id}><MessageSquare size={15}/><span>{c.title}</span></a><button aria-label={"Delete " + c.title} title="Delete conversation" onClick={() => setPending(c)}><Trash2 size={14}/></button></div>)}
        </div>
      </div>
      <div className="ns-sidebar-foot">
        <button className="ns-profile" onClick={() => setProfile(!profile)} aria-expanded={profile}><span className="ns-avatar"><UserRound size={18}/></span><span><strong>Local workspace</strong><small>Device preferences</small></span><ChevronRight size={16}/></button>
        <div className="ns-connection"><i className={connection}/><span>Backend {connection}</span></div>
      </div>
    </aside>
    <section className="ns-main">
      <header className="ns-top">
        <div className="ns-top-title"><button className="ns-menu" aria-label="Open navigation" onClick={() => setDrawer(true)}><Menu size={21}/></button><span>Workspace</span><ChevronRight size={14}/><strong>{title}</strong></div>
        <div className="ns-top-actions">
          <span className="ns-model" title="Configured model">{status?.model || "Model unavailable"}</span>
          <button className="ns-top-status" onClick={refresh} title="Refresh backend status"><i className={connection}/><span>{connection}</span></button>
          <button aria-label="Search workspace" title="Search (Ctrl+K)" onClick={() => { setQuery(""); setSearch(true); }}><Search size={19}/></button>
          <Link href="/settings" aria-label="Settings" title="Settings"><Settings2 size={19}/></Link>
          <button className="ns-top-avatar" aria-label="Profile menu" onClick={() => setProfile(!profile)}><UserRound size={17}/></button>
        </div>
      </header>
      <div className="ns-content" key={pathname}>{children}</div>
    </section>
    {profile && <div className="ns-profile-menu"><strong>Local workspace</strong><span>Device preferences</span><Link href="/settings" onClick={() => setProfile(false)}><Settings2 size={16}/> Workspace settings</Link><button onClick={() => setProfile(false)}><X size={15}/> Close</button></div>}
    <Modal open={search} onClose={() => setSearch(false)} label="Search workspace" className="ns-search-dialog">
      <div className="ns-dialog-head"><strong>Search workspace</strong><button aria-label="Close search" onClick={() => setSearch(false)}><X size={18}/></button></div>
      <input autoFocus placeholder="Search conversations or pages…" value={query} onChange={e => setQuery(e.target.value)}/>
      <div className="ns-search-results">
        {workspaceLinks.filter(l => l.label.toLowerCase().includes(query.toLowerCase())).map(({ href, label, icon: Icon }) => <Link key={href} href={href} onClick={() => setSearch(false)}><Icon size={17}/>{label}</Link>)}
        {results.map(c => <a key={c.id} href={"/chat?id=" + c.id}><MessageSquare size={16}/>{c.title}</a>)}
        {!results.length && query && <p>No matching conversations.</p>}
      </div>
    </Modal>
    <ConfirmDialog open={!!pending} onClose={() => setPending(null)} onConfirm={() => void remove()} title="Delete conversation?">{pending?.title}</ConfirmDialog>
    {error && <div className="ns-toast" role="alert">{error}<button onClick={() => setError("")}>Dismiss</button></div>}
  </div>;
}


