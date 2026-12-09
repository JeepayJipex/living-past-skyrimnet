# Visual review

These screenshots show the production UI with a simulated Magelight bridge. The 1280, 1920 and 2560 width sets correspond to heights 720, 1080 and 1440. The preview covers the chronicle landing page, families, active origin, members and home, personal history, profile, The Scribe, generation, proposal and simulated failure. It also checks home navigation with an unsaved draft, Escape and focus restoration.

To regenerate, install Playwright locally without saving it to the project, run `npm run build`, then run `node tests/visual-preview.mjs` with Chrome installed. Images are written to `build/`. Browser results are preliminary and do not establish Magelight or Skyrim runtime behavior.
