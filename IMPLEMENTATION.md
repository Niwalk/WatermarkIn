# WatermarkIn — MVP Implementation Design

## 1. Product scope

**Primary user:** individual who needs to send a copy of their own identity document for a specific, legitimate purpose.

**Platforms:**
- Web: static React app opened in a desktop or mobile browser.
- Android: installable Progressive Web App (PWA) when deployed to HTTPS; the same responsive web app can be added to the Android Home Screen.
- Desktop: the same Vite production build rendered locally by Electron on Windows.

The Android target in this MVP is a PWA, not a native APK. A native APK can be considered later through Capacitor or Trusted Web Activity if Play Store distribution or native integrations become necessary.

**MVP input/output:** one JPG, PNG, or WebP image per session; export a watermarked PNG or JPG. Process the front and back as separate sessions if both sides are needed.

## 2. Architecture

```text
                 WEB PLATFORM
        Browser loads static HTML / JS / CSS
                         |
                         v
Local file picker --> ImageBitmap --> Canvas compositor --> PNG/JPG download
                         ^                   |
                         |                   v
                  Watermark form       Preview canvas

              ANDROID PWA PLATFORM
        HTTPS hosting + web app manifest + service worker
                         |
             Chrome / compatible browser
                         |
Local gallery / camera file input --> ImageBitmap --> Canvas --> PNG/JPG

              WINDOWS DESKTOP PLATFORM
        Electron main process (local dist/index.html)
                         |
                 sandboxed renderer
                         |
Local file picker --> ImageBitmap --> Canvas compositor --> PNG/JPG download
```

The two platforms share the same React application and image-processing library. The desktop shell does not expose Node.js APIs to the renderer and does not use a preload bridge in this MVP.

## 3. User flow

1. User opens WatermarkIn.
2. User chooses one image from their device.
3. The app validates MIME type, file size, and decoded pixel count.
4. The browser decodes the file into an in-memory `ImageBitmap`.
5. User fills the purpose, recipient, date, and optional note.
6. Canvas draws the source image and repeats the watermark diagonally.
7. The preview refreshes when settings change.
8. User exports PNG or JPG.
9. User presses Reset when finished; the app closes the `ImageBitmap`, clears the preview, and resets form state.

## 4. Functional requirements

| ID | Requirement | MVP status |
|---|---|---|
| FR-01 | Upload JPG, PNG, WebP | Included |
| FR-02 | Validate file size and type | Included |
| FR-03 | Enter purpose and recipient | Included |
| FR-04 | Include date and optional note | Included |
| FR-05 | Generate repeated diagonal watermark | Included |
| FR-06 | Adjust opacity, text size, and text color | Included |
| FR-07 | Live preview | Included |
| FR-08 | Export flattened PNG/JPG | Included |
| FR-09 | Reset and clear current session | Included |
| FR-10 | Crop and rotate | Backlog |
| FR-11 | Export combined front/back PDF | Backlog |
| FR-12 | Batch processing | Backlog |

## 5. Non-functional requirements

| ID | Requirement | Implementation decision |
|---|---|---|
| NFR-01 | Local image processing | `createImageBitmap` + Canvas API |
| NFR-02 | No image upload | No API, fetch, XHR, or upload endpoint in the app |
| NFR-03 | No persistent image storage | No database, localStorage, or IndexedDB for images |
| NFR-04 | Temporary image lifecycle | Keep current image in memory; close it on reset/unmount |
| NFR-05 | Limit resource consumption | 25 MB file size, 50 MP source, 24 MP output, 7000 px max output dimension |
| NFR-06 | Accessible controls | Labels, button states, and status messages |
| NFR-07 | Desktop renderer security | `contextIsolation`, `sandbox`, `nodeIntegration: false`, web security on |
| NFR-08 | Responsive layout | Desktop two-column workspace; mobile single-column layout |

## 6. Watermark content

The generated text is composed from:
- A fixed label: `SALINAN`.
- Purpose (required in the form before export).
- Recipient (optional but recommended).
- Date.
- Optional note.

