"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { Source } from "@/lib/useChat";

function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

function inline(text: string, sources: Source[] = []) {
  const parts = text.split(/(\*\*[^*]+\*\*|\x60[^\x60]+\x60|\[[^\]]+\]\([^\s)]+\)|\[\d+\]|\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.charCodeAt(0) === 96 && part.endsWith(String.fromCharCode(96))) return <code className="nx-inline-code" key={i}>{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\(([^\s)]+)\)$/);
    if (link) {
      const href = safeUrl(link[2]);
      return href ? <a key={i} href={href} target="_blank" rel="noreferrer">{link[1]}</a> : <span key={i}>{link[1]}</span>;
    }
    const ref = part.match(/^\[(\d+)\]$/);
    const source = ref && sources[Number(ref[1]) - 1];
    const href = source && safeUrl(source.url);
    if (ref && href) return <a key={i} className="nx-ref" href={href} target="_blank" rel="noreferrer" title={source.title}>{ref[1]}</a>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return <span key={i}>{part}</span>;
  });
}

function highlight(line: string) {
  const tokens = line.split(/(#[^\n]*|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:const|let|var|return|function|def|class|import|from|if|else|for|while|async|await|export|default|new|true|false|null|None|True|False|public|private|interface|type)\b|\b\d+(?:\.\d+)?\b)/g);
  return tokens.map((token, i) => {
    let kind = "";
    if (/^(#|\/\/)/.test(token)) kind = "comment";
    else if (/^["']/.test(token)) kind = "string";
    else if (/^\d/.test(token)) kind = "number";
    else if (/^(const|let|var|return|function|def|class|import|from|if|else|for|while|async|await|export|default|new|true|false|null|None|True|False|public|private|interface|type)$/.test(token)) kind = "keyword";
    return <span key={i} className={kind ? "nx-token-" + kind : undefined}>{token}</span>;
  });
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  }
  return <div className="nx-code">
    <div className="nx-code-head"><span>{language || "code"}</span><button type="button" onClick={copy}>{copied ? <Check size={14}/> : <Copy size={14}/>} {copied ? "Copied" : "Copy code"}</button></div>
    <pre><code>{code.split("\n").map((line, i) => <span className="nx-code-line" key={i}><span className="nx-line-number" aria-hidden>{i + 1}</span>{highlight(line)}{"\n"}</span>)}</code></pre>
  </div>;
}

export default function Markdown({ content, sources = [] }: { content: string; sources?: Source[] }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = line.match(/^\s*(\x60{3,}|~{3,})(.*)$/);
    if (fence) {
      const start = i++;
      const code: string[] = [];
      while (i < lines.length && !lines[i].trimStart().startsWith(fence[1])) code.push(lines[i++]);
      if (i < lines.length) i++;
      blocks.push(<CodeBlock key={start} code={code.join("\n")} language={fence[2].trim().split(/\s/)[0]}/>);
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const Tag = ("h" + Math.min(heading[1].length + 1, 6)) as "h2";
      blocks.push(<Tag key={i}>{inline(heading[2], sources)}</Tag>); i++; continue;
    }
    if (/^\s*([-*+] |\d+\. )/.test(line)) {
      const start = i;
      const ordered = /^\s*\d+\. /.test(line);
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^\s*([-*+] |\d+\. )/.test(lines[i])) {
        items.push(<li key={i}>{inline(lines[i].replace(/^\s*([-*+] |\d+\. )/, ""), sources)}</li>); i++;
      }
      blocks.push(ordered ? <ol key={start}>{items}</ol> : <ul key={start}>{items}</ul>); continue;
    }
    if (/^>\s?/.test(line)) { blocks.push(<blockquote key={i}>{inline(line.replace(/^>\s?/, ""), sources)}</blockquote>); i++; continue; }
    if (/^\s*([-*_])\1\1+\s*$/.test(line)) { blocks.push(<hr key={i}/>); i++; continue; }
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
      const start = i;
      const cells = (s: string) => s.trim().replace(/^\||\|$/g, "").split("|").map(x => x.trim());
      const head = cells(line); i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|")) rows.push(cells(lines[i++]));
      blocks.push(<div className="nx-table-wrap" key={start}><table><thead><tr>{head.map((v, k) => <th key={k}>{inline(v, sources)}</th>)}</tr></thead><tbody>{rows.map((r, k) => <tr key={k}>{r.map((v, j) => <td key={j}>{inline(v, sources)}</td>)}</tr>)}</tbody></table></div>); continue;
    }
    const start = i;
    const paragraph = [lines[i++]];
    while (i < lines.length && lines[i].trim() && !/^\s*(#{1,6}\s|\x60{3,}|~{3,}|[-*+] |\d+\. |>)/.test(lines[i])) paragraph.push(lines[i++]);
    blocks.push(<p key={start}>{paragraph.map((v, k) => <span key={k}>{k > 0 && <br/>}{inline(v, sources)}</span>)}</p>);
  }
  return <div className="nx-markdown">{blocks}</div>;
}

