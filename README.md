# VyapaarOS Pro — Electron Setup Guide

## Folder Structure
```
VyapaarOS-Electron/
├── main.js          ← Electron entry point
├── package.json     ← Build config
├── index.html       ← Your app
├── css/             ← Stylesheets
├── js/              ← All JS modules
└── assets/
    └── icon.ico     ← App icon (YOU MUST ADD THIS)
```

---

## Step 1 — Add Your Icon
Place your `icon.ico` file inside the `assets/` folder.
- Must be multi-resolution ICO (256x256, 128x128, 64x64, 32x32, 16x16)
- If you don't have one, use https://icoconvert.com to convert a PNG

---

## Step 2 — Install Dependencies
Open terminal inside this folder and run:

```bash
npm install --ignore-scripts --legacy-peer-deps
```

---

## Step 3 — Test the App
```bash
npx electron .
```
App should open as a desktop window.

---

## Step 4 — Build the .exe Installer
```bash
npm run build:win
```
Output will be in the `dist/` folder as:
- `VyapaarOS Pro Setup 1.0.0.exe` ← Installer for customers

---

## Notes
- App uses localStorage for all data (offline-first, no internet needed)
- Google Fonts load from internet — if offline, fallback fonts are used
- To bundle fonts offline, download them and update CSS @font-face
