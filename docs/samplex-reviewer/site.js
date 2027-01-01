// GitHub Pages only: work offline, and ask the browser to keep the saved PDFs.
if ('serviceWorker' in navigator && (location.hostname.endsWith('github.io') || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
document.addEventListener('change', e => { if (e.target.id === 'pick') navigator.storage?.persist?.().catch(() => {}); }, true);
