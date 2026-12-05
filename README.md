# Bibi, Uni, Coco & Us

Mobile-friendly pink & black 3D stuffed pets (**Teddy**, **Unicorn**, **Dog**) and custom human avatars (**Him**, **Her**) built with Three.js, Kokoro browser neural TTS, and the Web Speech API. Pick 1 or 2 plush pets or view an avatar individually; starting Dec 17, 2026 after 11:59 PM, opening the site reveals the couple holding hands under a floating pink heart balloon with a proposal box and birthday wish popup (preview anytime with `?preview=love`).

## Deploy

- **GitHub Pages:** Push this repo to GitHub and enable **Settings -> Pages -> Deploy from a branch (`main` / `(root)`)**. Uses relative paths and `.nojekyll`, so subpath URLs work out of the box.
- **Vercel:** Import the repository in Vercel with Framework Preset **Other** (no build command or output directory override needed).
- **Local preview:** Run `python3 -m http.server 8080` (or `npx serve .`) and open `http://localhost:8080`.
