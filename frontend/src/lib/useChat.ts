"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { API_URL, apiJson } from "@/lib/api/config";
export type Source = { title: string; url: string; snippet?: string };
export type Message = {
  id?: number;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  sources?: Source[];
  documentPath?: string;
  note?: string;
  failure?: string;
};
export type Conversation = {
  id: number;
  title: string;
  updated_at: string;
  last_message?: string | null;
};
export type Stage = "thinking" | "searching" | "processing" | "generating";

export function formatTime(value: string) {
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

const request = apiJson;

type Result = { response: string; conversation_id: number; sources?: Source[]; document_name?: string; excerpts_only?: boolean };
type Event = { type: "status" | "result" | "error"; stage?: Stage; data?: Result; message?: string };

async function stream(path: string, body: unknown, signal: AbortSignal, onStage: (stage: Stage) => void): Promise<Result> {
  const response = await fetch(API_URL + path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal,
  });
  if (!response.ok || !response.body) throw new Error("Unable to start the response.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let result: Result | undefined;
  function consume(line: string) {
    if (!line.trim()) return;
    const event = JSON.parse(line) as Event;
    if (event.type === "status" && event.stage) onStage(event.stage);
    if (event.type === "error") throw new Error(event.message || "Response failed.");
    if (event.type === "result") result = event.data;
  }
  try {
    while (true) {
      const chunk = await reader.read();
      pending += decoder.decode(chunk.value, { stream: !chunk.done });
      const lines = pending.split("\n");
      pending = lines.pop() || "";
      lines.forEach(consume);
      if (chunk.done) break;
    }
    consume(pending);
    if (!result) throw new Error("The response ended unexpectedly.");
    return result;
  } finally {
    reader.releaseLock();
  }
}

const reason = (error: unknown) => error instanceof Error ? error.message : "Something went wrong.";

export function useChat(onAnswer?: (answer: string) => void) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [error, setError] = useState("");
  const idRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const viewRef = useRef(0);
  const answerRef = useRef(onAnswer);
  answerRef.current = onAnswer;

  const select = useCallback((id: number | null) => {
    idRef.current = id;
    setConversationId(id);
  }, []);
  const refreshConversations = useCallback(async () => {
    try {
      const data = await request<{ conversations: Conversation[] }>("/api/conversations");
      setConversations(data.conversations);
      window.dispatchEvent(new Event("nexus-history-changed"));
    } catch (err) { setError(reason(err)); }
    finally { setLoadingList(false); }
  }, []);
  useEffect(() => {
    void refreshConversations();
    return () => { viewRef.current++; abortRef.current?.abort(); };
  }, [refreshConversations]);

  const reset = useCallback(() => {
    viewRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    setStage(null);
    setLoadingChat(false);
    setError("");
    setMessages([]);
  }, []);
  const newConversation = useCallback(() => { reset(); select(null); }, [reset, select]);
  const openConversation = useCallback(async (id: number) => {
    reset(); select(id); setLoadingChat(true);
    const view = viewRef.current;
    try {
      const data = await request<{ messages: Array<{ id: number; role: Message["role"]; content: string; created_at: string; sources?: Source[]; document_path?: string }> }>("/api/conversations/" + id);
      if (view !== viewRef.current) return;
      setMessages(data.messages.map(m => ({ id: m.id, role: m.role, content: m.content, createdAt: m.created_at, sources: m.sources, documentPath: m.document_path })));
    } catch (err) {
      if (view === viewRef.current) { select(null); setError(reason(err)); }
    } finally { if (view === viewRef.current) setLoadingChat(false); }
  }, [reset, select]);

  const send = useCallback((text: string, options: { documentPath?: string } = {}) => {
    const content = text.trim();
    if (!content || abortRef.current || loadingChat) return false;
    const controller = new AbortController();
    abortRef.current = controller;
    const view = viewRef.current;
    const mine: Message = { role: "user", content, createdAt: new Date().toISOString(), documentPath: options.documentPath };
    setError(""); setStage("thinking"); setMessages(current => [...current, mine]);
    void (async () => {
      try {
        let id = idRef.current;
        if (id === null) {
          const created = await request<{ conversation_id: number }>("/api/conversations", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: content.slice(0, 60) }),
          });
          if (view !== viewRef.current) return;
          id = created.conversation_id; select(id);
        }
        if (controller.signal.aborted) return;
        const data = await stream("/api/chat/stream", { message: content, conversation_id: id, document_path: options.documentPath || null }, controller.signal, s => { if (view === viewRef.current) setStage(s); });
        if (view !== viewRef.current) return;
        setMessages(current => [...current, { role: "assistant", content: data.response, sources: data.sources, createdAt: new Date().toISOString(), note: data.document_name ? "From " + data.document_name + (data.excerpts_only ? " (selected parts)" : "") : undefined }]);
        answerRef.current?.(data.response);
      } catch (err) {
        if (view !== viewRef.current) return;
        setMessages(current => current.map(m => m === mine ? { ...m, failure: controller.signal.aborted ? "Generation stopped." : reason(err) } : m));
      } finally {
        if (abortRef.current === controller) { abortRef.current = null; setStage(null); }
        void refreshConversations();
      }
    })();
    return true;
  }, [loadingChat, select, refreshConversations]);

  const regenerate = useCallback(() => {
    const id = idRef.current;
    if (id === null || abortRef.current || loadingChat) return;
    const controller = new AbortController();
    abortRef.current = controller;
    const view = viewRef.current;
    setStage("thinking"); setError("");
    void (async () => {
      try {
        const data = await stream("/api/conversations/" + id + "/regenerate", {}, controller.signal, s => { if (view === viewRef.current) setStage(s); });
        if (view !== viewRef.current) return;
        setMessages(current => {
          const next: Message[] = current.map(m => ({ ...m, failure: undefined }));
          const answer: Message = { role: "assistant", content: data.response, sources: data.sources, createdAt: new Date().toISOString() };
          if (next.at(-1)?.role === "assistant") next[next.length - 1] = answer;
          else next.push(answer);
          return next;
        });
        answerRef.current?.(data.response);
      } catch (err) { if (view === viewRef.current) setError(controller.signal.aborted ? "Generation stopped." : reason(err)); }
      finally {
        if (abortRef.current === controller) { abortRef.current = null; setStage(null); }
        void refreshConversations();
      }
    })();
  }, [loadingChat, refreshConversations]);

  const stop = useCallback(() => abortRef.current?.abort(), []);
  const retry = useCallback(async () => {
    const last = messages[messages.length - 1];
    if (!last || last.role !== "user" || abortRef.current) return;
    const id = idRef.current;
    try {
      if (id !== null) {
        const stored = await request<{ messages: Array<{ role: string; content: string }> }>("/api/conversations/" + id);
        const saved = stored.messages[messages.length - 1];
        if (saved?.role === "user" && saved.content === last.content) { regenerate(); return; }
        if (stored.messages.length >= messages.length) { await openConversation(id); return; }
      }
      setMessages(current => current.slice(0, -1));
      send(last.content, { documentPath: last.documentPath });
    } catch (err) { setError(reason(err)); }
  }, [messages, regenerate, openConversation, send]);
  const removeConversation = useCallback(async (id: number) => {
    try {
      await request("/api/conversations/" + id, { method: "DELETE" });
      if (idRef.current === id) newConversation();
      await refreshConversations();
    } catch (err) { setError(reason(err)); }
  }, [newConversation, refreshConversations]);

  return { messages, conversations, conversationId, stage, thinking: stage !== null, loadingList, loadingChat, error, send, stop, retry, regenerate, newConversation, openConversation, removeConversation, refreshConversations };
}

