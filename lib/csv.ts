type Cell = string | number | null | undefined;

/** Download rows as a CSV file (opens fine in Excel; BOM keeps Hindi/Unicode names intact). */
export function downloadCsv(filename: string, header: Cell[], rows: Cell[][]): void {
  const esc = (v: Cell): string => {
    const s = v == null ? '' : String(v);
    // quote when needed; neutralise leading = + - @ so Excel doesn't treat text as a formula
    return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s;
  };
  const csv = '﻿' + [header, ...rows].map(r => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const a = Object.assign(document.createElement('a'), {href: url, download: filename});
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
