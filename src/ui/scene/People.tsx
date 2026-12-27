import type { Mood } from "../timeline";
import { CARTONS, INK, SKIN } from "./colours";

type Headwear = "hair" | "headscarf" | "peci" | "cap";

const MOUTH: Record<Mood, string> = {
  full: "M0 -28.6q3 3.4 6 0",
  part: "M1 -27.4h4.4",
  none: "M0.6 -26.4q2.4 -2.6 4.8 0",
};

interface PersonProps {
  clothes: string;
  headwear: Headwear;
  mood?: Mood | null;
  /** Cartons held in front, stacked upwards. */
  holding?: number;
  /** From -1 to 1: which foot is off the ground. */
  stride?: number;
}

/** Small round people, drawn from the feet up. The face looks to the right. */
export function Person({ clothes, headwear, mood, holding = 0, stride = 0 }: PersonProps) {
  return (
    <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="1" rx="12" ry="4.5" fill={INK} fillOpacity=".18" stroke="none" />
      <path d={`M-5 -4v${5 - Math.max(0, stride) * 4}M5 -4v${5 + Math.min(0, stride) * 4}`} strokeWidth="3.4" />
      <path d="M-11 -5C-13 -20 -8 -27 0 -27S13 -20 11 -5C6 -2 -6 -2 -11 -5Z" fill={clothes} />
      <circle cx="0" cy="-33" r="10.5" fill={SKIN} />
      {headwear === "hair" && <path d="M-10.5 -34C-10 -46 10 -47 10.5 -34C5 -39 -4 -40 -10.5 -34Z" fill={INK} />}
      {headwear === "peci" && <path d="M-9.5 -36L-8 -46Q0 -49 8 -46L9.5 -36Q0 -33 -9.5 -36Z" fill={INK} />}
      {headwear === "headscarf" && (
        <>
          <path d="M-12 -24C-15 -42 -8 -46 0 -46S15 -42 12 -24C6 -20 -6 -20 -12 -24Z" fill="#46699E" />
          <ellipse cx="1.5" cy="-33" rx="7.4" ry="8" fill={SKIN} />
        </>
      )}
      {headwear === "cap" && (
        <>
          <path d="M-11 -35C-11 -47 11 -47 11 -35Z" fill="#F3C969" />
          <path d="M4 -35h12" strokeWidth="3" />
        </>
      )}
      <circle cx="-1" cy="-32" r="1.1" fill={INK} stroke="none" />
      <circle cx="6" cy="-32" r="1.1" fill={INK} stroke="none" />
      {mood === "none" && <path d="M-3 -35.4l3.6 1.2M8 -35.4l-3.4 1.2" strokeWidth="1.2" fill="none" />}
      <path d={MOUTH[mood ?? "full"]} fill="none" strokeWidth="1.3" />
      {Array.from({ length: Math.min(holding, 4) }, (_, i) => (
        <SmallCarton key={i} y={-9 - i * 8.4} tone={i} />
      ))}
      {holding > 0 && <path d="M-9 -15q3 4.4 7 5M10.4 -15q3.6 2 2.6 6" fill="none" strokeWidth="3" />}
    </g>
  );
}

function SmallCarton({ y, tone }: { y: number; tone: number }) {
  const { top, left, right } = CARTONS[tone % 3]!;
  return (
    <g strokeWidth="1.1" transform={`translate(5 ${y})`}>
      <path d="M-8 -4.5L0 0V8L-8 3.5Z" fill={left} />
      <path d="M8 -4.5L0 0V8L8 3.5Z" fill={right} />
      <path d="M-8 -4.5L0 -9L8 -4.5L0 0Z" fill={top} />
    </g>
  );
}

/** Sleeps in the first bin that runs empty. */
export function Cat() {
  return (
    <g stroke={INK} strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M9 -2C15 -2 15 -8 11 -8" fill="none" strokeWidth="3.6" />
      <path d="M9 -2C15 -2 15 -8 11 -8" fill="none" stroke="#E59A57" strokeWidth="1.8" />
      <path d="M-9 0C-12 -9 -3 -12 3 -11S13 -4 10 0Z" fill="#E59A57" />
      <path d="M2 -10.6l-1 4M6 -9.6l-1.4 3.8" fill="none" stroke="#B9703A" />
      <path d="M-13 -3L-13.4 -11L-9.6 -8.6H-6.6L-3 -11L-2.6 -3C-4 1 -11.6 1 -13 -3Z" fill="#EFAF72" />
      <path d="M-10.8 -4.4q1.1 1 2.2 0M-6.8 -4.4q1.1 1 2.2 0" fill="none" strokeWidth="1" />
    </g>
  );
}
