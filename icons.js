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
  // A pistol: slide, raked grip, and trigger guard.
  handgun: '<g fill="currentColor" stroke="none"><path d="M3 6.5h16a1 1 0 0 1 1 1v3H3z"/><path d="M4.6 10.5h4.6l-2.1 8.2H2.6z"/><path d="M9 10.5h3.4v1.2a1.6 1.6 0 0 1-1.6 1.6H8.4l.2-1.1h1.9a.6.6 0 0 0 .6-.6v-.1H9z"/></g>',
  // An AR-15, traced by eye from a reference silhouette: collapsible stock,
  // buffer tube, receiver with rear sight, handguard with vertical grip,
  // front sight, barrel with muzzle device, pistol grip, and magazine.
  rifle: '<g fill="currentColor" stroke="none"><path d="M1 9.3h5v2.3l-4.3 1.9L1 13.2z"/><path d="M6 9.9h1.6v.9H6z"/><path d="M7.4 9.3h5.2v2.3H7.4z"/><path d="M8.6 8.3h.9v1h-.9z"/><path d="M12.4 9.4h6.4v1.6h-6.4z"/><path d="M17.3 9.4l.6-1.4h.6l.3 1.4z"/><path d="M18.6 9.9h3.6v.6h-3.6z"/><path d="M21.9 9.7h1.1v1h-1.1z"/><path d="M7.8 11.4h1.8l-1.3 3.2-1.7-.3z"/><path d="M10.1 11.4h2.5l.8 4.2-2.5.4z"/><path d="M13.6 11h1.1v2.7h-1.1z"/></g>',
  // A traditional bolt-action rifle: one-piece wood stock, scope, bolt handle.
  rimfire: '<g fill="currentColor" stroke="none"><path d="M1 10.4 7.5 11.2H18.5v1.7H10c-.9 0-1.4.5-1.7 1.4H7c-.3-.8-.9-1.1-1.9-.8L1 15.2z"/><path d="M8 9.6h4.2v2H8z"/><path d="M12 10h11v1.2H12z"/><rect x="7.4" y="6.8" width="7.6" height="1.9" rx=".95"/><path d="M9 8.6h1v1H9zM12.4 8.6h1v1h-1z"/><circle cx="12.8" cy="13.6" r="1.1"/></g><path d="M11 11.2l1.6 2.2" stroke-width="1.3"/>',
  // A pump shotgun: wood stock, long barrel with the magazine tube under it, pump.
  shotgun: '<g fill="currentColor" stroke="none"><path d="M1 10.4 7.5 11.2H11.5v1.7H10c-.9 0-1.4.5-1.7 1.4H7c-.3-.8-.9-1.1-1.9-.8L1 15.2z"/><path d="M8 9.6h4v2.4H8z"/><path d="M12 9.8h11v1.2H12z"/><path d="M12 11.4h9.5v.9H12z"/><path d="M13.5 11h5.2v2.6h-5.2z"/></g>',
  bullet: '<path d="M9 21V11c0-4 3-8 3-8s3 4 3 8v10z"/><path d="M9 15h6"/><path d="M8 21h8"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.crosshair}</svg>`;
}
