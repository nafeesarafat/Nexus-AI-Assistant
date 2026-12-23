"use client";

import { useEffect, useId, useRef } from "react";
import { useReducedMotion } from "@/lib/hooks/useReducedMotion";

export type StudioState = "standby" | "listening" | "processing" | "speaking" | "error";

const polar = (angle: number, radius: number) => {
  const a = angle * Math.PI / 180;
  return [320 + Math.cos(a) * radius, 200 + Math.sin(a) * radius];
};

export default function VoiceOrb({ state, stream }: { state: StudioState; stream: MediaStream | null }) {
  const id = useId().replace(/:/g, "");
  const waveRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = waveRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let audioContext: AudioContext | undefined;
    let source: MediaStreamAudioSourceNode | undefined;
    let analyser: AnalyserNode | undefined;
    let data: Uint8Array<ArrayBuffer> | undefined;
    if (!reducedMotion && stream && state === "listening") {
      try {
        audioContext = new AudioContext();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);
        data = new Uint8Array(analyser.frequencyBinCount);
        void audioContext.resume().catch(() => {});
      } catch { /* Visual animation remains available without Web Audio. */ }
    }
    let lastDraw = -Infinity;
    const draw = (time: number) => {
      if (!reducedMotion && time - lastDraw < 32) { frame = requestAnimationFrame(draw); return; }
      lastDraw = time;
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      if (analyser && data) analyser.getByteFrequencyData(data);
      const color = state === "error" ? "255,101,117" : state === "processing" ? "166,139,255" : "64,231,224";
      for (let i = 0; i < 130; i++) {
        const x = 12 + i * (w - 24) / 129;
        const distance = Math.abs(x - w / 2) / (w / 2);
        const envelope = Math.pow(Math.max(0, 1 - distance), .65);
        const pattern = Math.abs(Math.sin(i * 1.73 + time / 720) * Math.cos(i * .27 - time / 1100));
        const live = data ? data[Math.min(data.length - 1, Math.floor(distance * 38))] / 255 : 0;
        const strength = state === "listening" ? .25 + live * 2.2 : state === "speaking" ? 1.7 : state === "processing" ? .8 : .48;
        const bar = 2 + (5 + 41 * pattern) * envelope * strength;
        ctx.strokeStyle = "rgba(" + color + "," + (.18 + envelope * .58) + ")";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, h / 2 - bar / 2);
        ctx.lineTo(x, h / 2 + bar / 2);
        ctx.stroke();
      }
      if (!reducedMotion) frame = requestAnimationFrame(draw);
    };
    if (reducedMotion) draw(0);
    else frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      source?.disconnect();
      analyser?.disconnect();
      if (audioContext && audioContext.state !== "closed") void audioContext.close().catch(() => {});
    };
  }, [state, stream, reducedMotion]);

  const gradient = (name: string) => "url(#" + id + name + ")";
  return <div className={"vs-orb vs-" + state} aria-hidden="true">
    <div className="vs-orb-halo" />
    <canvas ref={waveRef} width={640} height={110} className="vs-wave" />
    <svg className="vs-orb-svg" viewBox="0 0 640 400" fill="none">
      <defs>
        <linearGradient id={id + "ring"} x1="145" y1="45" x2="480" y2="365" gradientUnits="userSpaceOnUse">
          <stop stopColor="#41f3dc"/><stop offset=".45" stopColor="#2c9fb6"/><stop offset=".78" stopColor="#7277ff"/><stop offset="1" stopColor="#b494ff"/>
        </linearGradient>
        <radialGradient id={id + "disc"} cx=".36" cy=".26" r=".8">
          <stop stopColor="#164450"/><stop offset=".55" stopColor="#0b2635"/><stop offset="1" stopColor="#091725"/>
        </radialGradient>
        <linearGradient id={id + "metal"} x1="282" y1="133" x2="360" y2="246" gradientUnits="userSpaceOnUse">
          <stop stopColor="#e0fff9"/><stop offset=".19" stopColor="#8af4e6"/><stop offset=".45" stopColor="#2db8bb"/><stop offset=".7" stopColor="#137782"/><stop offset="1" stopColor="#45cecb"/>
        </linearGradient>
        <linearGradient id={id + "mesh"} x1="295" y1="146" x2="345" y2="218" gradientUnits="userSpaceOnUse">
          <stop stopColor="#baffef"/><stop offset=".4" stopColor="#42c8c3"/><stop offset="1" stopColor="#187d89"/>
        </linearGradient>
        <pattern id={id + "holes"} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.15" fill="#073d4b" opacity=".85"/>
          <circle cx="4.5" cy="4.5" r="1.15" fill="#073d4b" opacity=".85"/>
        </pattern>
        <filter id={id + "glow"} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3"/>
        </filter>
      </defs>
      <g opacity=".25" stroke={gradient("ring")}>
        <circle cx="320" cy="200" r="186" strokeDasharray="1 6"/>
        <circle cx="320" cy="200" r="172" strokeWidth=".8"/>
        <circle cx="320" cy="200" r="122" strokeDasharray="2 5"/>
      </g>
      <g className="vs-ring-turn" stroke={gradient("ring")}>
        <path d="M 151 178 A 171 171 0 0 1 275 35 M 372 37 A 171 171 0 0 1 488 172 M 484 248 A 171 171 0 0 1 361 366 M 269 363 A 171 171 0 0 1 153 236" strokeWidth="2.5" strokeLinecap="round"/>
        {Array.from({ length: 120 }, (_, i) => {
          const [x1, y1] = polar(i * 3, 155);
          const [x2, y2] = polar(i * 3, i % 5 === 0 ? 163 : 158);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} opacity={i % 5 === 0 ? .8 : .33} strokeWidth={i % 5 === 0 ? 1.7 : 1}/>;
        })}
      </g>
      <g className="vs-ring-reverse" stroke={gradient("ring")}>
        <circle cx="320" cy="200" r="143" strokeOpacity=".36"/>
        <path d="M 189 145 A 143 143 0 0 1 278 63 M 446 268 A 143 143 0 0 1 363 336" strokeWidth="4" strokeLinecap="round"/>
        <circle cx="320" cy="200" r="135" strokeOpacity=".35" strokeDasharray="34 5 4 5"/>
      </g>
      <circle cx="320" cy="200" r="113" fill={gradient("disc")} stroke={gradient("ring")} strokeOpacity=".65" strokeWidth="1.5"/>
      <circle cx="320" cy="200" r="105" stroke="#56dbd5" strokeOpacity=".14"/>
      <circle cx="320" cy="200" r="96" stroke="#56dbd5" strokeOpacity=".08" strokeDasharray="2 5"/>
      <g className="vs-mic-art">
        <rect x="292" y="133" width="56" height="91" rx="28" fill="#061b26" stroke="#68e4d6" strokeOpacity=".5" strokeWidth="5" filter={gradient("glow")}/>
        <rect x="292" y="131" width="56" height="93" rx="28" fill={gradient("metal")} stroke="#b0fff0" strokeWidth="1.4"/>
        <rect x="298" y="137" width="44" height="78" rx="22" fill={gradient("mesh")}/>
        <rect x="298" y="137" width="44" height="78" rx="22" fill={gradient("holes")}/>
        <path d="M293 191 Q320 200 347 191" stroke="#b0fff0" strokeOpacity=".65"/>
        <path d="M279 190v12a41 41 0 0 0 82 0v-12" stroke="#092a35" strokeWidth="10" strokeLinecap="round"/>
        <path d="M279 190v12a41 41 0 0 0 82 0v-12" stroke={gradient("metal")} strokeWidth="6" strokeLinecap="round"/>
        <path d="M320 244v17m-20 2h40" stroke={gradient("metal")} strokeWidth="6" strokeLinecap="round"/>
      </g>
      {[12, 68, 132, 197, 250, 303].map((a, i) => {
        const [x, y] = polar(a, i % 2 ? 181 : 173);
        return <g key={a}><circle cx={x} cy={y} r="4" fill={i > 2 ? "#9b91ff" : "#4ef3d9"} opacity=".6" filter={gradient("glow")}/><circle cx={x} cy={y} r="2.4" fill={i > 2 ? "#b5a4ff" : "#80ffe6"}/></g>;
      })}
    </svg>
    <div className="vs-particles">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ left: ((i * 37 + 7) % 97) + "%", top: ((i * 23 + 11) % 89) + "%", animationDelay: -(i * .7) + "s" }}/>)}</div>
  </div>;
}
