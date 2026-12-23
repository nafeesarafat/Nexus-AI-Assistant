"use client";

import { useRef, useState } from "react";
import {
  Check, Copy, File, FileSearch, FileText, FolderSearch, LoaderCircle,
  Search, UploadCloud, X,
} from "lucide-react";
import { ToolBadge, ToolCard, ToolMessage, ToolWorkspace } from "@/components/ToolWorkspace";
import { readLocalDocument, uploadDocument, type DocumentPreview } from "@/lib/documents";
import { searchLocalFiles, type LocalFile } from "@/lib/automation";

const formats = [".pdf", ".docx", ".txt", ".md", ".csv", ".xlsx"];

function DocumentArt() {
  return <svg className="tw-doc-art" viewBox="0 0 130 105" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="doc-face" x1="34" y1="12" x2="98" y2="94" gradientUnits="userSpaceOnUse">
        <stop stopColor="#463768"/><stop offset="1" stopColor="#24213b"/>
      </linearGradient>
      <linearGradient id="doc-edge" x1="31" y1="15" x2="104" y2="92" gradientUnits="userSpaceOnUse">
        <stop stopColor="#d2beff"/><stop offset="1" stopColor="#7660cb"/>
      </linearGradient>
    </defs>
    <ellipse cx="65" cy="94" rx="47" ry="8" fill="#a48aff" opacity=".12"/>
    <path d="M25 29 75 15 95 27 91 83 40 96 21 83Z" fill="#27213d" stroke="#715fa8"/>
    <path d="M35 17h45l21 20v48a5 5 0 0 1-5 5H35a5 5 0 0 1-5-5V22a5 5 0 0 1 5-5Z" fill="url(#doc-face)" stroke="url(#doc-edge)" strokeWidth="1.6"/>
    <path d="M80 17v16a4 4 0 0 0 4 4h17" fill="#5f4a92" stroke="#b39cf6" strokeWidth="1.3"/>
    <rect x="42" y="37" width="24" height="14" rx="4" fill="#7860c4"/>
    <path d="M43 61h44M43 69h44M43 77h29" stroke="#a994e8" strokeWidth="2" strokeLinecap="round" opacity=".85"/>
    <path d="M13 36h8m-4-4v8M107 63h9m-4.5-4.5v9" stroke="#b19aff" strokeLinecap="round"/>
    <circle cx="111" cy="26" r="2" fill="#c9b9ff"/><circle cx="16" cy="66" r="2" fill="#8c72df"/>
  </svg>;
}

