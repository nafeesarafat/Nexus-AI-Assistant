"use client";

import { useCallback } from "react";


type MicrophoneButtonProps = {
  listening: boolean;
  onStart: () => void;
  onStop: () => void;
  disabled?: boolean;
  className?: string;
};

export default function MicrophoneButton({
  listening,
  onStart,
  onStop,
  disabled = false,
  className = ""
}: MicrophoneButtonProps) {
  const handleClick = useCallback(() => {
    if (listening) {
      onStop();
    } else {
      onStart();
    }
  }, [listening, onStart, onStop]);

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      title={listening ? "Stop listening" : "Start listening"}
      className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-200 shadow-lg ${className} ${listening
        ? "bg-red-500 text-white animate-pulse shadow-red-500/40"
        : "bg-cyan-500/10 text-cyan-300 border border-cyan-400/30 hover:bg-cyan-500/20"
      }`}
    >
      {listening ? "■" : "🎙"}
    </button>
  );
}
