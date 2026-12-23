export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export async function apiJson<T>(path: string, options: RequestInit = {}, timeout = 12000): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  options.signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, timeout);
  try {
    const response = await fetch(API_URL + path, { cache: "no-store", ...options, signal: controller.signal });
    const body = await response.json().catch(() => null);
    if (!response.ok || body === null) throw new Error(typeof body?.detail === "string" ? body.detail : "Request failed.");
    return body as T;
  } catch (error) {
    if (controller.signal.aborted && !options.signal?.aborted) throw new Error("The request timed out.");
    if (error instanceof TypeError) throw new Error("Cannot reach the NEXUS backend.");
    throw error;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
  }
}

export type SystemStatus = {
  backend: string;
  ollama: string;
  model: string;
  model_available: boolean;
  installed_models?: string[];
  web_search: { enabled: boolean; available: boolean };
};
