# ConApk Web2APK

A phone-friendly web frontend that queues Android WebView APK builds through GitHub Actions. Supports a public website URL or an uploaded ZIP containing an `index.html`.

## Architecture

- Vite frontend deployed to Vercel.
- Vercel serverless API uses a GitHub token stored only in server environment variables.
- The API dispatches `.github/workflows/build-apk.yml`.
- GitHub Actions builds debug and unsigned release APKs, then publishes them as a GitHub Release.

## Important limitations

1. URL mode wraps the supplied URL in Android WebView; the website still needs an internet connection unless it has its own offline support.
2. ZIP mode copies the folder containing the first `index.html` into Android assets. Put `index.html` at the ZIP root for best results.
3. ZIP upload is limited to 2 MB in this starter because Vercel serverless request bodies have practical limits. Large projects need object storage (for example Cloudflare R2) and a signed upload flow.
4. Release APK is unsigned. It can be installed for testing after allowing installation from the browser/file manager. For Play Store or trusted distribution, configure a private signing key in GitHub Secrets and sign the release build. Never put a keystore or passwords in frontend code.
5. The workflow uses GitHub Releases to provide direct APK download links. A public repository is the easiest setup for anonymous downloads. Keep the GitHub token private.
6. This basic WebView wrapper does not add native game features, push notifications, billing, custom icon upload, or advanced file chooser support. Websites that depend on browser-specific APIs may need additional native configuration.

## 1. Create a GitHub repository

Create a repository named `conapk-web2apk`. For simplest public APK download links, make it public. Upload all project files from this folder, preserving the `.github/workflows/build-apk.yml` path.

In repository Settings → Actions → General, allow GitHub Actions. Ensure workflow permissions allow the workflow to write contents/releases. The workflow declares `contents: write`.

## 2. Create a GitHub token

Create a fine-grained personal access token scoped only to this repository, with:
- Actions: Read and write
- Contents: Read and write
- Metadata: Read

Copy it once. Do not paste it into frontend files or commit it.

## 3. Deploy frontend and API to Vercel

Import the GitHub repository into Vercel. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.

In Vercel → Project → Settings → Environment Variables, add:
- `GITHUB_OWNER` = your GitHub username or organization
- `GITHUB_REPO` = `conapk-web2apk`
- `GITHUB_TOKEN` = the fine-grained token
- `GITHUB_WORKFLOW` = `build-apk.yml`
- `GITHUB_REF` = `main` (or your default branch)
- `APP_ACCESS_KEY` = optional long random string

Redeploy after adding environment variables.

## 4. Use it

Open the Vercel URL:
- Website URL tab: enter a public http/https website.
- HTML/ZIP tab: upload a ZIP (max 2 MB) containing `index.html`.
- Set app name and package name such as `com.yourname.mygame`.
- Press Build Android APK.

The API queues the GitHub Actions workflow. The page checks for the GitHub Release and displays APK download links when complete. You can also monitor progress in the repository's Actions tab.

## 5. Install

Download `app-debug.apk` for testing. Android may ask you to allow the browser or file manager to install apps from that source. Only install APKs you built or trust.

## Troubleshooting

- **Missing environment variable**: check Vercel environment variables and redeploy.
- **GitHub 401/403**: token expired or missing Actions/Contents permissions.
- **Workflow not found**: confirm `.github/workflows/build-apk.yml` is committed on the branch in `GITHUB_REF`.
- **No APK release**: open Actions and inspect the failed step logs.
- **ZIP fails**: ensure valid ZIP, `index.html` exists, and file is under 2 MB.
- **Package name error**: use lowercase reverse-domain format, e.g. `com.example.mygame`.

## Security

The backend does not execute user HTML on Vercel. It stores the uploaded ZIP in the configured GitHub repository and sends build parameters to GitHub Actions. Do not use this service for websites or content you do not own or have permission to package. Consider adding rate limiting and authentication before sharing the deployed site publicly.
