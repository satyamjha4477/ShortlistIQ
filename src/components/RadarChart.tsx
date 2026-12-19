interface RadarChartProps {
  skills: number;
  experience: number;
  projects: number;
  communication: number;
}

const CX = 170;
const CY = 116;
const MAX_R = 66;
const RINGS = [0.25, 0.5, 0.75, 1];

function clamp(v: number): number {
  return Math.max(0, Math.min(100, v));
}

function pointAt(angleRad: number, ratio: number): [number, number] {
  return [
    CX + Math.cos(angleRad) * MAX_R * ratio,
    CY + Math.sin(angleRad) * MAX_R * ratio,
  ];
}

function toPolygonPoints(coords: Array<[number, number]>): string {
  return coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

export function RadarChart({
  skills,
  experience,
  projects,
  communication,
}: RadarChartProps) {
  const axes = [
    {
      label: "Skills",
      value: clamp(skills),
      angle: -Math.PI / 2,
      labelX: CX,
      labelY: 24,
      anchor: "middle" as const,
    },
    {
      label: "Experience",
      value: clamp(experience),
      angle: 0,
      labelX: CX + MAX_R + 14,
      labelY: CY - 3,
      anchor: "start" as const,
    },
    {
      label: "Projects",
      value: clamp(projects),
      angle: Math.PI / 2,
      labelX: CX,
      labelY: CY + MAX_R + 22,
      anchor: "middle" as const,
    },
    {
      label: "Communication",
      value: clamp(communication),
      angle: Math.PI,
      labelX: CX - MAX_R - 14,
      labelY: CY - 3,
      anchor: "end" as const,
    },
  ];

  const dataCoords = axes.map((axis) => pointAt(axis.angle, axis.value / 100));

  return (
    <svg
      viewBox="0 0 340 232"
      className="w-full max-w-[340px] mx-auto select-none"
      role="img"
      aria-label={`Score radar: Skills ${skills}, Experience ${experience}, Projects ${projects}, Communication ${communication}`}
    >
      {RINGS.map((ring) => (
        <polygon
          key={ring}
          points={toPolygonPoints(axes.map((a) => pointAt(a.angle, ring)))}
          fill={ring === 1 ? "#F8FAFC" : "none"}
          stroke="#E2E8F0"
          strokeWidth={ring === 1 ? 1.25 : 1}
          strokeDasharray={ring === 1 ? undefined : "3 3"}
        />
      ))}

      {axes.map((axis) => {
        const [x, y] = pointAt(axis.angle, 1);
        return (
          <line
            key={axis.label}
            x1={CX}
            y1={CY}
            x2={x}
            y2={y}
            stroke="#CBD5E1"
            strokeWidth={1}
          />
        );
      })}

      <polygon
        points={toPolygonPoints(dataCoords)}
        fill="rgba(13, 148, 136, 0.2)"
        stroke="#0D9488"
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {dataCoords.map(([x, y], idx) => (
        <circle
          key={axes[idx].label}
          cx={x}
          cy={y}
          r={4}
          fill="#0D9488"
          stroke="#FFFFFF"
          strokeWidth={1.75}
        />
      ))}

      {axes.map((axis) => (
        <g key={`${axis.label}-lbl`}>
          <text
            x={axis.labelX}
            y={axis.labelY}
            textAnchor={axis.anchor}
            fill="#475569"
            fontSize="11"
            fontWeight="600"
          >
            {axis.label}
          </text>
          <text
            x={axis.labelX}
            y={axis.labelY + 14}
            textAnchor={axis.anchor}
            fill="#0F766E"
            fontSize="11.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, ui-monospace, monospace"
          >
            {axis.value}/100
          </text>
        </g>
      ))}
    </svg>
  );
}