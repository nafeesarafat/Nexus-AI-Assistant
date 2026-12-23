"use client";

export type WorkspacePreferences = {
  theme: "midnight" | "graphite";
  startPage: "home" | "chat" | "voice";
  reducedMotion: boolean;
};

export const workspaceDefaults: WorkspacePreferences = {
  theme: "midnight",
  startPage: "home",
  reducedMotion: false,
};

const key = "nexus-workspace-preferences";

export function readWorkspacePreferences(): WorkspacePreferences {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "{}");
    return {
      theme: value.theme === "graphite" ? "graphite" : "midnight",
      startPage: value.startPage === "chat" || value.startPage === "voice" ? value.startPage : "home",
      reducedMotion: value.reducedMotion === true,
    };
  } catch { return workspaceDefaults; }
}

export function saveWorkspacePreferences(value: WorkspacePreferences) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event("nexus-workspace-preferences"));
}

export function applyWorkspacePreferences() {
  const value = readWorkspacePreferences();
  document.documentElement.dataset.nexusTheme = value.theme;
  document.documentElement.dataset.nexusMotion = value.reducedMotion ? "reduced" : "full";
}
