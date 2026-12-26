/* ===========================================================================
   Vereins-Zeitreise - Rennen, Karte und Duell zur ewigen Bestenliste
   ===========================================================================

   Seite: zeitreise.html (braucht js/shared.js und js/bestenliste.js davor)

   ══ EINE RECHNUNG, ZWEI SEITEN ══
   Laden, Namensvergleich, Bilanz, Serien und Saisonbezeichnung kommen aus
   js/bestenliste.js (window.BestenlisteDaten). Hier wird nichts davon
   nachgebaut - sonst stuenden frueher oder spaeter zwei verschiedene Zahlen
   fuer dieselbe Person auf der Website.

   ══ WAS "ZEIT" HIER HEISST ══
   Die Daten kennen Saisonjahre, keine Spieltage. t = 3 heisst "Ende der
   dritten Saison". Dazwischen wird der Zuwachs gleichmaessig verteilt, damit
   die Balken laufen statt zu springen. Verlaesslich ist der Stand also immer
   am ENDE einer Saison; Ereignisse werden darum nur dort bestimmt.

   ══ LINKS ══
   zeitreise.html?saison=2015&wert=quote&min=30&fenster=5&top=20&team=Rhy 1&wettbewerb=SGM&folge=Name
   zeitreise.html?ansicht=karte&ab=10&saison=2015&folge=Name
   zeitreise.html?ansicht=duell&a=Name&b=Name&nach=partien
   =========================================================================== */
