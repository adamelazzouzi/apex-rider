import { useMemo } from 'react';
import type { TrackDefinition } from '../../game/core/types';
import { buildTrackData } from '../../game/track/spline';

interface TrackMinimapProps {
  track: TrackDefinition;
  accentColor: string;
}

export function TrackMinimap({ track, accentColor }: TrackMinimapProps) {
  const { pathD, startX, startY } = useMemo(() => {
    const data = buildTrackData(track, 120, 8);
    const { minX, maxX, minZ, maxZ } = data.bounds;
    const pad = 18;
    const w = 220;
    const h = 160;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const ox = (w - spanX * scale) * 0.5;
    const oy = (h - spanZ * scale) * 0.5;

    const toSvg = (x: number, z: number) => ({
      sx: ox + (x - minX) * scale,
      sy: oy + (z - minZ) * scale,
    });

    const pts = data.samples.map((s) => toSvg(s.x, s.z));
    const d = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`)
      .join(' ') + ' Z';
    return { pathD: d, startX: pts[0].sx, startY: pts[0].sy };
  }, [track]);

  return (
    <svg
      viewBox="0 0 220 160"
      className="w-full h-auto block"
      role="img"
      aria-label={`Trazado de ${track.name}`}
      style={{ backgroundColor: 'rgba(16, 20, 24, 0.55)', borderRadius: '4px' }}
    >
      <path
        d={pathD}
        fill="none"
        stroke="rgba(242, 244, 245, 0.22)"
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <path
        d={pathD}
        fill="none"
        stroke={accentColor}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx={startX} cy={startY} r="5.5" fill="#F2F4F5" stroke="#101418" strokeWidth="2" />
    </svg>
  );
}
