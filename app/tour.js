// ---------- Quick Tour ----------
// An optional walk-through, as in Prep Tracker. It's offered once, right after
// the first firearm is added, and any time from Settings → About the App.
// Each step dims the screen around one part of the app (the spotlight) and
// explains it in a small card beside it: Home's summary and armory list, a
// firearm's page, the + button, the bottom tabs, and the menu.
//
// The card is a modal <dialog>, so the page behind it can't be tapped and
// Escape ends the tour. The spotlight is a plain element under it whose huge
// shadow does the dimming. Both move from step to step with the theme's
// motion (app/motion.js), and simply jump when motion is off.
//
// After the first firearm, the install pop-up (app/install.js) waits until
// the tour is finished or skipped.

// The firearm the firearm-page steps use: the first one in the armory.
const tourFirearm = () => state.firearms[0] || null;
const tourRifle = () => state.firearms.find((f) => f.type === 'rifle') || null;

// slug: the page the step is on ('' is Home). drawer: whether the side menu
// is open. tab: which tab of a firearm's page is showing. targets: what the
// spotlight goes around (none: the card sits in the middle of a dimmed
// screen). when: the step only shows if this is true.
const TOUR_STEPS = [
  {
    slug: () => '', targets: () => [document.querySelector('#view-overview .kpis')],
    title: 'At a Glance',
    text: () => 'Rounds fired across all your firearms, service that’s due or coming up, and parts or ammo running low. Tap one to go straight to it.',
  },
  {
    slug: () => '', targets: () => [...$('firearm-grid').querySelectorAll('.gun')].slice(0, 2),
    when: tourFirearm,
    title: 'Your Armory',
    text: () => 'Each firearm with its round count and its next service. The ring around its icon fills as that service comes due. Tap a firearm to open its page.',
  },
  {
    slug: () => `firearm/${tourFirearm().id}`, tab: 'overview', targets: () => [$('fa-tabs')],
    when: tourFirearm,
    title: 'A Firearm’s Page',
    text: () => 'Overview shows what’s next, the ammo you have for it, and its last range trip. Service holds its cleaning and long-term upkeep, Parts the spares set aside for it, and Log every trip and service.',
  },
  {
    slug: () => `firearm/${tourFirearm().id}`, tab: 'overview', targets: () => [$('fa-info')],
    when: tourFirearm,
    title: 'Details',
    text: () => 'Serial number, when you got it, where it’s kept, and your notes are behind this button, out of the way.',
  },
  {
    slug: () => `firearm/${tourRifle().id}`, tab: 'parts', targets: () => [$('fa-add-sup'), $('fa-sup-card')],
    when: tourRifle,
    title: 'Suppressor Configurator',
    text: () => 'On a rifle’s Parts tab. Enter the barrel, gas system, buffer, and suppressor to see how it’s likely to run, and what to change if it runs overgassed.',
  },
  {
    slug: () => '', targets: () => [$('add-btn')],
    title: 'Add Anything',
    text: () => 'Log a range trip, add ammo, log service, add a spare part, or add another firearm. On a firearm’s page, the entry is filled in for that firearm.',
  },
  {
    slug: () => '', targets: () => [document.querySelector('#tabbar [data-tab-for="range"]')],
    title: 'Range Log',
    text: () => 'Every trip to the range: each firearm you brought, the rounds it fired, the ammo it used, and any malfunctions. Rounds add to each firearm’s count.',
  },
  {
    slug: () => '', targets: () => [document.querySelector('#tabbar [data-tab-for="ammo"]')],
    title: 'Ammo',
    text: () => 'What you have on hand, by caliber. Rounds fired at the range come off the count, and anything under the minimum you set is flagged as low.',
  },
  {
    slug: () => '', targets: () => [document.querySelector('#tabbar [data-tab-for="maintenance"]')],
    title: 'Service',
    text: () => 'Every firearm’s upkeep, due by rounds fired, by time, or both. Tap a task to see its history and mark it done.',
  },
  {
    slug: () => '', drawer: true, targets: () => [$('nav-list')],
    title: 'The Menu',
    text: () => 'The button at the top right opens every page: Firearms, Spare Parts, the Print Summary, and Settings, where you can change the theme and maintenance defaults and back up your data.',
  },
  {
    slug: () => '', targets: () => [],
    title: 'You’re All Set',
    text: () => 'Everything stays on this device, so export a backup now and then from Settings, under Backup. You can take this tour again any time in Settings, under About the App.',
  },
];

