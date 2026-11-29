/* ═══════════════════════════════════════════════════════════════════════
   Taktik-Training: Taktik-Leiter und Taktik-Sprint - Raetsel von Lichess
   ═══════════════════════════════════════════════════════════════════════
 * Seite: in der pages-Zelle nur ein Platzhalter
 *     <div class="taktik" data-modus="leiter"></div><script src="js/taktik.js?v=7"></script>
 * (data-modus = Modus beim Oeffnen: "leiter" oder "sprint"; oben kann man wechseln)
 *
 * WOHER DIE RAETSEL KOMMEN
 *   Lichess liefert ohne Login unter /api/streak eine frische Folge von rund
 *   150 Raetsel-Kennungen, deren Schwierigkeit stetig steigt (etwa 1000 bis
 *   2800) - die Folge von Lichess "Puzzle Streak". Die Raetsel selbst holt der
 *   Browser einzeln (/api/puzzle/<id>, je ~1 KB) und laedt einige voraus.
 *   Auf GitHub liegt keine Raetsel-Datei.
 *
 * TAKTIK-LEITER (wie Lichess Puzzle Streak)
 *   - Immer schwerer, nie leichter. Ein falscher Zug beendet die Runde,
 *     danach wird die Loesung gezeigt. Einmal pro Runde: Zug ueberspringen.
 * TAKTIK-SPRINT (wie Lichess Puzzle Storm)
 *   - 3 Minuten; die Uhr startet mit dem ersten Zug. Jede zweite Kennung der
 *     Folge - die Raetsel werden also doppelt so schnell schwerer.
 *   - Fehler: 10 Sekunden Abzug, Combo weg, weiter mit dem naechsten Raetsel.
 *   - Combo-Bonus: bei 5 / 12 / 20 / 30 richtigen in Folge +3 / +5 / +7 / +10 s,
 *     danach alle 10 weiteren nochmals +10 s.
 * Beide: Beim letzten Zug zaehlt jedes Matt (wie bei Lichess).
 *
 * WEITERSPIELEN: Der Browser merkt sich je Modus die laufende Runde bis zu
 *   6 Stunden (so lange gilt die Startmarke fuer die Bestenliste) - auch nach
 *   Seitenwechsel, Neuladen oder Schliessen des Tabs. Die Leiter wartet; beim
 *   Sprint laeuft die Uhr weiter (wie bei Lichess) - ist sie bei der
 *   Rueckkehr abgelaufen, erscheint die Endkarte zum Eintragen.
 *
 * BESTENLISTE (optional)
 *   ANSEHEN: aus data/taktik-bestenliste.csv auf GitHub (wie das Gaestebuch) -
 *   kein Aufruf bei Google, egal wie viele Besucher schauen.
 *   EINTRAGEN: ueber dieselbe Web-App wie das Kontaktformular (contact.formUrl
 *   in info.csv; apps-script/Taktik.gs + Kontakt.gs; eigene Adresse ginge mit
 *   taktik.highscoreUrl). Das Skript prueft, speichert und schreibt die CSV
 *   sofort neu; bis GitHub Pages sie ausliefert (~1 Min.), zeigt der Browser
 *   den eigenen Eintrag schon selbst an. Mit Eintrag: Name beim Game Over,
 *   Listen "Diesen Monat" und "Allzeit" (Top 10) je Modus unter dem Spiel.
 *   Eigene Seite mit Top 25 und frueheren Monaten:
 *     <div class="taktik-bestenliste"></div><script src="js/taktik.js?v=7"></script>
 *
 * Schachregeln: chess.js (js/chess.min.js, BSD-Lizenz) - wird erst geladen,
 * wenn die Seite das Spiel enthaelt.
 */
