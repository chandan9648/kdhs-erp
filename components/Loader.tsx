// Loading indicators — all built on the orbit spinner (.kd-loader in app/globals.css).
import type {CSSProperties} from 'react';

/** The orbit spinner. `light` = white version for dark/coloured backgrounds. */
export function Spinner({size = 48, light = false, label}: {size?: number; light?: boolean; label?: string}) {
  return <span className={`kd-loader inline-block${light ? ' kd-loader-light' : ''}`} style={{'--loader-size': `${size}px`} as CSSProperties}
    role={label ? 'status' : undefined} aria-label={label} aria-hidden={label ? undefined : true}/>;
}

/** Full-screen loader (app start, auth check, redirects). */
export function PageLoader({text = 'Loading…'}: {text?: string}) {
  return <div className="min-h-screen grid place-items-center bg-[#f5f7fb]" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-5">
      <Spinner size={56}/>
      <div className="text-sm font-medium text-slate-500">{text}</div>
    </div>
  </div>;
}

/** Centred loader inside a section/table while its data loads. */
export function SectionLoader({label = 'Loading…', className = 'py-14'}: {label?: string; className?: string}) {
  return <div className={`flex flex-col items-center justify-center gap-4 ${className}`} role="status" aria-live="polite">
    <Spinner size={44}/>
    <div className="text-sm text-slate-500">{label}</div>
  </div>;
}

/** Same as SectionLoader — kept so table call sites read naturally. */
export function TableSkeleton({label = 'Loading…'}: {rows?: number; cols?: number; label?: string}) {
  return <SectionLoader label={label}/>;
}

/** Small spinner in place of a number on a card. */
export function PulseValue({size = 22}: {size?: number; w?: string}) {
  return <span className="inline-flex items-center h-8 pl-1"><Spinner size={size}/></span>;
}
