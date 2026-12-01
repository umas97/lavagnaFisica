// Browser support check (SPEC §3.2). Plain ES5, loaded as a classic script before the app module,
// so it runs even where the app bundle (ES2022) cannot be parsed. If something essential is missing
// it shows the notice already in the page and tells the app not to start: never a blank page.
(function () {
  var ok;
  try {
    ok =
      typeof Object.hasOwn === 'function' && // ES2022
      typeof Array.prototype.at === 'function' && // ES2022
      typeof window.PointerEvent === 'function' &&
      'serviceWorker' in navigator &&
      typeof window.CompressionStream === 'function';
    // "deflate-raw" arrived later than CompressionStream itself (Chrome 103, Firefox 113, Safari 16.4)
    if (ok) new window.CompressionStream('deflate-raw');
  } catch (e) {
    ok = false;
  }
  if (!ok) {
    window.__lavagnaNonSupportata = true;
    var avviso = document.getElementById('avviso-browser');
    if (avviso) avviso.hidden = false;
    var app = document.getElementById('app');
    if (app) app.hidden = true;
  }
})();
