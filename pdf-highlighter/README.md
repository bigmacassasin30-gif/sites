# PDF highlighter

Live at https://pdf-highlighter-blond.vercel.app (Vercel project `pdf-highlighter`).

- `src/app.js` is the app, `src/local.js` keeps PDFs and marks in the visitor's browser, `src/index.html` is the page and its styles, `src/sw.js` makes it work offline.
- `build.sh` copies `src/` and the libraries into `public/`. Run `npm install --omit=optional --ignore-scripts && sh build.sh`.
- Marks already saved must keep loading: see the data format at the top of `src/app.js` before changing it.
