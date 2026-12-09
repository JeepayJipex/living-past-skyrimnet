# Visual review

These images show the production UI in Chromium with a simulated Magelight bridge and representative family, character and writing responses. Images are grouped by viewport width, with heights 720, 1080 and 1440 respectively. The simulated error is returned by the bridge. They do not establish Magelight or Skyrim runtime behavior.

To regenerate, install Playwright locally without saving it to the project, run `npm run build`, then run `node tests/visual-preview.mjs` with Chrome installed. Images are written to `build/`.