Do not include NIK, full address, date of birth, or other unnecessary personal identifiers in the watermark. Keep the watermark visible but do not obscure information that the intended recipient legitimately needs to read.

## 7. Privacy and threat model

### What this MVP reduces
- Risk of an image being transmitted to this app's backend: there is no backend or image upload code.
- Risk of the original EXIF metadata being copied into the exported image: Canvas re-encodes the output instead of copying the source file byte-for-byte.
- Risk of the app retaining an image after the user presses Reset: the app clears the preview and closes the `ImageBitmap` reference.

### What this MVP does not guarantee
- It cannot stop the user, operating system, browser, screenshot tools, malware, or another application from copying a displayed image.
- Reset is application-level cleanup, not forensic secure erasure of RAM.
- Watermark can be cropped, removed, or altered. It is a purpose/context notice, not encryption, a digital signature, or tamper-proof provenance.
- It cannot verify whether the recipient is legitimate or whether the user has a lawful basis to disclose the document.

### Operational safeguards
- Only process identity documents that the user is authorized to use.
- Confirm the requesting organization's identity and the purpose before sending a copy.
- Use a purpose-specific watermark and avoid unnecessary personal details.
- Do not add analytics, session replay, ad SDKs, third-party image hosts, or remote scripts to the page.
- Host the web version over HTTPS.
- Keep Electron and dependencies updated.

## 8. Release acceptance checklist

- [ ] `npm install` or `pnpm install` completes.
- [ ] `npm run build` completes without TypeScript errors.
- [ ] `npm run dev` opens the browser app.
- [ ] JPG, PNG, and WebP input works.
- [ ] Invalid file types and files over the limit show an error.
- [ ] Watermark changes update the preview.
- [ ] Exported PNG and JPG open correctly.
- [ ] Reset clears the preview and accepts a second image.
- [ ] Desktop development build opens using `npm run desktop:dev`.
- [ ] Windows installer builds using `npm run dist`.
- [ ] Browser Network panel confirms no image upload request is made.
- [ ] Deploy `dist/` to HTTPS and verify the manifest and service worker load.
- [ ] Install the PWA from Chrome Android and launch it from the Home Screen.
- [ ] Test Android gallery selection and the rear-camera capture hint on target devices.
- [ ] Confirm offline launch works after the app shell has been cached.
- [ ] Inspect Cache Storage: only app-shell HTML/JS/CSS/manifest/icons should exist; no selected KTP image.
- [ ] Test portrait and landscape layouts and touch targets on several Android screen sizes.
- [ ] Confirm phone-sized viewports use the 12 MP output cap to limit Canvas memory pressure.
- [ ] User checks that watermark does not hide required text before sharing.


## Update UI: Navy theme & watermark customization

- Tema antarmuka menggunakan palet biru navy dengan latar biru-keabu-abuan yang lembut.
- Warna watermark dapat dipilih melalui native color picker atau empat preset (putih, navy, emas, merah).
- Nilai HEX warna aktif ditampilkan di samping color picker.
- Ukuran font dapat diatur melalui slider dan input angka langsung, dalam rentang 12–64 px.
- Canvas memilih outline gelap atau terang berdasarkan luminansi warna watermark agar teks tetap terbaca pada beragam warna.


## Android and PWA support

- `public/manifest.webmanifest` defines the installable app identity, standalone display mode, colors, and 192/512px icons.
- A Vite build plugin emits `sw.js` with a precise pre-cache list: app entry HTML, manifest, app icons, and compiled JavaScript/CSS.
- The service worker responds only for exact pre-cached app-shell URLs. It does not use runtime caching and does not cache dynamic resources or user-selected images.
- `src/main.tsx` registers the service worker only in production HTTPS web contexts. Electron `file://` and Vite development mode do not register it.
- On narrow screens, the workspace becomes a single-column layout with mobile-friendly touch targets and safe-area spacing.
- The file picker supports gallery/files. A separate `capture="environment"` input requests the outward-facing camera where supported; the user can always fall back to the gallery picker.

- On phone-sized viewports (up to 720 CSS px wide), Canvas output is capped at 12 megapixels to reduce memory use on Android phones; desktop viewports retain the 24-megapixel cap.
