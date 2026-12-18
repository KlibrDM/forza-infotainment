import { useId } from "react";

import { DialNeedle } from "@/features/clusters/components/Dial";
import type { DialSpot } from "@/features/clusters/designs/chromeRingGauges/layout";

/**
 * A dial's backing: a black face with a soft centre glow inside a polished chrome ring. `size` is the ring's outer
 * radius as a share of the dial's tick radius.
 */
export function ChromeDial({ spot, size }: { spot: DialSpot; size: number }) {
  const id = useId();
  const chrome = `${id}-chrome`;
  const face = `${id}-face`;
  const outer = spot.r * size;
  const ring = outer * 0.075;
  const { cx, cy } = spot;
  return (
    <g>
      <defs>
        <linearGradient id={chrome} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#fafafa" />
          <stop offset="30%" stopColor="#a1a1aa" />
          <stop offset="52%" stopColor="#f4f4f5" />
          <stop offset="78%" stopColor="#52525b" />
          <stop offset="100%" stopColor="#d4d4d8" />
        </linearGradient>
        <radialGradient id={face}>
          <stop offset="0%" stopColor="#1f1f22" />
          <stop offset="100%" stopColor="#08080a" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={outer - ring / 2} fill={`url(#${CSS.escape(face)})`} stroke={`url(#${CSS.escape(chrome)})`} strokeWidth={ring} />
      <circle cx={cx} cy={cy} r={outer} fill="none" stroke="#000" strokeWidth={outer * 0.01} />
      <circle cx={cx} cy={cy} r={outer - ring} fill="none" stroke="#000" strokeOpacity={0.8} strokeWidth={outer * 0.012} />
    </g>
  );
}

/** A slim white needle with a black cap over its pivot. `width` is its base width as a share of its length. */
export function WhiteNeedle({
  spot,
  angle,
  length = 0.92,
  width = 0.04,
}: {
  spot: DialSpot;
  angle: number;
  length?: number;
  width?: number;
}) {
  const { cx, cy, r } = spot;
  const l = r * length;
  return (
    <g>
      <DialNeedle cx={cx} cy={cy} angle={angle} length={l} tail={l * 0.18} width={l * width} color="#fafafa" glow={false} />
      <circle cx={cx} cy={cy} r={r * 0.09} fill="#0a0a0a" stroke="#3f3f46" strokeWidth={r * 0.012} />
    </g>
  );
}

/** An oil can, drawn like a lucide icon (24 × 24, stroked): lucide has none. */
export function OilCanIcon({ x, y, size, color }: { x: number; y: number; size: number; color: string }) {
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11h10l2 2h1l5-3-4 7H5a2 2 0 0 1-2-2z" />
      <path d="M7 11V8h4v3M6 8h6" />
      <path d="M21 14.5c.6 1 .6 1.7 0 2.2-.6-.5-.6-1.2 0-2.2z" />
    </svg>
  );
}
