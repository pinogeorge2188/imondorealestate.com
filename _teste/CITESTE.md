# Testele site-ului

Folderul începe cu „_”, așa că GitHub Pages **nu îl publică**: testele stau lângă cod, fără să fie pe site.

**Toate:** `node _teste/toate.js`
**Unul singur:** `node _teste/site-vizualizator.test.js`

Au nevoie de Node 18+ și Playwright (`npm i -g playwright`). Firebase e simulat, iar fotografiile externe sunt înlocuite cu imagini generate, deci testele nu ating datele reale și nici internetul.

| Fișier | Ce verifică |
|---|---|
| site-vizualizator | ecranul complet: săgeți, taste, glisare, contor, pe zi și pe noapte, desktop / tabletă / telefon |
| site-galerie | mozaicul de pe pagina proprietății și schițele |
| site-cache | lista din cache și citirile Firestore |
| site-adresa | adresa exactă nu apare nicăieri public |
| site-harta | pin exact / cerc pe zonă |
| site-limba | RO / EN, singularul, întrebarea fără vizionare, calculatorul |
| site-consimtamant | cookie-uri doar după acord, bifa de acord pe formulare |
| site-securitate | " / <script> / javascript: din CRM nu rulează pe vânzări, proiecte, fișe, prima pagină; o singură escapare (assets/siguranta.js) |
| site-antet | antetul la 1280 / 1366 / 1440 (și cu bara de derulare Windows): nimic suprapus, nimic pe două rânduri; pe telefon fără bara de sus, zi / noapte în antet, titlul din hero întreg fără derulare, pagina nu e mai lată decât ecranul, telefonul pe un rând, fără bula WhatsApp peste bara de jos |
| site-politica | politica ↔ codul: cookie-uri, localStorage, IndexedDB declarate = cele scrise efectiv; linkurile externe din subsol răspund (cere internet; fără: `IMONDO_FARA_RETEA=1` → NEVERIFICAT) |

O corecție nouă vine cu testul ei, care trebuie să pice pe codul vechi.
