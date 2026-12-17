/* ════════════════════════════════════════════
   IMONDO — siguranta.js  (17.12.2026)
   SINGURA funcție de escapare a site-ului pentru HTML construit prin concatenare
   (cardurile, listele, proiectele, fișele, galeria, pagina proprietății), plus lista albă
   de scheme pentru orice valoare dintr-un câmp liber (CRM) care ajunge în href / src.
   Se încarcă ÎNAINTEA oricărui script care construiește HTML (i18n.js, listings.js, projects.js,
   fise.js, galerie.js, scriptul din proprietate.html / index.html).

   IMONDO_esc(v)            → text sigur în conținut ȘI în atribute ("..." sau '...'): & < > " '
   IMONDO_url(u [, scheme]) → u dacă începe cu o schemă permisă (implicit doar https:), altfel ''.
                              javascript:, data:, vbscript:, http:, //… și adresele relative → ''.
   ════════════════════════════════════════════ */
(function () {
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function url(u, scheme) {
    var allowed = scheme || ['https:'];
    var v = String(u == null ? '' : u).trim();
    if (!v) return '';
    // browserul ignoră spațiile / caracterele de control din schemă („java\tscript:”) — le ignorăm și noi la verificare
    var m = /^([a-z][a-z0-9+.\-]*):/i.exec(v.replace(/[\u0000-\u001F\u007F\s]+/g, ''));
    if (!m) return '';
    return allowed.indexOf(m[1].toLowerCase() + ':') >= 0 ? v : '';
  }
  window.IMONDO_esc = esc;
  window.IMONDO_url = url;
})();
