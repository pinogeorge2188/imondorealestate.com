# Testele site-ului

Folderul începe cu „_”, așa că GitHub Pages **nu îl publică**: testele stau lângă cod, fără să fie pe site.

**Toate:** `node _teste/toate.js` — rulează automat în GitHub Actions („Teste site”) la fiecare PR și la fiecare push pe main (`.github/workflows/teste-site.yml`).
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
| site-politica | politica ↔ codul: cookie-uri, localStorage, IndexedDB declarate = cele scrise efectiv; lipsurile cunoscute stau în `politica-in-asteptare.json` și apar ca ⚠ listă, nu ca eșec; linkurile externe din subsol răspund (fără internet → ⚠ NEVERIFICAT; verificat real lunar în GitHub Actions) |

O corecție nouă vine cu testul ei, care trebuie să pice pe codul vechi.

**✗ = ceva e stricat. ⚠ = trece, dar are ceva de văzut.** Un test nu rămâne roșu „știut”: ce așteaptă o decizie (de exemplu avizul juridic pentru politica de cookie-uri) intră într-o listă explicită, afișată la fiecare rulare cu ⚠.

**Politica de cookie-uri, `politica-in-asteptare.json`:** cele 7 nepotriviri cunoscute din 16.12.2026. Testul pică doar dacă apare una **nouă** sau dacă una rezolvată a rămas în listă. Când vine textul juridic, actualizezi `confidentialitate.html` și fereastra de pe `index.html`, apoi scoți din listă rândurile rezolvate.

**Verificarea lunară, cu internet:** `.github/workflows/linkuri-subsol.yml` rulează `site-politica` pe 1 ale lunii în GitHub Actions, cu `IMONDO_RETEA_OBLIGATORIE=1`: acolo „NEVERIFICAT” devine eșec, deci un link mort din subsol pică. La eșec se deschide un issue în repo (sau se completează cel deschis). Pornire manuală: Actions → „Linkuri subsol (lunar)” → Run workflow.

**anpc.ro** nu răspunde serverelor din afara României (GitHub rulează în SUA). În Actions apare ca „⚠ DE VERIFICAT MANUAL, DIN ROMÂNIA”, doar la eroare de conexiune; dacă ANPC răspunde cu o eroare (de ex. 404), testul pică.
