"use client";

import { ConfirmDialog } from "@/components/shared/Modal";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";

import { useCallback, useEffect, useState } from "react";
import { Bookmark, ChevronDown, Database, LoaderCircle, Plus, Search, Trash2, X } from "lucide-react";
import { ToolCard, ToolMessage, ToolWorkspace } from "@/components/ToolWorkspace";
import { apiJson } from "@/lib/api/config";

type Memory = { id: number; content: string; category: string; created_at?: string };

const request = apiJson;
function dateLabel(value?: string) {
  if (!value) return "";
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export default function MemoryPage() {
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("general");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async (q: string) => {
    setLoading(true); setError("");
    try {
      const data = q
        ? await request<{ results: Memory[] }>("/api/memories/search?q=" + encodeURIComponent(q))
        : await request<{ memories: Memory[] }>("/api/memories");
      setMemories("results" in data ? data.results : data.memories);
      setActiveQuery(q);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load memories."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(""); }, [load]);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!content.trim() || saving) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await request("/api/memories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: content.trim(), category }) });
      setContent(""); setQuery(""); setNotice("Memory saved."); await load("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save memory."); }
    finally { setSaving(false); }
  }
  async function remove(id: number) {
    setError(""); setNotice("");
    try {
      await request("/api/memories/" + id, { method: "DELETE" });
      setNotice("Memory deleted."); await load(activeQuery);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to delete memory."); }
  }

  return <>
    <ConfirmDialog open={pendingDelete !== null} onClose={() => setPendingDelete(null)} title="Delete saved memory?"
      onConfirm={() => { if (pendingDelete !== null) void remove(pendingDelete); setPendingDelete(null); }}>
      This memory will be permanently deleted.
    </ConfirmDialog>
    <ToolWorkspace active="memory" title="Memory" description="Review and manage the information saved for your assistant.">
    {error && <ToolMessage error>{error}</ToolMessage>}
    {notice && <ToolMessage>{notice}</ToolMessage>}
    <div className="tw-memory-grid">
      <ToolCard icon={Database} title="Saved memories" subtitle={activeQuery ? "Search results from your memory store" : "Information available to NEXUS"}
        action={<span className="tw-count">{memories.length}</span>}>
        <div className="tw-card-body">
          <form className="tw-inline-form" onSubmit={e => { e.preventDefault(); setNotice(""); void load(query.trim()); }}>
            <label className="tw-input-wrap"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search saved memories" aria-label="Search saved memories" maxLength={200}/></label>
            {activeQuery && <button type="button" className="tw-plain" onClick={() => { setQuery(""); void load(""); }} aria-label="Clear search"><X size={17}/></button>}
            <button className="tw-secondary" disabled={loading}>Search</button>
          </form>
          {loading ? <LoadingSkeleton label="Loading memories" variant="messages"/>
            : !memories.length ? <div className="tw-empty"><span className="tw-empty-icon"><Bookmark size={25}/></span><h3>{activeQuery ? "No matching memories" : "No saved memories yet"}</h3><p>{activeQuery ? "Try a different search term." : "Add a memory to make it available to your assistant."}</p></div>
            : <div className="tw-memory-list">{memories.map(memory => <article className="tw-memory-item" key={memory.id}>
                <div className="tw-memory-meta"><span className="tw-category">{memory.category}</span><time>{dateLabel(memory.created_at)}</time></div>
                <p>{memory.content}</p>
                <button className="tw-plain danger" onClick={() => setPendingDelete(memory.id)}><Trash2 size={14}/> Delete</button>
              </article>)}</div>}
        </div>
      </ToolCard>
      <ToolCard icon={Plus} title="Add a memory" subtitle="Save information for future responses.">
        <form className="tw-card-body tw-form-stack" onSubmit={add}>
          <label className="tw-label">Memory content
            <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Example: I prefer concise responses." maxLength={2000} rows={5} required/>
          </label>
          <label className="tw-label">Category
            <span className="tw-select"><select value={category} onChange={e => setCategory(e.target.value)}>
              {["general", "preferences", "projects", "work"].map(c => <option value={c} key={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
            </select><ChevronDown size={15}/></span>
          </label>
          <button className="tw-primary" disabled={!content.trim() || saving}>{saving ? <LoaderCircle size={16} className="tw-spin"/> : <Plus size={16}/>} {saving ? "Saving…" : "Save memory"}</button>
        </form>
      </ToolCard>
    </div>
  </ToolWorkspace>
  </>;
}
