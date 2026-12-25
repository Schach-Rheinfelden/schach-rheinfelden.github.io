/* ===========================================================================
   Liga-Center - Tabelle, Runden und Spieler unserer Ligen
   ===========================================================================

   Seite: liga-center.html, Platzhalter <div id="liga-center"></div>.
   Daten: ssb_spiele / bsv_spiele (Begegnungen), ssb_ / bsv_brett_details
   (einzelne Bretter), events.csv (Datum und Ort kommender Runden),
   info.csv (ligacenter.eigeneTeams, liga.SGM ...).

   ══ DIE ADRESSE IST DER ZUSTAND ══
   Alles, was man auf der Seite einstellt, steht in der Adresszeile. Damit
   uebersteht die Ansicht ein Neuladen und laesst sich verschicken:

     ?turnier=SGM&saison=2025/26&liga=2. Regionalliga - Zone D
     &ansicht=runden&runde=4&spiel=<Heimteam>     eine Begegnung, aufgeklappt
     &ansicht=spieler&sort=quote&nur=1            unsere Spieler nach Quote
     &spieler=<Name>&spielerteam=<Mannschaft>     Spielerfenster offen
     &stand=3&team=<Mannschaft>&bild=kreuz        Tabelle nach Runde 3

   Turnier, Saison und Liga stehen immer drin: Sonst zeigte ein alter Link
   in der naechsten Saison ploetzlich etwas anderes. Ungueltige Angaben
   werden still verworfen. ?turnier=SGM allein (Knoepfe in tournaments.csv)
   fuehrt zur neusten Saison und dort zu unserer Mannschaft.

   Startseite: <div class="lc-start"></div> zeigt unsere laufenden Mannschaften
   in Kurzform (startTafel); dafuer werden die Bretter nicht geladen.
   =========================================================================== */