(function () {
    'use strict';

    const SEKUNDEN_JE_SAISON = 1.7;
    const FENSTER = [3, 5, 10];        // "Letzte n Saisons" zur Auswahl; 0 = ewig
    const ANZAHL = [5, 10, 12, 20, 30, 50], ANZAHL_STANDARD = 12;   // dazu "alle"
    const AB = [5, 10, 20, 40], AB_STANDARD = 20;   // Karte: ab so vielen Partien erscheint jemand
    // Partien, ab denen eine Erfolgsquote zaehlt: waehlbar, sonst je nach Zeitraum
    const MIN = [5, 10, 20, 30, 50], minStandard = fenster => fenster && fenster < 10 ? 10 : 20;
    const WERTE = {
        punkte: { text: 'Punkte', einheit: 'Punkte' },
        siege: { text: 'Siege', einheit: 'Siege' },
        partien: { text: 'Partien', einheit: 'Partien' },
        quote: { text: 'Erfolgsquote', einheit: '%' }
    };

    let B = null;   // window.BestenlisteDaten
    // Schlichte Liniensymbole wie im Spielerfenster (statt Emojis, die je nach Geraet anders aussehen)
    const symbol = d => '<svg class="zr-symbol" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"></path></svg>';
    const BILD_SYMBOL = symbol('M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z');
    const LINK_SYMBOL = symbol('M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7');
    const esc = s => B.entschaerfe(s);
    const ruhig = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const zahlwort = (n, eins, viele) => n + ' ' + (n === 1 ? eins : viele);

    /* ─── Rechnen ─────────────────────────────────────────────────────── */

    /** Aufsummierte Reihen je Person: p[k] = Punkte nach k Saisons, p[0] = 0. */
    function reihen(spieler, jahre, team, liga) {
        const n = jahre.length, platz = new Map(jahre.map((j, i) => [j, i]));
        const raus = [];
        spieler.forEach(person => {
            const r = { person, id: person.schluessel, p: new Array(n + 1).fill(0), g: new Array(n + 1).fill(0), s: new Array(n + 1).fill(0) };
            person.zeilen.forEach(z => {
                if (team !== 'alle' && z.team !== team) return;
                if (liga !== 'alle' && z.liga !== liga) return;
                const k = platz.get(z.jahr) + 1;
                r.p[k] += z.punkte; r.g[k] += z.partien; r.s[k] += z.siege;
            });
            for (let k = 1; k <= n; k++) { r.p[k] += r.p[k - 1]; r.g[k] += r.g[k - 1]; r.s[k] += r.s[k - 1]; }
            if (r.g[n] > 0) raus.push(r);
        });
        return raus;
    }
    function bei(folge, t) {
        const n = folge.length - 1;
        if (t <= 0) return folge[0];
        if (t >= n) return folge[n];
        const i = Math.floor(t);
        return folge[i] + (folge[i + 1] - folge[i]) * (t - i);
    }
    /** Rangliste zum Zeitpunkt t - Gleichstand nach denselben Regeln wie die Bestenliste. */
    function standAn(liste, t, wert, fenster, mind) {
        const ab = fenster ? t - fenster : -1, min = mind || minStandard(fenster);
        const raus = [];
        liste.forEach(r => {
            const x = k => bei(r[k], t) - (ab > 0 ? bei(r[k], ab) : 0);
            const p = x('p'), g = x('g'), s = x('s');
            if (g <= 1e-9) return;
            if (wert === 'quote' && g < min - 1e-9) return;
            raus.push({ r, p, g, s, w: wert === 'quote' ? p / g * 100 : wert === 'partien' ? g : wert === 'siege' ? s : p });
        });
        const gleich = (a, b) => Math.abs(a - b) < 1e-9 ? 0 : a - b;
        raus.sort((a, b) => gleich(b.w, a.w)
            || (wert === 'partien' ? gleich(b.p, a.p) : wert === 'quote' ? gleich(b.g, a.g) : gleich(a.g, b.g))
            || a.r.person.anzeige.localeCompare(b.r.person.anzeige, 'de'));
        raus.forEach((e, i) => { e.rang = i + 1; });
        return raus;
    }
    /** Wer stand am Ende jeder Saison vorne? Zusammenhaengende Jahre = eine Regentschaft. */
    function regentschaften(liste, n, wert, fenster, mind) {
        const raus = [];
        for (let k = 1; k <= n; k++) {
            const erster = standAn(liste, k, wert, fenster, mind)[0];
            const letzte = raus[raus.length - 1];
            if (letzte && (erster ? letzte.r === erster.r : !letzte.r)) letzte.bis = k;
            else raus.push({ r: erster ? erster.r : null, von: k, bis: k });
        }
        return raus;
    }
    /** Was in Saison k geschah - nur Aussagen, die am Saisonende belegt sind. */
    function ereignisse(liste, k, wert, fenster, mind) {
        const jetzt = standAn(liste, k, wert, fenster, mind), vor = standAn(liste, k - 1, wert, fenster, mind), raus = [];
        if (jetzt.length && vor.length && jetzt[0].r !== vor[0].r) raus.push({ art: 'krone', r: jetzt[0].r, statt: vor[0].r });
        // Saisonbeste: meiste Punkte in genau dieser Saison
        let best = null;
        liste.forEach(r => {
            const p = r.p[k] - r.p[k - 1], g = r.g[k] - r.g[k - 1];
            if (g > 0 && (!best || p > best.p || (p === best.p && g < best.g))) best = { r, p, g };
        });
        if (best && best.p > 0) raus.push({ art: 'stern', r: best.r, p: best.p, g: best.g });
        const rangVor = new Map(vor.map(e => [e.r, e.rang]));
        let auf = null;
        jetzt.slice(0, 12).forEach(e => {
            const d = (rangVor.get(e.r) || 0) - e.rang;
            if (rangVor.has(e.r) && d >= 2 && (!auf || d > auf.d)) auf = { r: e.r, d, rang: e.rang };
        });
        if (auf) raus.push(Object.assign({ art: 'auf' }, auf));
        const neu = liste.filter(r => r.g[k] > 0 && r.g[k - 1] === 0);
        if (neu.length && k > 1) raus.push({ art: 'neu', anzahl: neu.length, r: neu.length === 1 ? neu[0] : null });
        return raus;
    }

    /** Alles fuer den Vergleich zweier Personen (immer ueber die ganze Laufbahn). */
    function duellDaten(a, b, n) {
        const eins = r => {
            const zeilen = r.person.zeilen, bil = B.bilanz(zeilen), ser = B.serien(zeilen);
            const folge = [0];
            zeilen.forEach(z => z.resultate.forEach(v => { if (v !== '') folge.push(folge[folge.length - 1] + B.zahl(v)); }));
            let beste = null;
            for (let k = 1; k <= n; k++) {
                const g = r.g[k] - r.g[k - 1], p = r.p[k] - r.p[k - 1];
                if (g >= B.SAISON_MINDESTPARTIEN && (!beste || p / g > beste.q || (p / g === beste.q && g > beste.g))) beste = { q: p / g, p, g, k };
            }
            let start = n, ende = 1;
            for (let k = 1; k <= n; k++) if (r.g[k] > r.g[k - 1]) { start = Math.min(start, k); ende = Math.max(ende, k); }
            return { r, bil, ser, folge, beste, start, ende };
        };
        const A = eins(a), C = eins(b);
        let wechsel = 0, zuletzt = 0, vorne = 0;
        for (let k = 1; k <= n; k++) {
            const d = Math.sign(a.p[k] - b.p[k]);
            if (d && vorne && d !== vorne) { wechsel++; zuletzt = k; }
            if (d) vorne = d;
        }
        const schluesselB = new Set(b.person.zeilen.map(z => z.team + '|' + z.liga + '|' + z.saison));
        const gemeinsam = a.person.zeilen.filter(z => schluesselB.has(z.team + '|' + z.liga + '|' + z.saison)).length;
        return { a: A, b: C, wechsel, zuletzt, gemeinsam, von: Math.min(A.start, C.start) - 1, bis: Math.max(A.ende, C.ende) };
    }
    /** Paare mit den meisten Fuehrungswechseln - die spannendsten Duelle, aus den Daten. */
    function spannendeDuelle(liste, n, anzahl) {
        const k = liste.filter(r => r.g[n] >= 40), paare = [];
        for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) {
            const wechsel = fuehrungswechsel(k[i], k[j], n);
            if (wechsel) paare.push({ a: k[i], b: k[j], wechsel, abstand: Math.abs(k[i].p[n] - k[j].p[n]), punkte: k[i].p[n] + k[j].p[n] });
        }
        paare.sort((x, y) => y.wechsel - x.wechsel || x.abstand - y.abstand || y.punkte - x.punkte);
        const oft = new Map(), raus = [];
        for (const q of paare) {   // Abwechslung: niemand mehr als zweimal
            if ((oft.get(q.a) || 0) >= 2 || (oft.get(q.b) || 0) >= 2) continue;
            oft.set(q.a, (oft.get(q.a) || 0) + 1); oft.set(q.b, (oft.get(q.b) || 0) + 1);
            raus.push(q);
            if (raus.length >= anzahl) break;
        }
        return raus;
    }

    function fuehrungswechsel(a, b, n) {
        let wechsel = 0, vorne = 0;
        for (let k = 1; k <= n; k++) {
            const d = Math.sign(a.p[k] - b.p[k]);
            if (d && vorne && d !== vorne) wechsel++;
            if (d) vorne = d;
        }
        return wechsel;
    }
    /**
     * Wie spannend waere das Duell gegen y? 0 bis 1, dazu die Gruende in Worten.
     * Nur aus den Daten: Punkteabstand, Fuehrungswechsel, gemeinsame Saisons und
     * gemeinsame Mannschaften. Wer wenig gespielt hat, zaehlt weniger - ein
     * Gleichstand nach zwei Partien ist kein Duell.
     */
    function spannung(x, y, n) {
        const abstand = Math.abs(x.p[n] - y.p[n]), wechsel = fuehrungswechsel(x, y, n);
        let beide = 0, einer = 0, anderer = 0;
        for (let k = 1; k <= n; k++) {
            const a = x.g[k] > x.g[k - 1], b = y.g[k] > y.g[k - 1];
            if (a) einer++; if (b) anderer++; if (a && b) beide++;
        }
        const s = z => z.team + '|' + z.liga + '|' + z.saison, meine = new Set(x.person.zeilen.map(s));
        const team = y.person.zeilen.filter(z => meine.has(s(z))).length;
        const naehe = Math.max(0, 1 - abstand / Math.max(3, 0.25 * Math.max(x.p[n], y.p[n])));
        // Volle Wertung ab 20 Partien und gut einem Drittel dessen, was der andere gespielt hat.
        const wert = Math.min(1, Math.min(x.g[n], y.g[n]) / Math.max(20, 0.35 * Math.max(x.g[n], y.g[n])))
            * (0.45 * naehe + 0.3 * Math.min(1, wechsel / 3) + 0.1 * beide / Math.max(1, Math.min(einer, anderer)) + 0.15 * Math.min(1, team / 8));
        const gruende = [];
        if (abstand === 0) gruende.push('punktgleich');
        else if (abstand <= 2) gruende.push('nur ' + B.punkteText(abstand) + (abstand <= 1 ? ' Punkt' : ' Punkte') + ' Abstand');
        if (wechsel) gruende.push(wechsel + '× Führungswechsel');
        if (team >= 3) gruende.push(team + '× im selben Team');
        if (!gruende.length) gruende.push(B.punkteText(abstand) + ' Punkte Abstand');
        return { r: y, wert, gruende };
    }
    /** Alle moeglichen Gegner, die spannendsten zuerst; "stark" ist relativ zum besten. */
    function gegnerFuer(x, liste, n) {
        const raus = liste.filter(y => y.id !== x.id).map(y => spannung(x, y, n)).sort((a, b) => b.wert - a.wert || b.r.p[n] - a.r.p[n]);
        const top = raus.length ? raus[0].wert || 1 : 1;
        raus.forEach(e => { e.stark = Math.pow(e.wert / top, 1.4); });
        return raus;
    }

    /** Heutige Mitglieder, die zuletzt noch gespielt haben und hoechstens 2 Punkte
        auseinanderliegen - die Erfolgreichsten zuerst. */
    function kopfAnKopf(liste, n, anzahl) {
        const k = liste.filter(r => r.person.profil && r.g[n] >= 20 && r.g[n] - r.g[Math.max(0, n - 2)] > 0), paare = [];
        for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) paare.push({ a: k[i], b: k[j], abstand: Math.abs(k[i].p[n] - k[j].p[n]), punkte: k[i].p[n] + k[j].p[n] });
        const eng = q => q.abstand <= 2 ? 0 : 1;
        paare.sort((x, y) => eng(x) - eng(y) || (eng(x) ? x.abstand - y.abstand : 0) || y.punkte - x.punkte);
        const schon = new Set(), raus = [];
        for (const q of paare) {
            if (schon.has(q.a) || schon.has(q.b)) continue;
            schon.add(q.a); schon.add(q.b); raus.push(q);
            if (raus.length >= anzahl) break;
        }
        return raus.sort((x, y) => y.punkte - x.punkte);
    }

    /* ─── Die Seite ───────────────────────────────────────────────────── */
    function Zeitreise(wurzel, daten) {
        const jahre = [];
        const vorhanden = daten.zeilen.map(z => z.jahr);
        for (let j = Math.min(...vorhanden); j <= Math.max(...vorhanden); j++) jahre.push(j);
        const n = jahre.length;
        const heute = new Date();
        const laeuft = jahre[n - 1] > heute.getFullYear() || (jahre[n - 1] === heute.getFullYear() && heute.getMonth() < 8);
        const etikett = k => B.saisonEtikett(jahre[k - 1]);
        const alle = reihen(daten.spieler, jahre, 'alle', 'alle');
        const nachId = new Map(alle.map(r => [r.id, r]));
        const teams = [...new Set(daten.zeilen.map(z => z.team))].sort((a, b) => a.localeCompare(b, 'de'));
        const ligen = [...new Set(daten.zeilen.map(z => z.liga))].sort((a, b) => a.localeCompare(b, 'de'));

        const nachPunkten = standAn(alle, n, 'punkte', 0);
        // Eine Farbe je Person, vergeben nach Rang: So liegen gerade die Toene derer weit
        // auseinander, die im Rennen nebeneinander stehen. Gold (35-62 Grad) bleibt der Auswahl.
        const TON = new Map();
        nachPunkten.forEach((e, i) => {
            const h = (i * 137.508 + 205) % 360;
            TON.set(e.r.id, Math.round(h >= 30 && h <= 66 ? h + 40 : h));
        });
        const z = {
            ansicht: 'rennen', t: n, spielt: false, tempo: 1, wert: 'punkte', fenster: 0, mind: 0, team: 'alle', liga: 'alle', folge: null, top: ANZAHL_STANDARD, ab: AB_STANDARD, zuletzt: 'a',
            a: nachPunkten[0].r.id, b: (nachPunkten[1] || nachPunkten[0]).r.id, nach: 'saison', liste: alle
        };

        /* Adresse lesen - Ungueltiges wird still verworfen (Links koennen alt sein) */
        (function adresseLesen() {
            const p = new URLSearchParams(location.search);
            const person = name => { const k = name ? B.schluessel(name) : ''; return nachId.has(k) ? k : null; };
            if (['duell', 'karte'].includes(p.get('ansicht'))) z.ansicht = p.get('ansicht');
            if (AB.includes(Number(p.get('ab')))) z.ab = Number(p.get('ab'));
            if (WERTE[p.get('wert')]) z.wert = p.get('wert');
            if (FENSTER.includes(Number(p.get('fenster')))) z.fenster = Number(p.get('fenster'));
            if (MIN.includes(Number(p.get('min'))) && Number(p.get('min')) !== minStandard(z.fenster)) z.mind = Number(p.get('min'));
            if (teams.includes(p.get('team'))) z.team = p.get('team');
            if (ligen.includes(p.get('wettbewerb'))) z.liga = p.get('wettbewerb');
            if (p.get('top') === 'alle') z.top = 0; else if (ANZAHL.includes(Number(p.get('top')))) z.top = Number(p.get('top'));
            const i = jahre.indexOf(parseInt(p.get('saison'), 10));
            if (i >= 0) z.t = i + 1;
            z.folge = person(p.get('folge'));
            const a = person(p.get('a')), b = person(p.get('b'));
            if (a) z.a = a;
            if (b) z.b = b;
            if (z.a === z.b) z.b = nachPunkten.find(e => e.r.id !== z.a).r.id;
            if (p.get('nach') === 'partien') z.nach = 'partien';
        })();
        function adresse() {
            const u = new URL(location.href);
            ['page', 'ansicht', 'wert', 'fenster', 'min', 'top', 'ab', 'team', 'wettbewerb', 'saison', 'folge', 'a', 'b', 'nach'].forEach(k => u.searchParams.delete(k));
            const s = (k, v) => u.searchParams.set(k, v);
            if (z.ansicht === 'duell') {
                s('ansicht', 'duell'); s('a', nachId.get(z.a).person.anzeige); s('b', nachId.get(z.b).person.anzeige);
                if (z.nach === 'partien') s('nach', 'partien');
            } else {
                if (z.ansicht === 'karte') {
                    s('ansicht', 'karte');
                    if (z.ab !== AB_STANDARD) s('ab', z.ab);
                } else {
                    if (z.wert !== 'punkte') s('wert', z.wert);
                    if (z.fenster) s('fenster', z.fenster);
                    if (z.wert === 'quote' && z.mind) s('min', z.mind);
                    if (z.top !== ANZAHL_STANDARD) s('top', z.top || 'alle');
                }
                if (z.team !== 'alle') s('team', z.team);
                if (z.liga !== 'alle') s('wettbewerb', z.liga);
                const k = Math.max(1, Math.round(z.t));
                if (k !== n) s('saison', jahre[k - 1]);
                if (z.folge) s('folge', nachId.get(z.folge).person.anzeige);
            }
            return u;
        }
        function adresseSchreiben() { try { history.replaceState(history.state, '', adresse().href); } catch (e) { /* gesperrt */ } }

        wurzel.innerHTML =
            '<div class="zr-reiter" role="tablist" aria-label="Ansicht">'
            + '<button type="button" role="tab" data-zr-ansicht="rennen">🏁 Rennen</button>'
            + '<button type="button" role="tab" data-zr-ansicht="karte">🗺️ Karte</button>'
            + '<button type="button" role="tab" data-zr-ansicht="duell">⚔️ Duell</button></div>'
            + '<section data-zr="rennen" class="zr-rennen"></section><section data-zr="karte" class="zr-karte" hidden></section><section data-zr="duell" class="zr-duell" hidden></section>'
            + '<p class="zr-fuss">Grundlage: ' + daten.zeilen.length + ' Saisonbilanzen von ' + alle.length + ' Spielerinnen und Spielern, dieselben Zahlen wie in der <a href="bestenliste.html">Bestenliste</a>. '
            + 'Innerhalb einer Saison laufen die Balken gleichmässig, genau ist der Stand jeweils am Saisonende.</p>';
        const teil = k => wurzel.querySelector('[data-zr="' + k + '"]');

        /* ══ Das Rennen ═══════════════════════════════════════════════════ */
        const eng = () => (wurzel.clientWidth || 1000) < 560;
        let laengste = 0, vorne = null, bremse = 0;
        let regent = [], kasten = null, takt = 0, letzteZeit = 0, max = 0, gezeigteSaison = 0, sprung = true;
        const balken = new Map();

        function wertText(e) {
            if (z.wert === 'quote') return e.w.toFixed(e.w >= 99.95 ? 0 : 1).replace('.', ',') + ' %';
            if (z.wert === 'punkte') return B.punkteText(Math.round(e.p * 2) / 2);
            return String(Math.round(e.w));
        }
        /** Punkte in zwei feste Plaetze: ganze Zahl und Haelfte. So schiebt ein ½ den Namen nicht. */
        function wertSetzen(q, e) {
            let ganz = wertText(e), halb = '';
            if (z.wert === 'punkte' && ganz.endsWith('½')) { halb = '½'; ganz = ganz.slice(0, -1); }
            if (q.ganz.textContent !== ganz) q.ganz.textContent = ganz;
            if (q.halb.textContent !== halb) q.halb.textContent = halb;
        }
        const kurzName = person => {
            if (!eng()) return person.anzeige;
            const i = person.name.indexOf(',');
            return i < 0 ? person.anzeige : person.name.slice(i + 1).trim().charAt(0) + '. ' + person.name.slice(0, i).trim();
        };
        const farbe = id => 'hsl(' + TON.get(id) + ' 58% 42%)';

        /* Von Rennen und Karte gemeinsam genutzt: Filterfelder und Abspielpult */
        const moeglich = (feld, wert) => daten.zeilen.some(q => feld === 'team'
            ? q.team === wert && (z.liga === 'alle' || q.liga === z.liga)
            : q.liga === wert && (z.team === 'alle' || q.team === z.team));
        const wahl = (name, feld, werte, aktiv) => '<label class="zr-wahl"><span>' + name + '</span><select data-zr-wahl="' + feld + '">'
            + '<option value="alle">Alle</option>' + werte.map(w => '<option value="' + esc(w) + '"' + (w === aktiv ? ' selected' : '') + (w === aktiv || moeglich(feld, w) ? '' : ' disabled') + '>' + esc(w) + '</option>').join('') + '</select></label>';
        const pultHtml = mitStreifen => '<div class="zr-pult glass-card' + (mitStreifen ? '' : ' ohne') + '"><div class="zr-pult-oben">'
            + '<button type="button" class="zr-play" data-zr-knopf="play"></button>'
            + '<div class="zr-zeit">' + (mitStreifen ? '<div class="zr-regent" data-zr="regent"></div>' : '')
            + '<input type="range" min="1" max="' + n + '" step="0.01" data-zr="regler" aria-label="Saison wählen">'
            + '<div class="zr-marken" aria-hidden="true">' + marken() + '</div></div>'
            + '<button type="button" class="zr-tempo" data-zr-knopf="tempo" title="Tempo ändern"></button></div>'
            + (mitStreifen && z.fenster ? '<p class="zr-spanne" data-zr="spanne"></p>' : '')
            + (mitStreifen ? '<p class="zr-regent-text">Der farbige Streifen zeigt, wer an der Spitze stand. Tippe ihn an, um hinzuspringen.</p>' : '') + '</div>';
        const UNTEN = '<div class="zr-unten"><div class="zr-chronik glass-card" data-zr="chronik" aria-live="off"></div><div class="zr-folge glass-card" data-zr="folge"></div></div>';
        /** Rennen oder Karte neu aufbauen, je nachdem was offen ist. */
        function baueZeit() { if (z.ansicht === 'karte') baueKarte(); else baueRennen(); }

        function baueRennen() {
            regent = regentschaften(z.liste, n, z.wert, z.fenster, z.mind);
            laengste = 0; for (let k = 1; k <= n; k++) laengste = Math.max(laengste, standAn(z.liste, k, z.wert, z.fenster, z.mind).length);
            vorne = null; bremse = 0;
            balken.clear(); sprung = true; gezeigteSaison = 0;
            teil('rennen').innerHTML =
                '<div class="zr-werte" role="group" aria-label="Worum geht das Rennen?">' + Object.keys(WERTE).map(w => '<button type="button" class="ot-pille' + (z.wert === w ? ' aktiv' : '') + '" data-zr-wert="' + w + '" aria-pressed="' + (z.wert === w) + '">' + WERTE[w].text + '</button>').join('')
                + '</div><div class="zr-filter">'
                + '<label class="zr-wahl" title="Zu jedem Zeitpunkt zählen für alle nur die gewählten Saisons davor"><span>Zeitraum</span><select data-zr-fenster><option value="0">Ewig</option>' + FENSTER.map(f => '<option value="' + f + '"' + (f === z.fenster ? ' selected' : '') + '>Letzte ' + f + ' Saisons</option>').join('') + '</select></label>'
                + (z.wert === 'quote' ? '<label class="zr-wahl" title="Wer im gewählten Zeitraum weniger Partien hat, erscheint nicht"><span>Quote ab</span><select data-zr-min>' + MIN.map(m => '<option value="' + m + '"' + (m === (z.mind || minStandard(z.fenster)) ? ' selected' : '') + '>' + m + ' Partien</option>').join('') + '</select></label>' : '')
                + wahl('Mannschaft', 'team', teams, z.team) + wahl('Wettbewerb', 'liga', ligen, z.liga)
                + '<label class="zr-wahl"><span>Zeige</span><select data-zr-top>' + ANZAHL.map(a => '<option value="' + a + '"' + (a === z.top ? ' selected' : '') + '>Top ' + a + '</option>').join('')
                + '<option value="0"' + (z.top ? '' : ' selected') + '>Alle</option></select></label></div>'
                + '<div class="zr-buehne glass-card"><div class="zr-jahr" aria-hidden="true"><b></b><small></small></div><div class="zr-bahn ' + z.wert + '" data-zr="bahn"></div><p class="zr-leer" hidden></p><div class="zr-moment" data-zr="moment" aria-hidden="true"></div></div>'
                + pultHtml(true) + UNTEN;
            teil('regent').innerHTML = regent.map((q, i) => {
                const spanne = q.von === q.bis ? etikett(q.von) : etikett(q.von) + ' bis ' + etikett(q.bis);
                const name = q.r ? q.r.person.anzeige : 'niemand';
                return '<button type="button" data-zr-regent="' + i + '" style="flex:' + (q.bis - q.von + 1) + ';background:' + (q.r ? farbe(q.r.id) : 'transparent') + '" title="' + esc(name + ' · ' + spanne) + '" aria-label="' + esc('Spitze: ' + name + ', ' + spanne) + '"' + (q.r ? '' : ' disabled') + '><span>' + (q.r && q.bis - q.von >= 3 ? esc(kurzName(q.r.person)) : '') + '</span></button>';
            }).join('');
            kasten = teil('bahn');
            zeichneFolge();
            zeichneStand(0);
            pult();
        }
        function marken() {
            const schritt = eng() ? 5 : 3, raus = [];
            for (let k = 1; k <= n; k++) {
                if (k !== 1 && k !== n && (k - 1) % schritt) continue;
                if (k !== n && n - k < schritt * 0.7 && k !== 1) continue;
                raus.push('<span style="left:' + ((k - 1) / (n - 1) * 100) + '%">' + etikett(k) + '</span>');
            }
            return raus.join('');
        }
        function pult() {
            const p = wurzel.querySelector('[data-zr-knopf="play"]'), r = teil('regler'), t = wurzel.querySelector('[data-zr-knopf="tempo"]');
            if (!p) return;
            p.textContent = z.spielt ? '❚❚' : '▶';
            p.setAttribute('aria-label', z.spielt ? 'Anhalten' : z.t >= n ? 'Zeitreise von vorne starten' : 'Weiterspielen');
            p.classList.toggle('laeuft', z.spielt);
            t.textContent = String(z.tempo).replace('.', ',') + '×';
            t.setAttribute('aria-label', 'Tempo ' + t.textContent + ', ändern');
            r.value = Math.max(1, z.t);
            r.style.setProperty('--fuell', ((Math.max(1, z.t) - 1) / (n - 1) * 100) + '%');
            const k = Math.max(1, Math.ceil(z.t - 1e-6)), rollt = z.ansicht === 'rennen' && z.fenster;
            // Gleitendes Fenster: Gold ist nur, was gerade zaehlt. Es wandert beim Abspielen mit.
            r.style.setProperty('--ab', (rollt ? Math.max(0, (z.t - z.fenster - 1) / (n - 1) * 100) : 0) + '%');
            const sp = teil('spanne');
            if (rollt && sp) { const von = Math.max(1, k - z.fenster + 1), neu = 'Gezählt wird für alle gerade <b>' + etikett(von) + (von < k ? ' bis ' + etikett(k) : '') + '</b>. Das Fenster wandert beim Abspielen mit.'; if (sp.innerHTML !== neu) sp.innerHTML = neu; }
            r.setAttribute('aria-valuetext', 'Saison ' + etikett(k));
        }
        /** Ein Bild des Rennens. dt = 0: sofort hinstellen, ohne Gleiten. */
        function zeichneStand(dt) {
            // Hoehe der Buehne bleibt waehrend des Rennens gleich; viele Zeilen werden schmaler.
            const zeilen = Math.max(1, Math.min(z.top || laengste, laengste)), hoehe = zeilen <= 12 ? (eng() ? 36 : 42) : zeilen <= 20 ? (eng() ? 30 : 34) : 27;
            const stand = standAn(z.liste, z.t, z.wert, z.fenster, z.mind), oben = stand.slice(0, zeilen);
            const verfolgt = z.folge && stand.find(e => e.r.id === z.folge);
            if (verfolgt && verfolgt.rang > zeilen) oben[zeilen - 1] = verfolgt;   // bleibt sichtbar, mit echtem Rang
            const weich = dt && !sprung ? 1 - Math.exp(-dt * 0.0085) : 1;
            const ziel = z.wert === 'quote' ? 100 : oben.length ? Math.max(oben[0].w, z.wert === 'partien' ? 8 : 4) : 1;
            max += (ziel - max) * weich;
            kasten.style.height = zeilen * hoehe + 'px';
            kasten.classList.toggle('schmal', hoehe < 36);
            const breite = Math.max(200, kasten.clientWidth || 900), da = new Set();
            let ruht = Math.abs(ziel - max) < 0.02;
            oben.forEach((e, i) => {
                da.add(e.r.id);
                let q = balken.get(e.r.id);
                if (!q) {
                    const el = document.createElement('button');
                    el.type = 'button'; el.className = 'zr-balken'; el.dataset.zrPerson = e.r.id;
                    el.innerHTML = '<span class="zr-rang"></span><span class="zr-stab" style="background:' + farbe(e.r.id) + '"></span>'
                        + '<span class="zr-kopf">' + B.avatarHTML(e.r.person, hoehe - 10) + '</span><span class="zr-text"><b>' + esc(kurzName(e.r.person)) + '</b><i><span class="zr-ganz"></span><span class="zr-halb"></span></i></span>';
                    kasten.appendChild(el);
                    q = { el, y: sprung || !dt ? i * hoehe : zeilen * hoehe, rang: el.children[0], stab: el.children[1], kopf: el.children[2], text: el.children[3], ganz: el.querySelector('.zr-ganz'), halb: el.querySelector('.zr-halb') };
                    q.wertBreite = z.wert === 'quote' ? 62 : 44;
                    q.textBreite = (q.text.firstChild.offsetWidth || 100) + q.wertBreite;   // Name + Platz fuer den breitesten Wert
                    balken.set(e.r.id, q);
                }
                const y = i * hoehe;
                q.y += (y - q.y) * weich;
                if (Math.abs(y - q.y) < 0.4) q.y = y; else ruht = false;
                const rand = eng() ? 26 : 34, kopf = hoehe - 10, platz = breite - rand;
                const l = Math.max(kopf + 4, platz * Math.min(1, e.w / (max || 1)));
                // In den Balken, wenn es passt - oder wenn rechts daneben kein Platz mehr ist.
                // Kleiner Spielraum, damit die Schrift an der Grenze nicht hin- und herspringt.
                const innen = l > q.textBreite + kopf + (q.innen ? 6 : 18) || platz - l - 8 < q.textBreite;
                q.el.style.transform = 'translateY(' + q.y.toFixed(1) + 'px)';
                q.el.style.height = hoehe + 'px'; q.el.style.opacity = '1'; q.weg = false;
                q.stab.style.width = l.toFixed(1) + 'px';
                q.kopf.style.transform = 'translateX(' + (rand + l - kopf - 2).toFixed(1) + 'px)';
                q.text.style.transform = innen ? 'translateX(' + (rand + l - kopf - 10) + 'px) translateX(-100%)' : 'translateX(' + (rand + l + 8) + 'px)';
                q.innen = innen; q.text.classList.toggle('innen', innen);
                // Handy: Passt beides zusammen weder in den Balken noch daneben, steht der Name
                // darin und die Zahl daneben. Reicht auch das nicht, wird der Name gekuerzt.
                const name = q.text.firstChild, frei = l - kopf - 14, eng1 = innen && frei < q.textBreite, nameBreite = q.textBreite - q.wertBreite;
                const geteilt = eng1 && frei >= nameBreite && platz - l - 8 >= q.wertBreite - 8;
                if (geteilt) q.text.style.transform = 'translateX(' + (rand + l - kopf - 10 - nameBreite) + 'px)';
                q.text.classList.toggle('geteilt', geteilt);
                q.text.style.gap = geteilt ? kopf + 18 + 'px' : '';
                const kurz = eng1 && !geteilt ? Math.max(30, Math.round(frei - q.wertBreite)) + 'px' : '';
                if (name.style.maxWidth !== kurz) name.style.maxWidth = kurz;
                q.rang.textContent = e.rang;
                wertSetzen(q, e);
                q.el.classList.toggle('erster', e.rang === 1);
                q.el.classList.toggle('verfolgt', e.r.id === z.folge);
                q.el.style.zIndex = e.r.id === z.folge ? 200 : 150 - i;
                q.el.setAttribute('aria-label', 'Rang ' + e.rang + ': ' + e.r.person.anzeige + ', ' + wertText(e) + (z.wert === 'quote' ? '' : ' ' + WERTE[z.wert].einheit) + '. Antippen zum Verfolgen.');
            });
            balken.forEach((q, id) => {
                if (da.has(id)) return;
                q.y += (zeilen * hoehe - q.y) * weich;
                q.el.style.transform = 'translateY(' + q.y.toFixed(1) + 'px)'; q.el.style.opacity = '0';
                if (!dt || sprung || Math.abs(zeilen * hoehe - q.y) < 1) { q.el.remove(); balken.delete(id); } else ruht = false;
            });
            sprung = false;
            const leer = wurzel.querySelector('.zr-leer');
            leer.hidden = !!oben.length;
            if (!oben.length) leer.textContent = z.wert === 'quote' ? 'Noch niemand mit ' + (z.mind || minStandard(z.fenster)) + ' Partien in diesem Zeitraum.' : 'In dieser Auswahl wurde bis dahin noch nicht gespielt.';
            const k = Math.min(n, Math.max(1, Math.ceil(z.t - 1e-6)));
            if (k !== gezeigteSaison) {
                gezeigteSaison = k;
                const j = wurzel.querySelector('.zr-jahr');
                j.querySelector('b').textContent = etikett(k);
                j.querySelector('small').textContent = k === n && laeuft ? 'laufende Saison' : 'Saison';
                zeichneChronik(k);
            }
            if (z.folge) zeichneFolgeZahl(verfolgt);
            return ruht;
        }
        function bild(jetzt) {
            takt = 0;
            if (!wurzel.isConnected || z.ansicht === 'duell') { z.spielt = false; return; }
            const dt = letzteZeit ? Math.min(60, jetzt - letzteZeit) : 16;
            letzteZeit = jetzt;
            if (z.spielt) {
                bremse = Math.max(0, bremse - dt);
                z.t = Math.min(n, z.t + dt / 1000 / SEKUNDEN_JE_SAISON * z.tempo * (bremse ? 0.12 : 1));
                if (z.ansicht === 'rennen') moment();
                if (z.t >= n) { z.spielt = false; adresseSchreiben(); }
                pult();
            }
            const ruht = (z.ansicht === 'karte' ? zeichneKarte : zeichneStand)(ruhig() ? 0 : dt);
            if (z.spielt || !ruht) anstossen(); else letzteZeit = 0;
        }
        /** Fuehrungswechsel im laufenden Rennen: kurz abbremsen und gross zeigen.
            Gefeiert wird nur, wer auch am Saisonende vorne steht (wie im Streifen). */
        function moment() {
            const k = Math.min(n, Math.max(1, Math.ceil(z.t - 1e-6))), q = regent.find(x => k >= x.von && k <= x.bis);
            if (!q || !q.r || q.von !== k || k === 1 || vorne === k) return;
            const erster = standAn(z.liste, z.t, z.wert, z.fenster, z.mind)[0];
            if (!erster || erster.r.id !== q.r.id) return;
            vorne = k; bremse = 1700;
            const el = teil('moment');
            el.innerHTML = '<div>' + B.avatarHTML(q.r.person, eng() ? 54 : 76) + '<p><small>👑 Neue Nummer 1</small><b>' + esc(q.r.person.anzeige) + '</b></p></div>';
            el.classList.remove('an'); void el.offsetWidth; el.classList.add('an');
        }
        function anstossen() { if (!takt) takt = requestAnimationFrame(bild); }
        function spielen(an) {
            if (an && z.t >= n) { z.t = 0; sprung = true; }
            if (an) vorne = Math.max(1, Math.ceil(z.t)); else bremse = 0;
            z.spielt = an;
            letzteZeit = 0;
            pult();
            if (!an) adresseSchreiben();
            anstossen();
        }
        function springe(t) { z.spielt = false; z.t = Math.max(1, Math.min(n, t)); pult(); adresseSchreiben(); anstossen(); }
        const nameKnopf = r => '<button type="button" class="zr-name" data-zr-person="' + esc(r.id) + '">' + esc(r.person.anzeige) + '</button>';
        function zeichneChronik(k) {
            const liste = ereignisse(z.liste, k, z.wert, z.fenster, z.mind);
            const satz = e => e.art === 'krone' ? '<li><span>👑</span><p>' + nameKnopf(e.r) + ' übernimmt die Spitze von ' + nameKnopf(e.statt) + '.</p></li>'
                : e.art === 'stern' ? '<li><span>⭐</span><p>Punktbeste der Saison: ' + nameKnopf(e.r) + ' mit <b>' + B.punkteText(e.p) + ' aus ' + e.g + '</b>.</p></li>'
                    : e.art === 'auf' ? '<li><span>🚀</span><p>' + nameKnopf(e.r) + ' klettert um <b>' + e.d + ' Plätze</b> auf Rang ' + e.rang + '.</p></li>'
                        : '<li><span>🌱</span><p>' + (e.r ? 'Erste Partie für ' + nameKnopf(e.r) + '.' : '<b>' + e.anzahl + '</b> spielen zum ersten Mal mit.') + '</p></li>';
            teil('chronik').innerHTML = '<h3>Saison ' + etikett(k) + (k === n && laeuft ? ' <small>läuft noch</small>' : '') + '</h3>'
                + (liste.length ? '<ul>' + liste.map(satz).join('') + '</ul>' : '<p class="zr-still">In dieser Auswahl wurde nicht gespielt.</p>');
        }
        function zeichneFolge() {
            const el = teil('folge');
            if (!z.folge) {
                el.innerHTML = '<h3>Verfolgen</h3><p class="zr-still">Tippe ' + (z.ansicht === 'karte' ? 'einen Punkt an oder wähle oben einen Namen. Die Person zieht dann ihre Spur durch die Jahre.' : 'einen Balken an. Die Person wird golden hervorgehoben und bleibt im Bild, auch wenn sie weiter hinten liegt.') + '</p>';
                return;
            }
            const person = nachId.get(z.folge).person;
            el.innerHTML = '<div class="zr-folge-kopf">' + B.avatarHTML(person, 48) + '<div><h3>' + esc(person.anzeige) + '</h3><p data-zr="folgezahl"></p></div>'
                + '<button type="button" class="zr-zu" data-zr-knopf="loslassen" aria-label="Nicht mehr verfolgen">×</button></div>'
                + '<div class="zr-folge-knoepfe"><a class="ot-knopf" data-zr-laufbahn="' + esc(person.schluessel) + '" href="bestenliste.html?spieler=' + encodeURIComponent(person.anzeige) + '">Laufbahn ansehen</a>'
                + '<button type="button" class="ot-knopf" data-zr-knopf="fordern">⚔️ Duell starten</button></div>';
        }
        function zeichneFolgeZahl(e) {
            const el = teil('folgezahl');
            if (!el) return;
            const text = e ? 'Rang ' + e.rang + ' · ' + B.punkteText(Math.round(e.p * 2) / 2) + ' aus ' + Math.round(e.g) + ' · ' + Math.round(e.p / e.g * 100) + ' %'
                : 'Zu diesem Zeitpunkt nicht in der Wertung';
            if (el.textContent !== text) el.textContent = text;
        }
        function verfolge(id) {
            z.folge = z.folge === id || !nachId.has(id) ? null : id;
            zeichneFolge(); adresseSchreiben(); anstossen();
            const wahlFeld = teil('finde'); if (wahlFeld) wahlFeld.value = z.folge || '';
        }

        /* ══ Die Karte ════════════════════════════════════════════════════ */
        /* Jeder Punkt ist eine Person: nach rechts mehr Partien, nach oben bessere Quote.
           Beide Achsen stehen fest, damit man beim Abspielen die Punkte wandern sieht und
           nicht die Skala. Die Partien-Achse ist gestaucht (Wurzel), weil die meisten
           zwischen 10 und 60 Partien liegen und sich sonst links draengen. */
        const doppelt = new Map();
        alle.forEach(r => { const i = r.person.name.indexOf(','), nn = i < 0 ? r.person.anzeige : r.person.name.slice(0, i).trim(); doppelt.set(nn, (doppelt.get(nn) || 0) + 1); });
        const kartenName = r => { const nn = nachname(r); return doppelt.get(nn) > 1 ? r.person.anzeige.charAt(0) + '. ' + nn : nn; };
        const NS = 'http://www.w3.org/2000/svg';
        let K = null;   // Masse und Elemente der Karte

        function baueKarte() {
            sprung = true; gezeigteSaison = 0; bremse = 0;
            const wer = z.liste.filter(r => r.g[n] >= z.ab), W = Math.max(280, (wurzel.clientWidth || 1000) - (eng() ? 22 : 36)), H = eng() ? 430 : 560;
            // Quotenbereich ueber alle Saisonenden, auf Zehner gerundet
            let lo = 40, hi = 60, gMax = z.ab * 2;
            wer.forEach(r => { gMax = Math.max(gMax, r.g[n]); for (let k = 1; k <= n; k++) if (r.g[k] >= z.ab) { const q = r.p[k] / r.g[k] * 100; lo = Math.min(lo, q); hi = Math.max(hi, q); } });
            lo = Math.max(0, Math.floor((lo - 1) / 10) * 10); hi = Math.min(100, Math.ceil((hi + 1) / 10) * 10);
            const l = eng() ? 34 : 46, r = eng() ? 14 : 26, o = 22, u = 42, w0 = Math.sqrt(z.ab) - 0.35, w1 = Math.sqrt(gMax * 1.03);
            K = { W, H, wer, punkte: new Map(), X: g => l + (Math.sqrt(g) - w0) / (w1 - w0) * (W - l - r), Y: q => o + (hi - q) / (hi - lo) * (H - o - u) };
            let s = '';
            for (let q = lo; q <= hi; q += 10) s += '<line class="' + (q === 50 ? 'zr-halb-linie' : 'zr-gitter') + '" x1="' + l + '" x2="' + (W - r) + '" y1="' + K.Y(q) + '" y2="' + K.Y(q) + '"/><text x="' + (l - 7) + '" y="' + (K.Y(q) + 4) + '" text-anchor="end">' + q + (eng() ? '' : ' %') + '</text>';
            [5, 10, 20, 40, 60, 80, 100, 125, 150, 200, 250].filter(g => g >= z.ab && g <= gMax * 1.03 && !(eng() && [60, 80, 125].includes(g))).forEach(g => { s += '<line class="zr-gitter" x1="' + K.X(g) + '" x2="' + K.X(g) + '" y1="' + o + '" y2="' + (H - u) + '"/><text x="' + K.X(g) + '" y="' + (H - u + 18) + '" text-anchor="middle">' + g + '</text>'; });
            s += '<text class="zr-achse" x="' + (W - r) + '" y="' + (H - 5) + '" text-anchor="end">Partien →</text><text class="zr-achse" x="' + l + '" y="12">↑ Erfolgsquote</text>'
                + '<text class="zr-ecktext a" x="' + (l + 12) + '" y="' + (o + 24) + '">Selten, aber stark</text><text class="zr-ecktext a" x="' + (W - r - 12) + '" y="' + (o + 24) + '" text-anchor="end">Oft und stark</text><text class="zr-ecktext b" x="' + (W - r - 12) + '" y="' + (H - u - 14) + '" text-anchor="end">Oft dabei</text>';
            const namen = wer.slice().sort((a, b) => a.person.name.localeCompare(b.person.name, 'de'));
            teil('karte').innerHTML = '<div class="zr-filter">' + wahl('Mannschaft', 'team', teams, z.team) + wahl('Wettbewerb', 'liga', ligen, z.liga)
                + '<label class="zr-wahl"><span>Zeige</span><select data-zr-ab>' + AB.map(a => '<option value="' + a + '"' + (a === z.ab ? ' selected' : '') + '>ab ' + a + ' Partien</option>').join('') + '</select></label>'
                + '<label class="zr-wahl"><span>Finde</span><select data-zr="finde"><option value="">Name wählen …</option>' + namen.map(x => '<option value="' + esc(x.id) + '"' + (x.id === z.folge ? ' selected' : '') + '>' + esc(x.person.name) + '</option>').join('') + '</select></label></div>'
                + '<div class="zr-buehne zr-karte-buehne glass-card"><div class="zr-jahr" aria-hidden="true"><b></b></div>'
                + '<svg class="zr-kartenbild" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Karte: ' + wer.length + ' Personen nach gespielten Partien und Erfolgsquote. Mit dem Feld Finde lässt sich eine Person auswählen.">' + s + '<path class="zr-spur" d=""/><g class="zr-spurpunkte"></g><g class="zr-orte"></g></svg>'
                + '<div class="zr-schild" hidden></div><p class="zr-leer" hidden></p></div>'
                + '<p class="zr-kartenlegende"><span><i class="a"></i>50 % und mehr</span><span><i class="b"></i>unter 50 %</span><span><i class="hohl"></i>spielt in dieser Saison nicht</span></p>'
                + pultHtml(false) + UNTEN;
            K.svg = teil('karte').querySelector('.zr-kartenbild'); K.orte = K.svg.querySelector('.zr-orte'); K.spur = K.svg.querySelector('.zr-spur'); K.spurpunkte = K.svg.querySelector('.zr-spurpunkte'); K.schild = teil('karte').querySelector('.zr-schild');
            // Zeichenreihenfolge und Vorrang der Namen: wer am meisten gespielt hat
            wer.sort((a, b) => b.g[n] - a.g[n]).forEach(x => {
                const g = document.createElementNS(NS, 'g');
                g.setAttribute('class', 'zr-ort'); g.dataset.id = x.id;
                g.innerHTML = '<circle r="' + (eng() ? 6 : 7) + '"/><text dy="4">' + esc(kartenName(x)) + '</text>';
                g.style.opacity = 0;
                K.orte.appendChild(g);
                K.punkte.set(x.id, { r: x, g, text: g.lastChild, seite: 1, breite: kartenName(x).length * (eng() ? 6 : 7) + 4 });
            });
            // Naechster Punkt statt genauem Treffen - auch mit dem Finger
            const nah = ev => {
                const f = K.svg.getBoundingClientRect(), m = K.W / (f.width || K.W), x = (ev.clientX - f.left) * m, y = (ev.clientY - f.top) * m;
                let best = null, d = ev.pointerType === 'mouse' ? 22 : 30;
                K.punkte.forEach(p => { if (!p.da) return; const e = Math.hypot(p.x - x, p.y - y); if (e < d) { d = e; best = p; } });
                return best;
            };
            K.svg.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') zeigeSchild(nah(ev)); });
            K.svg.addEventListener('pointerleave', () => zeigeSchild(null));
            K.svg.addEventListener('click', ev => { const p = nah(ev); if (p) verfolge(p.r.id); });
            zeichneFolge();
            zeichneKarte(0);
            pult();
        }
        const ortText = p => Math.round(p.gg) + ' Partien · ' + Math.round(p.q) + ' % · ' + B.punkteText(Math.round(p.pp * 2) / 2) + ' Punkte';
        function zeigeSchild(p) {
            K.unter = p;
            K.svg.style.cursor = p ? 'pointer' : '';
            K.schild.hidden = !p;
            if (!p) return;
            K.schild.innerHTML = '<div><b>' + esc(p.r.person.anzeige) + '</b></div><small>' + ortText(p) + '</small>';
            const b = K.schild.offsetWidth || 180, rand = K.svg.offsetLeft || 0;
            K.schild.style.left = Math.max(4, Math.min(K.W - b, rand + p.x + (p.x > K.W * 0.6 ? -b - 14 : 14))) + 'px';
            K.schild.style.top = Math.max(4, p.y - 10) + 'px';
        }
        /** Ein Bild der Karte. dt = 0: sofort hinstellen. */
        function zeichneKarte(dt) {
            const k = Math.min(n, Math.max(1, Math.ceil(z.t - 1e-6))), weich = dt && !sprung ? 1 - Math.exp(-dt * 0.011) : 1;
            let ruht = true, anzahl = 0, ueber = 0, fleissig = null, bester = null;
            K.punkte.forEach(p => {
                p.gg = bei(p.r.g, z.t); p.pp = bei(p.r.p, z.t); p.da = p.gg >= z.ab - 1e-9;
                if (!p.da) { if (p.an) { p.g.style.opacity = 0; p.an = false; p.g.setAttribute('class', 'zr-ort'); } return; }
                p.q = p.pp / p.gg * 100;
                const x = K.X(p.gg), y = K.Y(p.q);
                if (!p.an) { p.x = x; p.y = y; p.an = true; p.g.style.opacity = 1; }
                p.x += (x - p.x) * weich; p.y += (y - p.y) * weich;
                if (Math.abs(x - p.x) + Math.abs(y - p.y) < 0.4) { p.x = x; p.y = y; } else ruht = false;
                p.spielt = p.r.g[k] > p.r.g[k - 1];
                p.g.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ')');
                p.g.setAttribute('class', 'zr-ort ' + (p.q >= 50 ? 'a' : 'b') + (p.spielt ? '' : ' hohl') + (p.r.id === z.folge ? ' verfolgt' : ''));
                anzahl++; if (p.q >= 50) ueber++;
                if (!fleissig || p.gg > fleissig.gg) fleissig = p;
                if (!bester || p.q > bester.q) bester = p;
            });
            sprung = false;
            namenSetzen();
            zeichneSpur();
            const leer = teil('karte').querySelector('.zr-leer');
            leer.hidden = anzahl > 0;
            if (!anzahl) leer.textContent = 'Bis dahin hatte in dieser Auswahl noch niemand ' + z.ab + ' Partien.';
            if (k !== gezeigteSaison) {
                gezeigteSaison = k;
                teil('karte').querySelector('.zr-jahr b').textContent = etikett(k);
            }
            if (!z.spielt || k !== K.info) {   // beim Abspielen einmal je Saison genuegt
                K.info = k;
                teil('chronik').innerHTML = '<h3>Saison ' + etikett(k) + (k === n && laeuft ? ' <small>läuft noch</small>' : '') + '</h3>' + (anzahl ? '<ul>'
                    + '<li><span>📍</span><p><b>' + anzahl + '</b> auf der Karte, davon <b>' + ueber + '</b> mit 50 % oder mehr.</p></li>'
                    + '<li><span>♟️</span><p>Meiste Partien: ' + nameKnopf(fleissig.r) + ' mit <b>' + Math.round(fleissig.gg) + '</b>.</p></li>'
                    + '<li><span>🎯</span><p>Beste Quote: ' + nameKnopf(bester.r) + ' mit <b>' + Math.round(bester.q) + ' %</b> aus ' + Math.round(bester.gg) + ' Partien.</p></li></ul>' : '<p class="zr-still">Noch niemand mit ' + z.ab + ' Partien.</p>');
            }
            if (K.unter) zeigeSchild(K.unter.da ? K.unter : null);
            const el = teil('folgezahl'), v = z.folge && K.punkte.get(z.folge);
            if (el) { const t = v && v.da ? ortText(v) : 'Noch nicht auf der Karte (ab ' + z.ab + ' Partien)'; if (el.textContent !== t) el.textContent = t; }
            return ruht;
        }
        /** Namen nur, wo Platz ist: Vorrang hat die verfolgte Person, dann wer am meisten spielte. */
        function namenSetzen() {
            const da = [...K.punkte.values()].filter(p => p.da), belegt = da.map(p => [p.x - 7, p.y - 7, p.x + 7, p.y + 7]);
            const v = da.find(p => p.r.id === z.folge), reihe = v ? [v].concat(da.filter(p => p !== v)) : da;
            reihe.forEach(p => {
                const kasten = s => s > 0 ? [p.x + 9, p.y - 8, p.x + 11 + p.breite, p.y + 8] : [p.x - 11 - p.breite, p.y - 8, p.x - 9, p.y + 8];
                const frei = b => b[0] > 2 && b[2] < K.W - 2 && !belegt.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
                let s = [p.seite, -p.seite].find(x => frei(kasten(x)));
                if (!s && p === v) s = p.x > K.W * 0.7 ? -1 : 1;   // die verfolgte Person immer
                p.text.style.opacity = s ? 1 : 0;
                if (!s) return;
                belegt.push(kasten(s));
                const x = s * (p === v ? 18 : 11);
                if (x !== p.xText) { p.xText = x; p.seite = s; p.text.setAttribute('x', x); p.text.setAttribute('text-anchor', s > 0 ? 'start' : 'end'); }
            });
        }
        /** Weg der verfolgten Person von ihrem ersten Punkt bis jetzt. */
        function zeichneSpur() {
            const p = z.folge && K.punkte.get(z.folge);
            if (!p || !p.da) { K.spur.setAttribute('d', ''); K.spurpunkte.innerHTML = ''; return; }
            const weg = [];
            for (let k = 1; k < z.t - 1e-6; k++) if (p.r.g[k] >= z.ab && (k === 1 || p.r.g[k] > p.r.g[k - 1])) weg.push([K.X(p.r.g[k]), K.Y(p.r.p[k] / p.r.g[k] * 100), k]);
            K.spur.setAttribute('d', weg.concat([[p.x, p.y]]).map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(''));
            const marke = weg.map(q => q[2]).join();
            if (K.spurpunkte.dataset.fuer !== z.folge + marke) { K.spurpunkte.dataset.fuer = z.folge + marke; K.spurpunkte.innerHTML = weg.map(q => '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="3"><title>' + etikett(q[2]) + '</title></circle>').join(''); }
        }

        /* ══ Das Duell ════════════════════════════════════════════════════ */
        let D = null, tipps = null, aktuell = [], KARTE = null;
        function baueDuell() {
            const a = nachId.get(z.a), b = nachId.get(z.b);
            D = duellDaten(a, b, n);
            if (!tipps) { aktuell = kopfAnKopf(alle, n, 4); tipps = aktuell.concat(spannendeDuelle(alle, n, 4)); }
            const ecke = (feld, e) => '<div class="zr-ecke ' + feld + '">' + B.avatarHTML(e.r.person, 84)
                + '<h3>' + esc(e.r.person.anzeige) + '</h3>' + '<button type="button" class="zr-waehlen" data-zr-waehlen="' + feld + '" aria-haspopup="dialog" aria-label="' + esc(e.r.person.anzeige + ' austauschen') + '">Wechseln <span aria-hidden="true">▾</span></button>'
                + '<a data-zr-laufbahn="' + esc(e.r.id) + '" href="bestenliste.html?spieler=' + encodeURIComponent(e.r.person.anzeige) + '">Laufbahn ansehen →</a></div>';
            const saison = e => e.beste ? { w: e.beste.q, t: Math.round(e.beste.q * 100) + ' %', k: 'in ' + etikett(e.beste.k) } : { w: 0, t: '–', k: 'ab ' + B.SAISON_MINDESTPARTIEN + ' Partien' };
            const A = D.a, C = D.b, sa = saison(A), sb = saison(C);
            const werte = [
                ['Punkte', A.bil.punkte, C.bil.punkte, B.punkteText(A.bil.punkte), B.punkteText(C.bil.punkte)],
                ['Erfolgsquote', A.bil.quote, C.bil.quote, A.bil.quote.toFixed(1).replace('.', ',') + ' %', C.bil.quote.toFixed(1).replace('.', ',') + ' %'],
                ['Siege', A.bil.siege, C.bil.siege, A.bil.siege, C.bil.siege],
                ['Siege in Folge', A.ser.siege, C.ser.siege, A.ser.siege, C.ser.siege],
                ['Ungeschlagen in Folge', A.ser.ungeschlagen, C.ser.ungeschlagen, A.ser.ungeschlagen, C.ser.ungeschlagen],
                ['Stärkste Saison', sa.w, sb.w, sa.t + '<small>' + sa.k + '</small>', sb.t + '<small>' + sb.k + '</small>'],
                ['Partien', A.bil.partien, C.bil.partien, A.bil.partien, C.bil.partien, true],
                ['Saisons', A.bil.jahre.size, C.bil.jahre.size, A.bil.jahre.size, C.bil.jahre.size, true]
            ];
            const sieg = (x, y) => Math.abs(x - y) < 1e-9 ? 0 : x > y ? 1 : -1;
            const pa = werte.filter(w => !w[5] && sieg(w[1], w[2]) > 0).length, pb = werte.filter(w => !w[5] && sieg(w[1], w[2]) < 0).length;
            const d = A.bil.punkte - C.bil.punkte, vorn = d > 0 ? A : C;
            const urteil = (d === 0 ? 'Beide stehen bei <b>' + B.punkteText(A.bil.punkte) + '</b> Punkten.'
                : '<b>' + esc(vorn.r.person.anzeige) + '</b> liegt mit <b>' + B.punkteText(Math.abs(d)) + ' ' + (Math.abs(d) <= 1 ? 'Punkt' : 'Punkten') + '</b> vorne.')
                + ' ' + (D.wechsel ? 'Die Führung wechselte <b>' + (D.wechsel === 1 ? 'einmal' : D.wechsel + '-mal') + '</b>, zuletzt in der Saison ' + etikett(D.zuletzt) + '.' : 'Die Führung hat nie gewechselt.')
                + (D.gemeinsam ? ' In ' + (D.gemeinsam === 1 ? 'einer Meisterschaft' : D.gemeinsam + ' Meisterschaften') + ' spielten sie zusammen in einer Mannschaft.' : '');
            const tipp = (q, i) => '<button type="button" class="ot-pille' + ((q.a.id === z.a && q.b.id === z.b) || (q.a.id === z.b && q.b.id === z.a) ? ' aktiv' : '') + '" data-zr-tipp="' + i + '" title="' + (q.wechsel === undefined ? 'Abstand: ' + B.punkteText(q.abstand) + ' Punkte' : zahlwort(q.wechsel, 'Führungswechsel', 'Führungswechsel')) + '">'
                + esc(nachname(q.a)) + ' – ' + esc(nachname(q.b)) + ' <small>' + (q.wechsel === undefined ? (q.abstand ? '±' + B.punkteText(q.abstand) : 'gleichauf') : q.wechsel + '×') + '</small></button>';
            // Fuer die zuletzt gewaehlte Person: die spannendsten Gegner, je kraeftiger desto besser
            const wer = z.zuletzt === 'b' ? b : a, da = z.zuletzt === 'b' ? z.a : z.b;
            const fuer = gegnerFuer(wer, alle, n).slice(0, 4);
            teil('duell').innerHTML = '<div class="zr-tipps"><span>🎯 Spannend für ' + esc(nachname(wer)) + '</span><div>' + fuer.map(e => '<button type="button" class="zr-gegner-pille' + (e.r.id === da ? ' aktiv' : '') + '" style="--s:' + e.stark.toFixed(2) + '" data-zr-gegen="' + esc(e.r.id) + '" title="' + esc(e.gruende.join(' · ')) + '"><span>' + esc(nachname(e.r)) + '</span> <small>' + esc(e.gruende[0]) + '</small></button>').join('') + '</div>' + (aktuell.length ? '<span>🔥 Aktuell Kopf an Kopf</span><div>' + aktuell.map(tipp).join('') + '</div>' : '')
                + '<span>⚔️ Ewige Rivalen</span><div>' + tipps.slice(aktuell.length).map((q, i) => tipp(q, i + aktuell.length)).join('')
                + '<button type="button" class="ot-pille" data-zr-knopf="zufall">🎲 Zufall</button></div></div>'
                + '<div class="zr-ring glass-card">' + ecke('a', A)
                + '<div class="zr-mitte"><div class="zr-stand" title="Gewonnene Kennzahlen"><b class="a">' + pa + '</b><i>:</i><b class="b">' + pb + '</b></div><small>Kennzahlen</small>'
                + '<button type="button" class="zr-tausch" data-zr-knopf="tausch" title="Seiten tauschen" aria-label="Seiten tauschen">⇄</button></div>' + ecke('b', C) + '</div>'
                + '<p class="zr-urteil">' + urteil + '</p>'
                + '<div class="zr-teilen"><button type="button" class="ot-knopf ot-knopf-gold" data-zr-knopf="bild">' + BILD_SYMBOL + 'Als Bild teilen</button><button type="button" class="ot-knopf" data-zr-knopf="teilen">' + LINK_SYMBOL + 'Link kopieren</button></div>'
                + '<div class="zr-kurve glass-card"><div class="zr-kurve-kopf"><h3>Punkte im Verlauf</h3><div class="zr-schalter" role="group" aria-label="Verlauf nach">'
                + '<button type="button" data-zr-nach="saison" class="' + (z.nach === 'saison' ? 'aktiv' : '') + '" aria-pressed="' + (z.nach === 'saison') + '">nach Saisons</button>'
                + '<button type="button" data-zr-nach="partien" class="' + (z.nach === 'partien' ? 'aktiv' : '') + '" aria-pressed="' + (z.nach === 'partien') + '">nach Partien</button></div></div>'
                + '<p class="zr-still">' + (z.nach === 'partien' ? 'Gleich viele Partien, wer hatte mehr Punkte? So lassen sich auch unterschiedlich lange Laufbahnen fair vergleichen.' : 'Die gefärbte Fläche zeigt, wer gerade vorne lag.') + '</p>'
                + '<div class="zr-kurve-feld" data-zr="kurve"></div></div>'
                + '<div class="zr-vergleich glass-card">' + werte.map(w => {
                    const g = Math.max(w[1], w[2]) || 1, s = w[5] ? 0 : sieg(w[1], w[2]);
                    return '<div class="zr-zeile' + (w[5] ? ' neutral' : '') + '"><span class="zr-l' + (s > 0 ? ' sieg' : '') + '">' + w[3] + '</span><div class="zr-stab-l"><i style="--w:' + (w[1] / g * 100).toFixed(1) + '%"></i></div>'
                        + '<em>' + w[0] + '</em><div class="zr-stab-r"><i style="--w:' + (w[2] / g * 100).toFixed(1) + '%"></i></div><span class="zr-r' + (s < 0 ? ' sieg' : '') + '">' + w[4] + '</span></div>';
                }).join('') + '</div>';
            KARTE = { werte: werte.filter(w => !w[5]), sieg, pa, pb, urteil: teil('duell').querySelector('.zr-urteil').textContent };
            zeichneKurve(true);
        }
        const nachname = r => { const i = r.person.name.indexOf(','); return i < 0 ? r.person.anzeige : r.person.name.slice(0, i).trim(); };

        /** Stuetzstellen der Kurve: x, Punkte a, Punkte b (null = keine Partie mehr). */
        function stuetzen() {
            const raus = [];
            if (z.nach === 'partien') {
                const l = Math.max(D.a.folge.length, D.b.folge.length);
                for (let i = 0; i < l; i++) raus.push({ x: i, a: i < D.a.folge.length ? D.a.folge[i] : null, b: i < D.b.folge.length ? D.b.folge[i] : null, titel: 'nach ' + zahlwort(i, 'Partie', 'Partien') });
            } else for (let k = D.von; k <= D.bis; k++) raus.push({ x: k, a: D.a.r.p[k], b: D.b.r.p[k], titel: k === D.von ? 'Start' : 'Ende ' + etikett(k) });
            return raus;
        }
        function zeichneKurve(neu) {
            const feld = teil('kurve');
            if (!feld) return;
            const P = stuetzen(), W = Math.max(280, feld.clientWidth || 900), H = W < 560 ? 250 : 340, l = 36, r = 14, o = 14, u = 28;
            const x0 = P[0].x, x1 = Math.max(x0 + 1, P[P.length - 1].x), hoch = Math.max(1, ...P.map(q => Math.max(q.a || 0, q.b || 0)));
            const roh = hoch / 5, zehner = Math.pow(10, Math.floor(Math.log10(roh))), schritt = Math.max(1, [1, 2, 5, 10].map(f => f * zehner).find(f => f >= roh));
            const oben = Math.ceil(hoch / schritt) * schritt;
            const X = x => l + (x - x0) / (x1 - x0) * (W - l - r), Y = y => o + (1 - y / oben) * (H - o - u);
            let s = '';
            for (let y = 0; y <= oben + 1e-9; y += schritt) s += '<line class="zr-gitter" x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(y) + '" y2="' + Y(y) + '"/><text x="' + (l - 7) + '" y="' + (Y(y) + 4) + '" text-anchor="end">' + y + '</text>';
            const anz = W < 560 ? 4 : 8, grob = (x1 - x0) / anz;
            const sx = z.nach === 'partien' ? ([1, 2, 5, 10, 20, 25, 50, 100].find(f => f >= grob) || 200) : Math.max(1, Math.ceil(grob));
            for (let x = z.nach === 'partien' ? 0 : x0 + 1; x <= x1; x += sx) s += '<text x="' + X(x) + '" y="' + (H - 8) + '" text-anchor="middle">' + (z.nach === 'partien' ? x : etikett(x)) + '</text>';
            // Flaeche zwischen den Kurven in der Farbe dessen, der vorne liegt (an Schnittpunkten geteilt)
            for (let i = 1; i < P.length; i++) {
                const p = P[i - 1], q = P[i];
                if (q.a === null || q.b === null) break;
                const d1 = p.a - p.b, d2 = q.a - q.b;
                const stueck = (xa, a1, b1, xb, a2, b2, d) => { if (d) s += '<path class="zr-flaeche ' + (d > 0 ? 'a' : 'b') + '" d="M' + X(xa) + ',' + Y(a1) + 'L' + X(xb) + ',' + Y(a2) + 'L' + X(xb) + ',' + Y(b2) + 'L' + X(xa) + ',' + Y(b1) + 'Z"/>'; };
                if (d1 * d2 < 0) { const f = d1 / (d1 - d2), xm = p.x + (q.x - p.x) * f, ym = p.a + (q.a - p.a) * f; stueck(p.x, p.a, p.b, xm, ym, ym, d1); stueck(xm, ym, ym, q.x, q.a, q.b, d2); }
                else stueck(p.x, p.a, p.b, q.x, q.a, q.b, d1 || d2);
            }
            const linie = k => P.filter(q => q[k] !== null).map((q, i) => (i ? 'L' : 'M') + X(q.x).toFixed(1) + ',' + Y(q[k]).toFixed(1)).join('');
            s += '<path class="zr-linie b" pathLength="1" d="' + linie('b') + '"/><path class="zr-linie a" pathLength="1" d="' + linie('a') + '"/>'
                + '<g class="zr-zeiger" style="display:none"><line y1="' + o + '" y2="' + (H - u) + '"/><circle class="a" r="5"/><circle class="b" r="5"/></g>';
            feld.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" tabindex="0" role="img" class="' + (neu ? 'neu' : '') + '" aria-label="' + esc('Punkteverlauf: ' + D.a.r.person.anzeige + ' und ' + D.b.r.person.anzeige + '. Pfeiltasten links und rechts zeigen die einzelnen Stände.') + '">' + s + '</svg><div class="zr-schild" role="status" hidden></div>';
            const svg = feld.firstChild, zeiger = svg.querySelector('.zr-zeiger'), schild = feld.lastChild;
            let wo = P.length - 1;
            const zeig = i => {
                wo = Math.max(0, Math.min(P.length - 1, i));
                const q = P[wo], px = X(q.x);
                zeiger.style.display = '';
                const li = zeiger.firstChild; li.setAttribute('x1', px); li.setAttribute('x2', px);
                ['a', 'b'].forEach(k => { const c = zeiger.querySelector('.' + k); c.style.display = q[k] === null ? 'none' : ''; if (q[k] !== null) { c.setAttribute('cx', px); c.setAttribute('cy', Y(q[k])); } });
                const z1 = (k, e) => '<div class="' + k + '"><span>' + esc(nachname(e.r)) + '</span><b>' + (q[k] === null ? '–' : B.punkteText(q[k])) + '</b></div>';
                schild.innerHTML = '<small>' + q.titel + '</small>' + z1('a', D.a) + z1('b', D.b);
                schild.hidden = false;
                const b = schild.offsetWidth || 150;
                schild.style.left = Math.max(0, Math.min(W - b, px > W / 2 ? px - b - 14 : px + 14)) + 'px';
            };
            const weg = () => { zeiger.style.display = 'none'; schild.hidden = true; };
            const maus = ev => {
                const f = svg.getBoundingClientRect(), x = x0 + ((ev.clientX - f.left) / (f.width || W) * W - l) / (W - l - r) * (x1 - x0);
                zeig(Math.round(x - x0));
            };
            svg.addEventListener('pointermove', maus); svg.addEventListener('pointerdown', maus);
            svg.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') weg(); });
            svg.addEventListener('blur', weg);
            svg.addEventListener('keydown', ev => {
                const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
                if (d) { ev.preventDefault(); zeig(schild.hidden ? wo : wo + d); }
            });
        }

        /* ── Gegner waehlen: je spannender, desto kraeftiger leuchtet die Zeile ── */
        function waehleSpieler(feld, herkunft) {
            const bleibt = nachId.get(feld === 'a' ? z.b : z.a), jetzt = feld === 'a' ? z.a : z.b;
            const liste = gegnerFuer(bleibt, alle, n);
            // Vorschlaege "Vorname Nachname", in der Liste von A bis Z "Nachname, Vorname" - danach ist sie sortiert
            const zeile = (e, name) => '<button type="button" class="zr-kandidat' + (e.r.id === jetzt ? ' aktiv' : '') + '" style="--s:' + e.stark.toFixed(2) + '" data-id="' + esc(e.r.id) + '">'
                + B.avatarHTML(e.r.person, 40).replace('/w_800,c_limit,', '/w_160,c_limit,') + '<span><b>' + esc(name) + '</b><small>' + esc(e.gruende.slice(0, 2).join(' · ')) + '</small></span>'
                + '<em>' + B.punkteText(e.r.p[n]) + '<small>aus ' + e.r.g[n] + '</small></em></button>';
            const f = document.createElement('div');
            f.className = 'modal zr-wahlfenster';
            f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', 'Gegner für ' + bleibt.person.anzeige + ' wählen');
            f.innerHTML = '<div class="modal-overlay"></div><div class="modal-content glass-card zeitreise"><button type="button" class="close-btn" aria-label="Schliessen">&times;</button>'
                + '<div class="zr-wahl-kopf">' + B.avatarHTML(bleibt.person, 52) + '<div><small>Wer tritt an gegen</small><h2>' + esc(bleibt.person.anzeige) + '?</h2></div></div>'
                + '<input type="search" placeholder="Name suchen …" aria-label="Name suchen" autocomplete="off">'
                + '<p class="zr-legende"><i></i> Je kräftiger der Hintergrund, desto spannender das Duell.</p>'
                + '<div class="zr-kandidaten"><h3 data-kopf="top">Spannende Gegner</h3><div data-teil="top">' + liste.slice(0, 8).map(e => zeile(e, e.r.person.anzeige)).join('') + '</div>'
                + '<h3 data-kopf="alle">Alle von A bis Z</h3><div data-teil="alle">' + liste.slice().sort((x, y) => x.r.person.name.localeCompare(y.r.person.name, 'de')).map(e => zeile(e, e.r.person.name)).join('') + '</div>'
                + '<p class="zr-still" data-nichts hidden>Niemand mit diesem Namen.</p></div></div>';
            document.body.appendChild(f);
            document.body.style.overflow = 'hidden';
            const suche = f.querySelector('input'), alleZ = [...f.querySelectorAll('[data-teil="alle"] .zr-kandidat')];
            const zu = () => {
                f.remove(); document.body.style.overflow = '';
                const k = wurzel.querySelector('[data-zr-waehlen="' + feld + '"]') || herkunft;
                if (k) k.focus({ preventScroll: true });
            };
            suche.addEventListener('input', () => {
                const worte = B.schluessel(suche.value).split(' ').filter(Boolean);
                let treffer = 0;
                alleZ.forEach(k => { const da = worte.every(w => k.dataset.id.includes(w)); k.hidden = !da; if (da) treffer++; });
                f.querySelectorAll('[data-kopf="top"],[data-teil="top"]').forEach(e => { e.hidden = !!worte.length; });
                f.querySelector('[data-kopf="alle"]').hidden = !!worte.length;
                f.querySelector('[data-nichts]').hidden = treffer > 0;
            });
            f.addEventListener('click', ev => {
                if (ev.target.closest('.close-btn') || ev.target.classList.contains('modal-overlay')) { zu(); return; }
                const k = ev.target.closest('.zr-kandidat');
                if (!k) return;
                z[feld] = k.dataset.id; z.zuletzt = feld;
                baueDuell(); adresseSchreiben(); zu();
            });
            f.addEventListener('keydown', ev => {
                if (ev.key === 'Escape') { ev.stopPropagation(); zu(); return; }
                const sichtbar = [...f.querySelectorAll('.zr-kandidat')].filter(k => !k.closest('[hidden]'));
                if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
                    ev.preventDefault();
                    const i = sichtbar.indexOf(document.activeElement) + (ev.key === 'ArrowDown' ? 1 : -1);
                    if (i < 0) suche.focus(); else if (sichtbar[i]) sichtbar[i].focus();
                } else if (ev.key === 'Enter' && ev.target === suche && sichtbar[0]) { ev.preventDefault(); sichtbar[0].click(); }
                else if (ev.key === 'Tab') {
                    const alles = [f.querySelector('.close-btn'), suche, ...sichtbar], erstes = alles[0], letztes = alles[alles.length - 1];
                    if (ev.shiftKey && document.activeElement === erstes) { ev.preventDefault(); letztes.focus(); }
                    else if (!ev.shiftKey && document.activeElement === letztes) { ev.preventDefault(); erstes.focus(); }
                }
            });
            // Auf dem Handy nicht ins Suchfeld springen - die Tastatur verdeckte sonst die Vorschlaege.
            (window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? f.querySelector('.close-btn') : suche).focus();
        }

        /* ── Das Duell als Bild (Zeichenwerkzeug aus shared.js) ─────────────── */
        async function zeichneDuellBild(ohneFoto) {
            const W = window.bildwerkzeug, K = W.tafel(), hell = !!document.body.classList.contains('light-theme');
            const FA = hell ? '#a87b0c' : '#d4af37', FB = hell ? '#0369a1' : '#38bdf8', br = 1080, rd = 64, mitte = br / 2;
            await W.schriftenBereit();
            const url = e => !ohneFoto && e.r.person.profil ? (e.r.person.profil.avatar || '').trim() : '';
            const [ba, bb] = await Promise.all([D.a, D.b].map(e => url(e) ? W.foto(url(e)) : null));
            const mess = document.createElement('canvas').getContext('2d');
            mess.font = '400 32px Outfit, sans-serif';
            const text = W.zeilen(mess, KARTE.urteil, br - rd * 2 - 40);
            const hoehe = 560 + text.length * 46 + 460 + KARTE.werte.length * 58 + 105;
            const canvas = document.createElement('canvas');
            canvas.width = br; canvas.height = hoehe;
            const c = canvas.getContext('2d'), alpha = (f, a) => f + Math.round(a * 255).toString(16).padStart(2, '0');
            const g = c.createLinearGradient(0, 0, 0, hoehe);
            g.addColorStop(0, K.grund); g.addColorStop(1, K.grundTief);
            c.fillStyle = g; c.fillRect(0, 0, br, hoehe);
            [[0, FA], [br, FB]].forEach(([x, f]) => {   // Ecken leuchten wie auf der Seite
                const s = c.createRadialGradient(x, 300, 0, x, 300, 560);
                s.addColorStop(0, alpha(f, 0.3)); s.addColorStop(1, alpha(f, 0));
                c.fillStyle = s; c.fillRect(0, 0, br, 860);
            });
            const st = c.createLinearGradient(0, 0, br, 0);
            st.addColorStop(0, FA); st.addColorStop(1, FB);
            c.fillStyle = st; c.fillRect(0, 0, br, 8);
            const schreib = (t, x, y, schrift, farbeT, wo) => { c.font = schrift; c.fillStyle = farbeT; c.textAlign = wo || 'center'; c.fillText(t, x, y); };
            const passend = (t, max, gr, fam) => { do { c.font = '700 ' + gr + 'px ' + fam; if (c.measureText(t).width <= max) break; gr -= 2; } while (gr > 26); return c.font; };
            schreib('VEREINS-ZEITREISE · DUELL', mitte, 84, '700 26px Outfit, sans-serif', K.textLeise);
            const SERIF = '"Playfair Display", serif', gr = 230;
            [[D.a, ba, rd + 170, FA], [D.b, bb, br - rd - 170, FB]].forEach(([e, bild, x, f]) => {
                const y = 240;
                c.save(); c.beginPath(); c.arc(x, y, gr / 2, 0, Math.PI * 2); c.clip();
                if (bild) { const s = Math.min(bild.naturalWidth, bild.naturalHeight); c.drawImage(bild, (bild.naturalWidth - s) / 2, (bild.naturalHeight - s) / 2, s, s, x - gr / 2, y - gr / 2, gr, gr); }
                else {
                    c.fillStyle = alpha(f, 0.18); c.fillRect(x - gr / 2, y - gr / 2, gr, gr);
                    schreib(e.r.person.anzeige.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), x, y + 28, '700 82px Outfit, sans-serif', f);
                }
                c.restore();
                c.beginPath(); c.arc(x, y, gr / 2, 0, Math.PI * 2); c.strokeStyle = f; c.lineWidth = 7; c.stroke();
                const teile = e.r.person.name.split(','), vor = (teile[1] || '').trim(), nachn = (teile[0] || '').trim();
                schreib(vor || nachn, x, 418, passend(vor || nachn, 400, 46, SERIF), K.text);
                if (vor) schreib(nachn, x, 474, passend(nachn, 400, 46, SERIF), K.text);
            });
            c.font = '700 120px ' + SERIF;
            schreib(':', mitte, 270, '700 100px ' + SERIF, K.textLeise);
            schreib(String(KARTE.pa), mitte - 28, 276, '700 128px ' + SERIF, FA, 'right');
            schreib(String(KARTE.pb), mitte + 28, 276, '700 128px ' + SERIF, FB, 'left');
            schreib('KENNZAHLEN', mitte, 324, '600 22px Outfit, sans-serif', K.textLeise);
            let y = 552;
            text.forEach(t => { schreib(t, mitte, y, '400 32px Outfit, sans-serif', K.text); y += 46; });

            // Verlauf
            const P = stuetzen(), l = rd + 46, r = br - rd, o = y + 8, u = o + 330, x0 = P[0].x, x1 = Math.max(x0 + 1, P[P.length - 1].x);
            const hoch = Math.max(1, ...P.map(q => Math.max(q.a || 0, q.b || 0))) * 1.06, X = x => l + (x - x0) / (x1 - x0) * (r - l), Y = v => u - v / hoch * (u - o);
            const sy = [1, 2, 5, 10, 20, 25, 50].find(s => hoch / s <= 5) || 100;
            for (let v = 0; v <= hoch; v += sy) { c.strokeStyle = K.linie; c.lineWidth = 1.5; c.beginPath(); c.moveTo(l, Y(v)); c.lineTo(r, Y(v)); c.stroke(); schreib(String(v), l - 14, Y(v) + 8, '400 22px Outfit, sans-serif', K.textLeise, 'right'); }
            const flaeche = (f, pkt) => { c.fillStyle = alpha(f, 0.2); c.beginPath(); pkt.forEach(([px, py], i) => i ? c.lineTo(X(px), Y(py)) : c.moveTo(X(px), Y(py))); c.closePath(); c.fill(); };
            for (let i = 1; i < P.length; i++) {
                const p = P[i - 1], q = P[i];
                if (q.a === null || q.b === null) break;
                const d1 = p.a - p.b, d2 = q.a - q.b;
                if (d1 * d2 < 0) {
                    const t = d1 / (d1 - d2), xm = p.x + (q.x - p.x) * t, ym = p.a + (q.a - p.a) * t;
                    flaeche(d1 > 0 ? FA : FB, [[p.x, p.a], [xm, ym], [p.x, p.b]]); flaeche(d2 > 0 ? FA : FB, [[xm, ym], [q.x, q.a], [q.x, q.b]]);
                } else if (d1 || d2) flaeche((d1 || d2) > 0 ? FA : FB, [[p.x, p.a], [q.x, q.a], [q.x, q.b], [p.x, p.b]]);
            }
            [['b', FB], ['a', FA]].forEach(([k, f]) => {
                const pkt = P.filter(q => q[k] !== null);
                c.strokeStyle = f; c.lineWidth = 6; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
                pkt.forEach((q, i) => i ? c.lineTo(X(q.x), Y(q[k])) : c.moveTo(X(q.x), Y(q[k]))); c.stroke();
            });
            const links = z.nach === 'partien' ? '1. Partie' : etikett(Math.max(1, x0 + 1)), rechts = z.nach === 'partien' ? x1 + '. Partie' : etikett(x1);
            schreib(links, l, u + 36, '400 24px Outfit, sans-serif', K.textLeise, 'left'); schreib(rechts, r, u + 36, '400 24px Outfit, sans-serif', K.textLeise, 'right');

            // Kennzahlen
            y = u + 96;
            KARTE.werte.forEach(w => {
                const s = KARTE.sieg(w[1], w[2]), m = Math.max(w[1], w[2]) || 1, nur = t => String(t).replace(/<small>.*<\/small>/, ''), lang = 165;
                schreib(nur(w[3]), rd, y + 10, '700 32px Outfit, sans-serif', s > 0 ? FA : K.textLeise, 'left');
                schreib(nur(w[4]), br - rd, y + 10, '700 32px Outfit, sans-serif', s < 0 ? FB : K.textLeise, 'right');
                schreib(w[0], mitte, y + 9, '400 27px Outfit, sans-serif', K.text);
                [[mitte - 180, -1, w[1], FA], [mitte + 180, 1, w[2], FB]].forEach(([x, dir, v, f]) => {
                    [[1, alpha(f, 0.16)], [v / m, f]].forEach(([anteil, farbeB]) => { const b = Math.max(10, lang * anteil); W.rundeck(c, dir < 0 ? x - b : x, y - 7, b, 14, 7); c.fillStyle = farbeB; c.fill(); });
                });
                y += 58;
            });

            // Fuss
            y = hoehe - 92;
            c.strokeStyle = K.linie; c.lineWidth = 2; c.beginPath(); c.moveTo(rd, y); c.lineTo(br - rd, y); c.stroke();
            const info = window.globalInfoData || {};
            schreib('♞ ' + (info.clubName || 'Schach Rheinfelden'), rd, y + 52, '700 30px Outfit, sans-serif', K.textLeise, 'left');
            schreib(location.host || 'schach-rheinfelden.com', br - rd, y + 52, '400 24px Outfit, sans-serif', K.textLeise, 'right');
            [ba, bb].forEach(b => { if (b && b._objektUrl) URL.revokeObjectURL(b._objektUrl); });
            return canvas;
        }
        async function duellAlsBild(knopf) {
            if (!window.bildwerkzeug || knopf.disabled) return;
            const W = window.bildwerkzeug, na = D.a.r.person.anzeige, nb = D.b.r.person.anzeige;
            knopf.disabled = true;
            try {
                let blob;
                try { blob = await W.blob(await zeichneDuellBild(false)); }
                catch (e) { console.warn('Duell-Bild ohne Fotos:', e); blob = await W.blob(await zeichneDuellBild(true)); }
                await window.bildWeitergeben(blob, window.bildDateiname(na + ' gegen ' + nb, 'Duell'), na + ' gegen ' + nb + ' – Vereins-Zeitreise');
            } catch (e) { console.error('Duell-Bild fehlgeschlagen', e); alert('Das Bild konnte nicht erstellt werden.'); }
            finally { knopf.disabled = false; }
        }

        /* ══ Bedienung ════════════════════════════════════════════════════ */
        function ansicht(welche) {
            z.ansicht = welche;
            z.spielt = false;
            wurzel.querySelectorAll('[data-zr-ansicht]').forEach(k => { const an = k.dataset.zrAnsicht === welche; k.classList.toggle('aktiv', an); k.setAttribute('aria-selected', String(an)); });
            // Nur die offene Ansicht steht im Dokument - Pult und Verfolgen-Feld gibt es so nur einmal.
            ['rennen', 'karte', 'duell'].forEach(k => { teil(k).hidden = k !== welche; if (k !== welche) teil(k).innerHTML = ''; });
            if (welche === 'duell') baueDuell(); else baueZeit();
            adresseSchreiben();
        }
        async function teilen(knopf) {
            const u = adresse().href, vorher = knopf.innerHTML;
            let gut = false;
            try { await navigator.clipboard.writeText(u); gut = true; } catch (e) { /* unten */ }
            if (!gut) { window.prompt('Link kopieren:', u); return; }
            knopf.textContent = '✓ Link kopiert';
            setTimeout(() => { knopf.innerHTML = vorher; }, 1800);
        }
        wurzel.addEventListener('click', ev => {
            // Laufbahn: Fenster gleich hier oeffnen, damit Stand und Bildlauf bleiben.
            // Mit Strg/Shift/mittlerer Taste gilt der Link (Bestenliste in neuem Tab).
            const lauf = ev.target.closest('[data-zr-laufbahn]');
            if (lauf) {
                if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return;
                ev.preventDefault();
                if (z.spielt) spielen(false);
                B.laufbahnOeffnen(lauf.dataset.zrLaufbahn);
                return;
            }
            const k = ev.target.closest('button');
            if (!k || !wurzel.contains(k)) return;
            const d = k.dataset;
            if (d.zrAnsicht) { if (d.zrAnsicht !== z.ansicht) ansicht(d.zrAnsicht); }
            else if (d.zrWert) { z.wert = d.zrWert; z.spielt = false; baueRennen(); adresseSchreiben(); }
            else if (d.zrRegent) { const q = regent[Number(d.zrRegent)]; springe(q.von); }
            else if (d.zrPerson) verfolge(d.zrPerson);
            else if (d.zrNach) { z.nach = d.zrNach; baueDuell(); adresseSchreiben(); }
            else if (d.zrWaehlen) waehleSpieler(d.zrWaehlen, k);
            else if (d.zrGegen) { z[z.zuletzt === 'b' ? 'a' : 'b'] = d.zrGegen; baueDuell(); adresseSchreiben(); }
            else if (d.zrKnopf === 'bild') duellAlsBild(k);
            else if (d.zrTipp) { const q = tipps[Number(d.zrTipp)]; z.a = q.a.id; z.b = q.b.id; z.zuletzt = 'a'; baueDuell(); adresseSchreiben(); }
            else if (d.zrKnopf === 'play') spielen(!z.spielt);
            else if (d.zrKnopf === 'tempo') { z.tempo = { 1: 2, 2: 4, 4: 0.5, 0.5: 1 }[z.tempo]; pult(); }
            else if (d.zrKnopf === 'loslassen') verfolge(z.folge);
            else if (d.zrKnopf === 'fordern') { z.a = z.folge; z.zuletzt = 'a'; if (z.a === z.b) z.b = nachPunkten.find(e => e.r.id !== z.a).r.id; ansicht('duell'); }
            else if (d.zrKnopf === 'tausch') { [z.a, z.b] = [z.b, z.a]; z.zuletzt = z.zuletzt === 'b' ? 'a' : 'b'; baueDuell(); adresseSchreiben(); }
            else if (d.zrKnopf === 'zufall') {
                const topf = alle.filter(r => r.g[n] >= 20), i = Math.floor(Math.random() * topf.length);
                let j = Math.floor(Math.random() * (topf.length - 1)); if (j >= i) j++;
                z.a = topf[i].id; z.b = topf[j].id; baueDuell(); adresseSchreiben();
            }
            else if (d.zrKnopf === 'teilen') teilen(k);
        });
        wurzel.addEventListener('input', ev => {
            if (ev.target !== teil('regler')) return;
            z.spielt = false; z.t = Number(ev.target.value); pult(); anstossen();
        });
        wurzel.addEventListener('change', ev => {
            const e = ev.target;
            if (e === teil('regler')) springe(Math.round(Number(e.value)));   // loslassen: auf das Saisonende einrasten
            else if (e.dataset.zrAb !== undefined) { z.ab = Number(e.value); const lief = z.spielt; z.spielt = false; baueZeit(); adresseSchreiben(); if (lief) spielen(true); }
            else if (e === teil('finde')) { if (e.value) { if (e.value !== z.folge) verfolge(e.value); } else if (z.folge) verfolge(z.folge); }
            else if (e.dataset.zrFenster !== undefined || e.dataset.zrMin !== undefined) {
                if (e.dataset.zrFenster !== undefined) z.fenster = Number(e.value); else z.mind = Number(e.value);
                if (z.mind === minStandard(z.fenster)) z.mind = 0;   // Vorgabe: passt sich dem Zeitraum an
                const lief = z.spielt; z.spielt = false; baueRennen(); adresseSchreiben(); if (lief) spielen(true);
            }
            else if (e.dataset.zrTop !== undefined) { z.top = Number(e.value); const lief = z.spielt; z.spielt = false; baueRennen(); adresseSchreiben(); if (lief) spielen(true); }
            else if (e.dataset.zrWahl) {
                z[e.dataset.zrWahl === 'team' ? 'team' : 'liga'] = e.value;
                z.liste = reihen(daten.spieler, jahre, z.team, z.liga); z.spielt = false;
                baueZeit(); adresseSchreiben();
            }
        });
        wurzel.addEventListener('keydown', ev => {
            if (ev.target !== teil('regler')) return;
            const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[ev.key];
            if (d) { ev.preventDefault(); springe(Math.round(z.t) + d); }
        });
        let breiteAlt = 0, warte = null;
        window.addEventListener('resize', () => {
            if (!wurzel.isConnected || wurzel.clientWidth === breiteAlt) return;
            breiteAlt = wurzel.clientWidth;
            clearTimeout(warte);
            warte = setTimeout(() => { if (z.ansicht === 'duell') zeichneKurve(false); else { const lief = z.spielt; baueZeit(); if (lief) spielen(true); } }, 160);
        });
        breiteAlt = wurzel.clientWidth;

        /* Verlaesst man die Seite doch (Spielerprofil, Bestenliste) und kommt mit "Zurueck"
           wieder, steht der Stand in der Adresse - der Bildlauf aber nicht. */
        const BILDLAUF = 'zeitreise-bildlauf';
        window.addEventListener('pagehide', () => { try { sessionStorage.setItem(BILDLAUF, JSON.stringify({ y: window.scrollY, wo: location.search })); } catch (e) { /* privat */ } });
        const bildlaufZurueck = () => {
            try {
                if ((performance.getEntriesByType('navigation')[0] || {}).type !== 'back_forward') return;
                const g = JSON.parse(sessionStorage.getItem(BILDLAUF) || 'null');
                if (g && g.wo === location.search) requestAnimationFrame(() => window.scrollTo(0, g.y));
            } catch (e) { /* dann eben oben */ }
        };

        z.liste = reihen(daten.spieler, jahre, z.team, z.liga);
        ansicht(z.ansicht);
        bildlaufZurueck();
        return { gegner: id => gegnerFuer(nachId.get(id), alle, n), duellBild: zeichneDuellBild, karte: () => K, z, n, jahre, alle, springe, spielen, stand: () => standAn(z.liste, z.t, z.wert, z.fenster, z.mind), regent: () => regent, duell: () => D, tipps: () => tipps, ereignisse: k => ereignisse(z.liste, k, z.wert, z.fenster, z.mind) };
    }

    async function start() {
        const ziele = Array.from(document.querySelectorAll('.zeitreise')).filter(e => !e.dataset.zrGestartet);
        if (!ziele.length) return;
        ziele.forEach(e => { e.dataset.zrGestartet = '1'; e.innerHTML = '<div class="glass-card zr-laden">Lade die Vereinsgeschichte …</div>'; });
        try {
            B = window.BestenlisteDaten;
            if (!B) throw new Error('js/bestenliste.js fehlt oder ist veraltet');
            const daten = await B.laden();
            if (!daten.zeilen.length) throw new Error('keine Daten');
            ziele.forEach(e => { e._zeitreise = Zeitreise(e, daten); });
        } catch (e) {
            console.error('Zeitreise:', e);
            ziele.forEach(z => { z.innerHTML = '<div class="glass-card zr-laden">Die Zeitreise kann gerade nicht geladen werden. Bitte versuche es später nochmal.</div>'; });
        }
    }
    window.Zeitreise = { start };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
