// Script clásico y bloqueante: aplica el tema antes de pintar (sin parpadeo), carga la tipografía
// serif opcional y avisa si la aplicación no llega a arrancar.
(function () {
  var root = document.documentElement;
  var theme = 'blush';
  var mode = 'auto';
  try {
    var saved = JSON.parse(localStorage.getItem('folio.data'));
    if (saved && saved.settings) {
      theme = saved.settings.theme || theme;
      mode = saved.settings.mode || mode;
    }
  } catch (e) { /* sin datos o ilegibles: valores por defecto */ }
  var dark = mode === 'dark' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.t = theme;
  root.dataset.m = dark ? 'dark' : 'light';
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#000000' : '#F2F2F7';

  function fail(message) {
    var el = document.getElementById('boot-message');
    if (el) el.textContent = message;
  }
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () {
      if (!root.classList.contains('ready')) fail('No se ha podido cargar la aplicación. Comprueba la conexión y recarga la página.');
    }, 6000);
  });
  // Instrument Serif (como en nōva). Si no hay conexión se usa Cardo, que va incluida en la app.
  window.addEventListener('load', function () {
    if (location.protocol === 'file:' || navigator.onLine === false) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@1&display=swap';
    document.head.append(link);
  });
})();