(function () {
    'use strict';

    const API = 'https://lichess.org/api/';
    const CHESS_JS = 'js/chess.min.js?v=1';
    const NAME_SPEICHER = 'taktik-name';
    const STAND = 'taktik-stand-';          // + Modus: laufende Runde
    const STAND_MAX = 6 * 3600 * 1000;       // so lange gilt die Startmarke beim Skript
    const SEITE_SPIEL = 'index.html?page=taktik';
    const SEITE_LISTE = 'index.html?page=taktik-bestenliste';
    const MODI = {
        leiter: { titel: 'Taktik-Leiter', schritt: 1, vorrat: 2, best: 'taktik-leiter-best',
            regel: 'Löse Rätsel, die immer schwerer werden. <b>Ein Fehler beendet die Runde.</b> Einmal darfst du einen Zug überspringen.' },
        sprint: { titel: 'Taktik-Sprint', schritt: 2, vorrat: 4, best: 'taktik-sprint-best', dauer: 180000, strafe: 10000,
            regel: '<b>3 Minuten</b> – löse so viele Rätsel wie möglich. Die Uhr startet mit deinem ersten Zug. Ein Fehler kostet 10 Sekunden, viele richtige in Folge bringen Bonuszeit.' }
    };

    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const lesen = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
    const schreiben = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* gesperrt */ } };
    const DEUTSCH = { K: 'K', Q: 'D', R: 'T', B: 'L', N: 'S' };
    const sanDeutsch = san => String(san || '').replace(/^[KQRBN]/, b => DEUTSCH[b]).replace(/=([QRBN])/, (_, b) => '=' + DEUTSCH[b]);
    const uhr = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    /** Combo-Bonus wie bei Lichess Storm (Sekunden). */
    const bonusFuer = c => c === 5 ? 3 : c === 12 ? 5 : c === 20 ? 7 : c === 30 ? 10 : (c > 30 && c % 10 === 0 ? 10 : 0);

    /* Figuren wie auf der Online-Turnierseite (klassischer Turnierstil). */
    const FIG = {
        K: '<g fill="none" stroke="#1F1E1C" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#FFFFFF"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#FFFFFF"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g>',
        Q: '<g fill="#FFFFFF" stroke="#1F1E1C" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.5"/><circle cx="14" cy="9" r="2.5"/><circle cx="22.5" cy="8" r="2.5"/><circle cx="31" cy="9" r="2.5"/><circle cx="39" cy="12" r="2.5"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/></g>',
        R: '<g fill="#FFFFFF" stroke="#1F1E1C" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none"/></g>',
        B: '<g fill="none" stroke="#1F1E1C" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g fill="#FFFFFF"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.46 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><circle cx="22.5" cy="8" r="2.5"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5"/></g>',
        N: '<g fill="none" stroke="#1F1E1C" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#FFFFFF"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3" fill="#FFFFFF"/><circle cx="9.5" cy="25.5" r=".7" fill="#1F1E1C"/><ellipse cx="15" cy="15.5" rx=".6" ry="1.4" transform="rotate(30 15 15.5)" fill="#1F1E1C"/></g>',
        P: '<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#FFFFFF" stroke="#1F1E1C" stroke-width="1.5" stroke-linecap="round"/>',
        k: '<g fill="none" stroke="#161513" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#2A2825"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#2A2825"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="#DDD8CE" stroke-width="1.1"/></g>',
        q: '<g fill="#2A2825" stroke="#161513" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.5"/><circle cx="14" cy="9" r="2.5"/><circle cx="22.5" cy="8" r="2.5"/><circle cx="31" cy="9" r="2.5"/><circle cx="39" cy="12" r="2.5"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path d="M11 30c4-1 19-1 23 0M11.5 33.5c6-1 16-1 22 0" fill="none" stroke="#DDD8CE" stroke-width="1.1"/></g>',
        r: '<g fill="#2A2825" stroke="#161513" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z"/><path d="M14 29.5v-13h17v13H14z"/><path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z"/><path d="M12 35.5h21m-20-4h19m-18-2h17m-17-13h17M11 14h23" fill="none" stroke="#DDD8CE" stroke-width="1"/></g>',
        b: '<g fill="none" stroke="#161513" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g fill="#2A2825"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.46 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><circle cx="22.5" cy="8" r="2.5"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke="#DDD8CE" stroke-width="1.1"/></g>',
        n: '<g fill="none" stroke="#161513" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#2A2825"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3" fill="#2A2825"/><circle cx="9.5" cy="25.5" r=".7" fill="#DDD8CE" stroke="#DDD8CE"/><ellipse cx="15" cy="15.5" rx=".6" ry="1.4" transform="rotate(30 15 15.5)" fill="#DDD8CE" stroke="#DDD8CE"/><path d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39h2.2c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.46-.1z" fill="#DDD8CE" stroke="none"/></g>',
        p: '<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#2A2825" stroke="#DDD8CE" stroke-width="1.2" stroke-linecap="round"/>'
    };

    /* ── chess.js erst bei Bedarf laden ─────────────────────────────── */
    let chessVersprechen = null;
    function chessLaden() {
        if (window.Chess) return Promise.resolve(window.Chess);
        if (!chessVersprechen) chessVersprechen = new Promise((ok, nein) => {
            const s = document.createElement('script');
            s.src = CHESS_JS;
            s.onload = () => window.Chess ? ok(window.Chess) : nein(new Error('chess.js fehlt'));
            s.onerror = () => nein(new Error('chess.js konnte nicht geladen werden'));
            document.head.appendChild(s);
        });
        return chessVersprechen;
    }

    /* ── Lichess ─────────────────────────────────────────────────────── */
    class LichessFehler extends Error { constructor(m, status) { super(m); this.status = status; } }
    async function json(url) {
        let r;
        try { r = await fetch(url, { headers: { Accept: 'application/json' } }); }
        catch (e) { throw new LichessFehler('Keine Verbindung zu Lichess.', 0); }
        if (r.status === 429) throw new LichessFehler('Lichess bittet um eine kurze Pause.', 429);
        if (!r.ok) throw new LichessFehler('Lichess antwortet nicht (Fehler ' + r.status + ').', r.status);
        return r.json();
    }
    function raetsel(d) {
        const p = d.puzzle || {};
        return { id: p.id, rating: p.rating || 0, fen: p.fen, letzterZug: p.lastMove || '', loesung: p.solution || [], link: 'https://lichess.org/training/' + p.id };
    }

    /** Folge wie Lichess "Puzzle Streak": aufsteigend schwer, einzeln nachgeladen.
        schritt 2 = jede zweite Kennung (fuer den Sprint: schneller schwerer). */
    function Quelle(schritt, vorratN) {
        let ids = [], pos = 0;
        const vorrat = new Map();
        async function folge(erste) {
            const d = await json(API + 'streak');
            ids = String(d.streak || '').split(/\s+/).filter(Boolean).filter((_, i) => i % schritt === 0);
            if (!ids.length) throw new LichessFehler('Lichess hat keine Rätsel geliefert.', 0);
            // Nach einer ganzen Folge weiter oben einsteigen - nie wieder leichter.
            pos = erste ? 0 : Math.max(0, ids.length - Math.ceil(30 / schritt));
        }
        function holen(id) {
            if (!vorrat.has(id)) {
                const v = json(API + 'puzzle/' + id).then(raetsel);
                v.catch(() => vorrat.delete(id));
                vorrat.set(id, v);
            }
            return vorrat.get(id);
        }
        function vorladen() { ids.slice(pos, pos + vorratN).forEach(id => { holen(id).catch(() => {}); }); }
        return {
            stand() { return { ids: ids.slice(), pos }; },   // naechstes Raetsel = ids[pos]
            fortsetzen(st) { ids = (st && st.ids) || []; pos = (st && st.pos) || 0; vorrat.clear(); vorladen(); },
            async start() { vorrat.clear(); await folge(true); },
            async naechstes() {
                if (pos >= ids.length) await folge(false);
                const id = ids[pos];
                const r = await holen(id);
                pos++;
                vorrat.delete(id);
                vorladen();
                return r;
            }
        };
    }

    /* ── Bestenliste (Apps Script, Adresse aus info.csv) ──────────── */
    let bestenlisteUrl = null;
    async function bestenlisteAdresse() {
        if (bestenlisteUrl !== null) return bestenlisteUrl;
        bestenlisteUrl = '';
        try {
            const url = 'data/info.csv';
            const r = window.fetchCSVSource ? await window.fetchCSVSource(url) : await fetch(url + '?t=' + Date.now(), { cache: 'no-store' });
            if (r && r.ok) {
                const text = window.fetchTextWithEncoding ? await window.fetchTextWithEncoding(r) : await r.text();
                const zeilen = typeof parseCSVShared === 'function' ? parseCSVShared(text) : String(text).split(/\r?\n/).map(z => z.split(';'));
                const wert = k => { const z = zeilen.find(x => String(x[0] || '').trim().toLowerCase() === k); return z ? String(z[1] || '').trim() : ''; };
                // Eigene Adresse, sonst die des Kontaktformulars (gleiches Apps-Script-Projekt).
                const u = wert('taktik.highscoreurl') || wert('contact.formurl');
                if (/^https:\/\/script\.google(usercontent)?\.com\//.test(u)) bestenlisteUrl = u;
            }
        } catch (e) { /* ohne Bestenliste weiter */ }
        return bestenlisteUrl;
    }
    async function bestenlisteHolen(aktion, modus, extra) {
        const url = await bestenlisteAdresse();
        if (!url) return null;
        const r = await fetch(url + '?aktion=' + aktion + '&modus=' + encodeURIComponent(modus) + (extra || '') + '&t=' + Date.now());
        if (!r.ok) throw new Error('HTTP ' + r.status);
        // Antwortet das Skript nur mit Text (Taktik.gs fehlt noch): wie "nicht eingerichtet".
        let d;
        try { d = await r.json(); } catch (e) { bestenlisteUrl = ''; return null; }
        if (!d || typeof d !== 'object' || (d.ok !== true && d.ok !== false)) { bestenlisteUrl = ''; return null; }
        return d;
    }
    async function bestenlisteEintragen(daten) {
        const url = await bestenlisteAdresse();
        if (!url) throw new Error('Keine Bestenliste eingerichtet.');
        // Ohne eigenen Content-Type: "einfache" Anfrage (text/plain), die Apps Script annimmt.
        const r = await fetch(url, { method: 'POST', body: JSON.stringify(Object.assign({ aktion: 'eintragen' }, daten)) });
        return r.json();
    }
    /* ── Ranglisten aus data/taktik-bestenliste.csv ─────────────────── */
    const LISTE_CSV = 'data/taktik-bestenliste.csv';
    const MONATSNAMEN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
    const zwei = n => String(n).padStart(2, '0');
    const monatJetzt = () => { const d = new Date(); return d.getFullYear() + '-' + zwei(d.getMonth() + 1); };
    const monatName = m => MONATSNAMEN[Number(m.slice(5, 7)) - 1] + ' ' + m.slice(0, 4);
    let rangVersprechen = null;
    const eigeneEintraege = [];   // gerade eingetragen, aber auf GitHub noch nicht sichtbar
    function rangLaden(neu) {
        if (!rangVersprechen || neu) rangVersprechen = (async () => {
            try {
                const r = window.fetchCSVSource ? await window.fetchCSVSource(LISTE_CSV) : await fetch(LISTE_CSV + '?t=' + Date.now(), { cache: 'no-store' });
                if (!r || !r.ok) return null;
                const text = window.fetchTextWithEncoding ? await window.fetchTextWithEncoding(r) : await r.text();
                const zeilen = typeof parseCSVShared === 'function' ? parseCSVShared(text) : String(text).split(/\r?\n/).filter(Boolean).map(z => z.split(';'));
                if (!zeilen.length) return [];
                const kopf = zeilen[0].map(h => String(h || '').trim().toLowerCase());
                const i = k => kopf.indexOf(k);
                if (i('modus') < 0 || i('name') < 0 || i('punkte') < 0) return null;
                return zeilen.slice(1).map(z => ({ modus: String(z[i('modus')] || '').trim(), monat: String(z[i('monat')] || '').trim(), name: String(z[i('name')] || '').trim(),
                    punkte: Number(z[i('punkte')]) || 0, zeit: String(z[i('zeit')] || '').trim() })).filter(e => e.name && e.punkte > 0);
            } catch (e) { return null; }
        })();
        return rangVersprechen;
    }
    /** Monat und Allzeit fuer einen Modus: je Name das beste, bei Gleichstand das fruehere. */
    function auswerten(zeilen, modus, monatWahl, top) {
        const alle = (zeilen || []).concat(eigeneEintraege).filter(e => e.modus === modus);
        const jetzt = monatJetzt(), monat = /^\d{4}-\d{2}$/.test(monatWahl || '') ? monatWahl : jetzt;
        const beste = liste => {
            const je = new Map();
            liste.forEach(e => { const k = e.name.toLowerCase(), a = je.get(k); if (!a || e.punkte > a.punkte || (e.punkte === a.punkte && e.zeit < a.zeit)) je.set(k, e); });
            return [...je.values()].sort((a, b) => b.punkte - a.punkte || (a.zeit < b.zeit ? -1 : a.zeit > b.zeit ? 1 : 0));
        };
        const form = e => { const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(e.zeit) || /^(\d{4})-(\d{2})-(\d{2})/.exec(e.zeit);
            return { name: e.name, punkte: e.punkte, datum: m ? m[3] + '.' + m[2] + '.' + m[1] : '', uhrzeit: m && m[4] ? m[4] + ':' + m[5] : '' }; };
        const monate = [...new Set(alle.map(e => e.monat).filter(m => /^\d{4}-\d{2}$/.test(m)).concat([jetzt]))].sort().reverse();
        return { ok: true, monatSchluessel: monat, monatName: monatName(monat), aktuell: monat === jetzt, monate: monate.map(m => ({ wert: m, name: monatName(m) })),
            monat: beste(alle.filter(e => e.monat === monat)).slice(0, top).map(form), allzeit: beste(alle).slice(0, top).map(form) };
    }


    /** Eine Rangliste (fuer Spielseite und Bestenlisten-Seite). */
    function listeHtml(ueber, liste, hervor) {
        return '<div class="tk-liste"><h4>' + ueber + '</h4>'
            + (liste && liste.length ? '<ol>' + liste.map((e, i) => '<li' + (hervor && e.name.toLowerCase() === hervor.name.toLowerCase() && e.punkte === hervor.punkte ? ' class="du"' : '')
                + (e.datum ? ' title="' + esc('aufgestellt am ' + e.datum + (e.uhrzeit ? ' um ' + e.uhrzeit : '')) + '"' : '') + '>'
                + '<span class="tk-platz">' + (i < 3 ? ['🥇', '🥈', '🥉'][i] : (i + 1) + '.') + '</span>'
                + '<span class="tk-name">' + esc(e.name) + '</span>'
                + (e.datum ? '<small>' + esc(e.datum) + '</small>' : '')
                + '<b>' + e.punkte + '</b></li>').join('') + '</ol>'
                : '<p class="tk-leer">' + (liste ? 'Noch keine Einträge – sei die oder der Erste!' : 'Wird geladen …') + '</p>') + '</div>';
    }

    /* ── Ein Spiel ───────────────────────────────────────────────────── */
    function Spiel(wurzel) {
        let Chess = null, quelle = null, uhrTakt = null;
        const quellen = {};   // je Modus eine eigene Raetselfolge
        const z = {
            modus: MODI[wurzel.dataset.modus] ? wurzel.dataset.modus : 'leiter',
            phase: 'start', punkte: 0, joker: 1, r: null, chess: null, schritt: 0, seite: 'w',
            wahl: null, ziele: [], markiert: {}, verlauf: [], geloest: [], hoechste: 0, meldung: '', meldungArt: '',
            loesungSan: '', umwandlung: null, sperre: false, neuerRekord: false, token: null, lauf: 0,
            // Sprint
            laeuft: false, zeitEnde: 0, rest: 0, combo: 0, besteCombo: 0, fehler: 0, bonus: null,
            eintrag: null, listen: {}
        };
        const M = () => MODI[z.modus];

        wurzel.innerHTML = '<div class="tk-modi" role="tablist" aria-label="Spielart">'
            + Object.keys(MODI).map(k => '<button type="button" role="tab" class="tk-modus" data-tk-modus="' + k + '">' + MODI[k].titel + '</button>').join('') + '</div>'
            + '<div class="tk-spiel">'
            + '<div class="tk-brett-spalte"><div class="tk-brett-rahmen"><div class="tk-brett" data-tk="brett" aria-label="Schachbrett"></div>'
            + '<div class="tk-ueber" data-tk="ueber"></div></div></div>'
            + '<aside class="tk-seite glass-card" data-tk="seite"></aside></div>'
            + '<section class="tk-bestenliste glass-card" data-tk="liste" hidden></section>';
        const $ = k => wurzel.querySelector('[data-tk="' + k + '"]');
        const brett = $('brett');

        /* ── Brett ───────────────────────────────────────────────────── */
        function feldName(r, c) { return 'abcdefgh'[c] + (8 - r); }
        function zeichneBrett() {
            const ch = z.chess, gedreht = z.seite === 'b', zielSet = new Set(z.ziele);
            const schach = ch && ch.inCheck() ? ch.turn() : null;
            let html = '';
            for (let vi = 0; vi < 8; vi++) for (let vj = 0; vj < 8; vj++) {
                const r = gedreht ? 7 - vi : vi, c = gedreht ? 7 - vj : vj, sq = feldName(r, c);
                const p = ch ? ch.get(sq) : null;
                const kl = ['ot-feld', (r + c) % 2 === 0 ? 'hell' : 'dunkel'];
                if (z.markiert[sq]) kl.push(z.markiert[sq]);
                if (z.wahl === sq) kl.push('tk-wahl');
                if (zielSet.has(sq)) kl.push(p ? 'tk-ziel-schlag' : 'tk-ziel');
                if (p && schach && p.type === 'k' && p.color === schach) kl.push('schach');
                const fig = p ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : '';
                html += '<div class="' + kl.join(' ') + '" data-sq="' + sq + '">'
                    + (vj === 0 ? '<span class="ot-koord reihe">' + (8 - r) + '</span>' : '')
                    + (vi === 7 ? '<span class="ot-koord linie">' + 'abcdefgh'[c] + '</span>' : '')
                    + (fig ? '<svg class="ot-figur" viewBox="0 0 45 45" aria-hidden="true">' + FIG[fig] + '</svg>' : '')
                    + '</div>';
            }
            brett.innerHTML = html;
            brett.classList.toggle('tk-aktiv', z.phase === 'spiel' && !z.sperre);
            merke();
        }
        function feldEl(sq) { return brett.querySelector('[data-sq="' + sq + '"]'); }
        function gleiten(von, nach) {
            const a = feldEl(von), b = feldEl(nach);
            const fig = b && b.querySelector('.ot-figur');
            if (!a || !fig || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
            fig.style.transition = 'none';
            fig.style.transform = 'translate(' + (a.offsetLeft - b.offsetLeft) + 'px,' + (a.offsetTop - b.offsetTop) + 'px)';
            fig.getBoundingClientRect();
            fig.style.transition = 'transform ' + (z.modus === 'sprint' ? '.16s' : '.28s') + ' ease';
            fig.style.transform = '';
        }
        function markiereZug(uci, art) {
            z.markiert = {};
            if (uci) { z.markiert[uci.slice(0, 2)] = art; z.markiert[uci.slice(2, 4)] = art; }
        }

        /* ── Seitenleiste ────────────────────────────────────────────── */
        function bestleistung() { return (lesen(M().best) || {}).punkte || 0; }
        function restMs() { return z.laeuft ? z.zeitEnde - Date.now() : (z.phase === 'ende' ? 0 : (z.rest || M().dauer)); }
        function zeichneSeite() {
            const best = bestleistung(), sprint = z.modus === 'sprint';
            const farbe = z.seite === 'w' ? 'Weiss' : 'Schwarz';
            let html = '<div class="tk-kopf"><small>Rätsel von Lichess</small><h2>' + M().titel + '</h2></div>';
            if (sprint) {
                const rest = restMs();
                html += '<div class="tk-uhr' + (z.laeuft && rest < 30000 ? ' knapp' : '') + (z.laeuft ? '' : ' steht') + '" role="timer" aria-live="off"><span data-tk="uhr">' + uhr(rest) + '</span>'
                    + (z.bonus ? '<em class="tk-bonus ' + (z.bonus > 0 ? 'plus' : 'minus') + '">' + (z.bonus > 0 ? '+' : '−') + Math.abs(z.bonus) + ' s</em>' : '') + '</div>';
            }
            html += '<div class="tk-zahlen"><div><b>' + z.punkte + '</b><span>gelöst</span></div>'
                + (sprint ? '<div><b>' + z.combo + '</b><span>Combo</span></div>' : '<div><b>' + Math.max(best, z.phase === 'ende' ? z.punkte : 0) + '</b><span>Bestleistung</span></div>') + '</div>';
            if (sprint) html += '<p class="tk-klein">Bestleistung: <b>' + Math.max(best, z.phase === 'ende' ? z.punkte : 0) + '</b>' + (z.fehler ? ' · Fehler: ' + z.fehler : '') + '</p>';
            if (z.phase === 'spiel' || z.phase === 'laden') {
                html += '<div class="tk-zug"><span class="tk-farbe ' + z.seite + '" aria-hidden="true"></span><span>'
                    + (z.phase === 'laden' ? 'Nächstes Rätsel …' : 'Du spielst <b>' + farbe + '</b> – finde den besten Zug.') + '</span></div>';
                if (sprint && !z.laeuft && z.phase === 'spiel') html += '<p class="tk-klein">Die Uhr startet mit deinem ersten Zug.</p>';
            }
            if (z.meldung) html += '<div class="tk-meldung ' + z.meldungArt + '" role="status">' + z.meldung + '</div>';
            if (!sprint && (z.phase === 'spiel' || z.phase === 'laden')) {
                html += '<button type="button" class="ot-knopf tk-joker" data-tk-aktion="joker"' + (z.joker && z.phase === 'spiel' && !z.sperre ? '' : ' disabled') + '>'
                    + '⤼ Zug überspringen <small>(' + z.joker + '× übrig)</small></button>';
            }
            if (z.phase === 'ende') {
                html += '<div class="tk-knoepfe"><button type="button" class="btn btn-primary" data-tk-aktion="start">Nochmal</button>'
                    + (z.r && !sprint ? '<a class="ot-knopf" href="' + esc(z.r.link) + '" target="_blank" rel="noopener">Rätsel auf Lichess ↗</a>' : '') + '</div>';
            }
            if (z.verlauf.length) {
                html += '<div class="tk-verlauf" aria-label="Rätsel dieser Runde">' + z.verlauf.map(v => '<a class="tk-chip ' + (v.ok ? 'ok' : 'falsch') + '" href="' + esc('https://lichess.org/training/' + v.id)
                    + '" target="_blank" rel="noopener" title="' + esc('Rätsel ' + v.id + ' · Stärke ' + v.rating) + '">' + v.rating + '</a>').join('') + '</div>';
            }
            html += '<p class="tk-fuss">Rätsel und Reihenfolge: <a href="https://lichess.org/' + (sprint ? 'storm' : 'streak') + '" target="_blank" rel="noopener">lichess.org</a> · kein Login nötig</p>';
            $('seite').innerHTML = html;
            merke();
        }
        function zeichneUhr() {
            const u = $('uhr');
            if (!u) return;
            const rest = restMs();
            u.textContent = uhr(rest);
            u.parentNode.classList.toggle('knapp', z.laeuft && rest < 30000);
        }

        function eintragFormular() {
            if (!z.eintrag || z.punkte <= 0) return '';
            const e = z.eintrag;
            if (e.fertig) return '<div class="tk-eintrag fertig" role="status">' + e.meldung + '</div>';
            return '<form class="tk-eintrag" data-tk="eintrag"><label for="tk-name-' + z.lauf + '">In die Bestenliste eintragen</label>'
                + '<div class="tk-eintrag-reihe"><input id="tk-name-' + z.lauf + '" name="spielername" maxlength="20" autocomplete="nickname" placeholder="Name oder Spitzname" value="' + esc(lesen(NAME_SPEICHER) || '') + '" required>'
                + '<button type="submit" class="btn btn-primary"' + (e.laeuft ? ' disabled' : '') + '>' + (e.laeuft ? '…' : 'Eintragen') + '</button></div>'
                + (e.meldung ? '<p class="tk-eintrag-fehler" role="alert">' + e.meldung + '</p>' : '')
                + '<small>Gespeichert werden nur Name, Punkte und Datum.</small></form>';
        }
        function zeichneUeber() {
            const u = $('ueber');
            if (z.phase === 'start') {
                u.className = 'tk-ueber an';
                u.innerHTML = '<div class="tk-ueber-karte"><h3>' + M().titel + '</h3><p>' + M().regel + '</p>'
                    + '<button type="button" class="btn btn-primary" data-tk-aktion="start">Los geht’s</button></div>';
            } else if (z.phase === 'fehler') {
                u.className = 'tk-ueber an';
                u.innerHTML = '<div class="tk-ueber-karte"><p>' + esc(z.fehlertext) + '</p>'
                    + '<button type="button" class="btn btn-primary" data-tk-aktion="weiter">Nochmal versuchen</button></div>';
            } else if (z.phase === 'ende') {
                const sprint = z.modus === 'sprint';
                u.className = 'tk-ueber an tk-ende';
                u.innerHTML = '<div class="tk-ueber-karte">' + (sprint ? '<p class="tk-zeit-um">Zeit ist um!</p>' : '')
                    + '<h3>' + z.punkte + ' Rätsel gelöst</h3>'
                    + (z.neuerRekord ? '<p class="tk-rekord">Neue Bestleistung!</p>' : '<p>Bestleistung: ' + bestleistung() + '</p>')
                    + (sprint ? '<p class="tk-statistik">Fehler: ' + z.fehler + ' · beste Combo: ' + z.besteCombo + (z.hoechste ? ' · bis Stärke ' + z.hoechste : '') + '</p>' : '')
                    + (!sprint && z.loesungSan ? '<p>Richtig wäre <b>' + esc(z.loesungSan) + '</b> gewesen.</p>' : '')
                    + eintragFormular()
                    + '<button type="button" class="btn btn-primary" data-tk-aktion="start">Nochmal</button>'
                    + (!sprint ? '<button type="button" class="tk-ueber-zu" data-tk-aktion="stellung">Stellung ansehen</button>' : '') + '</div>';
            } else { u.className = 'tk-ueber'; u.innerHTML = ''; }
        }
        function zeichneModi() {
            wurzel.querySelectorAll('[data-tk-modus]').forEach(b => {
                const an = b.dataset.tkModus === z.modus;
                b.classList.toggle('aktiv', an);
                b.setAttribute('aria-selected', String(an));
            });
        }
        function zeichne() { zeichneModi(); zeichneBrett(); zeichneSeite(); zeichneUeber(); }
        function melde(text, art) { z.meldung = text; z.meldungArt = art || ''; zeichneSeite(); }

        /* ── Bestenliste unter dem Spiel ─────────────────────────────── */
        async function listeLaden(neu) {
            const modus = z.modus, el = $('liste');
            const zeilen = await rangLaden(neu);
            // Datei noch nicht da und kein Bestenlisten-Skript: Bereich verbergen.
            if (zeilen === null && !z.token) { el.hidden = true; return; }
            el.hidden = false;
            if (modus === z.modus) zeichneListe(modus, auswerten(zeilen, modus, '', 10));
        }
        function zeichneListe(modus, d) {
            const el = $('liste'), titel = MODI[modus].titel;
            const hervor = z.eintrag && z.eintrag.fertig ? z.eintrag : null;
            el.innerHTML = '<div class="tk-liste-kopf"><h3>🏆 Bestenliste · ' + titel + '</h3><a class="ot-knopf" href="' + SEITE_LISTE + '&modus=' + modus + '">Ganze Bestenliste →</a></div>'
                + (d && d.ok === false ? '<p class="tk-leer">Die Bestenliste ist gerade nicht erreichbar.</p>'
                    : '<div class="tk-listen">' + listeHtml('Diesen Monat' + (d && d.monatName ? ' <small>' + esc(d.monatName) + '</small>' : ''), d && d.monat, hervor)
                    + listeHtml('Allzeit', d && d.allzeit, hervor) + '</div>');
        }

        /* ── Laufende Runde merken und wieder aufnehmen ───────────────── */
        function merke() {
            if (z.phase === 'start' || !z.startZeit || z.wiederherstellen) return;
            const e = z.eintrag && z.eintrag.fertig ? z.eintrag : null;
            schreiben(STAND + z.modus, {
                startZeit: z.startZeit, phase: z.phase, punkte: z.punkte, joker: z.joker, verlauf: z.verlauf, geloest: z.geloest, hoechste: z.hoechste,
                token: z.token, r: z.r, schritt: z.schritt, laeuft: z.laeuft, zeitEnde: z.zeitEnde, rest: z.rest, pausiert: !!z.pausiert,
                combo: z.combo, besteCombo: z.besteCombo, fehler: z.fehler, neuerRekord: z.neuerRekord, loesungSan: z.loesungSan, eintrag: e,
                quelle: quelle ? quelle.stand() : null
            });
        }
        function standLesen(modus) {
            const st = lesen(STAND + modus);
            if (!st || !st.startZeit || Date.now() - st.startZeit > STAND_MAX) { try { localStorage.removeItem(STAND + modus); } catch (e) { /* egal */ } return null; }
            return st;
        }
        const LEER = () => ({ phase: 'start', punkte: 0, joker: 1, r: null, chess: null, schritt: 0, seite: 'w', wahl: null, ziele: [], markiert: {}, verlauf: [], geloest: [],
            hoechste: 0, meldung: '', meldungArt: '', loesungSan: '', umwandlung: null, sperre: false, neuerRekord: false, token: null, startZeit: 0,
            laeuft: false, zeitEnde: 0, rest: 0, pausiert: false, combo: 0, besteCombo: 0, fehler: 0, bonus: null, eintrag: null });
        /** Gemerkte Runde wieder auf das Brett bringen. */
        async function wiederherstellen(st) {
            const lauf = ++z.lauf;
            z.wiederherstellen = true;
            try {
                Chess = await chessLaden();
                if (lauf !== z.lauf) return;
                Object.assign(z, LEER(), {
                    startZeit: st.startZeit, punkte: st.punkte || 0, joker: st.joker == null ? 1 : st.joker, verlauf: st.verlauf || [], geloest: st.geloest || [],
                    hoechste: st.hoechste || 0, token: st.token || null, r: st.r || null, schritt: st.schritt || 0, combo: st.combo || 0, besteCombo: st.besteCombo || 0,
                    fehler: st.fehler || 0, neuerRekord: !!st.neuerRekord, loesungSan: st.loesungSan || '', laeuft: !!st.laeuft, zeitEnde: st.zeitEnde || 0, rest: st.rest || 0
                });
                quelle = quellen[z.modus] = Quelle(M().schritt, M().vorrat);
                quelle.fortsetzen(st.quelle);
                // Brett: Ausgangsstellung des Raetsels plus die schon gespielten Zuege.
                if (z.r) {
                    z.chess = new Chess(z.r.fen); z.seite = z.chess.turn();
                    const bis = st.phase === 'ende' && z.loesungSan ? z.schritt + 1 : z.schritt;
                    for (let i = 0; i < bis && i < z.r.loesung.length; i++) ziehe(z.r.loesung[i]);
                    const zuletzt = bis > 0 ? z.r.loesung[bis - 1] : z.r.letzterZug;
                    markiereZug(zuletzt, st.phase === 'ende' && z.loesungSan ? 'tk-richtig' : 'letzter');
                }
                if (st.phase === 'ende') {
                    z.phase = 'ende'; z.sperre = true; z.laeuft = false;
                    z.eintrag = st.eintrag || (z.punkte > 0 && z.token ? { laeuft: false } : null);
                    if (z.modus === 'leiter' && z.loesungSan) { z.meldung = 'Richtig wäre <b>' + esc(z.loesungSan) + '</b> gewesen.'; z.meldungArt = 'schlecht'; }
                    z.wiederherstellen = false;
                    zeichne();
                    return;
                }
                if (st.pausiert) { z.laeuft = true; z.zeitEnde = Date.now() + (st.rest || 0); }
                z.wiederherstellen = false;
                // Sprint-Uhr ist inzwischen abgelaufen: gleich zur Endkarte.
                if (z.modus === 'sprint' && z.laeuft && Date.now() >= z.zeitEnde) { z.phase = 'spiel'; ende(); return; }
                if (z.laeuft) uhrStart();
                if (!z.r || z.schritt >= z.r.loesung.length || st.phase === 'laden') { naechstes(); return; }
                // Gegnerzug stand noch aus? Dann jetzt.
                if (z.chess.turn() !== z.seite && z.schritt < z.r.loesung.length) { const a = z.r.loesung[z.schritt]; if (ziehe(a)) { z.schritt++; markiereZug(a, 'letzter'); } }
                z.phase = 'spiel'; z.sperre = false;
                zeichne();
            } catch (e) { z.wiederherstellen = false; fehler(e); }
        }

        /* ── Ablauf ──────────────────────────────────────────────────── */
        function uhrStopp() { if (uhrTakt) { clearInterval(uhrTakt); uhrTakt = null; } }
        function uhrStart() {
            uhrStopp();
            uhrTakt = setInterval(() => {
                if (!z.laeuft) return;
                if (Date.now() >= z.zeitEnde) { ende(); return; }
                zeichneUhr();
            }, 200);
        }
        async function start() {
            uhrStopp();
            z.lauf++;
            Object.assign(z, LEER(), { phase: 'laden', startZeit: Date.now() });
            zeichne();
            const lauf = z.lauf;
            // Startmarke fuer die Bestenliste (darf scheitern - dann eben ohne Eintrag).
            bestenlisteHolen('start', z.modus).then(d => { if (lauf === z.lauf && d && d.ok) { z.token = d.token; merke(); if ($('liste').hidden) listeLaden(); } }).catch(() => {});
            try {
                Chess = await chessLaden();
                quelle = quellen[z.modus] = Quelle(M().schritt, M().vorrat);
                await quelle.start();
                if (lauf !== z.lauf) return;
                await naechstes();
            } catch (e) { fehler(e); }
        }
        async function naechstes() {
            const lauf = z.lauf;
            z.phase = 'laden'; z.wahl = null; z.ziele = [];
            zeichneSeite();
            let r;
            try { r = await quelle.naechstes(); } catch (e) { if (lauf === z.lauf) fehler(e); return; }
            if (lauf !== z.lauf || z.phase !== 'laden') return;   // inzwischen neu gestartet oder Zeit um
            z.r = r; z.chess = new Chess(r.fen); z.schritt = 0; z.seite = z.chess.turn();
            z.hoechste = Math.max(z.hoechste, r.rating);
            markiereZug(r.letzterZug, 'letzter');
            z.phase = 'spiel'; z.sperre = false;
            if (z.modus === 'leiter') z.meldung = '';
            zeichne();
            if (r.letzterZug) gleiten(r.letzterZug.slice(0, 2), r.letzterZug.slice(2, 4));
        }
        function fehler(e) {
            // Sprint: Uhr anhalten, solange Lichess nicht liefert.
            if (z.laeuft) { z.rest = z.zeitEnde - Date.now(); z.laeuft = false; uhrStopp(); z.pausiert = true; }
            z.phase = 'fehler';
            z.fehlertext = e && e.status === 429 ? 'Lichess bittet um eine kurze Pause (zu viele Anfragen). Bitte in einer Minute nochmal versuchen.'
                : (e && e.message ? e.message + ' ' : '') + 'Bitte gleich nochmal versuchen.';
            zeichneUeber();
        }
        function weiter() {
            if (z.pausiert) { z.pausiert = false; z.laeuft = true; z.zeitEnde = Date.now() + z.rest; uhrStart(); }
            if (z.chess && quelle) naechstes(); else start();
        }

        function ziehe(uci) {
            try { return z.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }); }
            catch (e) { return null; }
        }

        async function spielerZug(uci, uebersprungen) {
            if (z.phase !== 'spiel' || z.sperre) return;
            const erwartet = z.r.loesung[z.schritt];
            const zug = ziehe(uci);
            if (!zug) { z.wahl = null; z.ziele = []; zeichneBrett(); return; }
            if (z.modus === 'sprint' && !z.laeuft) {   // Uhr startet mit dem ersten Zug
                z.laeuft = true; z.zeitEnde = Date.now() + M().dauer; uhrStart();
            }
            const gespielt = zug.from + zug.to + (zug.promotion || '');
            const letzter = z.schritt === z.r.loesung.length - 1;
            const richtig = gespielt === erwartet || (letzter && z.chess.isCheckmate());
            z.wahl = null; z.ziele = [];
            if (!richtig) return z.modus === 'sprint' ? sprintFehler(gespielt) : falsch(gespielt, erwartet);
            z.schritt++;
            markiereZug(gespielt, 'tk-richtig');
            z.sperre = true;
            zeichneBrett();
            if (z.schritt >= z.r.loesung.length) return geloest();
            if (z.modus === 'leiter') melde(uebersprungen ? 'Zug übersprungen.' : 'Richtig! Weiter …', 'gut');
            const lauf = z.lauf, raetselId = z.r.id;
            await warte(z.modus === 'sprint' ? 160 : 450);
            if (lauf !== z.lauf || z.phase !== 'spiel' || z.r.id !== raetselId) return;
            const antwort = z.r.loesung[z.schritt];
            if (ziehe(antwort)) {
                z.schritt++;
                markiereZug(antwort, 'letzter');
                z.sperre = false;
                zeichneBrett();
                gleiten(antwort.slice(0, 2), antwort.slice(2, 4));
                if (z.modus === 'leiter') melde('', '');
            }
            if (z.schritt >= z.r.loesung.length) geloest();
        }

        async function geloest() {
            z.punkte++;
            z.geloest.push(z.r.id);
            z.verlauf.push({ id: z.r.id, rating: z.r.rating, ok: true });
            z.sperre = true;
            const lauf = z.lauf;
            if (z.modus === 'sprint') {
                z.combo++; z.besteCombo = Math.max(z.besteCombo, z.combo);
                const b = bonusFuer(z.combo);
                if (b) { z.zeitEnde += b * 1000; zeigeBonus(b); }
                zeichneSeite();
                await warte(120);
            } else {
                melde('✓ Gelöst!', 'gut');
                await warte(650);
            }
            if (lauf === z.lauf && z.phase === 'spiel') naechstes();
        }
        function zeigeBonus(b) {
            z.bonus = b;
            zeichneSeite();
            clearTimeout(z.bonusTimer);
            z.bonusTimer = setTimeout(() => { z.bonus = null; if (z.phase !== 'ende') zeichneSeite(); }, 1200);
        }

        async function sprintFehler(gespielt) {
            z.sperre = true;
            z.fehler++; z.combo = 0;
            z.zeitEnde -= M().strafe;
            markiereZug(gespielt, 'tk-falsch');
            zeichneBrett();
            z.verlauf.push({ id: z.r.id, rating: z.r.rating, ok: false });
            zeigeBonus(-M().strafe / 1000);
            const lauf = z.lauf;
            await warte(380);
            if (lauf !== z.lauf || z.phase !== 'spiel') return;
            if (Date.now() >= z.zeitEnde) return ende();
            naechstes();
        }

        async function falsch(gespielt, erwartet) {
            z.sperre = true;
            markiereZug(gespielt, 'tk-falsch');
            zeichneBrett();
            z.verlauf.push({ id: z.r.id, rating: z.r.rating, ok: false });
            melde('✗ Leider falsch.', 'schlecht');
            const lauf = z.lauf;
            await warte(700);
            if (lauf !== z.lauf) return;
            z.chess.undo();
            const zug = ziehe(erwartet);
            z.loesungSan = zug ? sanDeutsch(zug.san) : '';
            markiereZug(erwartet, 'tk-richtig');
            ende();
            z.meldung = 'Richtig wäre <b>' + esc(z.loesungSan) + '</b> gewesen.';
            z.meldungArt = 'schlecht';
            zeichneSeite();
            gleiten(erwartet.slice(0, 2), erwartet.slice(2, 4));
        }

        function ende() {
            if (z.phase === 'ende') return;
            uhrStopp();
            if (z.laeuft) { z.laeuft = false; z.rest = 0; }
            z.phase = 'ende'; z.sperre = true; z.wahl = null; z.ziele = [];
            const best = lesen(M().best) || { punkte: 0 };
            z.neuerRekord = z.punkte > (best.punkte || 0);
            if (z.neuerRekord) schreiben(M().best, { punkte: z.punkte, datum: new Date().toISOString().slice(0, 10), staerke: z.hoechste });
            if (z.modus === 'sprint') z.meldung = '';
            z.eintrag = null;
            zeichne();
            // Bestenliste nur, wenn eingerichtet und ueberhaupt etwas geloest wurde.
            if (z.punkte > 0) bestenlisteAdresse().then(url => { if (url && z.phase === 'ende' && !z.eintrag) { z.eintrag = { laeuft: false }; zeichneUeber(); fokusName(); } });
        }
        function fokusName() { const i = wurzel.querySelector('[data-tk="eintrag"] input'); if (i && !('ontouchstart' in window)) { try { i.focus({ preventScroll: true }); } catch (e) { /* alt */ } } }

        async function eintragen(form) {
            // Achtung: form.name waere der Name des Formulars selbst - darum das Feld direkt suchen.
            const feld = form.querySelector('input[name="spielername"]');
            const name = String((feld && feld.value) || '').replace(/\s+/g, ' ').trim();
            if (name.length < 2) { z.eintrag.meldung = 'Bitte mindestens 2 Zeichen.'; zeichneUeber(); return; }
            if (!z.token) { z.eintrag.meldung = 'Die Bestenliste ist gerade nicht erreichbar – deine Punkte sind leider nicht gespeichert.'; zeichneUeber(); return; }
            schreiben(NAME_SPEICHER, name);
            z.eintrag = { laeuft: true };
            zeichneUeber();
            try {
                const d = await bestenlisteEintragen({ token: z.token, modus: z.modus, name, punkte: z.punkte, raetsel: z.geloest,
                    staerke: z.hoechste, fehler: z.fehler, combo: z.besteCombo });
                if (d && d.ok) {
                    z.token = null;
                    const t = new Date();
                    if (d.verbessert !== false) eigeneEintraege.push({ modus: z.modus, monat: monatJetzt(), name: d.name || name, punkte: z.punkte,
                        zeit: monatJetzt() + '-' + zwei(t.getDate()) + ' ' + zwei(t.getHours()) + ':' + zwei(t.getMinutes()) });
                    const platz = d.platzMonat ? ' Platz <b>' + d.platzMonat + '</b> diesen Monat' + (d.platzAllzeit ? ', Platz <b>' + d.platzAllzeit + '</b> allzeit.' : '.') : '';
                    // Nur das beste Ergebnis je Monat zaehlt - ein schlechteres wird bestaetigt, aber nicht gespeichert.
                    z.eintrag = d.verbessert === false
                        ? { fertig: true, name: d.name || name, punkte: d.bestwert, meldung: '✓ Angekommen – dein Bestwert diesen Monat bleibt <b>' + d.bestwert + '</b>.' + platz }
                        : { fertig: true, name: d.name || name, punkte: z.punkte, meldung: '✓ Eingetragen!' + platz };
                    zeichneUeber();
                    merke();
                    listeLaden();
                } else {
                    z.eintrag = { laeuft: false, meldung: esc((d && d.fehler) || 'Eintragen hat nicht geklappt.') };
                    zeichneUeber();
                }
            } catch (e) {
                z.eintrag = { laeuft: false, meldung: 'Die Bestenliste ist gerade nicht erreichbar. Bitte nochmal versuchen.' };
                zeichneUeber();
            }
        }

        function joker() {
            if (z.modus !== 'leiter' || !z.joker || z.phase !== 'spiel' || z.sperre) return;
            z.joker--;
            spielerZug(z.r.loesung[z.schritt], true);
        }
        function modusWechsel(m) {
            if (!MODI[m] || m === z.modus) return;
            merke();                 // laufende Runde bleibt gemerkt (Sprint-Uhr laeuft weiter)
            uhrStopp();
            z.lauf++;
            z.modus = m;
            Object.assign(z, LEER());
            const st = standLesen(m);
            if (st) wiederherstellen(st); else zeichne();
            listeLaden();
        }

        /* ── Eingabe: anklicken / antippen oder ziehen ───────────────── */
        function eigeneFigur(sq) {
            const p = z.chess && z.chess.get(sq);
            return p && p.color === z.seite && z.chess.turn() === z.seite;
        }
        function waehle(sq) {
            z.wahl = sq;
            z.ziele = z.chess.moves({ square: sq, verbose: true }).map(m => m.to);
            zeichneBrett();
        }
        function zielZug(von, nach) {
            const zuege = z.chess.moves({ square: von, verbose: true }).filter(m => m.to === nach);
            if (!zuege.length) return false;
            if (zuege.some(m => m.promotion)) { frageUmwandlung(von, nach); return true; }
            spielerZug(von + nach);
            return true;
        }
        function frageUmwandlung(von, nach) {
            const u = $('ueber'), farbe = z.seite;
            u.className = 'tk-ueber an tk-umwandlung';
            u.innerHTML = '<div class="tk-ueber-karte"><p>Umwandeln in:</p><div class="tk-wahl-reihe">'
                + ['q', 'r', 'b', 'n'].map(t => '<button type="button" data-tk-umwandlung="' + t + '" aria-label="' + { q: 'Dame', r: 'Turm', b: 'Läufer', n: 'Springer' }[t] + '">'
                    + '<svg class="ot-figur" viewBox="0 0 45 45">' + FIG[farbe === 'w' ? t.toUpperCase() : t] + '</svg></button>').join('') + '</div></div>';
            z.umwandlung = { von, nach };
        }

        let zug = null;
        brett.addEventListener('pointerdown', ev => {
            if (z.phase !== 'spiel' || z.sperre) return;
            const f = ev.target.closest('[data-sq]');
            if (!f) return;
            const sq = f.dataset.sq;
            if (z.wahl && z.wahl !== sq && z.ziele.includes(sq)) { zielZug(z.wahl, sq); return; }
            if (!eigeneFigur(sq)) { if (z.wahl) { z.wahl = null; z.ziele = []; zeichneBrett(); } return; }
            const schonGewaehlt = z.wahl === sq;
            waehle(sq);
            const fig = feldEl(sq).querySelector('.ot-figur');
            if (!fig) return;
            ev.preventDefault();
            zug = { von: sq, start: [ev.clientX, ev.clientY], geist: null, fig, schonGewaehlt, id: ev.pointerId };
            try { brett.setPointerCapture(ev.pointerId); } catch (e) { /* alt */ }
        });
        brett.addEventListener('pointermove', ev => {
            if (!zug || ev.pointerId !== zug.id) return;
            const dx = ev.clientX - zug.start[0], dy = ev.clientY - zug.start[1];
            if (!zug.geist && Math.hypot(dx, dy) < 6) return;
            if (!zug.geist) {
                const r = zug.fig.getBoundingClientRect();
                zug.geist = zug.fig.cloneNode(true);
                zug.geist.classList.add('tk-geist');
                zug.geist.style.width = r.width + 'px'; zug.geist.style.height = r.height + 'px';
                document.body.appendChild(zug.geist);
                zug.fig.style.opacity = '0.25';
                zug.mass = r.width;
            }
            zug.geist.style.left = (ev.clientX - zug.mass / 2) + 'px';
            zug.geist.style.top = (ev.clientY - zug.mass / 2) + 'px';
        });
        function zugEnde(ev) {
            if (!zug || ev.pointerId !== zug.id) return;
            const z0 = zug; zug = null;
            if (z0.geist) {
                z0.geist.remove(); z0.fig.style.opacity = '';
                const unter = document.elementFromPoint(ev.clientX, ev.clientY);
                const f = unter && unter.closest && unter.closest('[data-sq]');
                if (f && brett.contains(f) && f.dataset.sq !== z0.von && zielZug(z0.von, f.dataset.sq)) return;
                zeichneBrett();
                return;
            }
            if (z0.schonGewaehlt) { z.wahl = null; z.ziele = []; zeichneBrett(); }
        }
        brett.addEventListener('pointerup', zugEnde);
        brett.addEventListener('pointercancel', () => { if (zug && zug.geist) { zug.geist.remove(); zug.fig.style.opacity = ''; } zug = null; });

        wurzel.addEventListener('click', ev => {
            const m = ev.target.closest('[data-tk-modus]');
            if (m) { modusWechsel(m.dataset.tkModus); return; }
            const a = ev.target.closest('[data-tk-aktion]');
            if (a) {
                const was = a.dataset.tkAktion;
                if (was === 'start') start();
                else if (was === 'weiter') { z.phase = 'laden'; zeichneUeber(); weiter(); }
                else if (was === 'joker') joker();
                else if (was === 'stellung') { $('ueber').className = 'tk-ueber'; }
                return;
            }
            const u = ev.target.closest('[data-tk-umwandlung]');
            if (u && z.umwandlung) {
                const { von, nach } = z.umwandlung; z.umwandlung = null;
                zeichneUeber();
                spielerZug(von + nach + u.dataset.tkUmwandlung);
            }
        });
        wurzel.addEventListener('submit', ev => {
            const f = ev.target.closest('[data-tk="eintrag"]');
            if (!f) return;
            ev.preventDefault();
            eintragen(f);
        });

        const gemerkt = standLesen(z.modus);
        zeichne();
        if (gemerkt) wiederherstellen(gemerkt);
        listeLaden();
        return { z, start, spielerZug, joker, ende, modusWechsel, eintragen };
    }

    /* ── Eigene Seite: Bestenliste ──────────────────────────────────── */
    function Bestenseite(wurzel) {
        const p = new URLSearchParams(location.search);
        const s = { modus: MODI[p.get('modus')] ? p.get('modus') : 'leiter', monat: '', daten: null, lauf: 0 };
        wurzel.innerHTML = '<div class="tk-modi" role="tablist" aria-label="Spielart">'
            + Object.keys(MODI).map(k => '<button type="button" role="tab" class="tk-modus" data-tk-modus="' + k + '">' + MODI[k].titel + '</button>').join('') + '</div>'
            + '<div class="tk-bestenliste glass-card tk-seite-liste" data-tk="inhalt"><p class="tk-leer">Wird geladen …</p></div>';
        const inhalt = wurzel.querySelector('[data-tk="inhalt"]');
        function zeichne() {
            wurzel.querySelectorAll('[data-tk-modus]').forEach(b => { const an = b.dataset.tkModus === s.modus; b.classList.toggle('aktiv', an); b.setAttribute('aria-selected', String(an)); });
            const d = s.daten;
            if (d === null) { inhalt.innerHTML = '<p class="tk-leer">Wird geladen …</p>'; return; }
            if (!d || d.ok === false) { inhalt.innerHTML = '<p class="tk-leer">' + (d === undefined ? 'Die Bestenliste ist noch nicht eingerichtet.' : 'Die Bestenliste ist gerade nicht erreichbar.') + '</p>'; return; }
            const wahl = (d.monate || []).length > 1 ? '<label class="tk-monatwahl">Monat <select data-tk="monat">' + d.monate.map(m => '<option value="' + esc(m.wert) + '"' + (m.wert === d.monatSchluessel ? ' selected' : '') + '>' + esc(m.name) + '</option>').join('') + '</select></label>' : '';
            inhalt.innerHTML = '<div class="tk-liste-kopf"><h3>🏆 ' + MODI[s.modus].titel + '</h3>' + wahl
                + '<a class="btn btn-primary" href="' + SEITE_SPIEL + '&modus=' + s.modus + '">Jetzt spielen →</a></div>'
                + '<div class="tk-listen">' + listeHtml((d.aktuell ? 'Diesen Monat' : 'Monat') + ' <small>' + esc(d.monatName) + '</small>', d.monat)
                + listeHtml('Allzeit', d.allzeit) + '</div>'
                + '<p class="tk-fuss">Je Name zählt das beste Ergebnis. Bei Gleichstand steht vorne, wer die Punkte zuerst erreicht hat. Datum = Tag des Rekords (Uhrzeit beim Darüberfahren).</p>';
        }
        async function laden() {
            const lauf = ++s.lauf;
            if (!s.zeilenGeladen) { s.daten = null; zeichne(); }
            const zeilen = await rangLaden();
            s.zeilenGeladen = true;
            if (lauf !== s.lauf) return;
            s.daten = auswerten(zeilen, s.modus, s.monat, 25);
            zeichne();
        }
        wurzel.addEventListener('click', ev => {
            const m = ev.target.closest('[data-tk-modus]');
            if (m && m.dataset.tkModus !== s.modus) { s.modus = m.dataset.tkModus; s.monat = ''; laden(); }
        });
        wurzel.addEventListener('change', ev => {
            if (ev.target.matches('[data-tk="monat"]')) { s.monat = ev.target.value; laden(); }
        });
        laden();
        return s;
    }

    function los() {
        // Modus aus dem Link (?modus=sprint) - so fuehrt "Jetzt spielen" direkt in den richtigen Modus.
        const wunsch = new URLSearchParams(location.search).get('modus');
        document.querySelectorAll('.taktik').forEach(w => {
            if (w.dataset.tkGestartet) return;
            w.dataset.tkGestartet = '1';
            if (MODI[wunsch]) w.dataset.modus = wunsch;
            w._taktik = Spiel(w);
        });
        document.querySelectorAll('.taktik-bestenliste').forEach(w => {
            if (w.dataset.tkGestartet) return;
            w.dataset.tkGestartet = '1';
            w._liste = Bestenseite(w);
        });
    }
    window.Taktik = { los, sanDeutsch, bonusFuer };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los);
    else los();
})();
