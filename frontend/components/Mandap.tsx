"use client";
import { motion } from "framer-motion";
import { Malli, Bijli, Annapurna, Dharti } from "./Characters";

export function Mandap() {
  const pillars = [90, 330];
  return (
    <div className="relative mx-auto w-full max-w-[480px]">
      <svg viewBox="0 0 420 380" className="w-full" role="img" aria-label="Illustrated Hindu wedding mandap with marigold garlands and diyas">
        <defs><pattern id="paisley" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M12 3 C20 8 20 18 12 21 C8 18 6 12 12 3Z" fill="#C49A45" opacity=".25" /></pattern></defs>
        <ellipse cx="210" cy="350" rx="190" ry="20" fill="#F5D6C2" />
        <path d="M60 330 h300 v14 h-300z" fill="#642E35" /><path d="M72 318 h276 v12 h-276z" fill="#A92D32" />
        {pillars.map(x => <g key={x}><rect x={x - 14} y="96" width="28" height="224" rx="6" fill="#C49A45" stroke="#642E35" strokeWidth="2" />
          {[130, 170, 210, 250, 290].map(y => <path key={y} d={`M${x - 14} ${y} h28`} stroke="#642E35" strokeWidth="2" opacity=".5" />)}
          <circle cx={x} cy="96" r="18" fill="#EF8D32" stroke="#642E35" strokeWidth="2" /></g>)}
        <path d="M54 92 Q210 20 366 92 L366 108 Q210 40 54 108Z" fill="#C83E36" stroke="#642E35" strokeWidth="2" />
        <rect x="54" y="92" width="312" height="10" fill="url(#paisley)" />
        <path d="M30 110 L210 36 L390 110" fill="none" stroke="#C49A45" strokeWidth="6" strokeLinecap="round" />
        {/* marigold torans */}
        {Array.from({ length: 17 }).map((_, i) => { const x = 80 + i * 16.5; const y = 110 + Math.sin((i / 16) * Math.PI) * 22; return (
          <motion.g key={i} animate={{ rotate: [-3, 3, -3] }} transition={{ duration: 3 + (i % 3) * 0.4, repeat: Infinity, ease: "easeInOut" }} style={{ originX: `${x}px`, originY: `${y}px` }}>
            <line x1={x} y1={y} x2={x} y2={y + 24 + (i % 2) * 8} stroke="#642E35" strokeWidth="1.5" />
            <circle cx={x} cy={y + 30 + (i % 2) * 8} r="8" fill={i % 2 ? "#EF8D32" : "#F5C44E"} stroke="#C83E36" strokeWidth="1" /></motion.g>); })}
        {/* sacred fire kund + kalash */}
        <rect x="170" y="270" width="80" height="48" rx="6" fill="#F5D6C2" stroke="#642E35" strokeWidth="2" />
        <motion.path d="M210 224 C224 246 226 256 210 270 C194 256 196 246 210 224Z" fill="#EF8D32" animate={{ scale: [1, 1.15, 1] }} style={{ originX: "210px", originY: "270px" }} transition={{ duration: 1.4, repeat: Infinity }} />
        <g transform="translate(120 258)"><ellipse cx="0" cy="40" rx="18" ry="6" fill="#C49A45" /><path d="M-16 40 Q-22 6 -8 0 h16 Q22 6 16 40Z" fill="#C49A45" stroke="#642E35" strokeWidth="2" /><circle cx="0" cy="-8" r="9" fill="#EF8D32" /></g>
        <g transform="translate(300 258)"><ellipse cx="0" cy="40" rx="18" ry="6" fill="#C49A45" /><path d="M-16 40 Q-22 6 -8 0 h16 Q22 6 16 40Z" fill="#C49A45" stroke="#642E35" strokeWidth="2" /><circle cx="0" cy="-8" r="9" fill="#EF8D32" /></g>
        {/* rangoli */}
        <g transform="translate(210 348)" fill="none" stroke="#C83E36" strokeWidth="2">{[10, 18, 26].map(r => <circle key={r} r={r} strokeDasharray="3 4" />)}</g>
      </svg>
      <div className="absolute -left-2 top-8"><Malli size={64} /></div>
      <div className="absolute -right-2 top-14"><Bijli size={60} /></div>
      <div className="absolute left-2 bottom-2"><Annapurna size={56} /></div>
      <div className="absolute right-2 bottom-4"><Dharti size={56} /></div>
    </div>
  );
}
