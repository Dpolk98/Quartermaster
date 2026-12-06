# Quartermaster

A small web app for keeping track of your firearms: round counts, maintenance, spare parts, and ammo. It's built on the layout, themes, and design of [Prep Tracker](https://github.com/Dpolk98/prep-list), and shares its non-prep features: themes, backups and backup reminders, the Ko-fi tip invite, Contact the Developer, offline use with update checks, and the install prompt.

Everything stays in the browser on your device. Nothing you enter is sent anywhere.

## First visit

When a browser has no saved data, a welcome popup asks whether you're new or have used the app before.

- **New**: opens the **Welcome** guide, with a reminder to export a backup regularly (your data lives only in that browser). **Get started** opens the form for your first firearm.
- **Returning**: offers to import a backup right away, or to start fresh.

After the first firearm is added, a one-time popup explains how to install the app (in a browser tab only).

## Pages

A tab bar along the bottom reaches **Home**, **Range**, **Ammo**, and **Service**, with a **+** button in the middle for every kind of entry: log a range trip, add ammo (rounds onto a load you track, or a new load), log service, add a part, or add a firearm. The button at the top right of each page opens the full menu, which also has Firearms, Spare Parts, Settings, and Print Summary. Each page has its own link, such as `#/range`.

- **Home**: rounds fired, service due or coming up, and low stock across the top; the backup reminder when it's time; then every firearm with its round count and a ring that fills toward its next service (green, amber when coming up, red when due).
- **A firearm's page** (`#/firearm/<id>`): its name, with an **(i)** button at the top right for its details (serial number, acquired, where it's kept, notes) and **Edit**. Then its round count, **Log range trip** and **Log service**, and four tabs:
  - **Overview**: the next service, the ammo on hand in its caliber (with + to add rounds), and the last range trip.
  - **Service**: its tasks, due first, each with a bar and **Mark done**.
  - **Parts**: spare parts set aside for it, with − and + on each.
  - **Log**: range trips and service on one timeline, by year.
- **Range**: every range trip, filterable by firearm, with rounds this year, trips, and malfunctions at the top.
- **Ammo**: a card per caliber with the total, a bar against the low-stock alert, and a line per load. **+** on a line adds rounds right there: type an amount or tap +50, +100, +500, or +1,000 (taps add up), and see the new total before saving.
- **Service**: every task across all firearms, due first, and the service log.
- **Spare Parts** (from the menu): grouped by firearm, then general parts, with − and + on each.
- **Settings**: Maintenance Defaults, Theme, Backup, About the App (install steps, update check), Contact the Developer, and Support the App (Ko-fi).
- **Print Summary**: firearms, maintenance, parts, and ammo as a plain document for paper or a PDF. Serial numbers are left off unless ticked.

Numbers, bars, and rings are always drawn as one unbroken piece, never split into segments or digit tiles.

## How the numbers work

- **Round count**: the rounds a firearm had before tracking (entered on the firearm) plus every range trip logged for it.
- **Maintenance tasks**: each task repeats every so many rounds, every so many months, or both, and is due when the first runs out. It's **coming up** once 80% of its rounds are used or within 30 days of its date. **Mark done** (or **Log maintenance**) records the date and round count, and the task starts counting again from there. Logging an older job never moves a task backwards.
- **New firearms** can start with a *Clean and lubricate* task on the schedule in **Settings → Maintenance Defaults** (500 rounds or 6 months to begin with; change it to suit your owner's manual).
- **Ammo**: a range trip that names ammo from your list takes its rounds off that ammo's count; editing or deleting the trip puts them back. Calibers match ignoring case, spaces, and periods.
- **Spare parts** used in a maintenance entry come off the part's count; editing or deleting the entry puts them back.
- **Low stock**: a part or ammo with a minimum set is flagged once its count is at or below it.

## Shared with Prep Tracker

`styles.css`, `fonts/`, and `app/motion.js` are copied from Prep Tracker unchanged, so Aero Glass, High Contrast, Night Red, Field Manual, Terminal, Paper, and Pastel and their animations work here too. Quartermaster's own styles are in `qm.css`, including its own **Default** theme: dark, compact panels with amber highlights, condensed numbers, and small mono details. It applies whenever no other theme is chosen (`:root:not([data-theme])`), so it doesn't change `styles.css`. The tip invite (`app/tip.js`), Contact the Developer (`app/contact.js`, the same Web3Forms key), update checks (`app/update.js`, `sw.js`), and install prompt (`app/install.js`) are adapted from Prep Tracker with the app's name and storage keys changed.

## Running it

No install or build step is needed. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Trying an update before it goes live

`tools/preview.command` runs any pull request on your Mac before it's merged. Double-click it (the first time, macOS may ask you to right-click it and choose **Open**). It lists the updates waiting to go live; press Return for the newest, or type an update's number, or `main` for the live version. It downloads that version from GitHub and opens it in your browser, and prints a link for your phone on the same Wi-Fi.

- The preview has its own address (`http://localhost:8123`), so its saved data is separate from the live app's. Import a backup in the preview to try an update with your real list; it stays there for next time.
- A strip at the top says which update you're looking at.
- Files are never cached and the offline copy (`sw.js`) is left out, so a reload always shows that version.
- Needs only `curl`, `unzip`, and `python3`. If macOS says python3 is missing, run `xcode-select --install`.
- Close the Terminal window to stop it.

## Tests

`logic.js` holds the data rules (round counts, maintenance status, ammo totals, loading saved data, and checking backups) with no page code, so the tests load it straight into Node. They use Node's built-in test runner (Node 22 or later):

```bash
npm test
```

## Data

Everything is saved in the browser's `localStorage` under `quartermaster:v1`. The theme is kept under `quartermaster:theme`, open menu groups under `quartermaster:nav-groups`, backup reminder details under `quartermaster:backup`, the tip invite under `quartermaster:tip`, and the install prompt under `quartermaster:install`. Only `quartermaster:v1` goes into backups. Backups include serial numbers, so keep the file somewhere private.

The app icon (`icons/icon.svg`, an amber crosshair on near-black, matching the default theme) is drawn as SVG; the PNGs next to it are rendered from it.
