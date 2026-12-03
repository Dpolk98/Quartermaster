// ---------- Backup ----------
// Export saves everything as a JSON file. Import checks the file first
// (validateBackup in logic.js); a file with problems changes nothing.

function exportBackup() {
  const blob = new Blob([JSON.stringify({ app: 'quartermaster', version: 1, ...state }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `quartermaster-backup-${today()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  saveBackupInfo({ last: today(), changedSince: null, changes: 0, snoozeUntil: null });
  render();
}

$('export-btn').addEventListener('click', exportBackup);
$('backup-reminder-export').addEventListener('click', exportBackup);

$('backup-reminder-later').addEventListener('click', () => {
  const later = new Date();
  later.setDate(later.getDate() + BACKUP_SNOOZE_DAYS);
  saveBackupInfo({ ...backupInfo(), snoozeUntil: toIsoDate(later) });
  render();
});

// Reads a backup file into data, or throws an Error whose message lists
// what's wrong with it, for the import alert.
async function readBackupFile(file) {
  let text;
  try { text = await file.text(); } catch { throw new Error('The file couldn’t be read.'); }
  let data;
  try { data = JSON.parse(text.replace(/^﻿/, '')); } catch {
    throw new Error('It isn’t a Quartermaster backup (it isn’t a JSON file, or it’s incomplete or damaged).');
  }
  const problems = validateBackup(data);
  if (problems.length) throw new Error(problems.join('\n'));
  return data;
}

// Replaces everything with a backup file, once it has been checked. With
// nothing to replace yet (a returning user's first visit), it doesn't ask to
// confirm. Returns true if it was imported.
async function importBackup(file) {
  let data;
  try {
    data = await readBackupFile(file);
  } catch (err) {
    alert(`“${file.name}” couldn’t be imported, and nothing was changed.\n\n${err.message}`);
    return false;
  }
  if (state.firearms.length &&
      !confirm(`Replace your current ${plural(state.firearms.length, 'firearm')} and their logs with the ${plural(data.firearms.length, 'firearm')} in the backup?`)) return false;
  const previous = structuredClone(state);
  Object.assign(state, normalize(data));
  // If it can't be saved, put back what was here so the screen still
  // matches what's stored (saveState has already said why).
  if (!saveState()) {
    Object.assign(state, previous);
    render();
    return false;
  }
  // What's here now matches a backup file, so nothing is unsaved.
  saveBackupInfo({ ...backupInfo(), changedSince: null, changes: 0 });
  render();
  return true;
}

$('import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (file) await importBackup(file);
  e.target.value = '';
});
