// Icons: Lucide-style 24×24 stroke paths, drawn in the current text colour.
// The general ones come from Prep Tracker; the firearm ones are drawn for Quartermaster.

const ICONS = {
  home: '<path d="M3 10a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  palette: '<path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-1.8a1.7 1.7 0 0 0-1.3 2.8c.4.4.6.9.6 1.4 0 1-.8 1.8-1.8 1.8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15.5" cy="7.5" r="1"/>',
  refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/>',
  save: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  dots: '<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>',
  package: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  pin: '<path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15v4M17 17h4M5 3v4M3 5h4"/>',
  // ----- Quartermaster -----
  crosshair: '<circle cx="12" cy="12" r="9"/><path d="M22 12h-5M7 12H2M12 7V2M12 22v-5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  // Firearms are filled silhouettes, side on and pointing right, which
  // read better than outlines at icon size.
  // A pistol: slide, grip, and trigger guard.
  handgun: '<g fill="currentColor" stroke="none"><path d="M3 6h16.5a1.5 1.5 0 0 1 1.5 1.5V10H3z"/><path d="M4.2 10h4.6l-1.4 8.6a.6.6 0 0 1-.6.4H3.3a.5.5 0 0 1-.5-.6z"/></g><path d="M8.6 10.6v1.4a1.6 1.6 0 0 0 1.6 1.6h.9a1.4 1.4 0 0 0 1.4-1.4V10" stroke-width="1.4"/>',
  // An AR-15: collapsible stock, receiver with rail, handguard, front sight
  // post, barrel, pistol grip, and curved magazine.
  rifle: '<g fill="currentColor" stroke="none"><path d="M1 9.6h3.6v.9H6v1.6H4.6v1L1 14.6z"/><path d="M6 9.4h6.6v3.2H6z"/><path d="M6.6 8.4h5.6v1H6.6z"/><path d="M12.6 9.8H18v2.4h-5.4z"/><path d="M16.1 9.8l.7-2.6h.8l.6 2.6z"/><path d="M18 10.5h5v.9h-5z"/><path d="M7 12.6h2.1l-.8 4a.5.5 0 0 1-.6.4l-1.4-.3z"/><path d="M10 12.6h2.3c.1 1.7.5 3.2 1.2 4.5l-2 .8C10.6 16.3 10.1 14.5 10 12.6z"/></g>',
  // A traditional bolt-action rifle: one-piece wood stock, scope, bolt handle.
  rimfire: '<g fill="currentColor" stroke="none"><path d="M1 10.6l5.6 1h11.6V13H10.2l-1.1 1.8H7.7l-.3-1L1 16z"/><path d="M8 10h4.4v1.8H8z"/><path d="M12 10.3h11v.9H12z"/><circle cx="12.4" cy="14" r="1"/><rect x="7" y="7.5" width="8" height="1.6" rx=".8"/><path d="M8.6 9h.9v1h-.9zM12.2 9h.9v1h-.9z"/></g><path d="M10.8 11.4l1.4 2.3" stroke-width="1.2"/><path d="M22.4 10.4v-.8" stroke-width="1"/>',
  // A pump shotgun: wood stock, long barrel with the magazine tube under it, pump.
  shotgun: '<g fill="currentColor" stroke="none"><path d="M1 11.2l7.4.6H10v1.6H8.8l-.8.8H6.8L1 16.4z"/><path d="M8 10h3.5v2.2H8z"/><path d="M11.5 10.2H23v1H11.5z"/><path d="M13.5 12h5.5v1.8h-5.5z"/></g><path d="M11.5 12.2H23" stroke-width="1"/>',
  bullet: '<path d="M9 21V11c0-4 3-8 3-8s3 4 3 8v10z"/><path d="M9 15h6"/><path d="M8 21h8"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.crosshair}</svg>`;
}
