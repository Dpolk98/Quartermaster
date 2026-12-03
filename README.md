# Quartermaster

A small web app for keeping track of your firearms: round counts, maintenance, spare parts, and ammo. It's built on the layout, themes, and design of [Prep Tracker](https://github.com/Dpolk98/prep-list), and shares its non-prep features: themes, backups and backup reminders, the Ko-fi tip invite, Contact the Developer, offline use with update checks, and the install prompt.

Everything stays in the browser on your device. Nothing you enter is sent anywhere.

## First visit

When a browser has no saved data, a welcome popup asks whether you're new or have used the app before.

- **New**: opens the **Welcome** guide, with a reminder to export a backup regularly (your data lives only in that browser). **Get started** opens the form for your first firearm.
- **Returning**: offers to import a backup right away, or to start fresh.

After the first firearm is added, a one-time popup explains how to install the app (in a browser tab only).

## Pages

The ☰ menu in the top left opens these pages. Each one has its own link, such as `#/range`.

- **Overview**: four tiles (firearms, rounds fired, maintenance due, low stock), the backup reminder, **Log a range trip** and **Add a firearm**, a **Needs Attention** list (maintenance due or coming up, and parts or ammo at or below their minimum), and a card per firearm with its round count and a bar for its most urgent task.
- **Armory**
  - **Firearms**: every firearm, searchable. Each opens its own page (`#/firearm/<id>`) with its round count, details, maintenance schedule, spare parts set aside for it, ammo on hand in its caliber, and a history of range trips and maintenance.
  - **Range Log**: every range trip (date, firearm, rounds, ammo used, malfunctions, where, notes), filterable by firearm, with rounds this year, trips, and malfunctions at the top.
  - **Maintenance**: every task across all firearms, due first, and the maintenance log.
- **Supplies**
  - **Spare Parts**: grouped by firearm, then general parts. **Use one** and **Add one** in each part's ⋯ menu.
  - **Ammunition**: grouped by caliber, with the total and the firearms that use it.
- **Settings**: Maintenance Defaults, Theme, Backup, About the App (install steps, update check), Contact the Developer, and Support the App (Ko-fi).
- **Print Summary**: firearms, maintenance, parts, and ammo as a plain document for paper or a PDF. Serial numbers and purchase prices are left off unless ticked.

## How the numbers work

- **Round count**: the rounds a firearm had before tracking (entered on the firearm) plus every range trip logged for it.
- **Maintenance tasks**: each task repeats every so many rounds, every so many months, or both, and is due when the first runs out. It's **coming up** once 80% of its rounds are used or within 30 days of its date. **Mark done** (or **Log maintenance**) records the date and round count, and the task starts counting again from there. Logging an older job never moves a task backwards.
- **New firearms** can start with a *Clean and lubricate* task on the schedule in **Settings → Maintenance Defaults** (500 rounds or 6 months to begin with; change it to suit your owner's manual).
- **Ammo**: a range trip that names ammo from your list takes its rounds off that ammo's count; editing or deleting the trip puts them back. Calibers match ignoring case, spaces, and periods.
- **Spare parts** used in a maintenance entry come off the part's count; editing or deleting the entry puts them back.
- **Low stock**: a part or ammo with a minimum set is flagged once its count is at or below it.

## Shared with Prep Tracker

`styles.css`, `fonts/`, and `app/motion.js` are copied from Prep Tracker unchanged, so all eight themes (Default, Aero Glass, High Contrast, Night Red, Field Manual, Terminal, Paper, Pastel) and their animations work here too. Quartermaster's own styles are in `qm.css`. The tip invite (`app/tip.js`), Contact the Developer (`app/contact.js`, the same Web3Forms key), update checks (`app/update.js`, `sw.js`), and install prompt (`app/install.js`) are adapted from Prep Tracker with the app's name and storage keys changed.

## Running it

No install or build step is needed. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Tests

`logic.js` holds the data rules (round counts, maintenance status, ammo totals, loading saved data, and checking backups) with no page code, so the tests load it straight into Node. They use Node's built-in test runner (Node 22 or later):

```bash
npm test
```

## Data

Everything is saved in the browser's `localStorage` under `quartermaster:v1`. The theme is kept under `quartermaster:theme`, open menu groups under `quartermaster:nav-groups`, backup reminder details under `quartermaster:backup`, the tip invite under `quartermaster:tip`, and the install prompt under `quartermaster:install`. Only `quartermaster:v1` goes into backups. Backups include serial numbers, so keep the file somewhere private.

The app icon (`icons/icon.svg`, a crosshair on the app's green) is drawn as SVG; the PNGs next to it are rendered from it.
