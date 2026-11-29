/* ═══════════════════════════════════════════════════════════════════════
   Taktik-Leiter (und spaeter Taktik-Sprint) - Raetsel von Lichess
   ═══════════════════════════════════════════════════════════════════════
 * Seite: in der pages-Zelle nur ein Platzhalter
 *     <div class="taktik" data-modus="leiter"></div><script src="js/taktik.js?v=1"></script>
 *
 * WOHER DIE RAETSEL KOMMEN
 *   Lichess liefert ohne Login unter /api/streak eine frische Folge von rund
 *   150 Raetsel-Kennungen, deren Schwierigkeit stetig steigt (etwa 1000 bis
 *   2800) - genau die Folge, die Lichess fuer "Puzzle Streak" benutzt. Die
 *   Raetsel selbst holt der Browser einzeln (/api/puzzle/<id>, je ~1 KB) und
 *   laedt immer zwei voraus. Auf GitHub liegt also keine Raetsel-Datei.
 *   Die Raetsel werden darum nie leichter und hoeren nicht auf, schwerer
 *   zu werden. Ist eine Folge durchgespielt, geht es mit dem schwersten
 *   Teil einer neuen Folge weiter.
 *
 * REGELN (wie bei Lichess)
 *   - Ein falscher Zug beendet die Leiter; danach wird die Loesung gezeigt.
 *   - Einmal pro Runde darf ein Zug uebersprungen werden.
 *   - Beim letzten Zug zaehlt jedes Matt, auch wenn Lichess ein anderes kennt.
 *
 * Schachregeln: chess.js (js/chess.min.js, BSD-Lizenz) - wird erst
 * geladen, wenn die Seite das Spiel enthaelt.
 */
