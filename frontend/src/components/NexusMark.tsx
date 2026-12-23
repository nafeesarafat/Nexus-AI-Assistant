"use client";

import { useId } from "react";

export function NexusMark({ size = 32 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <defs><linearGradient id={id} x1="4" y1="3" x2="36" y2="38" gradientUnits="userSpaceOnUse"><stop stopColor="#8AF0FF"/><stop offset=".5" stopColor="#00D9FF"/><stop offset="1" stopColor="#176BFF"/></linearGradient></defs>
    <path d="M20 2.5 35.5 11.3v17.4L20 37.5 4.5 28.7V11.3L20 2.5Z" fill="#0D293D" stroke={"url(#" + id + ")"} strokeWidth="1.5"/>
    <path d="M11 27V13l5-3 9 15V12l4-2v15l-5 3-9-15v12l-4 2Z" fill={"url(#" + id + ")"}/>
  </svg>;
}

export function NexusArtwork() {
  const id = useId().replace(/:/g, "");
  const g = (name: string) => "url(#" + id + name + ")";
  return <svg className="nx-art" viewBox="0 0 250 155" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id={id + "glow"}><stop stopColor="#7543F5" stopOpacity=".38"/><stop offset="1" stopColor="#7543F5" stopOpacity="0"/></radialGradient>
      <linearGradient id={id + "edge"} x1="90" y1="31" x2="160" y2="122" gradientUnits="userSpaceOnUse"><stop stopColor="#E4D5FF"/><stop offset=".48" stopColor="#A57AFF"/><stop offset="1" stopColor="#6339E4"/></linearGradient>
      <linearGradient id={id + "face"} x1="93" y1="35" x2="158" y2="119" gradientUnits="userSpaceOnUse"><stop stopColor="#BD9DFF"/><stop offset=".5" stopColor="#8454F0"/><stop offset="1" stopColor="#4525AB"/></linearGradient>
      <linearGradient id={id + "orbit"} x1="23" y1="100" x2="224" y2="55" gradientUnits="userSpaceOnUse"><stop stopColor="#7046D6" stopOpacity=".12"/><stop offset=".48" stopColor="#B994FF" stopOpacity=".9"/><stop offset="1" stopColor="#7852E6" stopOpacity=".18"/></linearGradient>
    </defs>
    <ellipse cx="125" cy="80" rx="112" ry="74" fill={g("glow")}/>
    <ellipse cx="125" cy="78" rx="105" ry="35" transform="rotate(-17 125 78)" stroke={g("orbit")} strokeWidth="1.2"/>
    <ellipse cx="125" cy="78" rx="93" ry="44" transform="rotate(22 125 78)" stroke={g("orbit")} strokeWidth=".85" opacity=".65"/>
    <ellipse cx="125" cy="78" rx="79" ry="55" transform="rotate(-39 125 78)" stroke="#8058E8" strokeOpacity=".23" strokeDasharray="2 4"/>
    <path d="M125 24 168 49v50l-43 26-43-26V49l43-25Z" fill="#2C1D62" stroke={g("edge")} strokeWidth="1.8"/>
    <path d="m125 24 43 25-43 25-43-25 43-25Z" fill="#8153E4" fillOpacity=".7" stroke={g("edge")}/>
    <path d="M82 49 125 74v51L82 99V49Z" fill="#4D2B9B" stroke={g("edge")}/>
    <path d="m168 49-43 25v51l43-26V49Z" fill="#382077" stroke={g("edge")}/>
    <path d="m94 51 31-18 31 18-31 18-31-18Z" stroke="#CBB3FF" strokeOpacity=".7"/>
    <path d="m96 91 0-31 9 5 15 30V74l-9-5 0 21-15-30-9-5v31l9 5Z" fill={g("face")}/>
    <path d="m136 78 22-13v9l-14 8v7l14-8v9l-22 13V78Z" fill={g("face")}/>
    <path d="m82 49 43 25 43-25M125 74v51M125 24v9" stroke="#D7C2FF" strokeOpacity=".65"/>
    <circle cx="36" cy="106" r="3" fill="#B18AFF"/><circle cx="209" cy="49" r="2.8" fill="#CBB0FF"/>
    <circle cx="57" cy="44" r="1.7" fill="#A481FF"/><circle cx="189" cy="114" r="2" fill="#8D66FF"/>
    <path d="M48 69h7m-3.5-3.5v7M196 76h6m-3-3v6" stroke="#A987FF" strokeOpacity=".8"/>
  </svg>;
}