(function () {
    'use strict';

    const EIGENE_VORGABE = ['Rheinfelden', 'Rhy', 'Rhf'];
    const SPIELER_ZUERST = 12;
    const UEBER_SIEG = 100, UEBER_REMIS = 200;   // ab so viel Elo mehr beim Gegner gibt es eine Markierung
    const TAKT = 1100;                 // Millisekunden je Runde beim Abspielen

    let SPIELE = [], TERMINE = [], EIGENE = EIGENE_VORGABE, LIGANAME = {};
    let L = null;                      // die gewaehlte Liga, fertig gerechnet
    let wurzel = null, uhr = null, schreibt = null, kopiert = null, herkunft = null;

    const z = { turnier: '', saison: '', liga: '', ansicht: 'tabelle', stand: 0, runde: 0, team: '', nur: false, offen: new Set(), spiel: '', spieler: null, sort: 'punkte', suche: '', alle: false, bild: 'verlauf' };
    const ANSICHTEN = { tabelle: 'Tabelle', runden: 'Runden', spieler: 'Spieler' };
    const SORTEN = { punkte: 'Punkte', quote: 'Quote', partien: 'Partien', elo: 'Elo' };

    /* ─── Kleinkram ───────────────────────────────────────────────────── */
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const roh = s => String(s == null ? '' : s).replace(/[="]/g, '').trim();
    const zahl = s => { const n = parseFloat(roh(s).replace(',', '.')); return isNaN(n) ? 0 : n; };
    /** 3.5 -> 3½, 0.5 -> ½, -1 -> −1 */
    const pkt = p => { const a = Math.abs(p), g = Math.floor(a); return (p < 0 ? '−' : '') + (a - g >= 0.5 ? (g || '') + '½' : g); };
    const ruhig = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const eigen = t => String(t || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).some(w => w && EIGENE.includes(w));
    const einmalig = l => [...new Set(l)];
    const FARBE = { w: 'Weiss', s: 'Schwarz' }, WORT = { S: 'Sieg', U: 'Unentschieden', N: 'Niederlage' };
    const farbe = f => '<i class="lc-farbe ' + f + '" title="' + FARBE[f] + '"></i>';
    const note = p => p === 1 ? 'S' : p ? 'U' : 'N';
    const LINK = '<svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7"></path></svg>';
    /** Knopf mit Aktion; dieselbe Kennung findet nach dem Neuzeichnen den Fokus wieder. */
    const knopf = (akt, inhalt, klasse, mehr) => '<button type="button" data-lc="' + esc(akt) + '" class="' + (klasse || '') + '"' + (mehr || '') + '>' + inhalt + '</button>';
    const gedrueckt = an => ' aria-pressed="' + !!an + '"';

    /* ─── Laden ───────────────────────────────────────────────────────── */
    async function holeCSV(pfad) {
        const r = await window.fetchCSVSource(pfad);
        if (!r || !r.ok) throw new Error(pfad);
        const zeilen = parseCSVShared(await window.fetchTextWithEncoding(r));
        const kopf = (zeilen[0] || []).map(h => String(h || '').trim().replace(/^"|"$/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/\s+/g, '_'));
        return zeilen.slice(1).map(x => { const o = {}; kopf.forEach((h, i) => { o[h] = String(x[i] == null ? '' : x[i]).trim(); }); return o; });
    }

    /** "2 - 0", "1 - 1", "6 - 4" (kampflos) -> Punkte fuer Weiss und Schwarz. */
    function ergebnis(text) {
        const t = roh(text).replace(/\s/g, '').split('-');
        if (t.length !== 2) return null;
        const f = { '6': 1, '4': 0 }, n = { '2': 1, '1': 0.5, '0': 0 };
        if (t[0] in f && t[1] in f) return { w: f[t[0]], s: f[t[1]], kampflos: true };
        if (t[0] in n && t[1] in n) return { w: n[t[0]], s: n[t[1]], kampflos: false };
        return null;
    }
    /** Dieselbe Paarung, egal wer Weiss oder Heimrecht hatte. */
    const paarung = (r, a, b) => [r.turnier, r.saison, r.liga, r.runde].concat([a, b].sort()).join('|');

    async function laden(kurz) {
        const still = p => kurz && /brett/.test(p) ? null : holeCSV('data/' + p + '.csv').catch(() => null);
        const [s1, s2, b1, b2, ev, info] = await Promise.all(['ssb_spiele', 'bsv_spiele', 'ssb_brett_details', 'bsv_brett_details', 'events', 'info'].map(still));
        if (!s1 && !s2) throw new Error('keine Ligadaten');
        (info || []).forEach(r => {
            const k = String(r.key || '').trim().toLowerCase(), v = String(r.value || '').trim(), m = k.match(/^liga\.(.+)$/);
            if (!v) return;
            if (k === 'ligacenter.eigeneteams') EIGENE = v.split(/[;,]/).map(x => x.trim()).filter(Boolean);
            if (m) LIGANAME[m[1].toUpperCase()] = v;
        });
        EIGENE = EIGENE.map(x => x.toLowerCase());
        TERMINE = ev || [];

        const bretter = new Map();
        [].concat(b1 || [], b2 || []).forEach(r => {
            if (!r.team_weiss || !r.team_schwarz) return;
            const k = paarung(r, r.team_weiss, r.team_schwarz);
            if (!bretter.has(k)) bretter.set(k, []);
            bretter.get(k).push(r);
        });
        SPIELE = [].concat(s1 || [], s2 || []).filter(r => r.heimteam && r.gastteam && parseInt(r.runde, 10) > 0).map(r => ({
            turnier: r.turnier || 'SSB', saison: r.saison || 'Aktuell', liga: r.liga || 'Standard', runde: parseInt(r.runde, 10),
            heim: r.heimteam, gast: r.gastteam, frei: r.heimteam === 'Freilos' || r.gastteam === 'Freilos',
            gespielt: ![r.mp_heim, r.mp_gast].some(x => ['', '-'].includes(roh(x))),
            mpH: zahl(r.mp_heim), mpG: zahl(r.mp_gast), epH: zahl(r.ep_heim), epG: zahl(r.ep_gast),
            bretter: (bretter.get(paarung(r, r.heimteam, r.gastteam)) || []).map(b => {
                const e = ergebnis(b.ergebnis), heimWeiss = b.team_weiss === r.heimteam;
                const w = { name: b.weiss, elo: parseInt(b.elo_weiss, 10) || 0, farbe: 'w', p: e ? e.w : null };
                const s = { name: b.schwarz, elo: parseInt(b.elo_schwarz, 10) || 0, farbe: 's', p: e ? e.s : null };
                return { nr: parseInt(b.brett, 10) || 0, heim: heimWeiss ? w : s, gast: heimWeiss ? s : w, kampflos: !!(e && e.kampflos) };
            }).sort((a, b) => a.nr - b.nr)
        }));
        if (!SPIELE.length) throw new Error('keine Begegnungen');
    }

    /* ─── Rechnen ─────────────────────────────────────────────────────── */
    const turniere = () => einmalig(SPIELE.map(s => s.turnier)).sort();
    const saisonsVon = t => einmalig(SPIELE.filter(s => s.turnier === t).map(s => s.saison)).sort((a, b) => b.localeCompare(a, 'de'));
    const ligenVon = (t, sa) => einmalig(SPIELE.filter(s => s.turnier === t && s.saison === sa).map(s => s.liga)).sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
    const cache = new Map();

    /** Alles zu einer Liga: Lauf jeder Mannschaft, Tabelle nach jeder Runde, Spieler. */
    function liga(t, sa, li) {
        const kenn = [t, sa, li].join('|');
        if (cache.has(kenn)) return cache.get(kenn);
        const alle = SPIELE.filter(s => s.turnier === t && s.saison === sa && s.liga === li);
        // Der SSB fuehrt vereinzelt Geisterpaarungen (SMM 2023: DSSP 2 – DSSP 3 nochmals in Runde 4):
        // ungespielt, obwohl beide in der Runde schon eine andere Begegnung hatten.
        const belegt = new Set(); alle.forEach(s => { if (s.gespielt) belegt.add(s.runde + '|' + s.heim).add(s.runde + '|' + s.gast); });
        const spiele = alle.filter(s => !s.frei && (s.gespielt || !(belegt.has(s.runde + '|' + s.heim) || belegt.has(s.runde + '|' + s.gast))));
        const l = { turnier: t, saison: sa, liga: li, spiele, runden: Math.max(...alle.map(s => s.runde)), gespielt: Math.max(0, ...spiele.filter(s => s.gespielt).map(s => s.runde)), lauf: new Map(), neu: saisonsVon(t)[0] === sa };
        spiele.forEach(s => [[s.heim, s.gast, s.mpH, s.epH, s.epG, true], [s.gast, s.heim, s.mpG, s.epG, s.epH, false]].forEach(([team, gegner, mp, ep, epG, heim]) => {
            if (!l.lauf.has(team)) l.lauf.set(team, []);
            l.lauf.get(team)[s.runde] = { s, gegner, mp, ep, epG, heim, res: !s.gespielt ? '' : ep > epG ? 'S' : ep < epG ? 'N' : 'U' };
        }));
        l.teams = [...l.lauf.keys()];
        l.eigene = l.teams.filter(eigen).sort((a, b) => a.localeCompare(b, 'de'));
        // Reihenfolge: Mannschaftspunkte, Einzelpunkte, weniger Spiele, Name
        l.tabelle = [];
        for (let r = 0; r <= l.gespielt; r++) {
            l.tabelle[r] = l.teams.map(team => {
                const e = { team, sp: 0, mp: 0, ep: 0 };
                l.lauf.get(team).forEach((x, i) => { if (i <= r && x.s.gespielt) { e.sp++; e.mp += x.mp; e.ep += x.ep; } });
                return e;
            }).sort((a, b) => b.mp - a.mp || b.ep - a.ep || a.sp - b.sp || a.team.localeCompare(b.team, 'de'));
            // Gleich viele Mannschafts- UND Einzelpunkte: gleicher Rang (1, 2, 2, 4). "platz" ist die Zeile
            // in der Tabelle und immer eindeutig - fuer Verlaufslinien und Kreuztabelle.
            l.tabelle[r].forEach((e, i, st) => { const v = st[i - 1]; e.platz = i + 1; e.rang = v && v.mp === e.mp && v.ep === e.ep ? v.rang : i + 1; });
        }
        const sp = new Map();
        spiele.forEach(s => s.bretter.forEach(b => [[b.heim, b.gast, s.heim, s.gast], [b.gast, b.heim, s.gast, s.heim]].forEach(([ich, er, team, gegnerteam]) => {
            if (!ich.name || ich.p === null) return;
            const k = team + '|' + ich.name;
            if (!sp.has(k)) sp.set(k, { name: ich.name, team, elo: 0, punkte: 0, partien: 0, spiele: [] });
            const e = sp.get(k);
            e.partien++; e.punkte += ich.p;
            e.spiele.push({ runde: s.runde, s, brett: b.nr, farbe: ich.farbe, p: ich.p, kampflos: b.kampflos, gegner: er.name, gegnerteam, elo: er.elo, ich: ich.elo });
        })));
        l.spieler = [...sp.values()];
        l.spieler.forEach(e => {
            e.quote = e.punkte / e.partien * 100;
            e.spiele.sort((a, b) => a.runde - b.runde);
            e.spiele.forEach(s => { if (s.ich) e.elo = s.ich; });   // die juengste Wertung
        });
        cache.set(kenn, l);
        return l;
    }
    /** Datum und Ort einer kommenden Runde aus events.csv (Kategorie "SGM, Rhy 1", Titel "SGM R4 (...)"). */
    function termin(l, team, runde) {
        if (!l.neu || !eigen(team)) return null;
        const nummer = t => (t.match(/(\d+)\s*$/) || [])[1], jahr = parseInt(l.saison, 10);
        // Nur Termine DIESER Saison: "SMM R6" gibt es jedes Jahr. "2027" = Kalenderjahr, "2026/27" = August bis Juli.
        const inSaison = e => { const d = String(e.date || '').split('.').map(Number); return d.length === 3 && (/\//.test(l.saison) ? d[2] - (d[1] < 8 ? 1 : 0) : d[2]) === jahr; };
        return TERMINE.find(e => {
            if (!inSaison(e)) return false;
            const k = String(e.category || '').split(',').map(x => x.trim());
            return k[0] === l.turnier && new RegExp('\\bR' + runde + '\\b').test(e.title || '') && k.slice(1).some(x => eigen(x) && nummer(x) === nummer(team));
        }) || null;
    }
    const VERGLEICH = {
        punkte: (a, b) => b.punkte - a.punkte || b.quote - a.quote,
        quote: (a, b) => b.quote - a.quote || b.partien - a.partien,
        partien: (a, b) => b.partien - a.partien || b.punkte - a.punkte,
        elo: (a, b) => b.elo - a.elo
    };
    const sortiert = (l, nach) => l.spieler.slice().sort((a, b) => VERGLEICH[nach](a, b) || a.name.localeCompare(b.name, 'de'));

    /** Unsere Mannschaften in der jeweils neusten Saison jedes Wettbewerbs. */
    function kacheln() {
        const raus = [];
        turniere().forEach(t => { const sa = saisonsVon(t)[0]; ligenVon(t, sa).forEach(li => { const l = liga(t, sa, li); l.eigene.forEach(team => raus.push({ l, team })); }); });
        return raus;
    }

    /* ─── Auswahl und Adresse ─────────────────────────────────────────── */
    const standard = () => ({ team: L.eigene[0] || L.teams[0], runde: L.gespielt || 1 });
    function waehleLiga(t, sa, li) {
        if (!turniere().includes(t)) {   // unsere juengste Liga, laufende zuerst
            const jahr = l => l.saison.slice(0, 4), fertig = l => l.gespielt === l.runden;
            const k = kacheln().sort((a, b) => (b.l.gespielt > 0) - (a.l.gespielt > 0) || jahr(b.l).localeCompare(jahr(a.l)) || fertig(a.l) - fertig(b.l))[0];
            if (k) { waehleLiga(k.l.turnier, k.l.saison, k.l.liga); return; }
            t = turniere()[0];
        }
        const saisons = saisonsVon(t); if (!saisons.includes(sa)) sa = saisons[0];
        const ligen = ligenVon(t, sa); if (!ligen.includes(li)) li = ligen.find(x => liga(t, sa, x).eigene.length) || ligen[0];
        z.turnier = t; z.saison = sa; z.liga = li; L = liga(t, sa, li);
        const d = standard();
        z.team = d.team; z.runde = d.runde; z.stand = 0; z.spiel = ''; z.offen = new Set(); z.spieler = null; z.suche = ''; z.alle = false;
    }
    function adresse() {
        const u = new URL(location.pathname, location.href), d = standard(), s = (k, v) => u.searchParams.set(k, v);
        s('turnier', z.turnier); s('saison', z.saison); s('liga', z.liga);
        if (z.ansicht !== 'tabelle') s('ansicht', z.ansicht);
        if (z.team !== d.team) s('team', z.team);
        if (z.ansicht === 'tabelle') { if (z.stand) s('stand', z.stand); if (z.bild !== 'verlauf') s('bild', z.bild); }
        // Die Runde steht immer drin: "aktuelle Runde" waere naechste Woche eine andere
        if (z.ansicht === 'runden') { s('runde', z.runde || 'alle'); if (z.spiel) s('spiel', z.spiel); }
        if (z.ansicht === 'spieler') { if (z.sort !== 'punkte') s('sort', z.sort); if (z.suche) s('suche', z.suche); }
        if (z.nur && z.ansicht !== 'tabelle') s('nur', '1');
        if (z.spieler) { s('spieler', z.spieler.name); s('spielerteam', z.spieler.team); }
        return u.href;
    }
    function merken() { clearTimeout(schreibt); schreibt = setTimeout(() => { try { history.replaceState(null, '', adresse()); } catch (e) { /* gesperrt */ } }, 60); }
    function adresseLesen() {
        const p = new URLSearchParams(location.search), g = k => (p.get(k) || '').trim();
        waehleLiga(g('turnier'), g('saison'), g('liga'));
        if (ANSICHTEN[g('ansicht')]) z.ansicht = g('ansicht');
        if (L.teams.includes(g('team'))) z.team = g('team');
        const st = parseInt(g('stand'), 10); if (st >= 1 && st < L.gespielt) z.stand = st;
        if (g('bild') === 'kreuz') z.bild = 'kreuz';
        const r = parseInt(g('runde'), 10); if (g('runde') === 'alle') z.runde = 0; else if (r >= 1 && r <= L.runden) z.runde = r;
        if (z.runde && L.spiele.some(s => s.runde === z.runde && s.heim === g('spiel'))) { z.spiel = g('spiel'); z.offen.add(z.runde + '|' + z.spiel); }
        if (SORTEN[g('sort')]) z.sort = g('sort');
        z.suche = g('suche'); z.nur = g('nur') === '1';
        z.spieler = L.spieler.find(s => s.name === g('spieler') && (!g('spielerteam') || s.team === g('spielerteam'))) || null;
    }

    /* ─── Seite zeichnen ──────────────────────────────────────────────── */
    const teil = k => wurzel.querySelector('[data-teil="' + k + '"]');
    const form = (lauf, bis, wieviele) => lauf.map((x, r) => ({ x, r })).filter(e => e.x && e.x.res && e.r <= bis).slice(-wieviele)
        .map(({ x, r }) => '<i class="lc-form ' + x.res + '" title="' + esc('Runde ' + r + ': ' + WORT[x.res] + ' ' + pkt(x.ep) + ':' + pkt(x.epG) + ' gegen ' + x.gegner) + '">' + x.res + '</i>').join('');
    const datum = e => { const d = String(e.date || '').split('.'); return d.length === 3 ? parseInt(d[0], 10) + '.' + parseInt(d[1], 10) + '.' : e.date; };
    const teamKlasse = t => (t === z.team ? 'fokus' : '') + (eigen(t) ? ' eigen' : '');
    const nurText = () => 'Nur ' + (eigen(z.team) ? 'unsere Teams' : esc(z.team));
    const nurPasst = t => eigen(z.team) ? eigen(t) : t === z.team;

    /** Naechste Begegnung in Worten. Liegt der Termin schon zurueck, fehlt nur noch das Resultat in den Daten. */
    function naechste(l, team) {
        const r = l.lauf.get(team).findIndex(x => x && !x.s.gespielt), n = r > 0 ? l.lauf.get(team)[r] : null, t = n && termin(l, team, r);
        if (!n) return 'Saison beendet';
        const d = t ? String(t.date).split('.').map(Number) : null, vorbei = d && d.length === 3 && new Date(d[2], d[1] - 1, d[0] + 1) <= new Date();
        return 'Runde ' + r + (t ? (vorbei ? ' vom ' : ' am ') + datum(t) : '') + ' ' + (n.heim ? 'gegen ' : 'bei ') + n.gegner + (vorbei ? ': Resultat folgt' : '');
    }
    function kachel({ l, team }) {
        const e = l.tabelle[l.gespielt].find(x => x.team === team);
        const an = l === L && z.team === team;
        return knopf('mannschaft:' + [l.turnier, l.saison, l.liga, team].join('|'), '<span class="lc-k-oben"><b>' + esc(l.turnier) + '</b><small>' + esc(l.saison) + '</small></span><strong>' + esc(team) + '</strong><small class="lc-k-liga">' + esc(l.liga) + '</small>'
            + '<span class="lc-k-mitte">' + (l.gespielt ? '<em>' + e.rang + '.</em><small>von ' + l.teams.length + '</small><span>' + form(l.lauf.get(team), l.gespielt, 5) + '</span>' : '<small>noch nicht gestartet</small>') + '</span>'
            + '<small class="lc-k-unten">' + esc(naechste(l, team)) + '</small>', 'lc-kachel glass-card' + (an ? ' aktiv' : ''), gedrueckt(an));
    }
    function zeichne() {
        const a = document.activeElement, fokus = a && wurzel.contains(a) ? a.dataset.lc : null, y = window.scrollY;
        stopp();
        const pillen = (akt, werte, jetzt, hinweis) => werte.map(w => knopf(akt + ':' + w, esc(w), 'ot-pille' + (w === jetzt ? ' aktiv' : ''), gedrueckt(w === jetzt) + (hinweis && hinweis(w) ? ' title="' + esc(hinweis(w)) + '"' : ''))).join('');
        const reihe = (name, inhalt) => '<div class="lc-reihe"><span>' + name + '</span><div>' + inhalt + '</div></div>', ligen = ligenVon(z.turnier, z.saison);
        wurzel.innerHTML = '<h2 class="lc-zwischen">Unsere Mannschaften</h2><div class="lc-kacheln">' + kacheln().map(kachel).join('') + '</div>'
            + '<div class="lc-wahl">' + reihe('Wettbewerb', pillen('turnier', turniere(), z.turnier, t => LIGANAME[t])) + reihe('Saison', pillen('saison', saisonsVon(z.turnier), z.saison)) + (ligen.length > 1 ? reihe('Liga', pillen('liga', ligen, z.liga)) : '') + '</div>'
            + '<div class="lc-kopf"><div><h2>' + esc(z.turnier + ' ' + z.saison) + '</h2><p>' + esc(z.liga) + ' · ' + (!L.gespielt ? (L.neu ? 'noch keine Runde gespielt' : 'nicht ausgetragen') : L.gespielt === L.runden ? 'Schlussstand nach ' + L.runden + ' Runden' : (L.neu ? '' : 'abgebrochen ') + 'nach Runde ' + L.gespielt + ' von ' + L.runden) + '</p></div>'
            + knopf('link', LINK + '<span>Link kopieren</span>', 'ot-knopf', ' title="Link genau zu dieser Ansicht"') + '</div>'
            + '<div class="lc-reiter" role="tablist">' + Object.keys(ANSICHTEN).map(k => knopf('ansicht:' + k, ANSICHTEN[k], z.ansicht === k ? 'aktiv' : '', ' role="tab" aria-selected="' + (z.ansicht === k) + '"')).join('') + '</div>'
            + '<div class="lc-inhalt" data-teil="inhalt"></div>';
        ({ tabelle: zeichneTabelle, runden: zeichneRunden, spieler: zeichneSpieler })[z.ansicht]();
        document.title = z.turnier + ' ' + z.saison + ' · Liga-Center | Schach-Rheinfelden';
        // Am Handy ist die Kachelreihe wischbar: die gewaehlte Mannschaft in die Mitte
        const reihen = wurzel.querySelector('.lc-kacheln'), aktiv = reihen.querySelector('.aktiv');
        if (aktiv && reihen.scrollWidth > reihen.clientWidth) reihen.scrollLeft = aktiv.offsetLeft - reihen.offsetLeft - (reihen.clientWidth - aktiv.offsetWidth) / 2;
        const f = fokus && [...wurzel.querySelectorAll('[data-lc]')].find(e => e.dataset.lc === fokus);
        if (f) f.focus({ preventScroll: true });
        if (window.scrollY !== y) window.scrollTo({ top: y, behavior: 'instant' });
        merken();
    }

    /* ══ Tabelle ══════════════════════════════════════════════════════════ */
    function zeichneTabelle() {
        if (!L.gespielt) { teil('inhalt').innerHTML = '<div class="glass-card lc-leer">' + (L.neu ? 'Die Saison hat noch nicht begonnen. Das ist der Spielplan von ' + esc(z.team) + ':' : 'Diese Saison wurde nicht ausgetragen.') + '</div><div class="glass-card lc-karte lc-abstand" data-teil="weg"></div>'; zeichneWeg(); return; }
        const bildKnopf = (k, t) => knopf('bild:' + k, t, z.bild === k ? 'aktiv' : '', gedrueckt(z.bild === k)), r = z.stand || L.gespielt;
        teil('inhalt').innerHTML = '<div class="lc-regler">' + knopf('spielen', '▶', 'lc-play', ' aria-label="Saison abspielen" title="Saison abspielen"') + '<span>Stand nach Runde</span><div>'
            + Array.from({ length: L.gespielt }, (_, i) => knopf('stand:' + (i + 1), i + 1, 'lc-runde')).join('') + '</div></div>'
            + '<div class="lc-zwei"><div class="glass-card lc-karte"><table class="lc-tabelle"><thead><tr><th>Rang</th><th>Mannschaft</th><th class="lc-nurbreit">Form</th><th title="Spiele">Sp.</th><th title="Mannschaftspunkte">MP</th><th title="Einzelpunkte (Brettpunkte)">EP</th></tr></thead><tbody data-teil="zeilen"></tbody></table></div>'
            + '<div class="glass-card lc-karte"><div class="lc-karte-kopf"><h3>' + (z.bild === 'kreuz' ? 'Kreuztabelle' : 'Platz nach jeder Runde') + '</h3><div class="lc-schalter">' + bildKnopf('verlauf', 'Verlauf') + bildKnopf('kreuz', 'Kreuztabelle') + '</div></div><div data-teil="bild"></div></div></div>'
            + '<div class="glass-card lc-karte" data-teil="weg"></div>';
        zeichneWeg(); fuelleTabelle(r, false); zeichneBild(r);
    }
    /** Zeilen neu ordnen; mit Gleiten von der alten an die neue Stelle. */
    function fuelleTabelle(r, gleiten) {
        const tb = teil('zeilen'), vorher = new Map([...tb.children].map(tr => [tr.dataset.team, tr.getBoundingClientRect().top]));
        const st = L.tabelle[r], alt = new Map((r > 1 ? L.tabelle[r - 1] : []).map(e => [e.team, e.rang])), max = Math.max(1, ...st.map(e => e.ep));
        tb.innerHTML = st.map(e => {
            const d = alt.has(e.team) ? alt.get(e.team) - e.rang : 0, n = Math.abs(d);
            return '<tr data-team="' + esc(e.team) + '" class="' + teamKlasse(e.team) + '"><td><b' + (st.filter(x => x.rang === e.rang).length > 1 ? ' title="Geteilter Rang: gleich viele Mannschafts- und Einzelpunkte"' : '') + '>' + e.rang + '</b>' + (d ? '<i class="' + (d > 0 ? 'auf' : 'ab') + '" title="' + n + (n === 1 ? ' Platz ' : ' Plätze ') + (d > 0 ? 'gewonnen' : 'verloren') + '">' + (d > 0 ? '▲' : '▼') + n + '</i>' : '') + '</td>'
                + '<td>' + knopf('team:' + e.team, esc(e.team), 'lc-team', ' title="Hervorheben"') + '</td><td class="lc-nurbreit">' + form(L.lauf.get(e.team), r, 5) + '</td><td>' + e.sp + '</td><td><b>' + pkt(e.mp) + '</b></td><td><span class="lc-ep"><i style="width:' + (e.ep / max * 100).toFixed(1) + '%"></i><b>' + pkt(e.ep) + '</b></span></td></tr>';
        }).join('');
        wurzel.querySelectorAll('.lc-runde').forEach(k => { const an = k.dataset.lc === 'stand:' + r; k.classList.toggle('aktiv', an); k.setAttribute('aria-pressed', String(an)); });
        if (!gleiten || ruhig()) return;
        [...tb.children].forEach(tr => {
            const dy = vorher.has(tr.dataset.team) ? vorher.get(tr.dataset.team) - tr.getBoundingClientRect().top : 0;
            if (dy && tr.animate) tr.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.25,1)' });
        });
    }
    function setzeStand(r, gleiten) { z.stand = r >= L.gespielt ? 0 : r; fuelleTabelle(r, gleiten); zeichneBild(r); merken(); }
    function playKnopf(laeuft) { const k = wurzel.querySelector('[data-lc="spielen"]'); if (k) { k.textContent = laeuft ? '❚❚' : '▶'; k.classList.toggle('laeuft', laeuft); k.setAttribute('aria-label', laeuft ? 'Anhalten' : 'Saison abspielen'); } }
    function stopp() { clearTimeout(uhr); uhr = null; playKnopf(false); }
    function spielen() {
        if (uhr) { stopp(); return; }
        let r = z.stand;   // 0 = Schluss: dann von vorne
        const weiter = () => { r++; setzeStand(r, true); if (r < L.gespielt) uhr = setTimeout(weiter, TAKT); else stopp(); };
        playKnopf(true); uhr = setTimeout(weiter, 10);
    }
    function zeichneBild(r) {
        const el = teil('bild'), st = L.tabelle[r];
        if (z.bild === 'kreuz') {
            el.innerHTML = '<div class="lc-breit"><table class="lc-kreuz"><thead><tr><th></th><th></th>' + st.map(e => '<th title="' + esc(e.team) + '">' + e.platz + '</th>').join('') + '</tr></thead><tbody>' + st.map(a => '<tr class="' + teamKlasse(a.team) + '"><td>' + a.platz + '</td><th scope="row">' + esc(a.team) + '</th>' + st.map(b => {
                if (a === b) return '<td class="selbst"></td>';
                const lf = L.lauf.get(a.team), i = lf.findIndex(x => x && x.gegner === b.team), x = lf[i];
                if (!x) return '<td></td>';
                if (!x.res || i > r) return '<td class="offen" title="Runde ' + i + '">·</td>';
                return '<td>' + knopf('spiel:' + i + '|' + x.s.heim, pkt(x.ep), 'lc-zelle ' + x.res, ' title="' + esc('Runde ' + i + ': ' + a.team + ' – ' + b.team + ' ' + pkt(x.ep) + ':' + pkt(x.epG)) + '"') + '</td>';
            }).join('') + '</tr>').join('') + '</tbody></table></div><p class="lc-hinweis">Einzelpunkte der Mannschaft links gegen die Mannschaft oben. Antippen öffnet die Begegnung.</p>';
            return;
        }
        const n = L.teams.length, g = L.gespielt, W = Math.max(280, el.clientWidth || 520), zh = 36, H = n * zh + 30, eng = W < 460, lang = eng ? 14 : 23, rechts = eng ? 122 : 178, links = 13;
        const X = i => g === 1 ? links + 20 : links + (i - 1) / (g - 1) * (W - rechts - links), Y = rg => 4 + (rg - 0.5) * zh, rad = Math.max(7, Math.min(10, g > 1 ? (W - rechts - links) / (g - 1) / 2 - 1 : 10)).toFixed(1), zeile = (t, i) => L.tabelle[i].find(e => e.team === t), rang = (t, i) => zeile(t, i).platz;
        const kurz = t => t.length > lang ? t.slice(0, lang - 1) + '…' : t, nr = Array.from({ length: g }, (_, i) => i + 1);
        const pfad = t => nr.map(i => { const x = X(i), y = Y(rang(t, i)); if (i === 1) return 'M' + x + ',' + y; const m = (X(i - 1) + x) / 2; return 'C' + m + ',' + Y(rang(t, i - 1)) + ' ' + m + ',' + y + ' ' + x + ',' + y; }).join('');
        // Unsere und die hervorgehobene Linie zuletzt, damit sie oben liegen
        const teams = L.teams.slice().sort((a, b) => (a === z.team) - (b === z.team) || eigen(a) - eigen(b));
        el.innerHTML = '<svg class="lc-verlauf raenge" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Platzierung aller Mannschaften nach jeder Runde"><rect class="jetzt" x="' + (X(r) - 14) + '" y="2" width="28" height="' + (H - 2) + '" rx="14"/>'
            + nr.map(i => '<text x="' + X(i) + '" y="' + (H - 9) + '" text-anchor="middle">R' + i + '</text>').join('')
            + teams.map(t => '<g class="lc-linie ' + teamKlasse(t) + '" data-lc="team:' + esc(t) + '"><title>' + esc(t) + '</title><path class="greif" d="' + pfad(t) + '"/><path d="' + pfad(t) + '"/>' + nr.map(i => '<circle cx="' + X(i) + '" cy="' + Y(rang(t, i)) + '" r="' + rad + '"/><text class="z" x="' + X(i) + '" y="' + (Y(rang(t, i)) + 4) + '" text-anchor="middle">' + zeile(t, i).rang + '</text>').join('') + '<text x="' + (X(g) + 19) + '" y="' + (Y(rang(t, g)) + 4) + '">' + esc(kurz(t)) + '</text></g>').join('') + '</svg><p class="lc-hinweis">Die Zahl ist der Rang – punktgleiche Mannschaften haben dieselbe. Linie oder Name antippen, um eine Mannschaft hervorzuheben.</p>';
    }
    /** Alle Runden der hervorgehobenen Mannschaft auf einen Blick. */
    function zeichneWeg() {
        const lf = L.lauf.get(z.team);
        teil('weg').innerHTML = '<div class="lc-karte-kopf"><h3>' + esc(z.team) + '</h3><small>Runde für Runde – antippen öffnet die Begegnung</small></div><div class="lc-weg">' + Array.from({ length: L.runden }, (_, i) => {
            const r = i + 1, x = lf[r], t = x && !x.res && termin(L, z.team, r);
            if (!x) return '<div class="lc-halt frei"><small>Runde ' + r + '</small><em>–</em><span>spielfrei</span></div>';
            return knopf('spiel:' + r + '|' + x.s.heim, '<small>Runde ' + r + (t ? ' · ' + esc(datum(t)) : '') + '</small><em>' + (x.res ? pkt(x.ep) + ':' + pkt(x.epG) : L.neu ? 'offen' : '–') + '</em><span>' + (x.heim ? 'gegen ' : 'bei ') + esc(x.gegner) + '</span>', 'lc-halt ' + (x.res || 'offen'));
        }).join('') + '</div>';
    }

    /* ══ Runden ═══════════════════════════════════════════════════════════ */
    function zeichneRunden() {
        const nr = Array.from({ length: L.runden }, (_, i) => i + 1), wir = s => eigen(s.heim) || eigen(s.gast);
        const welche = nr.filter(r => !z.runde || r === z.runde).map(r => ({ r, l: L.spiele.filter(s => s.runde === r && (!z.nur || nurPasst(s.heim) || nurPasst(s.gast))).sort((a, b) => wir(b) - wir(a) || a.heim.localeCompare(b.heim, 'de')) })).filter(e => e.l.length);
        teil('inhalt').innerHTML = '<div class="lc-regler"><span>Runde</span><div>' + nr.map(r => knopf('runde:' + r, r, 'lc-runde' + (z.runde === r ? ' aktiv' : '') + (r > L.gespielt ? ' kommt' : ''), gedrueckt(z.runde === r) + (r > L.gespielt ? ' title="noch nicht gespielt"' : ''))).join('')
            + knopf('runde:0', 'Alle', 'lc-runde breit' + (z.runde ? '' : ' aktiv'), gedrueckt(!z.runde)) + '</div>' + haken() + '</div>'
            + (welche.length ? welche.map(e => (z.runde ? '' : '<h3 class="lc-rundentitel">Runde ' + e.r + '</h3>') + '<div class="lc-spiele">' + e.l.map(spielKarte).join('') + '</div>').join('') : '<div class="glass-card lc-leer">In dieser Runde spielfrei.</div>');
    }
    const haken = () => '<label class="lc-haken"><input type="checkbox" data-lc="nur"' + (z.nur ? ' checked' : '') + '>' + nurText() + '</label>';
    function spielKarte(s) {
        const k = s.runde + '|' + s.heim, hat = s.gespielt && s.bretter.length > 0, auf = hat && z.offen.has(k), wir = eigen(s.heim) ? s.heim : eigen(s.gast) ? s.gast : '';
        const rh = !s.gespielt ? '' : s.epH > s.epG ? 'S' : s.epH < s.epG ? 'N' : 'U', rg = { S: 'N', N: 'S', U: 'U', '': '' }[rh], t = !s.gespielt && wir ? termin(L, wir, s.runde) : null;
        const seite = (team, res) => '<b class="' + res + (eigen(team) ? ' eigen' : '') + '">' + esc(team) + '</b>';
        const kopf = '<span class="lc-paar">' + seite(s.heim, rh) + '<span class="lc-stand">' + (s.gespielt ? pkt(s.epH) + '<i>:</i>' + pkt(s.epG) : '<small>' + (L.neu ? 'offen' : '–') + '</small>') + '</span>' + seite(s.gast, rg) + '</span>'
            + (s.gespielt ? '<span class="lc-waage" aria-hidden="true"><i class="' + rh + '" style="width:' + (s.epH / (s.epH + s.epG || 1) * 100).toFixed(1) + '%"></i></span><span class="lc-mp">Mannschaftspunkte ' + pkt(s.mpH) + ':' + pkt(s.mpG) + (hat ? '<em>' + (auf ? 'Bretter schliessen ▴' : 'Bretter zeigen ▾') + '</em>' : '') + '</span>'
                : '<span class="lc-mp">' + (t ? esc(datum(t) + (t.time ? ', ' + t.time + ' Uhr' : '') + (t.location ? ' · ' + t.location.split(',')[0] : '')) : L.neu ? 'noch nicht gespielt' : 'nicht ausgetragen') + '</span>');
        return '<article class="lc-spiel glass-card' + (wir ? ' wir' : '') + (auf ? ' auf' : '') + '" id="spiel-' + s.runde + '-' + L.teams.indexOf(s.heim) + '">' + (hat ? knopf('klappe:' + k, kopf, 'lc-spielkopf', ' aria-expanded="' + auf + '"') : '<div class="lc-spielkopf">' + kopf + '</div>') + (auf ? brettListe(s) : '') + '</article>';
    }
    /** Sieg gegen mindestens 100 oder Remis gegen mindestens 200 Elo mehr. Beim Remis zeigt der Pfeil, wem es gelang. */
    function ueberraschung(h, g) {
        if (!h.elo || !g.elo || h.p === null) return '';
        const remis = h.p === g.p, links = remis ? h.elo < g.elo : h.p > g.p, plus = links ? g.elo - h.elo : h.elo - g.elo;
        if (plus < (remis ? UEBER_REMIS : UEBER_SIEG)) return '';
        const satz = esc((links ? h : g).name + (remis ? ': Remis' : ': Sieg') + ' gegen ' + plus + ' Elo mehr');
        return '<small class="ueber' + (remis ? ' remis' : '') + '" title="' + satz + '">' + (remis && links ? '◂ ' : '') + '+' + plus + (remis && !links ? ' ▸' : '') + '</small>';
    }
    /** Kein Name in den Daten. Wirklich leer war das Brett nur bei einer kampflosen Niederlage; sonst wurde
        gespielt, aber der SSB liefert den Namen nicht (vor allem in aelteren Saisons, bei Ausgetretenen). */
    const ohneName = (leer, text) => leer ? '<span class="lc-niemand">' + text + '</span>' : '<span class="lc-niemand" title="Der Verband liefert zu diesem Brett keinen Namen">ohne Angabe</span>';
    function brettListe(s) {
        const wer = (p, team, kampflos) => farbe(p.farbe) + '<span class="lc-wer">' + (p.name ? knopf('spieler:' + team + '|' + p.name, esc(p.name), 'lc-name') : ohneName(kampflos && p.p === 0, 'nicht besetzt')) + '<small>' + (p.elo || '–') + '</small></span>';
        return '<div class="lc-bretter">' + s.bretter.map(b => {
            const h = b.heim, g = b.gast;
            return '<div class="lc-brett' + (h.p > g.p ? ' heim' : h.p < g.p ? ' gast' : '') + '"><span class="nr">' + b.nr + '</span><span class="h">' + wer(h, s.heim, b.kampflos) + '</span><span class="erg">' + (h.p === null ? '–' : pkt(h.p) + ':' + pkt(g.p)) + (b.kampflos ? '<small>kampflos</small>' : ueberraschung(h, g)) + '</span><span class="g">' + wer(g, s.gast, b.kampflos) + '</span></div>';
        }).join('') + '</div>';
    }

    /* ══ Spieler ══════════════════════════════════════════════════════════ */
    function zeichneSpieler() {
        if (!L.spieler.length) { teil('inhalt').innerHTML = '<div class="glass-card lc-leer">Für diese Liga gibt es noch keine Brettresultate.</div>'; return; }
        teil('inhalt').innerHTML = '<div class="lc-regler"><input type="search" data-lc="suche" placeholder="Spieler oder Team suchen …" aria-label="Spieler oder Team suchen" value="' + esc(z.suche) + '"><div class="lc-schalter">'
            + Object.keys(SORTEN).map(k => knopf('sort:' + k, SORTEN[k], z.sort === k ? 'aktiv' : '', gedrueckt(z.sort === k))).join('') + '</div>' + haken() + '</div><div class="glass-card lc-karte" data-teil="liste"></div>';
        fuelleSpieler();
    }
    function fuelleSpieler() {
        const worte = z.suche.toLowerCase().split(/\s+/).filter(Boolean), gefiltert = z.nur || worte.length > 0;
        const treffer = sortiert(L, z.sort).map((e, i) => ({ e, rang: i + 1 })).filter(({ e }) => (!z.nur || nurPasst(e.team)) && worte.every(w => (e.name + ' ' + e.team).toLowerCase().includes(w)));
        const zeigen = gefiltert || z.alle ? treffer : treffer.slice(0, SPIELER_ZUERST);
        teil('liste').innerHTML = !zeigen.length ? '<p class="lc-leer">Niemand gefunden.</p>' : '<ol class="lc-spieler">' + zeigen.map(({ e, rang }) => '<li>' + knopf('spieler:' + e.team + '|' + e.name,
            '<span class="rang' + (rang <= 3 ? ' oben' : '') + '">' + rang + '.</span><span class="wer"><b>' + esc(e.name) + '</b><small>' + esc(e.team) + (e.elo ? ' · ' + e.elo : '') + '</small></span>'
            + '<span class="lauf">' + e.spiele.map(s => '<i class="lc-form ' + note(s.p) + '" title="Runde ' + s.runde + '">' + pkt(s.p) + '</i>').join('') + '</span><span class="summe"><b>' + pkt(e.punkte) + '</b><small>aus ' + e.partien + '</small></span><span class="quote"><i style="width:' + e.quote.toFixed(1) + '%"></i><small>' + Math.round(e.quote) + ' %</small></span>', eigen(e.team) ? 'eigen' : '') + '</li>').join('') + '</ol>'
            + (!gefiltert && treffer.length > SPIELER_ZUERST ? '<p class="lc-mehr">' + knopf('alle', z.alle ? 'Nur die ersten ' + SPIELER_ZUERST : 'Alle ' + treffer.length + ' Spieler zeigen', 'ot-knopf') + '</p>' : '');
    }

    /* ── Spielerfenster: oeffnet an Ort und Stelle ──────────────────────── */
    function schliesse(fokusZurueck) {
        const f = document.getElementById('lc-fenster');
        z.spieler = null;
        if (f) f.remove();
        document.body.style.overflow = '';
        const k = fokusZurueck && herkunft && [...wurzel.querySelectorAll('[data-lc]')].find(e => e.dataset.lc === herkunft);
        if (k) k.focus({ preventScroll: true });
        herkunft = null; merken();
    }
    /** Punkte nach jeder gespielten Runde als Treppe nach oben. */
    function kurve(e) {
        const W = 640, H = 176, g = Math.max(1, L.gespielt), X = r => 24 + r / g * (W - 48), Y = p => H - 30 - p / Math.max(1, e.punkte) * (H - 66);
        let summe = 0; const pt = [{ x: X(0), y: Y(0) }].concat(e.spiele.map(s => { summe += s.p; return { x: X(s.runde), y: Y(summe), summe, s }; })), weg = 'M' + pt.map(q => q.x + ',' + q.y).join('L');
        return '<svg class="lc-kurve" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(e.name + ': ' + pkt(e.punkte) + ' Punkte aus ' + e.partien) + '"><path class="fl" d="' + weg + 'L' + pt[pt.length - 1].x + ',' + Y(0) + 'Z"/><path d="' + weg + '"/>'
            + pt.slice(1).map(q => '<circle class="' + note(q.s.p) + '" cx="' + q.x + '" cy="' + q.y + '" r="7"/><text class="p" x="' + q.x + '" y="' + (q.y - 14) + '" text-anchor="middle">' + pkt(q.summe) + '</text>').join('')
            + Array.from({ length: g }, (_, i) => '<text x="' + X(i + 1) + '" y="' + (H - 6) + '" text-anchor="middle">R' + (i + 1) + '</text>').join('') + '</svg>';
    }
    function fenster() {
        const e = z.spieler, mitElo = e.spiele.filter(s => s.elo && !s.kampflos), schnitt = mitElo.length ? Math.round(mitElo.reduce((a, s) => a + s.elo, 0) / mitElo.length) : 0;
        const mit = c => { const l = e.spiele.filter(s => s.farbe === c && !s.kampflos); return l.length ? pkt(l.reduce((a, s) => a + s.p, 0)) + ' aus ' + l.length : '–'; }, zahlK = (w, t) => '<div><b>' + w + '</b><small>' + t + '</small></div>';
        let f = document.getElementById('lc-fenster');
        if (!f) {
            f = document.createElement('div'); f.id = 'lc-fenster'; f.className = 'modal';
            f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-labelledby', 'lc-f-titel');
            document.body.appendChild(f); document.body.style.overflow = 'hidden';
            f.addEventListener('click', klick);
            f.addEventListener('keydown', ev => {
                if (ev.key === 'Escape') { schliesse(true); return; }
                if (ev.key !== 'Tab') return;
                const l = [...f.querySelectorAll('button, a[href]')], i = l.indexOf(document.activeElement), rand = ev.shiftKey ? i <= 0 : i === l.length - 1;
                if (rand) { ev.preventDefault(); l[ev.shiftKey ? l.length - 1 : 0].focus(); }
            });
        }
        f.innerHTML = '<div class="modal-overlay" data-lc="zu"></div><div class="modal-content glass-card">' + knopf('zu', '&times;', 'close-btn', ' aria-label="Schliessen"')
            + '<div class="lc-f-kopf"><h2 id="lc-f-titel">' + esc(e.name) + '</h2><p><b class="' + (eigen(e.team) ? 'eigen' : '') + '">' + esc(e.team) + '</b> · ' + esc(z.turnier + ' ' + z.saison) + (e.elo ? ' · Wertung ' + e.elo : '') + '</p></div>'
            + '<div class="lc-f-zahlen">' + zahlK(pkt(e.punkte), 'aus ' + e.partien + (e.partien === 1 ? ' Partie' : ' Partien')) + zahlK(Math.round(e.quote) + ' %', 'Quote') + zahlK(schnitt || '–', 'Ø Wertung der Gegner') + zahlK(mit('w'), 'mit Weiss') + zahlK(mit('s'), 'mit Schwarz') + '</div>' + kurve(e)
            + '<div class="lc-f-liste">' + e.spiele.map(s => '<div>' + knopf('begegnung:' + s.runde + '|' + s.s.heim, 'Runde ' + s.runde + '<small>Brett ' + s.brett + '</small>', 'lc-f-runde', ' title="Begegnung öffnen"') + farbe(s.farbe) + '<span class="geg">' + (s.gegner ? knopf('spieler:' + s.gegnerteam + '|' + s.gegner, esc(s.gegner), 'lc-name') : ohneName(s.kampflos && s.p === 1, 'kein Gegner')) + '<small>' + esc(s.gegnerteam) + (s.kampflos ? ' · kampflos' : '') + '</small></span>'
                + '<span class="elo">' + (s.elo || '–') + (s.elo && s.ich ? '<small>' + (s.elo >= s.ich ? '+' : '−') + Math.abs(s.elo - s.ich) + '</small>' : '') + '</span><i class="lc-form ' + note(s.p) + '">' + pkt(s.p) + '</i></div>').join('') + '</div>'
            + '<div class="lc-f-fuss">' + knopf('link', LINK + '<span>Link kopieren</span>', 'ot-knopf') + '<span data-teil="bl"></span></div></div>';
        f.querySelector('.close-btn').focus({ preventScroll: true });
        // Eigene Leute: weiter zur ganzen Laufbahn, sofern sie in der Bestenliste stehen
        if (eigen(e.team)) window.bestenlisteBilanzen().then(m => {
            if (z.spieler === e && m.has(window.namensSchluessel(e.name))) f.querySelector('[data-teil="bl"]').innerHTML = '<a class="ot-knopf" href="bestenliste.html?spieler=' + encodeURIComponent(e.name) + '">Ganze Laufbahn</a>';
        });
        merken();
    }

    /* ─── Bedienung ───────────────────────────────────────────────────── */
    function zumSpiel() { const el = document.getElementById('spiel-' + z.runde + '-' + L.teams.indexOf(z.spiel)); if (el) el.scrollIntoView({ block: el.offsetHeight > window.innerHeight * 0.7 ? 'start' : 'center', behavior: ruhig() ? 'auto' : 'smooth' }); }
    function oeffneSpiel(kenn) {
        const i = kenn.indexOf('|');
        z.ansicht = 'runden'; z.runde = Number(kenn.slice(0, i)); z.spiel = kenn.slice(i + 1); z.offen = new Set([kenn]); z.nur = false;
        zeichne(); zumSpiel();
    }
    async function linkKopieren(k) {
        const u = adresse(), s = k.querySelector('span');
        try { await navigator.clipboard.writeText(u); } catch (e) { window.prompt('Link kopieren:', u); return; }
        clearTimeout(kopiert); s.textContent = 'Kopiert ✓'; kopiert = setTimeout(() => { s.textContent = 'Link kopieren'; }, 1800);
    }
    function waehleTeam(t) {
        z.team = t;
        const r = z.stand || L.gespielt;
        fuelleTabelle(r, false); zeichneBild(r); zeichneWeg(); merken();
        wurzel.querySelectorAll('.lc-kachel').forEach(k => { const an = k.dataset.lc === 'mannschaft:' + [z.turnier, z.saison, z.liga, t].join('|'); k.classList.toggle('aktiv', an); k.setAttribute('aria-pressed', String(an)); });
        const f = [...teil('zeilen').querySelectorAll('.lc-team')].find(k => k.dataset.lc === 'team:' + t); if (f) f.focus({ preventScroll: true });
    }
    function klick(ev) {
        const k = ev.target.closest('[data-lc]');
        if (!k || k.tagName === 'INPUT') return;
        const i = k.dataset.lc.indexOf(':'), akt = i < 0 ? k.dataset.lc : k.dataset.lc.slice(0, i), w = i < 0 ? '' : k.dataset.lc.slice(i + 1);
        switch (akt) {
            case 'mannschaft': { const t = w.split('|'); waehleLiga(t[0], t[1], t[2]); z.team = t[3]; zeichne(); break; }
            case 'turnier': waehleLiga(w); zeichne(); break;
            case 'saison': waehleLiga(z.turnier, w); zeichne(); break;
            case 'liga': waehleLiga(z.turnier, z.saison, w); zeichne(); break;
            case 'ansicht': z.ansicht = w; zeichne(); break;
            case 'stand': stopp(); setzeStand(Number(w), true); break;
            case 'spielen': spielen(); break;
            case 'bild': z.bild = w; zeichne(); break;
            case 'team': waehleTeam(w); break;
            case 'runde': z.runde = Number(w); z.spiel = ''; z.offen = new Set(); zeichne(); break;
            case 'klappe': { const heim = w.slice(w.indexOf('|') + 1), auf = !z.offen.delete(w); if (auf) z.offen.add(w); if (auf && z.runde) z.spiel = heim; else if (z.spiel === heim) z.spiel = ''; zeichne(); break; }
            case 'spiel': oeffneSpiel(w); break;
            case 'begegnung': schliesse(false); oeffneSpiel(w); break;
            case 'sort': z.sort = w; zeichne(); break;
            case 'alle': z.alle = !z.alle; fuelleSpieler(); break;
            case 'spieler': { const e = L.spieler.find(s => s.team + '|' + s.name === w); if (e) { if (!z.spieler) herkunft = k.dataset.lc; z.spieler = e; fenster(); } break; }
            case 'zu': schliesse(true); break;
            case 'link': linkKopieren(k); break;
        }
    }

    /** Startseite: je Mannschaft eine Zeile, laufende Saisons zuerst; ist alles vorbei, die Schlussstaende. */
    async function startTafel(el) {
        try { await laden(true); } catch (e) { el.closest('.start-raster').classList.add('ohne-liga'); return; }
        const alle = kacheln(), laufend = alle.filter(k => k.l.gespielt < k.l.runden), zeigen = (laufend.length ? laufend : alle).slice(0, 5);
        if (!zeigen.length) { el.closest('.start-raster').classList.add('ohne-liga'); return; }
        el.innerHTML = zeigen.map(({ l, team }) => {
            const e = l.tabelle[l.gespielt].find(x => x.team === team), lf = l.lauf.get(team), letzte = lf.filter(x => x && x.res).pop();
            return '<a class="lc-s-zeile" href="liga-center.html?' + esc(new URLSearchParams({ turnier: l.turnier, saison: l.saison, liga: l.liga, team })) + '"><span class="lc-s-wer"><i>' + esc(l.turnier) + '</i><b>' + esc(team) + '</b><small>' + esc(l.liga) + '</small></span>'
                + '<span class="lc-s-rang">' + (l.gespielt ? '<b>' + e.rang + '.</b><small>von ' + l.teams.length + '</small>' : '<small>Start folgt</small>') + '</span><span class="lc-s-form">' + form(lf, l.gespielt, 5) + '</span>'
                + '<span class="lc-s-info">' + (letzte ? 'Zuletzt <b>' + pkt(letzte.ep) + ':' + pkt(letzte.epG) + '</b> ' + (letzte.heim ? 'gegen ' : 'bei ') + esc(letzte.gegner) + '<br>' : '') + esc(naechste(l, team)) + '</span></a>';
        }).join('');
    }

    async function start() {
        wurzel = document.getElementById('liga-center');
        const tafel = !wurzel && document.querySelector('.lc-start');
        if (tafel && !tafel.dataset.gestartet) { tafel.dataset.gestartet = '1'; startTafel(tafel); }
        if (!wurzel) return;
        const jahr = document.getElementById('current-year'); if (jahr) jahr.textContent = new Date().getFullYear();
        wurzel.innerHTML = '<div class="glass-card lc-leer">Lade Ligadaten …</div>';
        try { await laden(); } catch (e) { console.error('Liga-Center:', e); wurzel.innerHTML = '<div class="glass-card lc-leer">Die Ligadaten konnten nicht geladen werden. Bitte versuche es später nochmal.</div>'; return; }
        adresseLesen();
        zeichne();
        if (z.spieler) fenster();
        wurzel.addEventListener('click', klick);
        wurzel.addEventListener('input', ev => { if (ev.target.dataset.lc === 'suche') { z.suche = ev.target.value.trim(); fuelleSpieler(); merken(); } });
        wurzel.addEventListener('change', ev => { if (ev.target.dataset.lc === 'nur') { z.nur = ev.target.checked; zeichne(); } });
        let breite = wurzel.clientWidth, warte = null;
        window.addEventListener('resize', () => {
            if (wurzel.clientWidth === breite) return;
            breite = wurzel.clientWidth; clearTimeout(warte);
            warte = setTimeout(() => { if (z.ansicht === 'tabelle' && L.gespielt) zeichneBild(z.stand || L.gespielt); }, 150);
        });

        // Neu geladen oder zurueckgekommen: an dieselbe Stelle. Frischer Link auf eine Begegnung: dorthin.
        const MERKE = 'ligacenter-bildlauf';
        let art = '', y = null;
        try { art = (performance.getEntriesByType('navigation')[0] || {}).type || ''; y = sessionStorage.getItem(MERKE); } catch (e) { /* dann oben */ }
        window.addEventListener('pagehide', () => { try { sessionStorage.setItem(MERKE, String(Math.round(window.scrollY))); } catch (e) { /* privat */ } });
        if ((art === 'reload' || art === 'back_forward') && y) requestAnimationFrame(() => window.scrollTo({ top: Number(y), behavior: 'instant' }));
        else if (z.ansicht === 'runden' && z.spiel) requestAnimationFrame(zumSpiel);
    }
    window.LigaCenter = { z, adresse, holen: liga, sortiert, kacheln };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
