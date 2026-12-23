"use client";

import { useState } from "react";
import { Modal } from "@/components/shared/Modal";
import {
  FileText, House, MemoryStick, Menu, MessageSquare, Mic, Settings2, X, Zap,
  type LucideIcon,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { NexusMark } from "@/components/NexusMark";
import "./workspace-navigation.css";

export const workspaceLinks: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Home", href: "/", icon: House },
  { label: "AI Chat", href: "/chat", icon: MessageSquare },
  { label: "Voice Assistant", href: "/voice", icon: Mic },
  { label: "Document Reader", href: "/documents", icon: FileText },
  { label: "Memory", href: "/memory", icon: MemoryStick },
  { label: "Automation", href: "/automation", icon: Zap },
  { label: "Settings", href: "/settings", icon: Settings2 },
];

export function WorkspaceMenu() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  return <>
    <button className="workspace-menu" type="button" aria-label="Open workspace navigation" onClick={() => setOpen(true)}>
      <Menu size={21}/>
    </button>
    <Modal open={open} onClose={() => setOpen(false)} className="workspace-drawer" label="Workspace navigation">
      <div className="workspace-drawer-inner">
        <div className="workspace-drawer-head"><NexusMark size={34}/><strong>NEXUS workspace</strong>
          <button onClick={() => setOpen(false)} aria-label="Close navigation"><X size={20}/></button>
        </div>
        <nav aria-label="Workspace">
          {workspaceLinks.map(({ label, href, icon: Icon }) => <a key={href} href={href}
            aria-current={pathname === href ? "page" : undefined} onClick={() => setOpen(false)}>
            <Icon size={19}/><span>{label}</span>
          </a>)}
        </nav>
      </div>
    </Modal>
  </>;
}
