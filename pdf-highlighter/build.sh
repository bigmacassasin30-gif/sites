set -e
rm -rf public; mkdir -p public/lib/licenses public/fonts
cp src/* public/
node icon.js
N=node_modules
cp $N/pdfjs-dist/legacy/build/pdf.min.js $N/pdfjs-dist/legacy/build/pdf.worker.min.js $N/pdf-lib/dist/pdf-lib.min.js public/lib/
cp $N/fflate/umd/index.js public/lib/fflate.js
cp $N/@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2 public/fonts/gabarito.woff2
cp $N/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2 public/fonts/figtree.woff2
cp $N/pdfjs-dist/LICENSE public/lib/licenses/pdfjs.txt; cp $N/pdf-lib/LICENSE.md public/lib/licenses/pdf-lib.txt; cp $N/fflate/LICENSE public/lib/licenses/fflate.txt
cp $N/@fontsource-variable/gabarito/LICENSE public/fonts/gabarito-license.txt; cp $N/@fontsource-variable/figtree/LICENSE public/fonts/figtree-license.txt