let tour = null; // { steps, step, afterSetup } while the tour is open
let tourSpotRect = null; // where the spotlight is now, or null when it's hidden

// ---------- The offer, after the first firearm ----------

let tourOfferChoice = null;

// Called once the first firearm is saved (app/forms.js). Shows the offer
// once the firearm form has finished closing.
function offerTourAfterSetup() {
  const open = document.querySelector('dialog[open]');
  if (open) { open.addEventListener('close', () => setTimeout(showTourOffer, 0), { once: true }); return; }
  showTourOffer();
}

function showTourOffer() {
  if (document.querySelector('dialog[open]')) { offerInstallAfterSetup(); return; }
  tourOfferChoice = null;
  $('tour-offer-dialog').showModal();
  $('tour-offer-start').focus();
}

$('tour-offer-start').addEventListener('click', () => {
  tourOfferChoice = 'tour';
  $('tour-offer-dialog').close();
});
$('tour-offer-skip').addEventListener('click', () => $('tour-offer-dialog').close());
// Closing it any other way (Escape) counts as No thanks.
$('tour-offer-dialog').addEventListener('close', () => {
  if (tourOfferChoice === 'tour') startTour({ afterSetup: true });
  else offerInstallAfterSetup();
});

// ---------- Running the tour ----------

function startTour({ afterSetup = false } = {}) {
  if (tour) return;
  tour = { steps: TOUR_STEPS.filter((s) => !s.when || s.when()), step: 0, afterSetup };
  tourSpotRect = null;
  document.body.classList.add('touring');
  showTourStep({ first: true });
}

function endTour() {
  if (!tour) return;
  const { afterSetup } = tour;
  tour = null;
  document.body.classList.remove('touring');
  closeDrawer({ restoreFocus: false });
  hideTourSpot();
  if ($('tour-dialog').open) $('tour-dialog').close();
  if (afterSetup) offerInstallAfterSetup();
}

// Goes to the step's page and tab, opens or closes the menu, then places
// the spotlight and the card.
function showTourStep({ first = false } = {}) {
  const step = tour.steps[tour.step];
  const place = () => {
    if (step.tab && currentPage().firearmId && faTab !== step.tab) showFirearmTab(step.tab);
    const drawerOpen = $('drawer').classList.contains('open');
    if (step.drawer && !drawerOpen) {
      openDrawer();
      // Both menu groups open for the tour (not saved as the user's choice).
      $('nav-list').querySelectorAll('.nav-group').forEach((d) => { d.open = true; });
    }
    if (!step.drawer && drawerOpen) closeDrawer({ restoreFocus: false });
    // Wait for the menu to finish sliding before measuring what's in it.
    const settle = Boolean(step.drawer) !== drawerOpen && motionOn() ? motionTiming().duration + 40 : 0;
    const run = () => { if (tour && tour.steps[tour.step] === step) placeTourStep(step, first); };
    if (settle) setTimeout(run, settle); else run();
  };
  const slug = step.slug();
  if (currentPage().slug !== slug) goToAfter(`#/${slug}`, place);
  else place();
}

function tourTargets(step) {
  return step.targets().filter((el) => el && el.isConnected && el.getClientRects().length);
}

// The box around all of a step's targets, a little bigger, in the viewport.
function tourRect(targets) {
  if (!targets.length) return null;
  const rects = targets.map((el) => el.getBoundingClientRect());
  const pad = 6;
  const left = Math.max(4, Math.min(...rects.map((r) => r.left)) - pad);
  const top = Math.max(4, Math.min(...rects.map((r) => r.top)) - pad);
  const right = Math.min(innerWidth - 4, Math.max(...rects.map((r) => r.right)) + pad);
  const bottom = Math.min(innerHeight - 4, Math.max(...rects.map((r) => r.bottom)) + pad);
  return { left, top, width: right - left, height: bottom - top };
}

// Scrolls a target on the page (not in the menu or the tab bar) near the top,
// leaving the rest of the screen for the card.
function scrollTourTargets(targets) {
  if (!targets.length || targets.some((el) => el.closest('#drawer, #tabbar'))) return;
  const top = Math.min(...targets.map((el) => el.getBoundingClientRect().top));
  const bottom = Math.max(...targets.map((el) => el.getBoundingClientRect().bottom));
  const room = innerHeight * 0.55; // the card goes in the rest
  if (top >= 12 && bottom <= room) return;
  window.scrollTo({ top: Math.max(0, scrollY + top - 16), behavior: 'instant' });
}

