/* Visit counter. Tells our own inbox server one thing per page load: which page, and the name of the site you
   came from. No cookies, no storage on your device, no fingerprinting, nothing sent while you read or scroll.
   Stays silent if the browser sends Do Not Track or Global Privacy Control, and when engage-config.js has no
   address yet. See privacy.html for what the server does with it. */
(function () {
  'use strict';
  var cfg = window.SLY_ENGAGE || {};
  var endpoint = String(cfg.endpoint || '').replace(/\/$/, '');
  var params = new URLSearchParams(location.search);
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && params.get('api')) endpoint = params.get('api').replace(/\/$/, '');   // dev only
  if (!endpoint) return;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl) return;

  var path = location.pathname.replace(/\/index\.html$/, '/') || '/';
  var f = params.get('for');
  if (path === '/engage.html' && /^(web|api|mobile|review|retest|research)$/.test(f || '')) path += '?for=' + f;   // which card link led here

  var ref = '';
  try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { ref = ''; }                 // the site name only, never the page

  try {
    fetch(endpoint + '/api/hit', {
      method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true, referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'text/plain' },           // text/plain keeps it a simple request: no preflight round trip
      body: JSON.stringify({ p: path, r: ref })
    }).catch(function () {});
  } catch (e) { /* counting must never break the page */ }
})();
