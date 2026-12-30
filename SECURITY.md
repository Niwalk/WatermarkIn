# Security and Privacy Notes

WatermarkIn is designed as a local-only image utility. It is not a document storage service.

## Local processing

- User-selected images are read from the browser's file picker as `File` objects.
- Image decoding and watermark rendering happen in local browser/device memory using ImageBitmap and Canvas.
- The application does not upload selected images to an API or persist them in localStorage, IndexedDB, or a database.
- The PWA service worker precaches only the static application shell (HTML, JS, CSS, manifest, and app icons). Its fetch handler responds only to exact pre-cached app-shell URLs. It does not runtime-cache images, documents, blob URLs, or other dynamic resources.
- Exported Blob URLs are created locally and revoked after the download is triggered.

## Android

The Android experience is a Progressive Web App (PWA), not a native APK. It is installable from a supported browser when hosted in a secure context (normally HTTPS). The camera input uses the HTML Media Capture `capture="environment"` hint; browser and device behavior can vary, so gallery/file selection remains available as a fallback.

## Known limitations

- A watermark is a deterrent/context label, not encryption, a digital signature, or a guarantee against misuse.
- Clearing application state releases references and closes ImageBitmap, but cannot guarantee forensic erasure of operating-system memory or browser-managed temporary data.
- A hosting provider still serves the static application files to the browser. The user-selected identity image is not sent to that host by this application.
- Review the browser Network panel and Cache Storage on target devices before processing real identity documents.
