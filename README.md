# KING DULA 2M Download Center

A mobile-friendly dark gaming download site with a protected Admin Panel. The website is static on GitHub Pages; `worker.js` is the private backend that authenticates the admin and manages files in the GitHub repository.

## What this version does

- Public visitors can browse Apps and Files, search, and download published items.
- Admin login is checked by the Cloudflare Worker. No admin password or GitHub token is stored in `index.html`.
- Admin can publish APK, ZIP, PDF, TXT, JSON and common image files, edit item details, and delete an item.
- Delete removes the uploaded file from the GitHub repository as well as its entry in `data/items.json`.
- Admin session expires after 4 hours and is held in memory in the browser.

## Important free-storage limit

This version uses the GitHub repository as file storage to avoid Cloudflare R2 and a payment card. The Worker limits each upload to **8 MB** to keep uploads reliable. GitHub is not unlimited file hosting; keep the repository reasonably small and do not use it as a large APK mirror. For files above 8 MB, use a legitimate external download host and paste its direct URL into the optional URL field.

## Setup A — Publish the website on GitHub Pages

1. Upload the contents of this folder to the root of your repository (keep `index.html`, `banner.webp`, `data/`, etc. in their current positions).
2. In GitHub, open **Settings → Pages**.
3. Select **Deploy from a branch**, choose `main` and `/(root)`, then Save.
4. Wait until GitHub Pages shows the public website address.

## Setup B — Create the Cloudflare Worker backend

1. Sign in to Cloudflare and open **Workers & Pages**.
2. Choose **Create application → Create Worker**, give it a name such as `king-dula-storage`, and deploy the starter Worker once.
3. Open the Worker and choose **Edit code**. Replace the sample code with the complete contents of `worker.js`, then Save and Deploy.
4. Open the Worker **Settings → Variables and Secrets**.
5. Add these plain-text variables:
   - `GITHUB_OWNER` = `kingdulahacker`
   - `GITHUB_REPO` = `kingdula2m`
   - `GITHUB_BRANCH` = `main`
6. Add these as **Secrets** (not plain text):
   - `ADMIN_PASSWORD` = create a new, strong admin password that you have not used elsewhere.
   - `GITHUB_TOKEN` = a GitHub fine-grained personal access token with access only to this repository and **Contents: Read and write** permission.
   - `SESSION_SECRET` = a long random secret (at least 32 characters).
7. Save the variables/secrets and redeploy the Worker if Cloudflare asks.
8. Copy the Worker URL. It should look like `https://your-worker-name.your-subdomain.workers.dev`.

**Never paste the GitHub token or admin password into this chat, `index.html`, or any public repository file.** If an old password or token was previously placed in public source code, revoke/replace it before using this version.

## Setup C — Connect the website to the Worker

1. Open your published KING DULA 2M website.
2. Tap **Admin**.
3. Paste the Worker URL into **Worker API URL** and tap **Save Worker URL**.
4. Enter the new `ADMIN_PASSWORD` you saved as a Cloudflare Secret.
5. Use the form to publish an App or File.

The Worker URL is saved only in that browser's local storage. If you use another phone/browser, enter the Worker URL there too.

## Upload and delete notes

- For an upload, choose the file and enter its title, category, device brand, version and description.
- You can also paste an external HTTPS download URL instead of uploading a file.
- To edit text/details, tap **Edit**, change the fields and save. To replace a binary file, delete the old item and upload the replacement.
- **Delete** asks for confirmation and then removes both the repository file (when one was uploaded) and the public catalogue entry. If GitHub reports an error, the Worker returns the error rather than silently claiming success.
- The existing sample `KING_DULA_OPTIMIZER` entry has no download URL in the supplied `data/items.json`; upload its APK again to make its Download button work.

## Troubleshooting

- **Admin login fails:** check the Worker URL, then verify the `ADMIN_PASSWORD` secret is set correctly in Cloudflare.
- **Upload fails:** check that the GitHub token has Contents read/write access to `kingdulahacker/kingdula2m`, that the Worker variables are correct, and that the file is 8 MB or smaller.
- **Changes do not appear:** refresh the site; check that GitHub Pages is deployed from the same `main` branch and that the Worker is deployed.
- **401 / session expired:** log in again; sessions last up to four hours.
