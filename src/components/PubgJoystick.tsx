import { useEffect, useRef, useState } from 'react';

interface PubgJoystickProps {
  onChange: (x: number, y: number) => void;
  onInteract?: () => void;
  compact?: boolean;
}

const DEADZONE = 0.1;

export function PubgJoystick({ onChange, onInteract, compact = false }: PubgJoystickProps) {
  const outerSize = compact ? 104 : 124;
  const knobSize = compact ? 44 : 50;
  const maxRadius = compact ? 34 : 40;
  const innerGuideSize = compact ? 60 : 72;

  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const updateFromClientPoint = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius && dist > 0.001) {
      const scale = maxRadius / dist;
      dx *= scale;
      dy *= scale;
    }

    setKnobOffset({ x: dx, y: dy });

    const normMag = Math.min(1, dist / maxRadius);
    if (normMag < DEADZONE) {
      onChangeRef.current(0, 0);
      return;
    }

    const rescaled = (normMag - DEADZONE) / (1 - DEADZONE);
    const angle = Math.atan2(dy, dx);
    const outX = Math.cos(angle) * rescaled;
    const outY = -Math.sin(angle) * rescaled;
    onChangeRef.current(outX, outY);
  };

  const resetStick = () => {
    activePointerIdRef.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onChangeRef.current(0, 0);
  };

  useEffect(() => {
    return () => {
      onChangeRef.current(0, 0);
    };
  }, []);

  const normDist = Math.hypot(knobOffset.x, knobOffset.y) / maxRadius;
  const isSprinting = active && normDist >= 0.82 && -knobOffset.y / maxRadius > 0.45;

  return (
    <div
      ref={baseRef}
      role="slider"
      aria-label="Direcional de movimento"
      aria-valuetext={`${Math.round(normDist * 100)}%`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (activePointerIdRef.current !== null) return;
        activePointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
        onInteract?.();
        updateFromClientPoint(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== activePointerIdRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        updateFromClientPoint(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (e.pointerId !== activePointerIdRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (e.pointerId !== activePointerIdRef.current) return;
        resetStick();
      }}
      style={{ width: outerSize, height: outerSize }}
      className={`relative flex items-center justify-center rounded-full touch-none select-none transition-opacity duration-150 ${
        active ? 'opacity-100' : 'opacity-80'
      }`}
    >
      {/* Outer ring */}
      <div
        className={`absolute inset-0 rounded-full border transition-colors ${
          isSprinting
            ? 'border-amber-300/80 bg-[#091821]/65 shadow-[0_0_20px_rgba(245,158,11,0.28)]'
            : active
              ? 'border-amber-200/60 bg-[#091821]/60 shadow-[0_0_16px_rgba(0,0,0,0.45)]'
              : 'border-white/25 bg-[#091821]/45 shadow-[0_0_12px_rgba(0,0,0,0.35)]'
        }`}
      />

      {/* Inner guide circle */}
      <div
        style={{ width: innerGuideSize, height: innerGuideSize }}
        className="pointer-events-none absolute rounded-full border border-white/12"
      />

      {/* Cardinal direction ticks */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-2 text-[9px] font-bold tracking-wider transition-colors ${
          isSprinting ? 'text-amber-300' : 'text-white/45'
        }`}
      >
        ▲
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute bottom-2 text-[9px] text-white/35">
        ▼
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute left-2.5 text-[9px] text-white/35">
        ◀
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute right-2.5 text-[9px] text-white/35">
        ▶
      </span>

      {/* Analog draggable thumb knob */}
      <div
        style={{
          width: knobSize,
          height: knobSize,
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`pointer-events-none flex items-center justify-center rounded-full border shadow-lg transition-colors ${
          isSprinting
            ? 'border-amber-200 bg-[#991b1b]/95 shadow-[0_0_14px_rgba(245,158,11,0.45)]'
            : active
              ? 'border-amber-300/85 bg-[#7c1616]/95'
              : 'border-white/45 bg-slate-100/25'
        }`}
      >
        <div
          className={`h-4 w-4 rounded-full ${
            active ? 'bg-amber-200/90' : 'bg-white/65'
          }`}
        />
      </div>
    </div>
  );
}
