"use client";
import { motion } from "framer-motion";

const float = { animate: { y: [0, -6, 0] }, transition: { duration: 3.2, repeat: Infinity, ease: "easeInOut" as const } };
const Eyes = ({ y = 0 }: { y?: number }) => (<g><motion.ellipse cx="42" cy={46 + y} rx="3" ry="4" fill="#642E35" animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 4, repeat: Infinity, times: [0, .9, .95, 1] }} />
  <motion.ellipse cx="58" cy={46 + y} rx="3" ry="4" fill="#642E35" animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 4, repeat: Infinity, times: [0, .9, .95, 1] }} />
  <path d={`M44 ${55 + y} Q50 ${61 + y} 56 ${55 + y}`} stroke="#642E35" strokeWidth="2" fill="none" strokeLinecap="round" /></g>);
type P = { size?: number; happy?: boolean };

export function Malli({ size = 72, happy }: P) { // marigold
  return (<motion.svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="Malli the marigold" {...float}>
    {Array.from({ length: 12 }).map((_, i) => <ellipse key={i} cx="50" cy="20" rx="9" ry="16" fill={i % 2 ? "#EF8D32" : "#F5C44E"} transform={`rotate(${i * 30} 50 50)`} />)}
    <circle cx="50" cy="50" r="26" fill="#EF8D32" /><Eyes />{happy && <circle cx="36" cy="56" r="4" fill="#C83E36" opacity=".4" />}</motion.svg>);
}
export function Bijli({ size = 72, happy }: P) { // diya + spark
  return (<motion.svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="Bijli the diya" {...float}>
    <motion.path d="M50 8 C60 24 64 30 50 42 C36 30 40 24 50 8Z" fill="#F5C44E" animate={{ scale: happy ? [1, 1.25, 1] : [1, 1.08, 1] }} style={{ originX: .5, originY: 1 }} transition={{ duration: 1.2, repeat: Infinity }} />
    <path d="M14 52 Q50 96 86 52 Z" fill="#C49A45" stroke="#642E35" strokeWidth="2" /><g transform="translate(0,6)"><Eyes /></g></motion.svg>);
}
export function Annapurna({ size = 72, happy }: P) { // bowl
  return (<motion.svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="Annapurna the food bowl" {...float}>
    <path d="M12 44 Q50 104 88 44 Z" fill="#C83E36" stroke="#642E35" strokeWidth="2" /><path d="M20 44 Q30 20 50 24 Q70 20 80 44Z" fill="#F5D6C2" stroke="#642E35" strokeWidth="2" />
    <g transform="translate(0,8)"><Eyes /></g>{happy && <text x="70" y="22" fontSize="16">✨</text>}</motion.svg>);
}
export function Dharti({ size = 72, happy }: P) { // earth
  return (<motion.svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="Dharti the Earth" {...float}>
    <circle cx="50" cy="50" r="38" fill="#F5C44E" stroke="#642E35" strokeWidth="2" /><path d="M24 40 Q34 24 48 34 Q40 48 26 52Z M58 62 Q74 52 78 66 Q70 80 56 74Z" fill="#EF8D32" />
    <Eyes />{happy && <path d="M50 12 l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="#C83E36" />}</motion.svg>);
}
export const CHAR = { Malli, Bijli, Annapurna, Dharti };