(function () {
    'use strict';

    const API = 'https://lichess.org/api/';
    const CHESS_JS = 'js/chess.min.js?v=1';
    const BEST = 'taktik-leiter-best';

    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const lesen = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
    const schreiben = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* gesperrt */ } };
    const DEUTSCH = { K: 'K', Q: 'D', R: 'T', B: 'L', N: 'S' };
    const sanDeutsch = san => String(san || '').replace(/^[KQRBN]/, b => DEUTSCH[b]).replace(/=([QRBN])/, (_, b) => '=' + DEUTSCH[b]);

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
        return { id: p.id, rating: p.rating || 0, fen: p.fen, letzterZug: p.lastMove || '', loesung: p.solution || [], themen: p.themes || [],
            link: 'https://lichess.org/training/' + p.id };
    }

    /** Folge wie Lichess "Puzzle Streak": aufsteigend schwer, einzeln nachgeladen. */
    function Quelle() {
        let ids = [], pos = 0;
        const vorrat = new Map();
        async function folge(ersteFolge) {
            const d = await json(API + 'streak');
            ids = String(d.streak || '').split(/\s+/).filter(Boolean);
            if (!ids.length) throw new LichessFehler('Lichess hat keine Rätsel geliefert.', 0);
            // Weiter oben einsteigen, wenn schon eine ganze Folge geloest ist - nie wieder leichter.
            pos = ersteFolge ? 0 : Math.max(0, ids.length - 30);
            if (d.puzzle && d.puzzle.fen && d.puzzle.id === ids[0] && pos === 0) vorrat.set(ids[0], Promise.resolve(raetsel(d)));
        }
        function holen(id) {
            if (!vorrat.has(id)) {
                const v = json(API + 'puzzle/' + id).then(raetsel);
                v.catch(() => vorrat.delete(id));   // Fehler nicht merken - spaeter neu versuchen
                vorrat.set(id, v);
            }
            return vorrat.get(id);
        }
        function vorladen() { ids.slice(pos, pos + 2).forEach(id => { holen(id).catch(() => {}); }); }
        return {
            async start() { vorrat.clear(); await folge(true); },
            async naechstes() {
                if (pos >= ids.length) await folge(false);
                const id = ids[pos];
                const r = await holen(id);   // Fehler: pos bleibt - derselbe Versuch nochmal
                pos++;
                vorrat.delete(id);
                vorladen();
                return r;
            },
            vorladen
        };
    }

    /* ── Ein Spiel ───────────────────────────────────────────────────── */
    function Spiel(wurzel) {
        const quelle = Quelle();
        let Chess = null;
        const z = {
            phase: 'start', punkte: 0, joker: 1, r: null, chess: null, schritt: 0, seite: 'w',
            wahl: null, ziele: [], markiert: {}, verlauf: [], hoechste: 0, meldung: '', meldungArt: '', loesungSan: '', umwandlung: null, sperre: false
        };

        wurzel.innerHTML = '<div class="tk-spiel">'
            + '<div class="tk-brett-spalte"><div class="tk-brett-rahmen"><div class="tk-brett" data-tk="brett" aria-label="Schachbrett"></div>'
            + '<div class="tk-ueber" data-tk="ueber"></div></div></div>'
            + '<aside class="tk-seite glass-card" data-tk="seite"></aside></div>';
        const $ = k => wurzel.querySelector('[data-tk="' + k + '"]');
        const brett = $('brett');

        /* ── Brett zeichnen ──────────────────────────────────────────── */
        function feldName(r, c) { return 'abcdefgh'[c] + (8 - r); }
        function zeichneBrett() {
            const ch = z.chess;
            const gedreht = z.seite === 'b';
            const zielSet = new Set(z.ziele);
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
        }
        function feldEl(sq) { return brett.querySelector('[data-sq="' + sq + '"]'); }
        /** Figur sichtbar von "von" nach "nach" gleiten lassen (nach dem Zeichnen). */
        function gleiten(von, nach) {
            const a = feldEl(von), b = feldEl(nach);
            const fig = b && b.querySelector('.ot-figur');
            if (!a || !fig || window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const dx = a.offsetLeft - b.offsetLeft, dy = a.offsetTop - b.offsetTop;
            fig.style.transition = 'none';
            fig.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
            fig.getBoundingClientRect();
            fig.style.transition = 'transform .28s ease';
            fig.style.transform = '';
        }
        function markiereZug(uci, art) {
            z.markiert = {};
            if (uci) { z.markiert[uci.slice(0, 2)] = art; z.markiert[uci.slice(2, 4)] = art; }
        }

        /* ── Seitenleiste ────────────────────────────────────────────── */
        function zeichneSeite() {
            const best = (lesen(BEST) || {}).punkte || 0;
            const farbe = z.seite === 'w' ? 'Weiss' : 'Schwarz';
            let html = '<div class="tk-kopf"><small>Rätsel von Lichess</small><h2>Taktik-Leiter</h2></div>'
                + '<div class="tk-zahlen"><div><b data-tk="punkte">' + z.punkte + '</b><span>gelöst</span></div>'
                + '<div><b>' + Math.max(best, z.phase === 'ende' ? z.punkte : 0) + '</b><span>Bestleistung</span></div></div>';
            if (z.phase === 'spiel' || z.phase === 'laden') {
                html += '<div class="tk-zug ' + z.seite + '"><span class="tk-farbe ' + z.seite + '" aria-hidden="true"></span>'
                    + '<span>' + (z.phase === 'laden' ? 'Nächstes Rätsel …' : 'Du spielst <b>' + farbe + '</b> – finde den besten Zug.') + '</span></div>';
            }
            if (z.meldung) html += '<div class="tk-meldung ' + z.meldungArt + '" role="status">' + z.meldung + '</div>';
            if (z.phase === 'spiel' || z.phase === 'laden') {
                html += '<button type="button" class="ot-knopf tk-joker" data-tk-aktion="joker"' + (z.joker && z.phase === 'spiel' && !z.sperre ? '' : ' disabled') + '>'
                    + '⤼ Zug überspringen <small>(' + z.joker + '× übrig)</small></button>';
            }
            if (z.phase === 'ende') {
                html += '<div class="tk-knoepfe"><button type="button" class="btn btn-primary" data-tk-aktion="start">Nochmal</button>'
                    + (z.r ? '<a class="ot-knopf" href="' + esc(z.r.link) + '" target="_blank" rel="noopener">Rätsel auf Lichess ↗</a>' : '') + '</div>';
            }
            if (z.verlauf.length) {
                html += '<div class="tk-verlauf" aria-label="Gelöste Rätsel">' + z.verlauf.map(v => '<a class="tk-chip ' + (v.ok ? 'ok' : 'falsch') + '" href="' + esc('https://lichess.org/training/' + v.id)
                    + '" target="_blank" rel="noopener" title="' + esc('Rätsel ' + v.id + ' · Stärke ' + v.rating) + '">' + v.rating + '</a>').join('') + '</div>';
            }
            html += '<p class="tk-fuss">Rätsel und Reihenfolge: <a href="https://lichess.org/streak" target="_blank" rel="noopener">lichess.org</a> · kein Login nötig</p>';
            $('seite').innerHTML = html;
        }

        function zeichneUeber() {
            const u = $('ueber');
            if (z.phase === 'start') {
                u.className = 'tk-ueber an';
                u.innerHTML = '<div class="tk-ueber-karte"><h3>Taktik-Leiter</h3>'
                    + '<p>Löse Rätsel, die immer schwerer werden. <b>Ein Fehler beendet die Runde.</b> Einmal darfst du einen Zug überspringen.</p>'
                    + '<button type="button" class="btn btn-primary" data-tk-aktion="start">Los geht’s</button></div>';
            } else if (z.phase === 'fehler') {
                u.className = 'tk-ueber an';
                u.innerHTML = '<div class="tk-ueber-karte"><p>' + esc(z.fehlertext) + '</p>'
                    + '<button type="button" class="btn btn-primary" data-tk-aktion="weiter">Nochmal versuchen</button></div>';
            } else if (z.phase === 'ende') {
                const best = (lesen(BEST) || {}).punkte || 0;
                u.className = 'tk-ueber an tk-ende';
                u.innerHTML = '<div class="tk-ueber-karte"><h3>' + z.punkte + ' ' + (z.punkte === 1 ? 'Rätsel' : 'Rätsel') + ' gelöst</h3>'
                    + (z.neuerRekord ? '<p class="tk-rekord">Neue Bestleistung!</p>' : '<p>Bestleistung: ' + best + '</p>')
                    + (z.loesungSan ? '<p>Richtig wäre <b>' + esc(z.loesungSan) + '</b> gewesen.</p>' : '')
                    + '<button type="button" class="btn btn-primary" data-tk-aktion="start">Nochmal</button>'
                    + '<button type="button" class="tk-ueber-zu" data-tk-aktion="stellung">Stellung ansehen</button></div>';
            } else { u.className = 'tk-ueber'; u.innerHTML = ''; }
        }
        function zeichne() { zeichneBrett(); zeichneSeite(); zeichneUeber(); }
        function melde(text, art) { z.meldung = text; z.meldungArt = art || ''; zeichneSeite(); }

        /* ── Ablauf ──────────────────────────────────────────────────── */
        async function start() {
            Object.assign(z, { phase: 'laden', punkte: 0, joker: 1, verlauf: [], hoechste: 0, meldung: '', loesungSan: '', neuerRekord: false, markiert: {}, wahl: null, ziele: [] });
            zeichne();
            try {
                Chess = await chessLaden();
                await quelle.start();
                await naechstes();
            } catch (e) { fehler(e); }
        }
        async function naechstes() {
            z.phase = 'laden'; z.wahl = null; z.ziele = [];
            zeichneSeite();
            let r;
            try { r = await quelle.naechstes(); } catch (e) { return fehler(e); }
            z.r = r; z.chess = new Chess(r.fen); z.schritt = 0; z.seite = z.chess.turn();
            z.hoechste = Math.max(z.hoechste, r.rating);
            markiereZug(r.letzterZug, 'letzter');
            z.phase = 'spiel'; z.sperre = false; z.meldung = '';
            zeichne();
            if (r.letzterZug) gleiten(r.letzterZug.slice(0, 2), r.letzterZug.slice(2, 4));
        }
        function fehler(e) {
            z.phase = 'fehler';
            z.fehlertext = e && e.status === 429 ? 'Lichess bittet um eine kurze Pause (zu viele Anfragen). Bitte in einer Minute nochmal versuchen.'
                : (e && e.message ? e.message + ' ' : '') + 'Bitte gleich nochmal versuchen.';
            zeichneUeber();
        }

        /** Ein Zug auf dem Brett (uci, z. B. "e2e4" oder "e7e8q") - liefert den chess.js-Zug oder null. */
        function ziehe(uci) {
            try { return z.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }); }
            catch (e) { return null; }
        }

        async function spielerZug(uci, uebersprungen) {
            if (z.phase !== 'spiel' || z.sperre) return;
            const erwartet = z.r.loesung[z.schritt];
            const zug = ziehe(uci);
            if (!zug) { z.wahl = null; z.ziele = []; zeichneBrett(); return; }     // illegal: einfach abwaehlen
            const gespielt = zug.from + zug.to + (zug.promotion || '');
            const letzter = z.schritt === z.r.loesung.length - 1;
            const richtig = gespielt === erwartet || (letzter && z.chess.isCheckmate());
            z.wahl = null; z.ziele = [];
            if (!richtig) return falsch(gespielt, erwartet);
            z.schritt++;
            markiereZug(gespielt, 'tk-richtig');
            z.sperre = true;
            zeichneBrett();
            if (z.schritt >= z.r.loesung.length) return geloest();
            melde(uebersprungen ? 'Zug übersprungen.' : 'Richtig! Weiter …', 'gut');
            await warte(450);
            const antwort = z.r.loesung[z.schritt];
            if (ziehe(antwort)) {
                z.schritt++;
                markiereZug(antwort, 'letzter');
                z.sperre = false;
                zeichneBrett();
                gleiten(antwort.slice(0, 2), antwort.slice(2, 4));
                melde('', '');
            }
            if (z.schritt >= z.r.loesung.length) geloest();   // sollte nicht vorkommen (Raetsel enden mit eigenem Zug)
        }

        async function geloest() {
            z.punkte++;
            z.verlauf.push({ id: z.r.id, rating: z.r.rating, ok: true });
            z.sperre = true;
            melde('✓ Gelöst!', 'gut');
            await warte(650);
            if (z.phase === 'spiel') naechstes();
        }

        async function falsch(gespielt, erwartet) {
            z.sperre = true;
            markiereZug(gespielt, 'tk-falsch');
            zeichneBrett();
            z.verlauf.push({ id: z.r.id, rating: z.r.rating, ok: false });
            melde('✗ Leider falsch.', 'schlecht');
            await warte(700);
            // Falschen Zug zuruecknehmen, die Loesung zeigen.
            z.chess.undo();
            const zug = ziehe(erwartet);
            z.loesungSan = zug ? sanDeutsch(zug.san) : '';
            markiereZug(erwartet, 'tk-richtig');
            const best = lesen(BEST) || { punkte: 0 };
            z.neuerRekord = z.punkte > (best.punkte || 0);
            if (z.neuerRekord) schreiben(BEST, { punkte: z.punkte, datum: new Date().toISOString().slice(0, 10), staerke: z.hoechste });
            z.phase = 'ende';
            z.meldung = 'Richtig wäre <b>' + esc(z.loesungSan) + '</b> gewesen.';
            z.meldungArt = 'schlecht';
            zeichne();
            gleiten(erwartet.slice(0, 2), erwartet.slice(2, 4));
        }

        function joker() {
            if (!z.joker || z.phase !== 'spiel' || z.sperre) return;
            z.joker--;
            spielerZug(z.r.loesung[z.schritt], true);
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

        let zug = null;   // laufendes Ziehen mit Maus/Finger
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
                zeichneBrett();   // Figur zurueck an ihren Platz, Auswahl bleibt
                return;
            }
            // Nur geklickt: zweiter Klick auf dieselbe Figur waehlt ab.
            if (z0.schonGewaehlt) { z.wahl = null; z.ziele = []; zeichneBrett(); }
        }
        brett.addEventListener('pointerup', zugEnde);
        brett.addEventListener('pointercancel', ev => { if (zug && zug.geist) { zug.geist.remove(); zug.fig.style.opacity = ''; } zug = null; });

        wurzel.addEventListener('click', ev => {
            const a = ev.target.closest('[data-tk-aktion]');
            if (a) {
                const was = a.dataset.tkAktion;
                if (was === 'start') start();
                else if (was === 'weiter') { z.phase = 'laden'; zeichneUeber(); (z.chess ? naechstes() : start()); }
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

        zeichne();
        return { z, start, spielerZug, joker, quelle };
    }

    function los() {
        document.querySelectorAll('.taktik').forEach(w => {
            if (w.dataset.tkGestartet) return;
            w.dataset.tkGestartet = '1';
            w._taktik = Spiel(w);
        });
    }
    window.Taktik = { los, sanDeutsch };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los);
    else los();
})();
