# Bibi, Uni & Coco

Mobile-friendly pink & black 3D stuffed teddy bear, unicorn, and walking puppy website built with Three.js, Kokoro browser neural TTS, and the Web Speech API. Pick any 1 character full-size or any 2 side-by-side, speak into the mic, and hear them repeat your words back in a childish voice.

## Deploy

- **GitHub Pages:** Push this repo to GitHub and enable **Settings -> Pages -> Deploy from a branch (`main` / `(root)`)**. Uses relative paths and `.nojekyll`, so subpath URLs work out of the box.
- **Vercel:** Import the repository in Vercel with Framework Preset **Other** (no build command or output directory override needed).
- **Local preview:** Run `python3 -m http.server 8080` (or `npx serve .`) and open `http://localhost:8080`.
