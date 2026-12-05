# ADHdeer 🦌

A deliberately simple accountability app for ADHD brains: **a calendar, tasks, and a coach that keeps you honest.**

No accounts. No sync. No settings maze. Just:

- **📅 Calendar** — a month grid with coloured dots (blue = task, green = event, red = overdue). Tap a day to see it.
- **✅ Tasks** — Overdue / Today / Coming up, with big tick circles.
- **🦌 Coach** — a banner that changes through the day: *"2 done, 1 to go. Next: '…'."* It reacts when you tick things off and when things slip.
- **Notifications** (the important part):
  - **08:00 — Morning kick-off**: tells you what's planned today, or nudges you to plan if the day is blank.
  - **20:00 — Evening check-in**: accountability. Everything done → praise. Things left → honest nudge, by name. Nothing planned → "add 2–3 tasks for tomorrow".
  - Texts are generated from your real data each day and refreshed every time you open the app.
- **Events** — same add bar, but with a start time (green dots in the calendar).

Everything is stored on the device only (`localStorage`).

## Adding things
1. Type what needs doing (or what's happening).
2. Optional: 📅 pick a day, ⏰ pick a time, pick a length.
3. Press **+ Task** (flexible) or **+ Event** (needs a time).

Tap any item to edit every field, change it task↔event, or delete it.

## Building the Android APK
CI does it:
- Any push/PR → **Actions → Build Android APK** → debug APK artifact.
- Push a `v*` tag (e.g. `v1.0`) → **Release APK** → signed APK attached to a GitHub Release
  (requires the `RELEASE_KEYSTORE_BASE64`, `RELEASE_STORE_PASSWORD`, `RELEASE_KEY_ALIAS`,
  `RELEASE_KEY_PASSWORD` secrets on the repo).

Locally: `npm ci`, `npx cap sync android`, `cd android && ./gradlew assembleDebug`.

## Note
The original, bigger planner lives on as [ADHdeer Legacy](https://github.com/elkanhershon/adhdeerlegacy).
