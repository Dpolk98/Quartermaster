// ---------- Welcome (first visit) ----------
// When this browser has nothing saved, a pop-up asks whether you're new
// (the welcome guide, then adding a first firearm) or returning (import a
// backup, or start fresh).

function openWelcome() {
  $('welcome-ask').hidden = false;
  $('welcome-back').hidden = true;
  $('welcome-dialog').showModal();
}

// Saving right away means the pop-up only appears once, even if the page is
// reloaded before anything is added.
function closeWelcome() {
  saveState();
  $('welcome-dialog').close();
}

// The pop-up needs an answer, so Escape doesn't close it.
$('welcome-dialog').addEventListener('cancel', (e) => e.preventDefault());

$('welcome-new').addEventListener('click', () => {
  closeWelcome();
  location.hash = '#/welcome';
});

$('welcome-returning').addEventListener('click', () => {
  animateSize($('welcome-dialog'), () => {
    $('welcome-ask').hidden = true;
    $('welcome-back').hidden = false;
  });
  $('welcome-fresh').focus();
});

$('welcome-import').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file || !(await importBackup(file))) return;
  closeWelcome();
  if (state.firearms.length) offerInstallAfterSetup();
});

$('welcome-fresh').addEventListener('click', closeWelcome);

// The end of the welcome guide: on to the Overview, with the first firearm's form open.
$('welcome-start').addEventListener('click', () => {
  location.hash = '#/';
  if (!state.firearms.length) openForm('firearm');
});
