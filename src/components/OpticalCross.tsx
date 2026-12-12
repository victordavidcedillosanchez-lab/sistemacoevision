import React, { useRef, useState } from 'react';
import { formatDiopterShort, normalizeAxis, perpendicularAxis } from '../utils/opticsMath';

interface OpticalCrossProps {
  sphere: number;
  cylinder: number;
  axis: number;
  eyeLabel?: string;
  onChangeAxis: (newAxis: number) => void;
}

export const OpticalCross: React.FC<OpticalCrossProps> = ({
  sphere,
  cylinder,
  axis,
  eyeLabel = 'OD',
  onChangeAxis,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const normAxis = normalizeAxis(axis);
  const counterAxis = perpendicularAxis(normAxis);
  const powerAxis = sphere;
  const powerCounter = sphere + cylinder;

  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 122;
  const meridianR = 98;
  const knobR = 112;

  const polar = (deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy - r * Math.sin(rad),
    };
  };

  const updateAxisFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = clientX - centerX;
    const dy = centerY - clientY; // Arriba positivo
    if (Math.hypot(dx, dy) < 8) return;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (deg < 0) deg += 180;
    onChangeAxis(normalizeAxis(deg));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateAxisFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    updateAxisFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isDragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsDragging(false);
    }
  };

  // Puntos de los meridianos
  const axA = polar(normAxis, meridianR);
  const axB = polar(normAxis + 180, meridianR);
  const cxA = polar(counterAxis, meridianR);
  const cxB = polar(counterAxis + 180, meridianR);
  const knobPos = polar(normAxis, knobR);

  // Etiquetas TABO principales en semicírculo superior
  const majorTicks = [0, 30, 60, 90, 120, 150, 180];
  const allTicks = Array.from({ length: 36 }, (_, i) => i * 5); // cada 5° en 0..175 + 180

  const axLabelPos = polar(normAxis, meridianR - 24);
  const cxLabelPos = polar(counterAxis, meridianR - 24);

  return (
    <div className="flex flex-col items-center">
      <div className="mb-2 flex w-full items-center justify-between text-xs text-slate-500">
        <span>Escala TABO / Internacional (0°–180°)</span>
        <span className="font-mono font-semibold text-slate-800">{eyeLabel}</span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${size} ${size}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`w-full max-w-[300px] select-none touch-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        role="slider"
        aria-label={`Dial interactivo de eje TABO (${normAxis} grados)`}
        aria-valuemin={1}
        aria-valuemax={180}
        aria-valuenow={normAxis}
      >
        {/* Anillo exterior del transportador */}
        <circle
          cx={cx}
          cy={cy}
          r={outerR}
          fill="#ffffff"
          stroke="#cbd5e1"
          strokeWidth={1.5}
        />
        <circle
          cx={cx}
          cy={cy}
          r={meridianR}
          fill="#f8fafc"
          stroke="#e2e8f0"
          strokeWidth={1}
        />

        {/* Marcas cada 5° alrededor de los 360° */}
        {allTicks.map((deg) => {
          const isMajor = deg % 30 === 0;
          const isMed = deg % 15 === 0;
          const p1 = polar(deg, outerR);
          const p2 = polar(deg, outerR - (isMajor ? 10 : isMed ? 7 : 4));
          const p3 = polar(deg + 180, outerR);
          const p4 = polar(deg + 180, outerR - (isMajor ? 10 : isMed ? 7 : 4));
          return (
            <g key={deg}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={isMajor ? '#64748b' : '#cbd5e1'}
                strokeWidth={isMajor ? 1.5 : 1}
              />
              <line
                x1={p3.x}
                y1={p3.y}
                x2={p4.x}
                y2={p4.y}
                stroke={isMajor ? '#64748b' : '#cbd5e1'}
                strokeWidth={isMajor ? 1.5 : 1}
              />
            </g>
          );
        })}

        {/* Números del transportador TABO (0° a 180°) */}
        {majorTicks.map((deg) => {
          const pos = polar(deg, outerR + 16);
          return (
            <text
              key={deg}
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-slate-500 text-[10px] font-mono"
            >
              {deg}°
            </text>
          );
        })}

        {/* Ejes guía tenues 0-180 y 90 */}
        <line
          x1={cx - meridianR}
          y1={cy}
          x2={cx + meridianR}
          y2={cy}
          stroke="#e2e8f0"
          strokeDasharray="3 3"
          strokeWidth={1}
        />
        <line
          x1={cx}
          y1={cy - meridianR}
          x2={cx}
          y2={cy + meridianR}
          stroke="#e2e8f0"
          strokeDasharray="3 3"
          strokeWidth={1}
        />

        {/* Meridiano Contra-Eje (θ ± 90°) -> Potencia S + C */}
        <line
          x1={cxA.x}
          y1={cxA.y}
          x2={cxB.x}
          y2={cxB.y}
          stroke="#334155"
          strokeWidth={2.5}
          strokeDasharray="6 4"
          strokeLinecap="round"
        />

        {/* Meridiano del Eje (θ) -> Potencia S */}
        <line
          x1={axA.x}
          y1={axA.y}
          x2={axB.x}
          y2={axB.y}
          stroke="#0f766e"
          strokeWidth={3.5}
          strokeLinecap="round"
        />

        {/* Centro óptico */}
        <circle cx={cx} cy={cy} r={4.5} fill="#0f172a" />

        {/* Etiqueta de potencia en Contra-Eje */}
        <g transform={`translate(${cxLabelPos.x}, ${cxLabelPos.y})`}>
          <rect
            x={-28}
            y={-11}
            width={56}
            height={22}
            rx={6}
            fill="#1e293b"
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-white text-[10px] font-mono font-semibold"
          >
            {formatDiopterShort(powerCounter)}
          </text>
        </g>

        {/* Etiqueta de potencia en Eje */}
        <g transform={`translate(${axLabelPos.x}, ${axLabelPos.y})`}>
          <rect
            x={-28}
            y={-11}
            width={56}
            height={22}
            rx={6}
            fill="#0f766e"
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-white text-[10px] font-mono font-semibold"
          >
            {formatDiopterShort(powerAxis)}
          </text>
        </g>

        {/* Perilla arrastrable para rotar eje */}
        <circle
          cx={knobPos.x}
          cy={knobPos.y}
          r={10}
          fill="#0f766e"
          stroke="#ffffff"
          strokeWidth={2.5}
        />
      </svg>

      {/* Leyenda numérica debajo de la cruz */}
      <div className="mt-3 grid w-full grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-lg border border-teal-200 bg-teal-50/60 px-3 py-2">
          <div className="text-[11px] font-medium text-teal-800">
            Meridiano del eje ({normAxis}°)
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-teal-950 tabular-nums">
            {formatDiopterShort(powerAxis)} D
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="text-[11px] font-medium text-slate-600">
            Contra-eje ({counterAxis}°)
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
            {formatDiopterShort(powerCounter)} D
          </div>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-slate-500 text-center">
        Arrastra el punto azul petróleo sobre el dial para girar el eje en tiempo real.
      </p>
    </div>
  );
};
