"use client";

import { useCallback, useEffect, useState } from "react";
import { apiJson, type SystemStatus } from "@/lib/api/config";
import type { VoiceStatusResult } from "@/lib/voice";

export function useSystemStatus() {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [voice, setVoice] = useState<VoiceStatusResult | null>(null);
  const [connection, setConnection] = useState<"loading" | "connected" | "offline">("loading");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setConnection("loading");
    setStatus(null);
    setVoice(null);
    apiJson<SystemStatus>("/api/status", { signal: controller.signal }).then(data => {
      if (controller.signal.aborted) return;
      if (data.backend !== "online" || typeof data.model !== "string" || !data.web_search) throw new Error("Invalid status response");
      setStatus(data); setConnection("connected");
    }).catch(() => { if (!controller.signal.aborted) setConnection("offline"); });
    apiJson<VoiceStatusResult>("/api/voice/status", { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted && data.text_to_speech !== undefined) setVoice(data); })
      .catch(() => {});
    return () => controller.abort();
  }, [revision]);
  return { status, voice, connection, refresh };
}

