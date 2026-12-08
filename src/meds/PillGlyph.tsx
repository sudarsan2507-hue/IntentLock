import type { PillShape } from '../core/types';

/** A drawing of the medicine, so it can be recognised without reading its name. */
export function PillGlyph({ shape, colour, size = 64 }: { shape: PillShape; colour: string; size?: number }) {
  const stroke = '#17282a';
  const sw = 3;
  const fill = PILL_COLOURS.find((c) => c.id === colour)?.hex ?? colour;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      {shape === 'round' && (
        <>
          <circle cx="32" cy="32" r="24" fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1="14" y1="32" x2="50" y2="32" stroke={stroke} strokeWidth={2} opacity={0.35} />
        </>
      )}
      {shape === 'oval' && <ellipse cx="32" cy="32" rx="27" ry="16" fill={fill} stroke={stroke} strokeWidth={sw} />}
      {shape === 'capsule' && (
        <g transform="rotate(-35 32 32)">
          <rect x="6" y="20" width="52" height="24" rx="12" fill="#fff" stroke={stroke} strokeWidth={sw} />
          <path d="M18 20h14v24H18a12 12 0 0 1 0-24z" fill={fill} stroke={stroke} strokeWidth={sw} />
        </g>
      )}
      {shape === 'liquid' && (
        <>
          <rect x="22" y="6" width="20" height="9" rx="2" fill="#fff" stroke={stroke} strokeWidth={sw} />
          <path d="M18 18h28v36a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4z" fill="#fff" stroke={stroke} strokeWidth={sw} />
          <path d="M19.5 34h25v20a2.5 2.5 0 0 1-2.5 2.5H22a2.5 2.5 0 0 1-2.5-2.5z" fill={fill} />
        </>
      )}
      {shape === 'drop' && <path d="M32 6C24 20 16 30 16 40a16 16 0 0 0 32 0c0-10-8-20-16-34z" fill={fill} stroke={stroke} strokeWidth={sw} />}
      {shape === 'inhaler' && (
        <>
          <rect x="22" y="4" width="20" height="36" rx="6" fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d="M16 38h32v14a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6z" fill="#fff" stroke={stroke} strokeWidth={sw} />
        </>
      )}
    </svg>
  );
}

export const PILL_COLOURS = [
  { id: 'white', hex: '#ffffff' },
  { id: 'yellow', hex: '#f6d54a' },
  { id: 'orange', hex: '#f29a3c' },
  { id: 'pink', hex: '#f3a6c4' },
  { id: 'red', hex: '#d9453f' },
  { id: 'blue', hex: '#5b8def' },
  { id: 'green', hex: '#4fb06d' },
  { id: 'brown', hex: '#8a5a3b' },
];

export const PILL_SHAPES: PillShape[] = ['round', 'oval', 'capsule', 'liquid', 'drop', 'inhaler'];