function fillTourCard(step) {
  $('tour-count').textContent = `${tour.step + 1} of ${tour.steps.length}`;
  $('tour-title').textContent = step.title;
  $('tour-text').textContent = step.text();
  $('tour-back').hidden = tour.step === 0;
  const last = tour.step === tour.steps.length - 1;
  $('tour-next').textContent = last ? 'Finish' : 'Next';
  $('tour-skip').hidden = last;
}

// Where the card goes: under the spotlight if it fits, else above it, else
// along the bottom of the screen. With no spotlight, in the middle.
function tourCardPosition(rect, card) {
  const gap = 12;
  const width = card.offsetWidth;
  const height = card.offsetHeight;
  const left = Math.max(8, (innerWidth - width) / 2);
  if (!rect) return { left, top: Math.max(8, (innerHeight - height) / 2) };
  if (rect.top + rect.height + gap + height <= innerHeight - 8) return { left, top: rect.top + rect.height + gap };
  if (rect.top - gap - height >= 8) return { left, top: rect.top - gap - height };
  return { left, top: Math.max(8, innerHeight - height - 16) };
}

function placeTourStep(step, first = false, { animate = true } = {}) {
  const card = $('tour-dialog');
  const targets = tourTargets(step);
  scrollTourTargets(targets);
  const rect = tourRect(targets);

  const before = card.open ? card.getBoundingClientRect() : null;
  stopMotion(card);
  fillTourCard(step);
  if (!card.open) card.showModal();
  const pos = tourCardPosition(rect, card);
  card.style.left = `${pos.left}px`;
  card.style.top = `${pos.top}px`;
  moveTourSpot(rect, animate);
  if (before && animate && !first) moveTourCard(card, before);
  $('tour-title').focus();
}

// Slides and resizes the card from where it was.
function moveTourCard(card, before) {
  if (!motionOn()) return;
  const after = card.getBoundingClientRect();
  const dx = before.left - after.left;
  const dy = before.top - after.top;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(before.height - after.height) < 1) return;
  const t = motionTiming();
  card.style.overflow = 'hidden';
  const anim = card.animate({
    transform: [`translate(${dx}px, ${dy}px)`, 'none'],
    height: [`${before.height}px`, `${after.height}px`],
  }, { duration: t.duration, easing: t.easing });
  playMotion(card, [anim], () => card.style.removeProperty('overflow'));
}

function spotFrame(rect) {
  // No target: a dot in the middle, so the whole screen is dimmed.
  const r = rect || { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  return { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` };
}

function moveTourSpot(rect, animate) {
  const spot = $('tour-spot');
  const from = tourSpotRect;
  const shownBefore = !spot.hidden;
  tourSpotRect = rect;
  stopMotion(spot);
  const to = spotFrame(rect);
  Object.assign(spot.style, to);
  spot.classList.toggle('no-target', !rect);
  if (!shownBefore) { showWithMotion(spot, 'fade'); return; }
  if (!animate || !motionOn()) return;
  const start = spotFrame(from);
  const t = motionTiming();
  const frames = {};
  for (const k of Object.keys(to)) frames[k] = [start[k], to[k]];
  playMotion(spot, [spot.animate(frames, { duration: t.duration, easing: t.easing })], () => {});
}

function hideTourSpot() {
  tourSpotRect = null;
  hideWithMotion($('tour-spot'), 'fade');
}

function goToTourStep(n) {
  if (!tour) return;
  if (n >= tour.steps.length) { finishTour(); return; }
  tour.step = Math.max(0, n);
  showTourStep();
}

// The tour ends on Home.
function finishTour() {
  endTour();
  if (currentPage().slug !== '') location.hash = '#/';
}

$('tour-next').addEventListener('click', () => goToTourStep(tour.step + 1));
$('tour-back').addEventListener('click', () => goToTourStep(tour.step - 1));
$('tour-skip').addEventListener('click', endTour);
// Escape (or anything else that closes the card) ends the tour.
$('tour-dialog').addEventListener('close', endTour);
$('tour-again').addEventListener('click', () => startTour());

// A turned phone or resized window: put everything back in place.
window.addEventListener('resize', () => {
  if (!tour || !$('tour-dialog').open) return;
  placeTourStep(tour.steps[tour.step], false, { animate: false });
});
