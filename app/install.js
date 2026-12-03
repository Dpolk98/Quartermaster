// ---------- Install prompt ----------
// Right after the first firearm is added, a pop-up says Quartermaster can
// be installed, and how. It only appears when the app is open in a normal
// browser tab, never in the installed app (opened from the home screen, the
// dock or the app list), and only once per device.
//
// - Chrome, Edge, Samsung Internet and other Chromium browsers fire
//   `beforeinstallprompt`; the pop-up then has an Install button that opens
//   the browser's own install pop-up. That event can come a little after the
//   page loads, so if setup ends before it, the pop-up waits for it (on this
//   or a later visit). If it never comes (already installed, or the browser
//   decided not to offer it) the pop-up never shows.
// - iPhone and iPad have no such event, so the pop-up lists the steps:
//   Share, then Add to Home Screen.
// - Safari on a Mac: File, then Add to Dock.
// - Android browsers without the event (Firefox): the browser menu, Install.
// - Anything else (Firefox on a computer can't install web apps): nothing.
//
// The same steps stay in Settings → About the App, as long as the app is
// open in a browser.

// null (setup not finished here yet), 'pending' (waiting for a chance to
// show), or 'done' (shown, or installed).
const INSTALL_KEY = 'quartermaster:install';

// The waiting browser install pop-up (Chromium only), or null.
let installEvent = null;

function runningInstalled() {
  if (navigator.standalone === true) return true; // iPhone and iPad
  return ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay']
    .some((mode) => matchMedia(`(display-mode: ${mode})`).matches);
}

function installOffer() {
  try { return localStorage.getItem(INSTALL_KEY); } catch { return 'done'; }
}

function setInstallOffer(value) {
  try { localStorage.setItem(INSTALL_KEY, value); } catch { /* shows at most this visit */ }
}

function isAppleTouch() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPad asking for the desktop site
}

// Which way this browser installs: 'native', 'ios', 'mac', 'android' or null.
function installKind() {
  // Installing needs the offline files, which need http or https.
  if (!/^https?:$/.test(location.protocol) || runningInstalled()) return null;
  if (installEvent) return 'native';
  if (isAppleTouch()) return 'ios';
  if ('onbeforeinstallprompt' in window) return null; // Chromium: wait for the event
  const ua = navigator.userAgent;
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua)) return 'mac';
  if (/Android/.test(ua)) return 'android';
  return null;
}

const INSTALL_SHARE_ICON = '<svg class="install-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"/></svg>';
const INSTALL_ADD_ICON = '<svg class="install-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>';

// The steps for browsers without an Install button. Built from fixed text only.
function installStepsHtml(kind) {
  if (kind === 'ios') {
    // Home-screen apps on iPhone keep their own storage, apart from Safari's.
    const carry = hadSavedData || state.firearms.length
      ? '<p class="hint">The home-screen app starts empty, because iPhone keeps its data apart from the browser’s. To bring your firearms over, export a backup first in <a href="#/settings/backup">Settings, Backup</a>, then import it in the app.</p>'
      : '';
    return `<ol class="install-steps">
      <li>Tap the <span class="install-nowrap">Share button ${INSTALL_SHARE_ICON}</span> in the browser’s toolbar.</li>
      <li>Scroll down and tap <strong>Add to Home</strong> <span class="install-nowrap"><strong>Screen</strong> ${INSTALL_ADD_ICON}.</span></li>
      <li>Tap <strong>Add</strong>.</li>
    </ol>${carry}`;
  }
  if (kind === 'mac') {
    return '<ol class="install-steps"><li>In the menu bar, choose <strong>File</strong>, then <strong>Add to Dock</strong>.</li></ol>';
  }
  if (kind === 'android') {
    return '<ol class="install-steps"><li>Open the browser’s menu (⋮).</li><li>Tap <strong>Install</strong> or <strong>Add to Home Screen</strong>.</li></ol>';
  }
  return '';
}

function fillInstallBox(prefix, kind) {
  $(`${prefix}-steps`).innerHTML = installStepsHtml(kind);
  $(`${prefix}-steps`).hidden = kind === 'native';
  $(`${prefix}-btn`).hidden = kind !== 'native';
  // Settings has no "Not now", so its button row goes when there's no button.
  if (prefix === 'install-about') $(`${prefix}-btn`).parentElement.hidden = kind !== 'native';
}

// Shows the pop-up if setup has been finished here, it hasn't shown yet,
// this browser can install, and nothing else is on screen.
function offerInstallIfDue() {
  if (installOffer() !== 'pending') return;
  const kind = installKind();
  if (!kind || document.querySelector('dialog[open]')) return;
  fillInstallBox('install-dialog', kind);
  $('install-later').textContent = kind === 'native' ? 'Not now' : 'Close';
  setInstallOffer('done');
  $('install-dialog').showModal();
}

// Called once the first firearm is added (app/forms.js) or a backup is
// imported on a first visit (app/welcome.js). Waits for any pop-up to close.
function offerInstallAfterSetup() {
  if (installOffer()) return;
  setInstallOffer('pending');
  const open = document.querySelector('dialog[open]');
  if (open) open.addEventListener('close', () => setTimeout(offerInstallIfDue, 0), { once: true });
  else offerInstallIfDue();
}

function renderInstallAbout({ animate = false } = {}) {
  const kind = installKind();
  const box = $('install-about');
  if (kind) fillInstallBox('install-about', kind);
  if (Boolean(kind) === !box.hidden) return;
  if (!animate) box.hidden = !kind;
  else animateSize(box.parentElement, () => { box.hidden = !kind; });
}

function refreshInstallPrompts() {
  renderInstallAbout({ animate: currentPage().section === 'about' });
}

async function promptInstall() {
  const event = installEvent;
  if (!event) return;
  installEvent = null; // each event can open the pop-up only once
  if ($('install-dialog').open) $('install-dialog').close();
  event.prompt();
  try { await event.userChoice; } catch { /* closed */ }
  // If they said no, Chromium usually fires the event again later.
  refreshInstallPrompts();
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // our pop-up replaces the browser's own mini bar
  installEvent = e;
  refreshInstallPrompts();
  offerInstallIfDue();
});
window.addEventListener('appinstalled', () => {
  installEvent = null;
  setInstallOffer('done');
  refreshInstallPrompts();
});

$('install-dialog-btn').addEventListener('click', promptInstall);
$('install-about-btn').addEventListener('click', promptInstall);
$('install-later').addEventListener('click', () => $('install-dialog').close());
// The link to the backup page leaves the pop-up behind.
$('install-dialog-steps').addEventListener('click', (e) => {
  if (e.target.closest('a')) $('install-dialog').close();
});
