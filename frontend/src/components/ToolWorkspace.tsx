"use client";

import { useState } from "react";
import {
  ArrowUpRight, FileText, House, MemoryStick, MessageSquare, Mic, PanelLeftClose, PanelLeftOpen,
  Settings2, Zap, type LucideIcon,
} from "lucide-react";
import { NexusMark } from "@/components/NexusMark";
import { WorkspaceMenu } from "@/components/WorkspaceMenu";
import "./tool-workspace.css";

type Tool = "documents" | "memory" | "automation";
const navigation: { label: string; href: string; icon: LucideIcon; group: "workspace" | "tools" }[] = [
  { label: "Command center", href: "/", icon: House, group: "workspace" },
  { label: "AI Chat", href: "/chat", icon: MessageSquare, group: "workspace" },
  { label: "Voice studio", href: "/voice", icon: Mic, group: "workspace" },
  { label: "Document Reader", href: "/documents", icon: FileText, group: "tools" },
  { label: "Memory", href: "/memory", icon: MemoryStick, group: "tools" },
  { label: "Automation", href: "/automation", icon: Zap, group: "tools" },
];

export function ToolWorkspace({ active, title, description, action, children }: {
  active: Tool; title: string; description: string; action?: React.ReactNode; children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return <div className="tw-page">
    <header className="tw-header">
      <WorkspaceMenu/>
      <a href="/" className="tw-brand" aria-label="NEXUS home"><NexusMark size={38}/><span>NEXUS <b>AI</b></span></a>
      <span className="tw-divider"/>
      <div className="tw-breadcrumb">Workspace <span>/</span> <strong>{title}</strong></div>
      <a href="/chat" className="tw-header-link">Open chat <ArrowUpRight size={15}/></a>
    </header>
    <div className={"tw-layout" + (expanded ? " tw-rail-expanded" : "")}>
      <aside className="tw-sidebar">
        <button className="tw-rail-toggle" onClick={() => setExpanded(v => !v)} aria-expanded={expanded} aria-label={expanded ? "Collapse navigation" : "Expand navigation"}>
          {expanded ? <PanelLeftClose size={19}/> : <PanelLeftOpen size={19}/>}<span>Collapse navigation</span>
        </button>
        <nav aria-label="Workspace navigation">
          {(["workspace", "tools"] as const).map(group => <div className="tw-nav-group" key={group}>
            <div className="tw-nav-label">{group === "workspace" ? "WORKSPACE" : "TOOLS"}</div>
            {navigation.filter(n => n.group === group).map(({ href, label, icon: Icon }) =>
              <a key={href} href={href} title={label} aria-label={label} className={href === "/" + active ? "active" : ""} aria-current={href === "/" + active ? "page" : undefined}>
                <Icon size={18}/><span>{label}</span>{href === "/" + active && <i/>}
              </a>)}
          </div>)}
        </nav>
        <a className="tw-settings-link" href="/settings" aria-label="Settings"><Settings2 size={18}/> <span>Settings</span> <ArrowUpRight size={14}/></a>
      </aside>
      <main className="tw-main"><div className="tw-content">
        <div className="tw-intro"><div><div className="tw-eyebrow"><i/> WORKSPACE TOOLS</div>
          <h1>{title}</h1><p>{description}</p></div>{action}</div>
        {children}
      </div></main>
    </div>
  </div>;
}

export function ToolCard({ icon: Icon, title, subtitle, action, children }: {
  icon: LucideIcon; title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode;
}) {
  return <section className="tw-card"><div className="tw-card-head">
    <span className="tw-card-icon"><Icon size={19}/></span>
    <div className="tw-card-title"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
    {action}
  </div>{children}</section>;
}

export function ToolBadge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "good" | "warn" }) {
  return <span className={"tw-badge " + tone}><i/>{children}</span>;
}

export function ToolMessage({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return <div className={"tw-message" + (error ? " error" : "")} role={error ? "alert" : "status"}>{children}</div>;
}
