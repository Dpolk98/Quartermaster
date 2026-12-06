// ---------- Print summary ----------
// Everything as a plain document, for paper or a PDF (insurance records, a
// copy for the safe). Serial numbers and prices are left off unless ticked,
// since anyone who finds a printout can read it. The print styles in
// styles.css hide the app's menu and controls.

const cell = (label, value) => `<td data-label="${label}">${value}</td>`;

function printTable(headers, rows) {
  if (!rows.length) return '<p class="pd-meta">None.</p>';
  return `<table class="pd-table"><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((v, i) => cell(headers[i], v)).join('')}</tr>`).join('')}</tbody></table>`;
}

function renderPrint() {
  const serials = $('print-serials').checked;
  const values = $('print-values').checked;
  const tasks = tasksByUrgency(state);
  const due = tasks.filter((t) => t.status === 'due').length;

  const faHeaders = ['Firearm', 'Make and model', 'Caliber', 'Rounds', ...(serials ? ['Serial'] : []), 'Acquired', ...(values ? ['Price'] : []), 'Kept'];
  const faRows = state.firearms.map((f) => [
    escapeHtml(f.name), escapeHtml([f.make, f.model].filter(Boolean).join(' ')), escapeHtml(f.caliber), num.format(rounds(f.id)),
    ...(serials ? [escapeHtml(f.serial)] : []), f.acquired ? formatDate(f.acquired) : '',
    ...(values ? [f.price !== null ? money.format(f.price) : ''] : []), escapeHtml(f.location),
  ]);
  const total = state.firearms.reduce((n, f) => n + (f.price || 0), 0);

  $('print-doc').innerHTML = `
    <h2>Quartermaster Summary</h2>
    <p class="pd-meta">Printed ${formatDate(today())}</p>
    <section class="pd-section">
      <dl class="pd-glance">
        <div><dt>Firearms</dt><dd>${num.format(state.firearms.length)}</dd></div>
        <div><dt>Rounds fired</dt><dd>${num.format(totalRoundsFired(state))}</dd></div>
        <div><dt>Maintenance due</dt><dd>${num.format(due)}</dd></div>
        <div><dt>Low stock</dt><dd>${num.format(lowStock().length)}</dd></div>
        ${values && total ? `<div><dt>Total purchase price</dt><dd>${money.format(total)}</dd></div>` : ''}
      </dl>
    </section>
    <section class="pd-section"><h3>Firearms</h3>${printTable(faHeaders, faRows)}</section>
    <section class="pd-section"><h3>Maintenance</h3>${printTable(['Task', 'Kind', 'Firearm', 'Status', 'Next', 'Schedule'],
      tasks.map(({ task, ...st }) => [escapeHtml(task.name), TASK_KINDS.find((k) => k.id === task.kind).short, escapeHtml(firearmName(task.firearmId)), STATUS_TEXT[st.status], escapeHtml(taskWhen(task, st)), escapeHtml(taskEvery(task))]))}</section>
    <section class="pd-section"><h3>Spare Parts</h3>${printTable(['Part', 'For', 'Qty', 'Part no.', 'Kept'],
      state.parts.map((p) => [escapeHtml(p.name), escapeHtml(p.firearmId ? firearmName(p.firearmId) : 'General'), num.format(p.quantity), escapeHtml(p.number), escapeHtml(p.location)]))}</section>
    <section class="pd-section"><h3>Ammunition</h3>${printTable(['Caliber', 'Load', 'Rounds', 'Kept'],
      state.ammo.map((a) => [escapeHtml(a.caliber), escapeHtml(a.name), num.format(a.quantity), escapeHtml(a.location)]))}</section>
    <p class="pd-foot">From Quartermaster. Round counts include rounds entered from before tracking began.</p>`;
}

$('print-serials').addEventListener('change', renderPrint);
$('print-values').addEventListener('change', renderPrint);
$('print-btn').addEventListener('click', () => window.print());