export default function DocumentsPage() {
  const input = useRef<HTMLInputElement>(null);
  const [document, setDocument] = useState<DocumentPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LocalFile[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [copied, setCopied] = useState(false);

  async function upload(file?: File) {
    if (!file || busy) return;
    if (!formats.some(ext => file.name.toLowerCase().endsWith(ext))) {
      setError("Choose a PDF, DOCX, TXT, Markdown, CSV, or XLSX document."); return;
    }
    setBusy(true); setError(""); setCopied(false);
    try { setDocument((await uploadDocument(file)).document); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to read document."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  async function openLocal(file: LocalFile) {
    if (busy) return;
    setBusy(true); setError(""); setCopied(false);
    try { setDocument((await readLocalDocument(file.path)).document); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to read document."); }
    finally { setBusy(false); }
  }
  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (query.trim().length < 2 || searching) return;
    setSearching(true); setSearchError(""); setSearched(false);
    try {
      const data = await searchLocalFiles(query.trim());
      setResults(data.results.filter(f => formats.includes(f.extension.toLowerCase())));
      setSearched(true);
    } catch (cause) { setSearchError(cause instanceof Error ? cause.message : "Search failed."); }
    finally { setSearching(false); }
  }
  async function copy() {
    if (!document) return;
    try { await navigator.clipboard.writeText(document.content); setCopied(true); }
    catch { setError("Could not copy the extracted content."); }
  }

  return <ToolWorkspace active="documents" title="Document Reader" description="Read and extract content from your documents in one workspace.">
    <div className="tw-document-grid">
      <div className="tw-stack">
        <ToolCard icon={UploadCloud} title="Add a document" subtitle="Upload a file for text extraction.">
          <div className="tw-card-body">
            <div className={"tw-dropzone" + (dragging ? " dragging" : "")}
              onDragOver={e => { e.preventDefault(); if (!busy) setDragging(true); }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
              onDrop={e => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files.length > 1) setError("Choose one document at a time."); else void upload(e.dataTransfer.files[0]); }}>
              <DocumentArt/>
              <h3>{busy ? "Reading document…" : "Drop a document here"}</h3>
              <p>{busy ? "Extracting text from your file." : "or choose a file from your device"}</p>
              <input ref={input} type="file" accept={formats.join(",")} hidden onChange={e => void upload(e.target.files?.[0])}/>
              <button className="tw-primary" disabled={busy} onClick={() => input.current?.click()}>
                {busy ? <LoaderCircle className="tw-spin" size={16}/> : <UploadCloud size={16}/>} Browse files
              </button>
            </div>
            <div className="tw-format-row"><span>Supported formats</span><div>{["PDF", "DOCX", "TXT", "Markdown", "CSV", "XLSX"].map(f => <b key={f}>{f}</b>)}</div></div>
          </div>
        </ToolCard>
        <ToolCard icon={FolderSearch} title="Find a local document" subtitle="Search the folders available to NEXUS.">
          <div className="tw-card-body">
            <form className="tw-inline-form" onSubmit={search}>
              <label className="tw-input-wrap"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search file names" aria-label="Search local documents" maxLength={100}/></label>
              <button className="tw-secondary" disabled={searching || query.trim().length < 2}>{searching ? "Searching…" : "Search"}</button>
            </form>
            {searchError && <ToolMessage error>{searchError}</ToolMessage>}
            {searched && !results.length && <p className="tw-muted-line">No supported documents found.</p>}
            <div className="tw-result-list">{results.map(file => <button key={file.path} className="tw-file-result" onClick={() => void openLocal(file)} disabled={busy}>
              <FileText size={17}/><span><strong>{file.name}</strong><small>{file.path}</small></span>
            </button>)}</div>
          </div>
        </ToolCard>
      </div>
      <ToolCard icon={FileSearch} title="Document preview" subtitle="Extracted content and file details"
        action={document ? <button className="tw-plain" aria-label="Close preview" onClick={() => { setDocument(null); setCopied(false); }}><X size={17}/></button> : undefined}>
        <div className="tw-preview-body">
          {error && <ToolMessage error>{error}</ToolMessage>}
          {busy ? <div className="tw-empty"><LoaderCircle className="tw-spin" size={28}/><h3>Processing document</h3><p>Extracting text from the selected file.</p></div>
            : document ? <>
              <div className="tw-preview-meta"><span className="tw-file-icon"><FileText size={20}/></span><div><strong>{document.name}</strong><small>{document.extension.slice(1).toUpperCase()} · {document.characters.toLocaleString()} characters</small></div></div>
              <div className="tw-preview-toolbar"><span>Extracted text</span><button className="tw-plain" onClick={() => void copy()}>{copied ? <Check size={15}/> : <Copy size={15}/>} {copied ? "Copied" : "Copy"}</button></div>
              <pre className="tw-extracted">{document.content || "No text could be extracted from this document."}</pre>
            </> : <div className="tw-empty tw-preview-empty"><span className="tw-empty-icon"><File size={28}/></span>
              <h3>Nothing to preview yet</h3><p>Upload a document or select a local file to view its extracted text here.</p>
              <ToolBadge>Waiting for document</ToolBadge>
            </div>}
        </div>
      </ToolCard>
    </div>
  </ToolWorkspace>;
}
