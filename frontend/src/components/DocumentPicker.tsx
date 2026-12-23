"use client";

import { useState } from "react";

import { searchLocalFiles } from "@/lib/automation";
import { readLocalDocument } from "@/lib/documents";

export type PickedFile = { name: string; path: string };

const SUPPORTED = [".txt", ".md", ".pdf", ".docx", ".csv", ".xlsx"];

type Props = {
  selected: PickedFile | null;
  onSelect: (file: PickedFile | null) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export default function DocumentPicker({ selected, onSelect, open: controlledOpen, onOpenChange }: Props) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const setOpen = (value: boolean) => { setLocalOpen(value); onOpenChange?.(value); };
  const [query, setQuery] = useState("");
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (query.trim().length < 2 || busy) return;
    setBusy(true);
    setStatus("Searching...");
    try {
      const data = await searchLocalFiles(query.trim());
      const found = data.results.filter((file) =>
        SUPPORTED.includes(file.extension.toLowerCase())
      );
      setFiles(found);
      setStatus(found.length ? "" : "No supported documents found.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Search failed.");
    } finally {
      setBusy(false);
    }
  }

  // Read once up front so problems show before a question is asked.
  async function choose(file: PickedFile) {
    setBusy(true);
    setStatus(`Reading ${file.name}...`);
    try {
      await readLocalDocument(file.path);
      onSelect({ name: file.name, path: file.path });
      setOpen(false);
      setStatus("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Reading failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto mb-2 text-xs">
      <div className="flex items-center gap-3">
        {controlledOpen === undefined && <button
          type="button"
          onClick={() => setOpen(!open)}
          className="text-cyan-400"
        >
          {open ? "Close documents" : "📄 Ask about a document"}
        </button>}

        {selected && controlledOpen === undefined && (
          <span className="flex min-w-0 items-center gap-2 rounded-lg bg-cyan-500/10 px-2 py-1 text-cyan-300">
            <span className="truncate">{selected.name}</span>
            <button
              type="button"
              onClick={() => onSelect(null)}
              aria-label="Remove document"
            >
              ✕
            </button>
          </span>
        )}
      </div>

      {open && (
        <div className="mt-2 rounded-xl border border-white/10 bg-[#111A2A] p-3">
          <form onSubmit={search} className="flex gap-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="File name in Documents, Downloads or Desktop"
              className="flex-1 min-w-0 rounded-lg bg-[#070B14] px-3 py-2 outline-none"
            />
            <button type="submit" disabled={busy} className="text-cyan-400">
              Search
            </button>
          </form>

          {status && <p className="mt-2 text-gray-400">{status}</p>}

          <div className="mt-2 max-h-40 overflow-y-auto">
            {files.map((file) => (
              <button
                key={file.path}
                type="button"
                disabled={busy}
                onClick={() => choose(file)}
                className="block w-full truncate rounded p-2 text-left hover:bg-white/5"
                title={file.path}
              >
                {file.name}
                <span className="ml-2 text-gray-500">{file.path}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
