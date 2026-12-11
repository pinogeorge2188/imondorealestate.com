/* ════════════════════════════════════════════════════════════════
   IMONDO — consimțământ cookie-uri (14.10.2026)
   Google Analytics (și, când va avea un ID real, Meta Pixel) se încarcă DOAR după „Accept toate”.
   „Refuz opționalele” le ține oprite efectiv; o schimbare ulterioară din „Accept” în „Refuz” șterge
   cookie-urile de analiză și reîncarcă pagina, ca scripturile să nu mai ruleze.
   Bannerul apare pe orice pagină până la prima alegere; „Setări cookie-uri” (subsol / politică) îl redeschide.
   Încărcat pe toate paginile: direct (index, fișe) sau prin include.js.
   IMONDO_track(nume, parametri): cele cinci evenimente GA4 (vezi mai jos).
   ════════════════════════════════════════════════════════════════ */
(function () {
  if (window.IMONDO_consent) return;
  const KEY = 'imondo_cookie';
  const GA_ID = 'G-49RFGB91ZH';
  const META_PIXEL_ID = '';            // gol = Meta Pixel nu se încarcă deloc (azi nu există un ID real)
  const base = (function () {           // calea spre rădăcina site-ului (pagini din zone/ → '../')
    const s = document.currentScript && document.currentScript.getAttribute('src') || '';
    return s.replace(/assets\/consent\.js.*$/, '');
  })();

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) { } }

  let loaded = false;
  function loadTrackers() {
    if (loaded) return; loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
    window.gtag('js', new Date()); window.gtag('config', GA_ID);
    if (META_PIXEL_ID) {
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', META_PIXEL_ID); window.fbq('track', 'PageView');
    }
  }
  function clearTrackerCookies() {
    const host = location.hostname, parts = host.split('.'), domains = ['', host, '.' + host];
    if (parts.length > 2) domains.push('.' + parts.slice(-2).join('.'));
    document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => /^(_ga|_gid|_gat|_fbp|_fbc)/.test(n)).forEach(n => {
      domains.forEach(d => { document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : ''); });
    });
  }

  const CSS = `
.imck{position:fixed;left:0;right:0;bottom:0;z-index:9000;background:#1A1714;border-top:1px solid rgba(201,168,76,.25);padding:.6rem 4%;padding-bottom:max(.6rem,env(safe-area-inset-bottom));display:flex;gap:.55rem 1.4rem;align-items:center;justify-content:center;flex-wrap:wrap;font-family:'IMONDO Poppins','Poppins',sans-serif}
.imck p{margin:0;font-size:.84rem;line-height:1.4;color:rgba(255,255,255,.78);text-align:center}
.imck a{color:#C9A84C}
.imck-b{display:flex;gap:.5rem}
.imck button{font-family:inherit;font-size:.84rem;letter-spacing:.08em;text-transform:uppercase;padding:.5rem 1rem;cursor:pointer;border:1px solid rgba(255,255,255,.25);background:transparent;color:#fff;white-space:nowrap}
@media (max-width:600px){.imck{padding-left:16px;padding-right:16px}.imck-b{width:100%}.imck button{flex:1 1 0;padding:.5rem .4rem}}
.imck button.acc{background:#C9A84C;border-color:#C9A84C;color:#0D0D0D}`;
  let banner = null;
  function showBanner() {
    if (banner) { banner.style.display = 'flex'; return; }
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    banner = document.createElement('div'); banner.className = 'imck'; banner.setAttribute('role', 'dialog'); banner.setAttribute('aria-label', 'Cookie-uri');
    banner.innerHTML = '<p>Folosim Google Analytics doar cu acordul tău. '   // compact (11.12.2026): o linie de text + două butoane; detaliile sunt în politică
      + '<a href="' + base + 'confidentialitate.html#cookies">Detalii</a></p>'
      + '<div class="imck-b"><button type="button" data-v="essential">Refuz opționalele</button><button type="button" class="acc" data-v="all">Accept toate</button></div>';
    banner.addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if (b) set(b.dataset.v); });
    document.body.appendChild(banner);
  }
  function set(v) {
    const before = get();
    store(v);
    if (banner) banner.style.display = 'none';
    if (v === 'all') loadTrackers();
    else if (before === 'all' || loaded) { clearTrackerCookies(); location.reload(); }   // oprește efectiv ce rula deja
  }
  function init() { const v = get(); if (v === 'all') loadTrackers(); else if (v !== 'essential') showBanner(); }

  /* Evenimente GA4: DOAR acestea cinci, DOAR după „Accept toate”. Fără Google Tag Manager.
     Ultimele două primesc { property_id }. Evenimentele cerute înainte de încărcarea acestui fișier
     stau în window.IMONDO_tq; fără acord se aruncă, nu se păstrează pentru mai târziu. */
  const EVENTS = ['click_telefon', 'click_whatsapp', 'formular_trimis', 'galerie_deschisa', 'vizualizare_proprietate'];
  function track(name, params) {
    if (EVENTS.indexOf(name) < 0 || get() !== 'all') return;
    loadTrackers();
    try { window.gtag('event', name, params || {}); } catch (e) { }
  }

  window.IMONDO_consent = { get, set, open: showBanner, allowed: () => get() === 'all', _loaded: () => loaded };
  window.IMONDO_track = track;
  (window.IMONDO_tq || []).splice(0).forEach(a => track(a[0], a[1]));
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);
})();
