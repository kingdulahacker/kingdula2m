# KING DULA 2M Download Center

## Publish the static website free with GitHub Pages

1. Sign in to GitHub and create a **public** repository, for example `king-dula-2m`.
2. Extract this ZIP on your phone.
3. Upload `index.html`, `style.css`, and `app.js` to the **root** of that repository (not inside another folder).
4. Open the repository's **Settings → Pages**.
5. Under **Build and deployment**, choose **Deploy from a branch**.
6. Select branch `main` and folder `/ (root)`, then press **Save**.
7. Wait for GitHub Pages to publish. Your site URL will be shown in Settings → Pages.

## Important: upload behaviour

GitHub Pages hosts static files only. This starter's upload demo saves APK/ZIP files in the current browser's IndexedDB. Those uploads are private to that browser/device and are **not** sent to GitHub or visible to other visitors.

To make uploads available to everyone, the site needs a backend:
- admin authentication,
- a database for app/file details,
- cloud object storage for APK/ZIP files,
- access rules so only the admin can upload.

A free-tier backend such as Supabase can be connected, subject to its current quotas and policies. Do not put secret service keys in `app.js` or any public GitHub repository.

## Demo admin login

Password: `kingdula2m`

This is only a front-end demo password and is not secure. Change it and add real server-side authentication before public use.
