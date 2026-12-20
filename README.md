# DriftKey

DriftKey is a **second-layer randomized keypad lock** designed to be opened *after* unlocking your phone or device, protecting a private local vault from casual visual observation.

## Try it in 10 seconds (no install required)

1. Open [`release/driftkey.html`](./release/driftkey.html) in this repository.
2. Click the **Download raw file** button on GitHub.
3. Double-click **`driftkey.html`** to open it directly in your browser (Chrome, Edge, Safari, or Firefox).

**Starter PIN:** `2480`  
Tap the **key icon** on the lock screen (or **Lock screen options → Set passcode**) to choose your own 4-, 6-, or 8-digit passcode.

Everything runs offline in a single file and saves locally inside your browser—nothing is sent to any server.

## Features

- **Randomized keypad order** (`0–9` reshuffled with `crypto.getRandomValues` on every open/lock)
- **Vertical position shift** (moves the keypad slightly inside safe screen margins on each open)
- **Auto-lock on leave** (`Now`, `30s`, `2m`, or `Off` when switching apps, tabs, or locking the screen)
- **Salted PBKDF2-HMAC-SHA256** (100,000 iterations) with weak/common/sequential PIN blocking and progressive brute-force cooldowns
- **Variable PIN length** (4, 6 recommended, or 8 digits) with honest combination counts
- **Accessible layout toggle** (locks standard `1–2–3` order, disables drift, keeps normal key feedback for muscle memory and screen readers)
- **Private local vault** for short codes and notes (search, filter, reveal/hide, copy, add/edit/delete)

## Security Note

Randomizing button positions only resists shoulder-surfing and camera observation—it **does not increase PIN entropy** or replace your device's built-in lock screen. Real resistance against guessing comes from choosing a longer, unpredictable passcode (6 or 8 digits), PBKDF2 hashing, and rate-limited lockouts.

## Development

```bash
npm install
npm run dev              # Run local dev server
npm run build            # Build installable PWA to dist/
npm run build:standalone # Rebuild single-file release/driftkey.html
```
