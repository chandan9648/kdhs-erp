// Loading placeholders (static — no animation).

/** Full-screen loader (app start, auth check, redirects). */
export function PageLoader({text = 'Loading…'}: {text?: string}) {
  return <div className="min-h-screen grid place-items-center bg-[#f5f7fb]" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white grid place-items-center text-2xl font-bold shadow-lg shadow-blue-600/30">K</div>
      <div className="text-sm font-medium text-slate-500">{text}</div>
      <div className="flex gap-1.5">
        <span className="w-2 h-2 rounded-full bg-blue-500"/>
        <span className="w-2 h-2 rounded-full bg-blue-400"/>
        <span className="w-2 h-2 rounded-full bg-blue-300"/>
      </div>
    </div>
  </div>;
}

/** Skeleton table rows shown while a list is loading. */
export function TableSkeleton({rows = 6, cols = 5, label = 'Loading…'}: {rows?: number; cols?: number; label?: string}) {
  return <div className="p-4 space-y-3" role="status" aria-label={label}>
    <span className="sr-only">{label}</span>
    {Array.from({length: rows}, (_, r) => <div key={r} className="flex items-center gap-4">
      <div className="w-9 h-9 rounded-full bg-slate-200 shrink-0"/>
      {Array.from({length: cols - 1}, (_, c) => <div key={c} className="h-3.5 rounded-full bg-slate-200" style={{width: `${c === 0 ? 22 : 12 + ((r + c) % 3) * 4}%`}}/>)}
    </div>)}
  </div>;
}

/** Skeleton for a grid of stat cards. */
export function CardsSkeleton({count = 4, className = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4'}: {count?: number; className?: string}) {
  return <div className={className} role="status" aria-label="Loading">
    {Array.from({length: count}, (_, i) => <div key={i} className="surface p-5">
      <div className="w-10 h-10 rounded-xl bg-slate-200"/>
      <div className="h-3 w-24 rounded-full bg-slate-200 mt-5"/>
      <div className="h-6 w-16 rounded-lg bg-slate-200 mt-2"/>
      <div className="h-3 w-28 rounded-full bg-slate-100 mt-2"/>
    </div>)}
  </div>;
}

/** Small inline pulse bar, e.g. in place of a number on a card. */
export function PulseValue({w = 'w-12'}: {w?: string}) {
  return <span className={`inline-block h-6 ${w} rounded-lg bg-slate-200 align-middle`}/>;
}
