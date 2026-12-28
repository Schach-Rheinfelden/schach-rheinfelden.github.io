/**
 * online-turniere.js — Lichess-Turniere: Rangliste, Kreuztabelle, Partien,
 * Brett zum Nachspielen und Gesamtwertung
 * =========================================================================
 *
 * ══ SO BENUTZT DU ES ══
 * In pages.csv (Spalte "content") steht ein Block wie dieser:
 *
 *   <div class="online-turniere" data-serie="Gesamtwertung"
 *        data-punkte="10,8,6,5,4,3,2,1" data-teilnahme="1" data-streich="0">
 *     https://lichess.org/swiss/AbCd1234
 *     https://lichess.org/tournament/XyZ98765
 *   </div>
 *   <script src="js/online-turniere.js?v=2"></script>
 *
 * Neues Turnier? Einfach den Lichess-Link in den Block einfuegen - mehr nicht.
 * Ein Link in <!-- … --> zaehlt nicht (voruebergehend aus der Wertung nehmen).
 *
 * Zwei Bereiche im Block - Turniere MIT und OHNE Gesamtwertung:
 *     MIT GESAMTWERTUNG:
 *     https://lichess.org/swiss/AbCd1234
 *     https://lichess.org/tournament/XyZ98765
 *     OHNE GESAMTWERTUNG:
 *     https://lichess.org/swiss/QwEr5678
 * Jeder Link gehoert zur letzten Ueberschrift davor (Gross/klein egal,
 * Doppelpunkt egal). Ohne Ueberschrift zaehlt ein Link zur Gesamtwertung.
 * Turniere "ohne" stehen unter "Weitere Turniere", bekommen keine Nummer und
 * zaehlen nicht in Gesamtwertung, Serien-Zahlen und Spielerliste. Gibt es NUR
 * Turniere ohne Gesamtwertung, zeigt die Seite einfach eine Turnier-Uebersicht.
 *
 * ══ AM EINFACHSTEN: ALLES IM BLATT "online-turniere" (data/online-turniere.csv) ══
 * In der pages-Zelle steht dann nur noch der Platzhalter
 *     <div class="online-turniere" data-quelle="data/online-turniere.csv"></div>
 * und das Blatt ist eine Matrix - eine Zeile pro Turnier, dazu wahlweise eine
 * Einstellungszeile pro Serie (Zeile OHNE Link):
 *   serie          Name der Serie. Leer = wie die Zeile darueber.
 *   link           Lichess-Link (swiss/… oder tournament/…). Leer = Einstellungszeile.
 *   gesamtwertung  Einstellungszeile: ja = Serie hat eine Gesamtwertung (alle zaehlen,
 *                  ausser Turniere mit "nein"). Ohne Einstellung zaehlen nur Turniere
 *                  mit "ja" - und nur dann gibt es eine Gesamtwertung.
 *   punkte, teilnahme, streich, kurzname, beschreibung   nur Einstellungszeile
 *   anzahl         geplante Turniere der ganzen Serie (fuer "Wer kann noch gewinnen?"),
 *                  freiwillig, nur Einstellungszeile
 *   werbung        nein = nie im Countdown-Hinweis auf den anderen Seiten
 *   bild           Bild der Serie (Link oder assets/…-Pfad, wie bei News/Terminen):
 *                  im Kopf der Serie, auf ihrer Karte in der Uebersicht und im
 *                  Countdown-Reiter. Nur Einstellungszeile.
 *   team           Lichess-Team, dem man vorher beitreten muss (Link oder Kurzname,
 *                  z. B. https://lichess.org/team/schach-rheinfelden). In der
 *                  Einstellungszeile fuer alle Turniere der Serie, sonst je Turnier.
 *   anzeigen       nein = Zeile (Turnier oder ganze Serie) ausblenden
 *   notiz          frei, wird nicht angezeigt
 *
 * MEHRERE SERIEN: einfach mehrere Bloecke hintereinander in dieselbe Zelle,
 * jeder mit eigenem Namen und eigenen Einstellungen:
 *     <div class="online-turniere" data-serie="Jans Online-Turniere" …>…</div>
 *     <div class="online-turniere" data-serie="960 Series" data-wertung="nein">…</div>
 * Die Seite zeigt dann zuerst eine Karte pro Serie; ein Klick oeffnet die Serie.
 *
 * DIREKTE LINKS: Die Adresszeile zeigt immer, was gerade offen ist, und laesst
 * sich kopieren (oder per Knopf "🔗 Link"):
 *     ?page=online-turniere&serie=960-series                 Serie
 *     ?page=online-turniere&serie=960-series&bereich=spieler  Bereich (gesamt|turniere|spieler)
 *     ?page=online-turniere&turnier=AbCd1234&reiter=partien   Turnier (+ rangliste|kreuz|partien|statistik)
 *     …&turnier=AbCd1234&partie=XyZ98765&zug=24               eine Partie, Stellung nach Halbzug 24
 * "serie" ist der Name klein und mit Bindestrichen (oder data-id="…" am Block).
 * Die Zurueck-Taste des Browsers funktioniert dabei wie gewohnt.
 *
 *   data-serie      Name der Serie (Kopf und Serienkarte)
 *   data-id         Kurzname fuer Links (optional, sonst aus data-serie)
 *   data-punkte     Punkte fuer Platz 1, 2, 3 … (Vorgabe 10,8,6,5,4,3,2,1)
 *   data-teilnahme  Punkte fuer jede gespielte Teilnahme (Vorgabe 1)
 *   data-streich    Streichresultate in der Gesamtwertung (Vorgabe 0)
 *   data-wertung    "nein" = Serie OHNE Gesamtpunkte (Vorgabe "ja")
 *   data-modus      "einzel" = nur dieses eine Turnier zeigen,
 *                   "serie"  = immer als Serie zeigen.
 *                   Ohne Angabe: ein Link = Einzelturnier, mehrere = Serie.
 *
 * ══ WARUM ES SCHNELL BLEIBT ══
 * Lichess liefert Ranglisten und Partien nur gedrosselt aus - etwa 50 Spieler
 * und 20-30 Partien pro Sekunde. Ein grosses oeffentliches Arena-Turnier
 * (455 Spieler, 1177 Partien) braucht damit 10 Sekunden bzw. ueber eine
 * Minute. Die erste Fassung wartete, bis ALLES da war, und zeigte bis dahin
 * nur "wird geladen".
 *
 * Jetzt:
 *   1. Die Eckdaten aller Turniere kommen parallel (je ~50 ms) - die Seite
 *      steht sofort.
 *   2. Ranglisten laufen sichtbar ein, mit Fortschrittsanzeige.
 *   3. Partien werden erst geladen, wenn jemand sie braucht (Kreuztabelle,
 *      Partienliste, Kennzahlen), ebenfalls mit Fortschritt.
 *   4. Abgeschlossene Turniere merkt sich der Browser drei Tage lang.
 * Ein Vereinsturnier mit 15 Spielern ist so in unter einer Sekunde komplett.
 */
(function () {
    'use strict';

    const API = 'https://lichess.org/api';
    const VORGABE_PUNKTE = [10, 8, 6, 5, 4, 3, 2, 1];
    const VORGABE_TEILNAHME = 1;
    const CACHE_PRAEFIX = 'ot-v4:';
    const CACHE_DAUER = 3 * 24 * 3600 * 1000;      // siehe cacheLesen
    const ANALYSE_NEU = 3 * 3600 * 1000;             // solange nicht alle Partien analysiert sind: frueher nachsehen
    const PARTIEN_FELDER = '?moves=true&opening=true&clocks=true&evals=false&accuracy=true';
    const MAX_PARTIEN = 2000;                        // Obergrenze je Turnier
    const SWISS_LUECKE_MS = 20000;                   // neue Swiss-Runde ab dieser Pause
    const ANZEIGE_PARTIEN = 250;                     // Arena: so viele Partien je Seite
    const REMIS_STATUS = new Set(['draw', 'stalemate', 'threefoldRepetition', 'fiftyMoves', 'insufficientMaterialClaim']);
    const IGNORIERT = new Set(['aborted', 'noStart', 'created', 'started']);
    const NIE_BEGONNEN = new Set(['aborted', 'noStart', 'created']);   // angesetzt, aber nicht gespielt
    const PRUEFEN_BIS = 300;                         // bis zu so vielen Spielern wird jede Teilnahme an den Partien geprueft
    const LIVE_MS = 15000, RUHIG_MS = 60000, ANMELDUNG_MS = 120000;   // wie oft sich die offene Seite auffrischt
    const LIVE_BRETTER = 4;                          // Lichess erlaubt 8 gleichzeitige Zugstroeme je Anschluss
    const TEMPO = [{ t: '0.5x', ms: 1350 }, { t: '1x', ms: 750 }, { t: '2x', ms: 360 }];

    /* ═══════════════════════════════════════════════════════════════════
       KLEINKRAM
       ═══════════════════════════════════════════════════════════════════ */

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    const schluessel = n => String(n == null ? '' : n).trim().toLowerCase();

    /** 3.5 -> "3½", 12 -> "12" */
    function pkt(n) {
        const x = Math.round((Number(n) || 0) * 100) / 100;
        if (Math.abs((x % 1) - 0.5) < 0.001) { const g = Math.floor(x); return g === 0 ? '½' : g + '½'; }
        return Number.isInteger(x) ? String(x) : x.toFixed(1);
    }
    const dez = n => { const r = Math.round((Number(n) || 0) * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1); };

    function datumText(iso, mitZeit) {
        const d = new Date(iso);
        if (isNaN(d)) return '';
        const tag = d.toLocaleDateString('de-CH', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
        return mitZeit === false ? tag : tag + ' · ' + d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
    }
    const kurzDatum = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' }); };
    const uhrzeit = ms => { const d = new Date(ms); return isNaN(d) ? '–' : d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }); };

    function bedenkzeit(clock) {
        if (!clock) return '';
        const min = clock.limit / 60;
        return (min >= 1 ? String(Math.round(min * 10) / 10) : clock.limit + 's') + '+' + (clock.increment || 0);
    }

    function medaille(rang) { return rang === 1 ? '🥇' : rang === 2 ? '🥈' : rang === 3 ? '🥉' : String(rang); }
    /** "🥇 1. Platz" - wo die Medaille allein zu wenig sagt. */
    function platzText(rang) { return !isFinite(rang) ? '–' : (rang <= 3 ? medaille(rang) + ' ' : '') + rang + '. Platz'; }
    const titelTag = t => t ? '<span class="ot-titel">' + esc(t) + '</span>' : '';

    const ENDE = {
        mate: 'Matt', resign: 'Aufgabe', outoftime: 'Zeit', timeout: 'Verlassen', draw: 'Remis',
        stalemate: 'Patt', threefoldRepetition: 'Wiederholung', fiftyMoves: '50-Züge-Regel',
        insufficientMaterialClaim: 'Zu wenig Material', cheat: 'Fairplay', variantEnd: 'Variante'
    };

    /* Zwischenspeicher fuer ABGESCHLOSSENE Turniere, drei Tage lang. Ganz
       unveraenderlich sind auch sie nicht: Lichess entfernt Spieler mitunter
       nachtraeglich wegen Regelverstoss. Drei Tage spaeter zieht die Seite nach. */
    function cacheLesen(k, dauer) {
        try {
            const e = JSON.parse(localStorage.getItem(CACHE_PRAEFIX + k) || 'null');
            return e && e.zeit && Date.now() - e.zeit < (dauer ? dauer(e.daten) : CACHE_DAUER) ? e.daten : null;
        } catch (e) { return null; }
    }
    // Eintraege frueherer Fassungen aufraeumen
    try { Object.keys(localStorage).filter(k => /^ot-v[123]:/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) { /* gesperrt */ }
    function cacheSchreiben(k, v) {
        try {
            const s = JSON.stringify({ zeit: Date.now(), daten: v });
            // Riesige Arenen sprengen den Speicher des Browsers - dann eben nicht.
            if (s.length < 1500000) localStorage.setItem(CACHE_PRAEFIX + k, s);
        } catch (e) { /* voll oder privat */ }
    }

    /* ═══════════════════════════════════════════════════════════════════
       SCHACH: ZUEGE NACHSPIELEN (ohne Fremdbibliothek)
       Liest die Zugliste in Kurznotation (SAN) und baut daraus Stellung fuer
       Stellung. Rochade, en passant, Umwandlung und Fesselungen inklusive.
       ═══════════════════════════════════════════════════════════════════ */

    const Schach = (function () {
        const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
        const FILES = 'abcdefgh';
        const farbe = ch => ch ? (ch === ch.toUpperCase() ? 'w' : 'b') : null;
        const drin = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
        const feld = sq => { if (!sq || sq.length !== 2) return null; const c = FILES.indexOf(sq[0]), r = 8 - parseInt(sq[1], 10); return drin(r, c) ? { r, c } : null; };
        const name = (r, c) => drin(r, c) ? FILES[c] + (8 - r) : null;
        const kopie = b => b.map(z => z.slice());

        function fen(f) {
            const t = String(f || START).trim().split(/\s+/);
            const reihen = (t[0] || '').split('/');
            if (reihen.length !== 8) return fen(START);
            const brett = Array.from({ length: 8 }, () => Array(8).fill(null));
            for (let r = 0; r < 8; r++) {
                let c = 0;
                for (const ch of reihen[r]) {
                    if (ch >= '1' && ch <= '8') c += parseInt(ch, 10);
                    else if ('pnbrqkPNBRQK'.includes(ch) && c < 8) brett[r][c++] = ch;
                }
            }
            const ro = t[2] || '-';
            return { brett, zug: t[1] === 'b' ? 'b' : 'w', ro: { K: ro.includes('K'), Q: ro.includes('Q'), k: ro.includes('k'), q: ro.includes('q') }, ep: t[3] && t[3] !== '-' ? feld(t[3]) : null };
        }

        function koenig(b, f) { const z = f === 'w' ? 'K' : 'k'; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] === z) return { r, c }; return null; }

        function angegriffen(b, r, c, von) {
            const P = von === 'w' ? 'P' : 'p', pr = von === 'w' ? r + 1 : r - 1;
            if (drin(pr, c - 1) && b[pr][c - 1] === P) return true;
            if (drin(pr, c + 1) && b[pr][c + 1] === P) return true;
            const N = von === 'w' ? 'N' : 'n';
            for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) if (drin(r + dr, c + dc) && b[r + dr][c + dc] === N) return true;
            const K = von === 'w' ? 'K' : 'k';
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && drin(r + dr, c + dc) && b[r + dr][c + dc] === K) return true;
            const R = von === 'w' ? 'R' : 'r', Q = von === 'w' ? 'Q' : 'q', B = von === 'w' ? 'B' : 'b';
            const strahl = (richt, figuren) => {
                for (const [dr, dc] of richt) {
                    let nr = r + dr, nc = c + dc;
                    while (drin(nr, nc)) { const p = b[nr][nc]; if (p) { if (figuren.includes(p)) return true; break; } nr += dr; nc += dc; }
                }
                return false;
            };
            return strahl([[-1, 0], [1, 0], [0, -1], [0, 1]], [R, Q]) || strahl([[-1, -1], [-1, 1], [1, -1], [1, 1]], [B, Q]);
        }
        const imSchach = (b, f) => { const k = koenig(b, f); return !!k && angegriffen(b, k.r, k.c, f === 'w' ? 'b' : 'w'); };
        function frei(b, r1, c1, r2, c2) { const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1); let r = r1 + dr, c = c1 + dc; while (r !== r2 || c !== c2) { if (b[r][c] !== null) return false; r += dr; c += dc; } return true; }

        function erreicht(pos, fr, fc, tr, tc, typ, schlag) {
            const b = pos.brett, dr = tr - fr, dc = tc - fc, adr = Math.abs(dr), adc = Math.abs(dc), ziel = b[tr][tc];
            if (ziel && farbe(ziel) === pos.zug) return false;
            if (typ === 'P') {
                const dir = pos.zug === 'w' ? -1 : 1, start = pos.zug === 'w' ? 6 : 1;
                if (schlag) return dr === dir && adc === 1 && !!(ziel || (pos.ep && pos.ep.r === tr && pos.ep.c === tc));
                if (dc !== 0 || ziel !== null) return false;
                return dr === dir || (fr === start && dr === 2 * dir && b[fr + dir][fc] === null);
            }
            if (typ === 'N') return (adr === 2 && adc === 1) || (adr === 1 && adc === 2);
            if (typ === 'B') return adr === adc && adr > 0 && frei(b, fr, fc, tr, tc);
            if (typ === 'R') return (dr === 0 || dc === 0) && adr + adc > 0 && frei(b, fr, fc, tr, tc);
            if (typ === 'Q') return (adr === adc || dr === 0 || dc === 0) && adr + adc > 0 && frei(b, fr, fc, tr, tc);
            if (typ === 'K') return adr <= 1 && adc <= 1 && adr + adc > 0;
            return false;
        }

        function ziehe(pos, fr, fc, tr, tc, umw, roch) {
            const b = kopie(pos.brett), fig = b[fr][fc], ro = Object.assign({}, pos.ro);
            let ep = null;
            if (roch) {
                const z = pos.zug === 'w' ? 7 : 0;
                if (roch === 'kurz') { b[z][6] = fig; b[z][4] = null; b[z][5] = b[z][7]; b[z][7] = null; }
                else { b[z][2] = fig; b[z][4] = null; b[z][3] = b[z][0]; b[z][0] = null; }
            } else {
                if ((fig === 'P' || fig === 'p') && pos.ep && tr === pos.ep.r && tc === pos.ep.c && b[tr][tc] === null) b[fr][tc] = null;
                b[tr][tc] = umw ? (pos.zug === 'w' ? umw.toUpperCase() : umw.toLowerCase()) : fig;
                b[fr][fc] = null;
                if ((fig === 'P' || fig === 'p') && Math.abs(tr - fr) === 2) ep = { r: (fr + tr) / 2, c: fc };
            }
            if (fig === 'K') { ro.K = ro.Q = false; }
            if (fig === 'k') { ro.k = ro.q = false; }
            if ((fr === 7 && fc === 7) || (tr === 7 && tc === 7)) ro.K = false;
            if ((fr === 7 && fc === 0) || (tr === 7 && tc === 0)) ro.Q = false;
            if ((fr === 0 && fc === 7) || (tr === 0 && tc === 7)) ro.k = false;
            if ((fr === 0 && fc === 0) || (tr === 0 && tc === 0)) ro.q = false;
            return { brett: b, zug: pos.zug === 'w' ? 'b' : 'w', ro, ep };
        }

        function san(pos, roh) {
            const s = String(roh || '').trim().replace(/[+#!?]+$/g, '');
            if (!s) return null;
            const geg = pos.zug === 'w' ? 'b' : 'w', z = pos.zug === 'w' ? 7 : 0;
            const K = pos.zug === 'w' ? 'K' : 'k', R = pos.zug === 'w' ? 'R' : 'r', b = pos.brett;
            if (s === 'O-O' || s === '0-0') {
                if (b[z][4] !== K || b[z][7] !== R || b[z][5] || b[z][6]) return null;
                if ([4, 5, 6].some(c => angegriffen(b, z, c, geg))) return null;
                return { pos: ziehe(pos, z, 4, z, 6, null, 'kurz'), von: name(z, 4), nach: name(z, 6) };
            }
            if (s === 'O-O-O' || s === '0-0-0') {
                if (b[z][4] !== K || b[z][0] !== R || b[z][1] || b[z][2] || b[z][3]) return null;
                if ([4, 3, 2].some(c => angegriffen(b, z, c, geg))) return null;
                return { pos: ziehe(pos, z, 4, z, 2, null, 'lang'), von: name(z, 4), nach: name(z, 2) };
            }
            const m = s.match(/^([NBRQK])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=([NBRQ]))?$/);
            if (!m) return null;
            const typ = m[1] || 'P', df = m[2] ? FILES.indexOf(m[2]) : null, drk = m[3] ? 8 - parseInt(m[3], 10) : null;
            const ziel = feld(m[5]), suche = pos.zug === 'w' ? typ : typ.toLowerCase();
            if (!ziel) return null;
            for (let r = 0; r < 8; r++) {
                if (drk !== null && r !== drk) continue;
                for (let c = 0; c < 8; c++) {
                    if (df !== null && c !== df) continue;
                    if (b[r][c] !== suche || !erreicht(pos, r, c, ziel.r, ziel.c, typ, !!m[4])) continue;
                    const neu = ziehe(pos, r, c, ziel.r, ziel.c, m[6] || null, null);
                    if (!imSchach(neu.brett, pos.zug)) return { pos: neu, von: name(r, c), nach: m[5] };
                }
            }
            return null;
        }

        /** Alle Stellungen einer Partie. Bei unbekannten Zuegen (Varianten) bricht es sauber ab. */
        function nachspielen(zuege, startFen) {
            const tok = String(zuege || '').trim().split(/\s+/).filter(Boolean);
            let pos = fen(startFen || START);
            const bild = p => { const s = imSchach(p.brett, p.zug), k = s ? koenig(p.brett, p.zug) : null; return { schach: s, schachFeld: k ? name(k.r, k.c) : null }; };
            const stellungen = [Object.assign({ brett: kopie(pos.brett), von: null, nach: null }, bild(pos))];
            let hinweis = null, gelesen = 0;
            for (let i = 0; i < tok.length; i++) {
                const e = san(pos, tok[i]);
                if (!e) { hinweis = 'Ab Zug ' + (Math.floor(i / 2) + 1) + ' (' + tok[i] + ') kann das Brett nicht folgen (z. B. Schachvariante). Die Zugliste bleibt vollständig.'; break; }
                pos = e.pos;
                stellungen.push(Object.assign({ brett: kopie(pos.brett), von: e.von, nach: e.nach }, bild(pos)));
                gelesen++;
            }
            return { stellungen, zuege: tok, gelesen, hinweis };
        }
        return { nachspielen };
    })();

    /* Figuren als SVG (Satz im klassischen Turnierstil). */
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

    /* ═══════════════════════════════════════════════════════════════════
       LICHESS: LADEN
       ═══════════════════════════════════════════════════════════════════ */

    async function antwortPruefen(r) {
        if (r.status === 429) throw new Error('Lichess bittet um eine kurze Pause (zu viele Anfragen). Bitte in einer Minute neu laden.');
        if (r.status === 404) throw new Error('Turnier nicht gefunden – stimmt der Link?');
        if (!r.ok) throw new Error('Lichess antwortet nicht (' + r.status + ').');
    }

    /**
     * NDJSON zeilenweise lesen, waehrend es eintrifft - so laesst sich der
     * Fortschritt zeigen, statt stumm zu warten.
     */
    async function streamLesen(url, max, beiZahl, genug) {
        let r;
        try { r = await fetch(url, { headers: { Accept: 'application/x-ndjson' } }); }
        catch (e) { throw new Error('Keine Verbindung zu Lichess.'); }
        await antwortPruefen(r);
        const zeilen = [];
        let gekappt = false;
        const nimm = z => { z = z.trim(); if (!z) return; try { zeilen.push(JSON.parse(z)); } catch (e) { /* kaputte Zeile */ } };

        if (r.body && r.body.getReader && typeof TextDecoder !== 'undefined') {
            const leser = r.body.getReader(), dec = new TextDecoder('utf-8');
            let puffer = '';
            for (;;) {
                const { value, done } = await leser.read();
                if (done) break;
                puffer += dec.decode(value, { stream: true });
                const teile = puffer.split('\n');
                puffer = teile.pop() || '';
                teile.forEach(nimm);
                if (beiZahl) beiZahl(zeilen.length, zeilen);
                if (genug && genug(zeilen)) { try { await leser.cancel(); } catch (e) { /* egal */ } return { zeilen, gekappt: false, vorzeitig: true }; }
                if (zeilen.length >= max) { gekappt = true; try { await leser.cancel(); } catch (e) { /* egal */ } break; }
            }
            if (!gekappt) nimm(puffer);
        } else {
            String(await r.text()).split('\n').forEach(nimm);
        }
        if (zeilen.length > max) { zeilen.length = max; gekappt = true; }
        if (beiZahl) beiZahl(zeilen.length, zeilen);
        return { zeilen, gekappt };
    }

    /** Alle Lichess-Turnierlinks im Block, in Reihenfolge, ohne Doppelte, ohne auskommentierte. */
    function linksLesen(block) {
        const quelle = block.innerHTML.replace(/<!--[\s\S]*?-->/g, ' ')
            + ' ' + Array.from(block.querySelectorAll('a[href]')).map(a => a.href).join(' ');
        const muster = /lichess\.org\/(tournament|swiss)\/([A-Za-z0-9]{8})/g;
        const gesehen = new Set(), liste = [], treffer = [];
        let m;
        while ((m = muster.exec(quelle)) !== null) treffer.push({ m, ende: m.index + m[0].length });
        /* Ueberschriften "MIT GESAMTWERTUNG" / "OHNE GESAMTWERTUNG" teilen den Block
           in zwei Bereiche. Jeder Link gehoert zur letzten Ueberschrift davor. */
        const kopf = [], km = /\b(mit|ohne)\s+(?:gesamt\s*)?wertung/gi;
        while ((m = km.exec(quelle)) !== null) kopf.push({ pos: m.index, ohne: m[1].toLowerCase() === 'ohne' });
        treffer.forEach(t => {
            const typ = t.m[1] === 'swiss' ? 'swiss' : 'arena', uid = typ + ':' + t.m[2];
            if (gesehen.has(uid)) return;
            gesehen.add(uid);
            const k = kopf.filter(x => x.pos < t.m.index).pop();
            liste.push({ typ, id: t.m[2], uid, weitere: !!(k && k.ohne) });
        });
        return liste;
    }

    const pfad = t => t.typ === 'swiss' ? '/swiss/' : '/tournament/';

    async function infoLaden(link) {
        let r;
        try { r = await fetch(API + pfad(link) + link.id); } catch (e) { throw new Error('Keine Verbindung zu Lichess.'); }
        await antwortPruefen(r);
        const i = await r.json();
        const status = link.typ === 'swiss'
            ? (i.status === 'finished' ? 'fertig' : i.status === 'started' ? 'laeuft' : 'geplant')
            : (i.isFinished ? 'fertig' : i.secondsToStart > 0 ? 'geplant' : 'laeuft');
        return {
            uid: link.uid, typ: link.typ, id: link.id,
            url: 'https://lichess.org' + pfad(link) + link.id,
            name: i.fullName || i.name || link.id,
            start: i.startsAt,
            bedenkzeit: bedenkzeit(i.clock),
            dauer: link.typ === 'swiss' ? (i.nbRounds || '?') + ' Runden' : (i.minutes || '?') + ' Min.',
            runden: i.nbRounds || null,
            minuten: i.minutes || null,
            spielerZahl: i.nbPlayers || 0,
            partienZahl: i.stats && i.stats.games ? i.stats.games : null,
            status,
            alle: null,                           // Rangliste von Lichess, mit den nur Angemeldeten
            spieler: null, spielerGeladen: 0,     // Rangliste: nur wer gespielt hat (laeuft nach)
            ohnePartie: [], dabei: null, roh: null,
            partien: null, partienGeladen: 0, partienGekappt: false, partienLaeuft: null,
            fehler: null,
            // Gerade erst zu Ende: Lichess rechnet noch nach - dann nichts drei Tage lang merken.
            frisch: link.typ === 'arena' && i.minutes ? Date.now() < new Date(i.startsAt).getTime() + (i.minutes + 5) * 60000 : false,
            duelle: (i.duels || []).map(d => ({ id: d.id, namen: (d.p || []).map(p => p.n) })),
            regeln: regelnLesen(i),
            nurTeam: typeof i.teamMember === 'string' ? i.teamMember : '',   // Arena nur fuer ein Team
            weitere: !!link.weitere
        };
    }

    async function ranglisteLaden(t, beiZahl) {
        const gemerkt = t.status === 'fertig' ? cacheLesen('p:' + t.uid) : null;
        if (gemerkt) { t.alle = gemerkt; werHatGespielt(t); return; }
        const { zeilen } = await streamLesen(API + pfad(t) + t.id + '/results', 100000, (n, roh) => {
            // Schon waehrend des Ladens anzeigbar: Lichess liefert in Rangfolge,
            // die Spitze ist also sofort da.
            t.spielerTeil = roh.map(spielerAusErgebnis(t));
            if (beiZahl) beiZahl(n);
        });
        t.spielerTeil = null;
        t.alle = zeilen.map(spielerAusErgebnis(t));
        werHatGespielt(t);
        if (t.status === 'fertig' && !t.frisch) cacheSchreiben('p:' + t.uid, t.alle);
    }

    /**
     * Wer hat wirklich gespielt? Angemeldet sein genuegt nicht - und auch die Zahlen von
     * Lichess genuegen nicht: Wer gepaart wird und nicht erscheint, bekommt trotzdem eine
     * Leistungszahl, im Schweizer System sogar einen Punkt fuer ein Freilos. Sicher ist nur
     * die Partienliste: mindestens eine Partie, die auch begonnen wurde.
     * Solange die Partien fehlen (oder bei Riesenturnieren), gilt die Naeherung.
     * Die Plaetze werden ohne die Abwesenden gezaehlt.
     */
    const mitgespielt = p => !!(p.gespielt || p.leistung || p.punkte > 0);
    function werHatGespielt(t) {
        if (!t.alle) return;
        const sicher = !!(t.dabei && t.dabei.size && !t.partienGekappt);
        const spieler = [], ohne = [];
        t.alle.forEach(p => {
            const ja = (t.dabei && t.dabei.has(p.key)) || (sicher ? t.status === 'laeuft' && p.punkte > 0 : mitgespielt(p));
            if (ja) spieler.push(Object.assign({}, p, { rang: spieler.length + 1, gespielt: true })); else ohne.push(p);
        });
        t.spieler = spieler; t.ohnePartie = ohne; t.geprueft = sicher;
    }

    /** Wer hat sich fuer ein GEPLANTES Turnier schon angemeldet? (Lichess liefert sie
        vor dem Start in derselben Liste wie spaeter die Rangliste.) Nicht zwischengespeichert -
        Anmeldungen aendern sich laufend. */
    async function angemeldeteLaden(t) {
        const { zeilen } = await streamLesen(API + pfad(t) + t.id + '/results', 1000);
        t.angemeldet = zeilen.map(e => ({ name: e.username || e.name || '?', titel: e.title || '', rating: e.rating || 0 }))
            .sort((a, b) => (b.rating - a.rating) || a.name.localeCompare(b.name, 'de'));
        t.angemeldetZeit = Date.now();
        return t.angemeldet;
    }

    function spielerAusErgebnis(t) {
        return (e, i) => ({
            rang: Number(e.rank) || i + 1,
            name: e.username || 'Unbekannt',
            key: schluessel(e.username),
            titel: e.title || '',
            rating: Number(e.rating) || 0,
            punkte: Number(t.typ === 'swiss' ? e.points : e.score) || 0,
            feinwertung: t.typ === 'swiss' && e.tieBreak != null ? Number(e.tieBreak) : null,
            leistung: e.performance ? Number(e.performance) : null,
            pause: !!e.withdraw                       // nur waehrend des Turniers aussagekraeftig: Pausenknopf gedrueckt
        });
    }

    /* ═══════════════════════════════════════════════════════════════════
       EROEFFNUNGSNAMEN AUF DEUTSCH
       Lichess kennt sie nur englisch ("Sicilian Defense: Najdorf Variation").
       Gelaeufige Namen stehen in der Liste, der Rest folgt Regeln
       ("Najdorf Variation" -> "Najdorf-Variante"). Was keiner Regel folgt,
       bleibt, wie es ist. Gesucht werden kann nach beiden Namen.
       ═══════════════════════════════════════════════════════════════════ */
    const NAMEN_DE = {
        "Ruy Lopez": 'Spanische Partie', "Italian Game": 'Italienische Partie', "Scotch Game": 'Schottische Partie', "Vienna Game": 'Wiener Partie', "Russian Game": 'Russische Verteidigung', "Petrov's Defense": 'Russische Verteidigung',
        "Four Knights Game": 'Vierspringerspiel', "Three Knights Opening": 'Dreispringerspiel', "Two Knights Defense": 'Zweispringerspiel', "Bishop's Opening": 'Läuferspiel', "Center Game": 'Mittelgambit', "Center Game Accepted": 'Angenommenes Mittelgambit', "Danish Gambit": 'Nordisches Gambit', "Danish Gambit Accepted": 'Angenommenes Nordisches Gambit', "Danish Gambit Declined": 'Abgelehntes Nordisches Gambit',
        "King's Pawn Game": 'Königsbauernspiel', "King's Pawn Opening": 'Königsbauernspiel', "King's Knight Opening": 'Königsspringerspiel', "Queen's Pawn Game": 'Damenbauernspiel', "Queen's Pawn Opening": 'Damenbauernspiel',
        "Queen's Gambit": 'Damengambit', "Queen's Gambit Accepted": 'Angenommenes Damengambit', "Queen's Gambit Declined": 'Abgelehntes Damengambit', "King's Gambit": 'Königsgambit', "King's Gambit Accepted": 'Angenommenes Königsgambit', "King's Gambit Declined": 'Abgelehntes Königsgambit',
        "Sicilian Defense": 'Sizilianische Verteidigung', "Slav Defense": 'Slawische Verteidigung', "Semi-Slav Defense": 'Halbslawische Verteidigung', "Dutch Defense": 'Holländische Verteidigung', "Alekhine Defense": 'Aljechin-Verteidigung', "Grünfeld Defense": 'Grünfeld-Indische Verteidigung',
        "King's Indian Defense": 'Königsindische Verteidigung', "King's Indian Attack": 'Königsindischer Angriff', "Queen's Indian Defense": 'Damenindische Verteidigung', "Pseudo Queen's Indian Defense": 'Pseudo-Damenindische Verteidigung', "Nimzo-Indian Defense": 'Nimzoindische Verteidigung', "Bogo-Indian Defense": 'Bogoindische Verteidigung', "Old Indian Defense": 'Altindische Verteidigung', "East Indian Defense": 'Ostindische Verteidigung',
        "Benko Gambit": 'Wolga-Gambit', "Benko Gambit Accepted": 'Angenommenes Wolga-Gambit', "Benko Gambit Declined": 'Abgelehntes Wolga-Gambit', "Catalan Opening": 'Katalanische Eröffnung', "Polish Opening": 'Sokolski-Eröffnung', "Latvian Gambit": 'Lettisches Gambit', "Elephant Gambit": 'Elefantengambit', "Semi-Tarrasch Defense": 'Halb-Tarrasch-Verteidigung', "Rat Defense": 'Ratten-Verteidigung', "Lion Defense": 'Löwen-Verteidigung', "Hippopotamus Defense": 'Nilpferd-Verteidigung',
        "Main Line": 'Hauptvariante', "Exchange Variation": 'Abtauschvariante', "Advance Variation": 'Vorstossvariante', "Dragon Variation": 'Drachenvariante', "Accelerated Dragon": 'Beschleunigter Drache', "Accelerated Dragon Variation": 'Beschleunigte Drachenvariante', "Hyperaccelerated Dragon": 'Hyperbeschleunigter Drache', "Hyperaccelerated Pterodactyl": 'Hyperbeschleunigter Pterodaktylus', "Open": 'Offen', "Closed": 'Geschlossen', "Symmetrical Variation": 'Symmetrievariante', "Symmetrical Defense": 'Symmetrische Verteidigung', "Four Knights Variation": 'Vierspringervariante', "Two Knights Variation": 'Zweispringervariante', "Two Knights Attack": 'Zweispringerangriff', "Three Knights Variation": 'Dreispringervariante',
        "Fried Liver Attack": 'Fegatello-Angriff', "Anti-Fried Liver Defense": 'Anti-Fegatello-Verteidigung', "Knight Attack": 'Springerangriff', "Knight Variation": 'Springervariante', "King's Knight Variation": 'Königsspringer-Variante', "Queen's Knight Variation": 'Damenspringer-Variante', "Bishop's Gambit": 'Läufergambit', "King's Knight's Gambit": 'Springergambit', "Bishop Attack": 'Läuferangriff', "Queen's Bishop Attack": 'Damenläufer-Angriff', "Pin Variation": 'Fesselungsvariante', "Quiet Variation": 'Ruhige Variante', "Center Attack": 'Zentrumsangriff', "Center Variation": 'Zentrumsvariante', "Central Variation": 'Zentrumsvariante', "Fianchetto Variation": 'Fianchetto-Variante', "Wing Gambit": 'Flügelgambit', "Mainline": 'Hauptvariante', "Old Sicilian": 'Altsizilianisch', "Reversed Sicilian": 'Sizilianisch im Anzug', "Poisoned Pawn Variation": 'Variante mit dem vergifteten Bauern', "King's English Variation": 'Königsenglisch', "Anglo-Indian Defense": 'Anglo-Indische Verteidigung', "Queen Trade Variation": 'Damentausch-Variante', "Normal Defense": 'Normale Verteidigung', "Giuoco Piano": 'Giuoco Piano', "Declined": 'Abgelehnt', "Accepted": 'Angenommen', "Exchange": 'Abtausch', "Double Fianchetto Attack": 'Doppelfianchetto-Angriff', "Closed Variation": 'Geschlossene Variante'
    };
    const BEIWORT = {
        Classical: 'Klassisch', Modern: 'Modern', Old: 'Alt', Open: 'Offen', Closed: 'Geschlossen', Accelerated: 'Beschleunigt', Hyperaccelerated: 'Hyperbeschleunigt', Delayed: 'Verzögert', Deferred: 'Verzögert', Normal: 'Normal', Orthodox: 'Orthodox', Symmetrical: 'Symmetrisch', Traditional: 'Traditionell', Positional: 'Positionell', Improved: 'Verbessert', Reversed: 'Umgekehrt', Romantic: 'Romantisch', Quiet: 'Ruhig', Central: 'Zentral',
        Sicilian: 'Sizilianisch', French: 'Französisch', Spanish: 'Spanisch', Italian: 'Italienisch', English: 'Englisch', Scandinavian: 'Skandinavisch', Dutch: 'Holländisch', Slav: 'Slawisch', Indian: 'Indisch', Russian: 'Russisch', Polish: 'Polnisch', Hungarian: 'Ungarisch', Czech: 'Tschechisch', Swedish: 'Schwedisch', Danish: 'Dänisch', Norwegian: 'Norwegisch', Yugoslav: 'Jugoslawisch', Romanian: 'Rumänisch', Bulgarian: 'Bulgarisch', American: 'Amerikanisch', Austrian: 'Österreichisch', Portuguese: 'Portugiesisch', Scotch: 'Schottisch', Chinese: 'Chinesisch', Catalan: 'Katalanisch', Mexican: 'Mexikanisch', Baltic: 'Baltisch', Finnish: 'Finnisch', German: 'Deutsch', Lithuanian: 'Litauisch', Icelandic: 'Isländisch',
        Berlin: 'Berliner', Vienna: 'Wiener', London: 'Londoner', Budapest: 'Budapester', Moscow: 'Moskauer', Leningrad: 'Leningrader', Prague: 'Prager', Paris: 'Pariser', Belgrade: 'Belgrader', Amsterdam: 'Amsterdamer', Scheveningen: 'Scheveninger', Hamburg: 'Hamburger', Leipzig: 'Leipziger', Stockholm: 'Stockholmer', Argentine: 'Argentinisch', Riga: 'Rigaer', Dresden: 'Dresdner'
    };
    // Hauptwort -> [deutsch, Endung des Beiworts]
    const HAUPTWORT = { Variation: ['Variante', 'e'], Line: ['Variante', 'e'], Defense: ['Verteidigung', 'e'], Defence: ['Verteidigung', 'e'], Opening: ['Eröffnung', 'e'], Game: ['Partie', 'e'], Attack: ['Angriff', 'er'], Counterattack: ['Gegenangriff', 'er'], Formation: ['Aufbau', 'er'], Setup: ['Aufbau', 'er'], System: ['System', 'es'], Gambit: ['Gambit', 'es'], Countergambit: ['Gegengambit', 'es'], Trap: ['Falle', 'e'] };
    function namensteilDeutsch(s) {
        if (NAMEN_DE[s]) return NAMEN_DE[s];
        s = s.replace(/ Complex\b/, '');
        const m = s.match(/^(?:(.+?) )??([A-Z][a-z]+)(?: (Accepted|Declined))?$/), h = m && HAUPTWORT[m[2]];
        if (!h) return s.replace(/^with /, 'mit ');
        const beugen = b => /er$/.test(b) ? b : b + h[1], vorne = [], rest = (m[1] || '').split(' ').filter(Boolean);
        if (m[3]) vorne.push(beugen(m[3] === 'Accepted' ? 'Angenommen' : 'Abgelehnt'));
        while (rest.length && BEIWORT[rest[0]]) { const b = BEIWORT[rest.shift()]; vorne.push(/er$/.test(b) ? b : vorne.length ? beugen(b).toLowerCase() : beugen(b)); }
        const FIGUR = { Bishop: 'Läufer', Bishops: 'Läufer', Knight: 'Springer', Knights: 'Springer', Rook: 'Turm', Pawn: 'Bauern', Pawns: 'Bauern', Center: 'Zentrums', Queen: 'Damen', King: 'Königs' };
        const name = rest.map(w => FIGUR[w] || w).join('-').replace(/^(King's|Queen's)-(Läufer|Springer|Turm|Bauern)/, (_, k, x) => (k[0] === 'K' ? 'Königs' : 'Damen') + x.toLowerCase()).replace(/^King's/, 'Königs').replace(/^Queen's/, 'Damen').replace(/['’]s\b/g, '').replace(/['’]$/, '');
        return vorne.concat(name ? name + '-' + h[0] : h[0]).join(' ');
    }
    const eroeffnungDeutsch = name => String(name || '').split(': ').map(t => t.split(', ').map(namensteilDeutsch).join(', ')).join(': ');
    /** Zuege in deutscher Notation (S = Springer, L = Laeufer ...), nur fuer die Anzeige. */
    const sanDeutsch = san => String(san || '').replace(/^[KQRBN]/, b => ({ K: 'K', Q: 'D', R: 'T', B: 'L', N: 'S' }[b])).replace(/=([QRBN])/, (_, b) => '=' + { Q: 'D', R: 'T', B: 'L', N: 'S' }[b]);

    function partieNormalisieren(g, t) {
        if (IGNORIERT.has(g.status)) return null;
        const w = g.players && g.players.white || {}, s = g.players && g.players.black || {};
        const nameVon = p => (p.user && (p.user.name || p.user.id)) || p.name || (p.aiLevel ? 'Stockfish ' + p.aiLevel : 'Unbekannt');
        let ergebnis = null;
        if (g.winner === 'white') ergebnis = 'white';
        else if (g.winner === 'black') ergebnis = 'black';
        else ergebnis = 'draw';
        const wR = Number(w.rating) || 0, sR = Number(s.rating) || 0;
        let upset = 0;
        if (ergebnis === 'white' && wR && sR > wR) upset = sR - wR;
        if (ergebnis === 'black' && sR && wR > sR) upset = wR - sR;
        const zuege = typeof g.moves === 'string' ? g.moves.trim() : '';
        const uhr = g.uhr || [restzeit(g.clocks, 0), restzeit(g.clocks, 1)], ende = Number(g.ende || g.lastMoveAt) || 0;
        const genau = p => p.analysis && typeof p.analysis.accuracy === 'number' ? p.analysis.accuracy : null;
        const halbzuege = zuege ? zuege.split(/\s+/).length : 0;
        return {
            id: String(g.id), zeit: Number(g.createdAt) || 0, status: g.status, ende: ENDE[g.status] || 'Beendet',
            ergebnis, upset, zuege, zugzahl: Math.ceil(halbzuege / 2),
            startFen: g.initialFen && g.initialFen !== 'startpos' ? g.initialFen : null,
            white: { name: nameVon(w), key: schluessel(nameVon(w)), titel: (w.user && w.user.title) || '', rating: wR, diff: typeof w.ratingDiff === 'number' ? w.ratingDiff : null },
            black: { name: nameVon(s), key: schluessel(nameVon(s)), titel: (s.user && s.user.title) || '', rating: sR, diff: typeof s.ratingDiff === 'number' ? s.ratingDiff : null },
            eco: (g.opening && g.opening.eco) || '–', eroeffnung: eroeffnungDeutsch(g.opening && g.opening.name), eroeffnungEn: (g.opening && g.opening.name) || '',
            genau: { white: genau(w), black: genau(s) }, berserk: { white: !!w.berserk, black: !!s.berserk },
            uhr: { white: uhr[0], black: uhr[1] }, dauer: ende > g.createdAt ? ende - g.createdAt : 0,
            runde: null, turnier: t.name, tid: t.id
        };
    }

    /** Partien erst laden, wenn jemand sie braucht. Mehrfache Anfragen teilen sich denselben Abruf. */
    function partienLaden(t, beiZahl) {
        if (t.partien) return Promise.resolve(t.partien);
        if (t.partienLaeuft) return t.partienLaeuft;
        t.partienLaeuft = (async () => {
            const unanalysiert = d => d.roh.length <= 400 && d.roh.some(g => !IGNORIERT.has(g.status) && !((g.players || {}).white || {}).analysis);
            const gemerkt = t.status === 'fertig' ? cacheLesen('g:' + t.uid, d => unanalysiert(d) ? ANALYSE_NEU : CACHE_DAUER) : null;
            let roh, gekappt = false;
            if (gemerkt) roh = gemerkt.roh, gekappt = gemerkt.gekappt;
            else {
                const r = await streamLesen(API + pfad(t) + t.id + '/games' + PARTIEN_FELDER,
                    MAX_PARTIEN, (n, roh) => { t.partienGeladen = n; t.partienTeilRoh = roh; if (beiZahl) beiZahl(n); });
                roh = r.zeilen.map(rohKurz);
                gekappt = r.gekappt;
                t.analyseZeit = Date.now();
                if (t.status === 'fertig' && !t.frisch) cacheSchreiben('g:' + t.uid, { roh, gekappt });
            }
            return partienSetzen(t, roh, gekappt);
        })().catch(e => { t.partienLaeuft = null; throw e; });
        return t.partienLaeuft;
    }
    // Nur das Noetige merken - die Rohdaten sind sonst viermal so gross.
    // Von den Uhren bleibt nur der Schlussstand: abwechselnd Weiss und Schwarz, in Hundertstelsekunden.
    const restzeit = (c, seite) => { if (!Array.isArray(c) || c.length < 2) return null; const i = c.length - 1; return c[i % 2 === seite ? i : i - 1]; };
    const rohKurz = g => ({ id: g.id, createdAt: g.createdAt, ende: g.lastMoveAt, uhr: [restzeit(g.clocks, 0), restzeit(g.clocks, 1)], variant: g.variant, status: g.status, winner: g.winner, moves: g.moves, initialFen: g.initialFen, opening: g.opening && { eco: g.opening.eco, name: g.opening.name },
        players: { white: g.players && g.players.white, black: g.players && g.players.black } });

    /** Rohdaten uebernehmen: Partienliste, Runden und wer mitgespielt hat. */
    function partienSetzen(t, roh, gekappt) {
            t.roh = new Map(roh.map(g => [g.id, g]));
            t.dabei = new Set();
            roh.forEach(g => { if (!NIE_BEGONNEN.has(g.status)) ['white', 'black'].forEach(f => { const u = g.players && g.players[f] && g.players[f].user; if (u) t.dabei.add(schluessel(u.name || u.id)); }); });
            const partien = roh.map(g => partieNormalisieren(g, t)).filter(Boolean);
            if (t.typ === 'swiss') {
                /* Lichess nennt die Swiss-Runde nicht. Alle Partien einer Runde werden
                   aber im selben Augenblick angesetzt - eine Pause von mehr als
                   20 Sekunden ist die naechste Runde. Geprueft an einem echten
                   16-Runden-Turnier: genau 16 Runden, niemand doppelt je Runde. */
                const chrono = partien.slice().sort((a, b) => a.zeit - b.zeit);
                let runde = 0, vorher = -Infinity;
                chrono.forEach(p => { if (p.zeit - vorher > SWISS_LUECKE_MS) runde++; vorher = p.zeit; p.runde = runde; });
            }
            partien.sort((a, b) => b.zeit - a.zeit);
            t.partienTeilRoh = null;
            t.partien = partien;
            t.partienGekappt = gekappt;
            werHatGespielt(t);
            return partien;
    }

    /** Laufendes Turnier: nur das Neue holen. Eine Arena liefert die neuesten Partien zuerst -
        sobald alle zuletzt offenen und eine laengst bekannte gelesen sind, ist Schluss. */
    async function partienNachladen(t) {
        if (!t.partien) return partienLaden(t);
        const offen = new Set(Array.from(t.roh.values()).filter(g => g.status === 'started' || g.status === 'created').map(g => g.id)), alt = t.roh;
        const genug = t.typ !== 'arena' ? null : zeilen => {
            const da = new Set(zeilen.map(g => g.id));
            return Array.from(offen).every(id => da.has(id)) && zeilen.some(g => alt.has(g.id) && !offen.has(g.id));
        };
        const r = await streamLesen(API + pfad(t) + t.id + '/games' + PARTIEN_FELDER, MAX_PARTIEN, null, genug);
        const neu = new Map(r.vorzeitig ? alt : []);
        r.zeilen.forEach(g => neu.set(g.id, rohKurz(g)));
        return partienSetzen(t, Array.from(neu.values()), r.gekappt);
    }

    /** Beendetes Turnier: Sind inzwischen weitere Partien analysiert? true, wenn etwas dazukam. */
    const ohneAnalyse = t => t.status === 'fertig' && t.partien && !t.partienGekappt && t.roh.size <= 400 && t.partien.some(g => g.genau.white == null);
    async function analysenNachladen(t) {
        const zahl = () => t.partien.filter(g => g.genau.white != null).length, vorher = zahl();
        t.analyseZeit = Date.now();
        const r = await streamLesen(API + pfad(t) + t.id + '/games' + PARTIEN_FELDER, MAX_PARTIEN);
        if (r.gekappt || r.zeilen.length < t.roh.size) return false;      // unvollstaendig: lieber das Alte behalten
        const roh = r.zeilen.map(rohKurz);
        partienSetzen(t, roh, false);
        if (!t.frisch) cacheSchreiben('g:' + t.uid, { roh, gekappt: false });
        return zahl() !== vorher;
    }

    /** Stand eines Turniers neu holen. "mitPartien": auch die Partien (wenn es gerade offen ist). */
    async function turnierAuffrischen(t, mitPartien) {
        const n = await infoLaden(t);
        const vorher = t.status;
        ['name', 'start', 'dauer', 'minuten', 'runden', 'bedenkzeit', 'spielerZahl', 'partienZahl', 'status', 'duelle', 'regeln', 'nurTeam', 'frisch'].forEach(k => { t[k] = n[k]; });
        if (vorher !== 'fertig' && t.status === 'fertig') { t.frisch = true; t.nachlauf = 2; }
        else if (t.nachlauf) { t.nachlauf--; t.frisch = true; }
        if (t.status === 'geplant') return;
        t.angemeldet = null; t.fehler = null;
        await ranglisteLaden(t);
        if (t.partienLaeuft && !t.partien) await t.partienLaeuft.catch(() => {});
        else if (mitPartien || t.partien) await partienNachladen(t);
    }
    /** Kurzfassung des Stands - nur wenn sie sich aendert, wird neu gezeichnet. */
    const standBild = t => JSON.stringify([t.status, t.name, t.spielerZahl, (t.alle || []).map(p => [p.key, p.punkte, p.leistung, p.pause]), t.partien ? t.partien.length : t.partienZahl, (t.angemeldet || []).map(p => p.name), t.spieler ? t.spieler.length : null]);

    /* ═══════════════════════════════════════════════════════════════════
       AUSWERTUNG
       ═══════════════════════════════════════════════════════════════════ */

    /** Je Spieler: Bilanz, Farben, Gegner-Schnitt, Partienliste. */
    function spielerStatistik(partien) {
        const map = new Map();
        const hol = p => {
            if (!map.has(p.key)) map.set(p.key, { name: p.name, key: p.key, titel: p.titel, rating: p.rating, s: 0, r: 0, n: 0, wPartien: 0, wPkt: 0, sPartien: 0, sPkt: 0, gegner: [], liste: [] });
            return map.get(p.key);
        };
        partien.slice().sort((a, b) => a.zeit - b.zeit).forEach(g => {
            const w = hol(g.white), s = hol(g.black);
            const wE = g.ergebnis === 'white' ? 'S' : g.ergebnis === 'draw' ? 'R' : 'N';
            const sE = g.ergebnis === 'black' ? 'S' : g.ergebnis === 'draw' ? 'R' : 'N';
            w.liste.push({ g, farbe: 'white', gegner: g.black, e: wE });
            s.liste.push({ g, farbe: 'black', gegner: g.white, e: sE });
            if (g.black.rating) w.gegner.push(g.black.rating);
            if (g.white.rating) s.gegner.push(g.white.rating);
            w.wPartien++; s.sPartien++;
            const zaehl = (x, e, feld) => { if (e === 'S') { x.s++; x[feld] += 1; } else if (e === 'R') { x.r++; x[feld] += 0.5; } else x.n++; };
            zaehl(w, wE, 'wPkt'); zaehl(s, sE, 'sPkt');
        });
        return map;
    }
    const schnitt = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;

    function kreuzMatrix(partien) {
        const m = new Map();
        partien.slice().sort((a, b) => a.zeit - b.zeit).forEach(g => {
            const add = (zeile, spalte, farbe) => {
                const k = zeile + '|' + spalte;
                if (!m.has(k)) m.set(k, { partien: [], pz: 0, ps: 0, punkte: [] });
                const z = m.get(k);
                let e;
                if (g.ergebnis === 'draw') { z.pz += 0.5; z.ps += 0.5; e = 'R'; }
                else if (g.ergebnis === farbe) { z.pz += 1; e = 'S'; }
                else { z.ps += 1; e = 'N'; }
                z.punkte.push(e);
                z.partien.push({ g, farbe, e });
            };
            add(g.white.key, g.black.key, 'white');
            add(g.black.key, g.white.key, 'black');
        });
        return m;
    }

    /**
     * Gesamtwertung ueber alle ABGESCHLOSSENEN Turniere.
     *   modus "platz":  Platzierungspunkte + Teilnahmepunkt
     *   modus "punkte": die im Turnier erzielten Punkte
     * Streichresultate: Es zaehlen die besten (Anzahl - streich) Turniere;
     * ein verpasstes Turnier zaehlt als 0 und ist damit zuerst gestrichen.
     * Wer sich anmeldet und keine Partie spielt, bekommt nichts (siehe werHatGespielt).
     */
    function gesamtwertung(turniere, cfg, modus, streich) {
        const liste = turniere.filter(t => t.status === 'fertig' && t.spieler && !t.weitere);
        const behalten = Math.max(1, liste.length - Math.min(streich, Math.max(0, liste.length - 1)));
        const map = new Map();
        liste.forEach((t, ti) => {
            t.spieler.forEach(p => {
                if (!mitgespielt(p)) return;
                if (!map.has(p.key)) map.set(p.key, { name: p.name, key: p.key, titel: p.titel, rating: p.rating, zellen: Array(liste.length).fill(null) });
                const e = map.get(p.key);
                if (p.titel) e.titel = p.titel;
                const wert = modus === 'punkte' ? p.punkte : (cfg.punkte[p.rang - 1] || 0) + cfg.teilnahme;
                e.zellen[ti] = { wert, rang: p.rang, gestrichen: false };
            });
        });
        const zeilen = Array.from(map.values()).map(e => {
            const sortiert = e.zellen.map((z, i) => ({ i, v: z ? z.wert : 0 })).sort((a, b) => b.v - a.v);
            const zaehlt = new Set(sortiert.slice(0, behalten).map(x => x.i));
            let summe = 0, teil = 0, siege = 0, podest = 0;
            e.zellen.forEach((z, i) => {
                if (!z) return;
                teil++;
                if (z.rang === 1) siege++;
                if (z.rang <= 3) podest++;
                if (zaehlt.has(i)) summe += z.wert; else z.gestrichen = true;
            });
            return Object.assign(e, { summe: Math.round(summe * 100) / 100, teil, siege, podest });
        });
        zeilen.sort((a, b) => (b.summe - a.summe) || (b.siege - a.siege) || (b.podest - a.podest) || (b.teil - a.teil) || a.name.localeCompare(b.name, 'de'));
        // Gleichstand teilt sich den Platz.
        zeilen.forEach((z, i) => {
            const v = zeilen[i - 1];
            z.rang = v && v.summe === z.summe && v.siege === z.siege && v.podest === z.podest ? v.rang : i + 1;
        });
        return { zeilen, turniere: liste, gestrichenZahl: liste.length - behalten };
    }

    /* ═══════════════════════════════════════════════════════════════════
       GEMEINSAME BAUSTEINE
       ═══════════════════════════════════════════════════════════════════ */

    function ergebnisText(g) { return g.ergebnis === 'white' ? '1 – 0' : g.ergebnis === 'black' ? '0 – 1' : '½ – ½'; }
    function diffText(d) { if (typeof d !== 'number' || !d) return ''; return '<span class="ot-diff ' + (d > 0 ? 'plus' : 'minus') + '">' + (d > 0 ? '+' : '') + d + '</span>'; }

    function partieZeile(g) {
        const w = g.ergebnis === 'white', s = g.ergebnis === 'black';
        return '<div class="ot-partie">'
            + '<div class="ot-partie-zeit">' + (g.runde ? 'Runde ' + g.runde : uhrzeit(g.zeit)) + '<small>' + g.zugzahl + ' Züge</small></div>'
            + '<div class="ot-partie-spieler">'
            + '<button type="button" class="ot-spielerknopf' + (w ? ' gewinner' : s ? ' verlierer' : '') + '" data-ot-spieler="' + esc(g.white.key) + '">'
            + '<span class="ot-punkt weiss"></span>' + titelTag(g.white.titel) + esc(g.white.name) + ' <small>' + (g.white.rating || '') + '</small>' + diffText(g.white.diff) + '</button>'
            + '<span class="ot-ergebnis-pille ' + (g.ergebnis === 'draw' ? 'remis' : 'entschieden') + '">' + ergebnisText(g) + '</span>'
            + '<button type="button" class="ot-spielerknopf' + (s ? ' gewinner' : w ? ' verlierer' : '') + '" data-ot-spieler="' + esc(g.black.key) + '">'
            + '<span class="ot-punkt schwarz"></span>' + titelTag(g.black.titel) + esc(g.black.name) + ' <small>' + (g.black.rating || '') + '</small>' + diffText(g.black.diff) + '</button>'
            + '</div>'
            + '<div class="ot-partie-eroeffnung"><span><span class="ot-eco">' + esc(g.eco) + '</span> ' + esc(g.eroeffnung) + '</span>'
            + '<small>' + esc(g.ende) + (g.genau.white != null && g.genau.black != null ? ' · <span title="Genauigkeit von Weiss und Schwarz laut Computeranalyse auf Lichess">Genauigkeit ' + g.genau.white + ' % / ' + g.genau.black + ' %</span>' : '') + (g.upset >= 100 ? ' · <span class="ot-upset">Überraschung +' + g.upset + '</span>' : '') + '</small></div>'
            + '<div class="ot-partie-knoepfe"><button type="button" class="ot-knopf" data-ot-brett="' + esc(g.id) + '">▶ Nachspielen</button></div>'
            + '</div>';
    }

    function wdlBalken(s, r, n, legende) {
        const sum = s + r + n || 1;
        return '<div class="ot-wdl"><i class="s" style="width:' + (s / sum * 100) + '%"></i><i class="r" style="width:' + (r / sum * 100) + '%"></i><i class="n" style="width:' + (n / sum * 100) + '%"></i></div>'
            + (legende ? '<div class="ot-wdl-legende">' + legende + '</div>' : '');
    }

    function csvHerunterladen(name, zeilen) {
        const zelle = v => { const s = String(v == null ? '' : v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
        const blob = new Blob(['﻿' + zeilen.map(z => z.map(zelle).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }

    /* ═══════════════════════════════════════════════════════════════════
       FENSTER: BRETT, DIREKTVERGLEICH, SPIELER-DOSSIER
       Einmal fuer die ganze Seite angelegt, von allen Serien benutzt.
       ═══════════════════════════════════════════════════════════════════ */

    const Fenster = (function () {
        let gebaut = false;
        const brett = { partie: null, st: [], zuege: [], gelesen: 0, ply: 0, gedreht: false, laeuft: false, tempo: 1, timer: null };
        const $ = id => document.getElementById(id);

        function bauen() {
            if (gebaut) return;
            gebaut = true;
            const html =
                '<div class="ot-modal" id="ot-brett-modal" role="dialog" aria-modal="true" aria-labelledby="ot-brett-titel" hidden>'
                + '<div class="ot-modal-box ot-brett-box"><div class="ot-modal-kopf"><div class="ot-modal-kopf-text"><span class="ot-eco" id="ot-brett-eco"></span>'
                + '<h3 id="ot-brett-titel">Partie</h3></div><button type="button" class="ot-knopf ot-zu" data-ot-zu aria-label="Schliessen">✕</button></div>'
                + '<div class="ot-modal-inhalt"><div id="ot-brett-hinweis" class="ot-hinweisbox" hidden></div>'
                + '<div class="ot-brett-layout"><div class="ot-brett-spalte">'
                + '<div class="ot-brett-spieler" id="ot-brett-oben"></div><div class="ot-brett-rahmen"><div class="ot-waage" id="ot-waage" hidden><i></i><span></span></div><div class="ot-brett" id="ot-brett" aria-label="Schachbrett"></div></div><div class="ot-brett-spieler" id="ot-brett-unten"></div>'
                + '<div class="ot-brett-steuer"><div>'
                + '<button type="button" class="ot-knopf" data-ot-b="anfang" title="Anfang (Pos1)">|◀</button>'
                + '<button type="button" class="ot-knopf" data-ot-b="zurueck" title="Zurück (← oder Mausrad)">◀</button>'
                + '<button type="button" class="ot-knopf ot-knopf-gold" data-ot-b="spielen" id="ot-brett-spielen" title="Abspielen (Leertaste)">Abspielen</button>'
                + '<button type="button" class="ot-knopf" data-ot-b="vor" title="Weiter (→ oder Mausrad)">▶</button>'
                + '<button type="button" class="ot-knopf" data-ot-b="ende" title="Ende">▶|</button></div><div>'
                + '<button type="button" class="ot-knopf" data-ot-b="tempo" id="ot-brett-tempo" title="Tempo">1x</button>'
                + '<button type="button" class="ot-knopf" data-ot-b="drehen" title="Brett drehen (F)">⇅ Drehen</button>'
                + '<button type="button" class="ot-knopf" data-ot-b="fehler" title="Zum nächsten Fehler (N)" hidden>Nächster Fehler</button>'
                + '<button type="button" class="ot-knopf" data-ot-b="ton"></button></div></div></div>'
                + '<div class="ot-zuege-panel"><div id="ot-brett-meta" class="ot-zuege-meta"></div><div id="ot-brett-analyse" class="ot-analyse"></div><div id="ot-zuege" class="ot-zuege"></div><p id="ot-brett-wort" class="ot-wort" aria-live="polite"></p>'
                + '<div class="ot-zuege-fuss"><span id="ot-brett-ply">Zug 0 / 0</span><span>'
                + '<button type="button" class="ot-knopf" data-ot-b="link">Link zur Partie</button> '
                + '<button type="button" class="ot-knopf" data-ot-b="pgn">PGN kopieren</button> '
                + '<a id="ot-brett-lichess" target="_blank" rel="noopener">Auf Lichess ↗</a></span></div></div>'
                + '</div></div></div></div>'

                + '<div class="ot-modal" id="ot-h2h-modal" role="dialog" aria-modal="true" aria-labelledby="ot-h2h-titel" hidden>'
                + '<div class="ot-modal-box ot-h2h-box"><div class="ot-modal-kopf"><div class="ot-modal-kopf-text"><small>Direktvergleich</small><h3 id="ot-h2h-titel"></h3></div>'
                + '<button type="button" class="ot-knopf ot-zu" data-ot-zu aria-label="Schliessen">✕</button></div><div class="ot-modal-inhalt" id="ot-h2h-inhalt"></div></div></div>'

                + '<div class="ot-modal ot-schublade" id="ot-dossier" role="dialog" aria-modal="true" aria-labelledby="ot-dossier-titel" hidden>'
                + '<div class="ot-modal-box ot-dossier-box"><div class="ot-modal-kopf"><div class="ot-modal-kopf-text" id="ot-dossier-kopf"></div>'
                + '<button type="button" class="ot-knopf ot-zu" data-ot-zu aria-label="Schliessen">✕</button></div><div class="ot-modal-inhalt" id="ot-dossier-inhalt"></div></div></div>';
            document.body.insertAdjacentHTML('beforeend', html);

            document.querySelectorAll('.ot-modal').forEach(m => {
                m.addEventListener('click', ev => {
                    if (ev.target === m || ev.target.closest('[data-ot-zu]')) zu(m.id);
                });
            });
            $('ot-brett-modal').addEventListener('click', ev => {
                const b = ev.target.closest('[data-ot-b]');
                if (b) brettAktion(b.dataset.otB);
                const z = ev.target.closest('[data-ot-ply]');
                if (z) { stopp(); brett.ply = Number(z.dataset.otPly); zeichneBrett(); }
                const k = ev.target.closest('#ot-kurve svg');
                if (k) { const r = k.getBoundingClientRect(); stopp(); brett.ply = Math.round((ev.clientX - r.left) / (r.width || 1) * (brett.st.length - 1)); zeichneBrett(); }
            });
            // Mausrad ueber dem Brett: nach unten = naechster Zug, nach oben = zurueck. Eine Raste ist ein
            // Zug; feine Schritte vom Touchpad werden gesammelt. Mit Strg bleibt es der Zoom des Browsers.
            let rad = 0, radZeit = 0, radZug = 0;
            document.querySelector('#ot-brett-modal .ot-brett-rahmen').addEventListener('wheel', ev => {
                if (ev.ctrlKey || !ev.deltaY) return;
                ev.preventDefault();
                const jetzt = Date.now(), d = ev.deltaY * (ev.deltaMode === 1 ? 33 : ev.deltaMode === 2 ? 400 : 1);
                if (jetzt - radZeit > 250 || d * rad < 0) rad = 0;
                radZeit = jetzt; rad += d;
                if (Math.abs(rad) < 40 || jetzt - radZug < 45) return;
                radZug = jetzt; const vor = rad > 0; rad = 0;
                if (vor ? brett.ply < brett.st.length - 1 : brett.ply > 0) brettAktion(vor ? 'vor' : 'zurueck');
            }, { passive: false });
            // Zurueck von Lichess: Ist die Partie inzwischen analysiert?
            document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('ot-brett-modal').hidden && brett.partie && brett.d && !brett.d.ev) datenHolen(brett.partie, true); });
            window.addEventListener('resize', () => { if (!$('ot-brett-modal').hidden && brett.d) kurve(); });
            document.addEventListener('keydown', ev => {
                const offen = Array.from(document.querySelectorAll('.ot-modal:not([hidden])')).pop();
                if (!offen) return;
                if (ev.key === 'Escape') { zu(offen.id); return; }
                if (offen.id !== 'ot-brett-modal') return;
                const tag = (ev.target.tagName || '').toLowerCase();
                if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
                const k = { ArrowLeft: 'zurueck', ArrowRight: 'vor', Home: 'anfang', End: 'ende', ' ': 'spielen', f: 'drehen', F: 'drehen', n: 'fehler', N: 'fehler' }[ev.key];
                if (k) { ev.preventDefault(); brettAktion(k); }
            });
        }

        function auf(id) {
            bauen();
            const m = $(id);
            if (m.hidden) {
                m._vorher = document.activeElement;
                document.body.appendChild(m);      // zuletzt geoeffnet = zuoberst, auch fuer Escape
                m.hidden = false;
            }
            document.body.classList.add('ot-modal-offen');
            const k = m.querySelector('.ot-zu');
            if (k) k.focus();
        }
        function zu(id) {
            const m = $(id);
            if (!m) return;
            m.hidden = true;
            if (id === 'ot-brett-modal') { stopp(); adresseMelden(true); }
            if (!document.querySelector('.ot-modal:not([hidden])')) {
                document.body.classList.remove('ot-modal-offen');
            }
            if (m._vorher && m._vorher.isConnected && m._vorher.focus) m._vorher.focus();
        }

        /* ── Brett ─────────────────────────────────────────────────── */
        /* Bewertung, Fehler und Uhren je Zug kommen von Lichess, sobald das Brett offen ist
           (Bewertung nur, wenn die Partie dort analysiert wurde). brett.d = {ev, uhr, phasen}. */
        const geholt = new Map();
        const URTEIL = { Inaccuracy: ['?!', 'Ungenauigkeit', 'u'], Mistake: ['?', 'Fehler', 'f'], Blunder: ['??', 'Grober Fehler', 'p'] };
        const WERT = { P: 1, N: 3, B: 3, R: 5, Q: 9 };
        const zeitText = cs => { const s = Math.max(0, Math.floor(cs / 100)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
        const amZug = p => (brett.schwarzBeginnt ? p + 1 : p) % 2 ? 'black' : 'white';   // wer in Stellung p am Zug ist

        async function datenHolen(g, neu) {
            const alt = geholt.get(g.id);
            if (alt && !neu) return zeigeDaten(g, alt);
            let j = null;
            try {
                const r = await fetch('https://lichess.org/game/export/' + g.id + '?moves=false&clocks=true&evals=true&accuracy=true&opening=false&division=true', { headers: { Accept: 'application/json' } });
                j = r.ok ? await r.json() : null;
            } catch (e) { /* ohne Zusatzdaten bleibt das Brett, wie es ist */ }
            if (!j || j.id !== g.id) return;
            const sp = j.players || {}, d = { ev: Array.isArray(j.analysis) && j.analysis.length ? j.analysis : null, uhr: Array.isArray(j.clocks) ? j.clocks : null, zeit: j.clock || null, phasen: j.division || {},
                w: (sp.white || {}).analysis || null, s: (sp.black || {}).analysis || null };
            geholt.set(g.id, d);
            if (d.w && d.s && g.genau.white == null && typeof d.w.accuracy === 'number') g.genau = { white: d.w.accuracy, black: d.s.accuracy };
            zeigeDaten(g, d);
        }
        function zeigeDaten(g, d) {
            if (brett.partie !== g) return;
            brett.d = d;
            zugliste(); kopfDaten(); zeichneBrett();
        }

        /** Gewinnaussicht fuer Weiss in Stellung p (0 bis 1), null ohne Analyse. */
        function aussicht(p) {
            const ev = brett.d && brett.d.ev;
            if (!ev) return null;
            if (p === 0) return 0.51;
            const e = ev[p - 1];
            if (!e || (e.eval == null && e.mate == null)) return p === brett.st.length - 1 && brett.partie.status === 'mate' ? (brett.partie.ergebnis === 'white' ? 1 : 0) : aussicht(p - 1);
            return e.mate != null ? (e.mate > 0 ? 1 : 0) : 1 / (1 + Math.exp(-0.00368208 * e.eval));
        }
        function wertText(p) {
            const e = p && brett.d && brett.d.ev && brett.d.ev[p - 1];
            if (!e) return '';
            if (e.mate != null) return e.mate ? 'Matt in ' + Math.abs(e.mate) : '';
            return e.eval == null ? '' : (e.eval > 0 ? '+' : e.eval < 0 ? '–' : '') + (Math.abs(e.eval) / 100).toFixed(1).replace('.', ',');
        }
        const urteil = p => { const e = p && brett.d && brett.d.ev && brett.d.ev[p - 1]; return e && e.judgment && URTEIL[e.judgment.name] || null; };
        /** Was besser gewesen waere: [Zug in deutscher Notation, Felder]. */
        function besser(p) {
            const e = brett.d.ev[p - 1], san = e.variation ? e.variation.trim().split(/\s+/)[0] : '';
            return e.best || san ? [san ? sanDeutsch(san) : e.best.slice(0, 2) + '–' + e.best.slice(2, 4), e.best || ''] : null;
        }
        /** Bedenkzeit des Zuges, der zu Stellung p fuehrte, in Hundertstelsekunden. */
        function bedenkzeitFuer(p) {
            const u = brett.d && brett.d.uhr;
            if (!u || p < 3 || u[p - 1] == null || u[p - 3] == null) return null;
            const f = amZug(p - 1), inc = brett.partie.berserk[f] ? 0 : ((brett.d.zeit || {}).increment || 0) * 100;
            return Math.max(0, u[p - 3] - u[p - 1] + inc);
        }
        function uhrBei(f, p) {
            const u = brett.d && brett.d.uhr;
            if (!u) return null;
            for (let i = p - 1; i >= 0; i--) if (amZug(i) === f && u[i] != null) return u[i];
            return brett.d.zeit ? brett.d.zeit.initial * 100 / (brett.partie.berserk[f] ? 2 : 1) : null;
        }
        /** Geschlagene Figuren des Gegners und Materialvorsprung. */
        function beute(f) {
            const zahl = st => { const n = {}; st.brett.forEach(z => z.forEach(p => { if (p) n[p] = (n[p] || 0) + 1; })); return n; };
            const jetzt = zahl(brett.st[brett.ply]), start = zahl(brett.st[0]), weiss = f === 'white';
            const figuren = ['Q', 'R', 'B', 'N', 'P'].map(t => { const k = weiss ? t.toLowerCase() : t; return [k, Math.max(0, (start[k] || 0) - (jetzt[k] || 0))]; });
            const summe = gross => Object.keys(WERT).reduce((a, t) => a + WERT[t] * (jetzt[gross ? t : t.toLowerCase()] || 0), 0), plus = weiss ? summe(true) - summe(false) : summe(false) - summe(true);
            if (!plus && !figuren.some(x => x[1])) return '';
            return '<span class="ot-beute">' + figuren.map(([k, n]) => n ? '<span>' + ('<svg viewBox="0 0 45 45" aria-hidden="true">' + FIG[k] + '</svg>').repeat(n) + '</span>' : '').join('') + (plus > 0 ? '<b>+' + plus + '</b>' : '') + '</span>';
        }
        function spielerLeiste(p, farbe, sieger) {
            const u = uhrBei(farbe, brett.ply);
            return '<span class="ot-brett-wer"><span class="ot-punkt ' + (farbe === 'white' ? 'weiss' : 'schwarz') + '"></span> ' + titelTag(p.titel) + '<b>' + esc(p.name) + '</b> <small>' + (p.rating || '–') + '</small> ' + diffText(p.diff) + '</span>'
                + '<span class="ot-brett-stand">' + beute(farbe) + (sieger ? '<span class="ot-abzeichen sieg">Sieger</span>' : '') + (u == null ? '' : '<time' + (amZug(brett.ply) === farbe && brett.ply < brett.st.length - 1 ? ' class="amzug"' : '') + '>' + zeitText(u) + '</time>') + '</span>';
        }

        function zugliste() {
            const max = brett.gelesen;
            const knopf = p => {
                const u = urteil(p), w = wertText(p);
                return '<button type="button" data-ot-ply="' + p + '"' + (p <= max ? '' : ' disabled') + (u ? ' class="u-' + u[2] + '" title="' + u[1] + '"' : '') + '>' + esc(sanDeutsch(brett.zuege[p - 1])) + (u ? '<i>' + u[0] + '</i>' : '') + (w ? '<small>' + w + '</small>' : '') + '</button>';
            };
            let z = brett.zuege.length ? '' : '<p class="ot-leer">Keine Züge vorhanden.</p>';
            for (let i = 0; i < brett.zuege.length; i += 2) z += '<div class="ot-zugpaar"><span>' + (i / 2 + 1) + '.</span>' + knopf(i + 1) + (brett.zuege[i + 1] ? knopf(i + 2) : '<span></span>') + '</div>';
            $('ot-zuege').innerHTML = z;
        }

        /** Genauigkeit und Fehlerzahl beider Seiten, dazu Bewertungskurve und Bedenkzeiten. */
        function kopfDaten() {
            const g = brett.partie, d = brett.d, ziel = $('ot-brett-analyse');
            if (!d) { ziel.innerHTML = ''; return; }
            const zeile = (f, a) => '<div><span class="ot-punkt ' + (f === 'white' ? 'weiss' : 'schwarz') + '"></span><b>' + esc(g[f].name) + '</b>' + (a ? (typeof a.accuracy === 'number' ? '<strong title="Genauigkeit">' + a.accuracy + ' %</strong>' : '<strong>–</strong>')
                + [['inaccuracy', 'Inaccuracy'], ['mistake', 'Mistake'], ['blunder', 'Blunder']].map(([k, u]) => '<i class="u-' + URTEIL[u][2] + '" title="' + URTEIL[u][1] + '">' + URTEIL[u][0] + ' ' + (a[k] || 0) + '</i>').join('') : '') + '</div>';
            ziel.innerHTML = (d.ev ? '<div class="ot-genau">' + zeile('white', d.w) + zeile('black', d.s) + '</div>'
                : '<p class="ot-genau-leer">Noch ohne Computeranalyse. <a href="https://lichess.org/' + encodeURIComponent(g.id) + '" target="_blank" rel="noopener">Auf Lichess anfordern ↗</a></p>') + '<div id="ot-kurve"></div>';
            $('ot-brett-modal').querySelector('[data-ot-b="fehler"]').hidden = !(d.ev && brett.zuege.some((_, i) => { const u = urteil(i + 1); return u && u[2] !== 'u'; }));
            kurve();
        }
        function kurve() {
            const ziel = $('ot-kurve'), max = brett.st.length - 1;
            if (!ziel || max < 2) return;
            const mitWert = !!brett.d.ev, mitZeit = !!brett.d.uhr, W = Math.max(240, ziel.clientWidth || 420), HK = mitWert ? 74 : 0, HZ = mitZeit ? 26 : 0, H = HK + (HK && HZ ? 6 : 0) + HZ, X = p => p / max * W;
            if (!H) { ziel.innerHTML = ''; return; }
            let s = '';
            if (mitWert) {
                const pt = Array.from({ length: max + 1 }, (_, p) => X(p).toFixed(1) + ',' + (HK * (1 - aussicht(p))).toFixed(1));
                s += '<rect class="grund" x="0" y="0" width="' + W + '" height="' + HK + '" rx="8"/><path class="flaeche" d="M0,' + HK + ' L' + pt.join(' L') + ' L' + W + ',' + HK + 'Z"/><line class="mitte" x1="0" x2="' + W + '" y1="' + HK / 2 + '" y2="' + HK / 2 + '"/>';
                [['middle', 'Mittelspiel'], ['end', 'Endspiel']].forEach(([k, l]) => { const p = brett.d.phasen[k]; if (p && p < max) s += '<line class="phase" x1="' + X(p) + '" x2="' + X(p) + '" y1="0" y2="' + HK + '"/><text x="' + (X(p) + 4) + '" y="10">' + l + '</text>'; });
                for (let p = 1; p <= max; p++) { const u = urteil(p); if (u && u[2] !== 'u') s += '<circle class="u-' + u[2] + '" cx="' + X(p) + '" cy="' + HK * (1 - aussicht(p)) + '" r="3.6"/>'; }
            }
            if (mitZeit) {
                const z = Array.from({ length: max }, (_, i) => bedenkzeitFuer(i + 1) || 0), hoch = Math.max(100, ...z), b = Math.max(1, W / max * 0.72);
                z.forEach((t, i) => { if (t) s += '<rect class="zeit ' + (amZug(i) === 'white' ? 'w' : 's') + '" x="' + (X(i + 0.5) - b / 2).toFixed(1) + '" y="' + (H - t / hoch * HZ).toFixed(1) + '" width="' + b.toFixed(1) + '" height="' + (t / hoch * HZ).toFixed(1) + '"><title>' + (Math.floor(i / 2) + 1) + (i % 2 ? '… ' : '. ') + esc(sanDeutsch(brett.zuege[i])) + ': ' + uhrText(t) + '</title></rect>'; });
            }
            ziel.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (mitWert ? 'Bewertung' : '') + (mitWert && mitZeit ? ' und ' : '') + (mitZeit ? 'Bedenkzeit' : '') + ' im Verlauf, antippen springt zum Zug">' + s + '<line class="jetzt" id="ot-kurve-jetzt" y1="0" y2="' + H + '"/></svg>'
                + '<small>' + (mitWert ? 'Oben: Aussichten von Weiss. ' : '') + (mitZeit ? (mitWert ? 'Unten: ' : '') + 'Bedenkzeit pro Zug.' : '') + '</small>';
            kurveJetzt();
        }
        function kurveJetzt() {
            const l = $('ot-kurve-jetzt'); if (!l) return;
            const x = brett.ply / Math.max(1, brett.st.length - 1) * l.ownerSVGElement.viewBox.baseVal.width || 0;
            l.setAttribute('x1', x); l.setAttribute('x2', x);
        }

        /** Ein Satz zur gezeigten Stellung. */
        function wort() {
            const p = brett.ply, ziel = $('ot-brett-wort'), u = urteil(p), w = aussicht(p), t = bedenkzeitFuer(p);
            if (brett.pfeil && brett.pfeilBei === p) { ziel.innerHTML = 'Hier wäre <b>' + esc(besser(p + 1)[0]) + '</b> besser gewesen. <button type="button" class="ot-textknopf" data-ot-b="vor">Zurück zur Partie</button>'; return; }
            if (!p) { ziel.textContent = 'Mit den Pfeiltasten ← → blättern, die Leertaste spielt ab.'; return; }
            const seite = w > 0.5 ? 'Weiss' : 'Schwarz', a = Math.abs((w == null ? 0.5 : w) - 0.5), matt = (brett.d && brett.d.ev && brett.d.ev[p - 1] || {}).mate;
            const lage = w == null ? '' : p === brett.st.length - 1 && brett.partie.status === 'mate' ? 'Matt.' : matt ? seite + ' setzt in ' + Math.abs(matt) + (Math.abs(matt) === 1 ? ' Zug' : ' Zügen') + ' matt.' : a < 0.06 ? 'Ausgeglichen.' : seite + (a < 0.15 ? ' steht etwas besser.' : a < 0.3 ? ' steht klar besser.' : ' steht auf Gewinn.');
            const b = u && besser(p);
            ziel.innerHTML = (u ? '<b class="u-' + u[2] + '">' + u[1] + '.</b> ' + (b ? 'Besser war ' + (b[1] ? '<button type="button" class="ot-textknopf" data-ot-b="besser">' + esc(b[0]) + '</button>' : '<b>' + esc(b[0]) + '</b>') + '. ' : '') : '') + lage + (t != null ? ' <small>Bedenkzeit ' + uhrText(t) + '</small>' : '');
            if (!ziel.innerHTML.trim()) ziel.textContent = 'Zug ' + Math.ceil(p / 2) + ' von ' + Math.ceil((brett.st.length - 1) / 2);
        }

        /* Klang wie in den Taktik-Aufgaben (Holz), mit demselben Schalter. */
        const Klang = (function () {
            let c = null;
            const an = () => { try { return JSON.parse(localStorage.getItem('taktik-ton') || 'true') !== false; } catch (e) { return true; } };
            function ton(t, hz, dauer, laut, zu) {
                const o = c.createOscillator(), g = c.createGain();
                o.frequency.setValueAtTime(hz, t); if (zu) o.frequency.exponentialRampToValueAtTime(zu, t + dauer * 0.8);
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
                o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dauer + 0.03);
            }
            return {
                an, setzen: v => { try { localStorage.setItem('taktik-ton', JSON.stringify(!!v)); } catch (e) { /* gesperrt */ } },
                zug(san) {
                    if (!an()) return;
                    try {
                        const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
                        c = c || new A(); if (c.state === 'suspended') c.resume();
                        const t = c.currentTime + 0.01;
                        if (/x/.test(san)) { ton(t, 160, 0.14, 0.26, 80); ton(t + 0.05, 230, 0.09, 0.12, 120); } else ton(t, 190, 0.11, 0.22, 95);
                        if (/#/.test(san)) [523, 659, 784, 1047].forEach((h, i) => ton(t + 0.08 + i * 0.09, h, 0.7, 0.07)); else if (/\+/.test(san)) ton(t + 0.05, 1047, 0.45, 0.06);
                    } catch (e) { /* Ton ist Zugabe */ }
                }
            };
        })();
        function tonKnopf() { const b = $('ot-brett-modal').querySelector('[data-ot-b="ton"]'), an = Klang.an(); b.innerHTML = an ? SYMBOL.ton : SYMBOL.tonAus; b.title = an ? 'Ton ausschalten' : 'Ton einschalten'; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', an); }

        /** Die eben gezogene Figur gleitet auf ihr Feld. */
        function gleiten(vorher) {
            const vor = brett.ply === vorher + 1, zug = vor ? brett.st[brett.ply] : brett.ply === vorher - 1 ? brett.st[vorher] : null;
            if (!zug || !zug.von || ruhig()) return;
            const ort = sq => { const c = 'abcdefgh'.indexOf(sq[0]), r = 8 - Number(sq[1]); return brett.gedreht ? [7 - c, 7 - r] : [c, r]; };
            const a = ort(vor ? zug.von : zug.nach), z = ort(vor ? zug.nach : zug.von), feld = $('ot-brett').children[z[1] * 8 + z[0]], f = feld && feld.querySelector('.ot-figur');
            if (!f || !f.animate) return;
            const b = feld.offsetWidth; feld.style.zIndex = 5;
            f.animate([{ transform: 'translate(' + (a[0] - z[0]) * b + 'px,' + (a[1] - z[1]) * b + 'px)' }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
        }
        function pfeilSvg(uci) {
            const ort = sq => { const c = 'abcdefgh'.indexOf(sq[0]), r = 8 - Number(sq[1]); return (brett.gedreht ? [7 - c, 7 - r] : [c, r]).map(x => x * 100 + 50); };
            const [x1, y1] = ort(uci.slice(0, 2)), [x2, y2] = ort(uci.slice(2, 4)), l = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / l, uy = (y2 - y1) / l, ex = x2 - ux * 42, ey = y2 - uy * 42;
            return '<svg class="ot-pfeil" viewBox="0 0 800 800" aria-hidden="true"><line x1="' + x1 + '" y1="' + y1 + '" x2="' + ex + '" y2="' + ey + '"/><path d="M' + x2 + ',' + y2 + ' L' + (ex - uy * 30) + ',' + (ey + ux * 30) + ' L' + (ex + uy * 30) + ',' + (ey - ux * 30) + 'Z"/></svg>';
        }

        function zeichneBrett() {
            const g = brett.partie;
            if (!g) return;
            const max = brett.st.length - 1, vorher = brett.gezeigt;
            brett.ply = Math.max(0, Math.min(brett.ply, max));
            if (brett.pfeilBei !== brett.ply) brett.pfeil = '';
            const oben = brett.gedreht ? 'white' : 'black', unten = brett.gedreht ? 'black' : 'white';
            $('ot-brett-oben').className = 'ot-brett-spieler' + (g.ergebnis === oben ? ' sieger' : '');
            $('ot-brett-oben').innerHTML = spielerLeiste(g[oben], oben, g.ergebnis === oben);
            $('ot-brett-unten').className = 'ot-brett-spieler' + (g.ergebnis === unten ? ' sieger' : '');
            $('ot-brett-unten').innerHTML = spielerLeiste(g[unten], unten, g.ergebnis === unten);

            const st = brett.st[brett.ply], F = 'abcdefgh';
            let html = '';
            for (let vi = 0; vi < 8; vi++) for (let vj = 0; vj < 8; vj++) {
                const r = brett.gedreht ? 7 - vi : vi, c = brett.gedreht ? 7 - vj : vj, sq = F[c] + (8 - r);
                const kl = ['ot-feld', (r + c) % 2 === 0 ? 'hell' : 'dunkel'];
                if (st.von === sq || st.nach === sq) kl.push('letzter');
                if (st.schach && st.schachFeld === sq) kl.push('schach');
                const p = st.brett[r][c];
                html += '<div class="' + kl.join(' ') + '">'
                    + (vj === 0 ? '<span class="ot-koord reihe">' + (8 - r) + '</span>' : '')
                    + (vi === 7 ? '<span class="ot-koord linie">' + F[c] + '</span>' : '')
                    + (p && FIG[p] ? '<svg class="ot-figur" viewBox="0 0 45 45" aria-hidden="true">' + FIG[p] + '</svg>' : '')
                    + '</div>';
            }
            $('ot-brett').innerHTML = html + (brett.pfeil ? pfeilSvg(brett.pfeil) : '');
            const w = aussicht(brett.ply), waage = $('ot-waage');
            waage.hidden = w == null; waage.classList.toggle('gedreht', brett.gedreht);
            if (w != null) { waage.firstChild.style.height = (w * 100).toFixed(1) + '%'; waage.lastChild.textContent = wertText(brett.ply).replace('Matt in ', '#'); waage.title = wertText(brett.ply); }
            wort(); kurveJetzt();
            if (vorher !== brett.ply) {
                if (vorher != null) { gleiten(vorher); if (brett.ply === vorher + 1) Klang.zug(brett.zuege[brett.ply - 1] || ''); }
                brett.gezeigt = brett.ply;
            }
            /* Den aktuellen Zug sichtbar halten - aber NUR die Zugliste scrollen.
               scrollIntoView wuerde das ganze Fenster mitziehen; auf dem Handy
               rutschte dann das Brett nach oben aus dem Blick. */
            const liste = $('ot-zuege');
            liste.querySelectorAll('[data-ot-ply]').forEach(b => {
                const an = Number(b.dataset.otPly) === brett.ply;
                b.classList.toggle('aktiv', an);
                if (an && (b.offsetTop < liste.scrollTop || b.offsetTop + b.offsetHeight > liste.scrollTop + liste.clientHeight)) {
                    liste.scrollTop = b.offsetTop - liste.clientHeight / 2;
                }
            });
            if (brett.ply === 0) liste.scrollTop = 0;
            $('ot-brett-ply').textContent = 'Halbzug ' + brett.ply + ' / ' + max;
            $('ot-brett-spielen').textContent = brett.laeuft ? 'Pause' : 'Abspielen';
            $('ot-brett-tempo').textContent = TEMPO[brett.tempo].t;
            if (!brett.kopiert) $('ot-brett-modal').querySelector('[data-ot-b="link"]').textContent = linkText();
            if (!brett.laeuft) adresseMelden();
        }

        /* ── Das offene Brett steht in der Adresse ─────────────────── */
        const linkText = () => brett.ply ? 'Link zur Stellung' : 'Link zur Partie';
        function offenePartie() { const m = $('ot-brett-modal'); return m && !m.hidden && brett.partie ? { partie: brett.partie.id, zug: brett.ply || '' } : {}; }
        /** Gesammelt schreiben: Wer durch die Zuege blaettert, soll den Browser nicht ueberlasten. */
        function adresseMelden(sofort) {
            clearTimeout(brett.meldet);
            const los = () => { const p = Adresse.lesen(); p.partie = p.zug = ''; Adresse.schreiben(p, 'replace'); };
            if (sofort) los(); else brett.meldet = setTimeout(los, 300);
        }
        function linkZurStellung() {
            adresseMelden(true);
            const k = $('ot-brett-modal').querySelector('[data-ot-b="link"]'), u = new URL(location.href);
            // Aus der Serien-Statistik geoeffnet: Der Link braucht das Turnier, sonst findet er die Partie nicht.
            if (!u.searchParams.get('turnier') && brett.partie.tid) { u.searchParams.delete('bereich'); u.searchParams.set('turnier', brett.partie.tid); }
            const url = u.href;
            const fertig = () => { brett.kopiert = true; k.textContent = '✓ Kopiert'; setTimeout(() => { brett.kopiert = false; k.textContent = linkText(); }, 1800); };
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(fertig, () => window.prompt('Link zum Kopieren:', url));
            else window.prompt('Link zum Kopieren:', url);
        }

        function stopp() { if (brett.timer) clearInterval(brett.timer); brett.timer = null; brett.laeuft = false; const b = $('ot-brett-spielen'); if (b) b.textContent = 'Abspielen'; }

        function brettAktion(a) {
            const max = brett.st.length - 1;
            if (a === 'spielen') {
                if (brett.laeuft) { stopp(); zeichneBrett(); return; }
                if (max <= 0) return;
                if (brett.ply >= max) brett.ply = 0;
                brett.laeuft = true;
                zeichneBrett();
                brett.timer = setInterval(() => { if (brett.ply < brett.st.length - 1) { brett.ply++; zeichneBrett(); } else { stopp(); zeichneBrett(); } }, TEMPO[brett.tempo].ms);
                return;
            }
            if (a === 'tempo') { brett.tempo = (brett.tempo + 1) % TEMPO.length; if (brett.laeuft) { stopp(); brettAktion('spielen'); } else zeichneBrett(); return; }
            if (a === 'drehen') { brett.gedreht = !brett.gedreht; zeichneBrett(); return; }
            if (a === 'pgn') { pgnKopieren(); return; }
            if (a === 'ton') { Klang.setzen(!Klang.an()); tonKnopf(); return; }
            if (a === 'besser') { const b = besser(brett.ply); if (!b) return; stopp(); brett.ply--; brett.pfeil = b[1]; brett.pfeilBei = brett.ply; zeichneBrett(); return; }
            if (a === 'fehler') {
                if (!brett.d || !brett.d.ev) return;
                stopp();
                const l = brett.zuege.map((_, i) => i + 1).filter(p => p <= max && urteil(p) && urteil(p)[2] !== 'u');
                if (l.length) { brett.ply = l.find(p => p > brett.ply) || l[0]; zeichneBrett(); }
                return;
            }
            stopp();
            if (a === 'link') { zeichneBrett(); linkZurStellung(); return; }
            if (a === 'anfang') brett.ply = 0;
            if (a === 'zurueck') brett.ply = Math.max(0, brett.ply - 1);
            if (a === 'vor') brett.ply = Math.min(max, brett.ply + 1);
            if (a === 'ende') brett.ply = max;
            zeichneBrett();
        }

        function pgnKopieren() {
            const g = brett.partie;
            const erg = g.ergebnis === 'white' ? '1-0' : g.ergebnis === 'black' ? '0-1' : '1/2-1/2';
            let koerper = '';
            brett.zuege.forEach((z, i) => { koerper += (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + z + ' '; });
            const pgn = ['[Event "' + g.turnier + '"]', '[Site "https://lichess.org/' + g.id + '"]', '[White "' + g.white.name + '"]', '[Black "' + g.black.name + '"]',
                '[WhiteElo "' + (g.white.rating || '?') + '"]', '[BlackElo "' + (g.black.rating || '?') + '"]', '[ECO "' + g.eco + '"]', '[Result "' + erg + '"]'].join('\n')
                + '\n\n' + koerper.trim() + ' ' + erg;
            const knopf = document.querySelector('#ot-brett-modal [data-ot-b="pgn"]');
            const fertig = ok => { if (knopf) { const alt = 'PGN kopieren'; knopf.textContent = ok ? '✓ Kopiert' : 'Kopieren fehlgeschlagen'; setTimeout(() => { knopf.textContent = alt; }, 1800); } };
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pgn).then(() => fertig(true), () => fertig(false));
            else fertig(false);
        }

        function brettOeffnen(g, zug) {
            bauen();
            stopp();
            const r = Schach.nachspielen(g.zuege, g.startFen);
            Object.assign(brett, { partie: g, st: r.stellungen, zuege: r.zuege, gelesen: r.gelesen, ply: zug || 0, gedreht: false, d: null, pfeil: '', pfeilBei: -1, gezeigt: null, schwarzBeginnt: / b /.test(g.startFen || '') });
            $('ot-brett-eco').textContent = g.eco;
            $('ot-brett-titel').textContent = g.eroeffnung || 'Partie';
            const h = $('ot-brett-hinweis');
            h.hidden = !r.hinweis;
            h.textContent = r.hinweis || '';
            $('ot-brett-meta').innerHTML = '<div><small>Ergebnis</small><b>' + ergebnisText(g) + '</b> <span>(' + esc(g.ende) + ')</span></div>'
                + '<div class="rechts"><span>' + esc(g.turnier) + '</span><span>' + (g.runde ? 'Runde ' + g.runde + ' · ' : '') + g.zugzahl + ' Züge</span></div>';
            $('ot-brett-lichess').href = 'https://lichess.org/' + encodeURIComponent(g.id);
            zugliste(); kopfDaten(); tonKnopf(); $('ot-brett-modal').querySelector('[data-ot-b="fehler"]').hidden = true;
            auf('ot-brett-modal');
            zeichneBrett();
            datenHolen(g);
        }

        /* ── Direktvergleich ───────────────────────────────────────── */
        function vergleichKopf(a, b, partien) {
            let sa = 0, r = 0, sb = 0;
            partien.forEach(g => {
                if (g.ergebnis === 'draw') r++;
                else if ((g.ergebnis === 'white' && g.white.key === a.key) || (g.ergebnis === 'black' && g.black.key === a.key)) sa++;
                else sb++;
            });
            return '<div class="ot-h2h-kopf"><span>' + esc(a.name) + '</span><b>' + dez(sa + r / 2) + ' : ' + dez(sb + r / 2) + '</b><span>' + esc(b.name) + '</span></div>'
                + wdlBalken(sa, r, sb, '<span class="s">' + sa + ' Siege</span><span class="r">' + r + ' Remis (' + partien.length + ' ' + (partien.length === 1 ? 'Partie' : 'Partien') + ')</span><span class="n">' + sb + ' Siege</span>');
        }

        function vergleichOeffnen(t, ka, kb) {
            bauen();
            const partien = t.partien.filter(g => (g.white.key === ka && g.black.key === kb) || (g.white.key === kb && g.black.key === ka));
            const finde = k => (t.spieler || []).find(p => p.key === k) || (partien[0] && (partien[0].white.key === k ? partien[0].white : partien[0].black)) || { name: k, key: k };
            const a = finde(ka), b = finde(kb);
            $('ot-h2h-titel').textContent = a.name + ' gegen ' + b.name;
            $('ot-h2h-inhalt').innerHTML = '<div class="ot-karte ot-h2h-zusammen">' + vergleichKopf(a, b, partien) + '</div>'
                + '<div class="ot-partienliste" data-ot-turnier="' + esc(t.uid) + '">' + partien.map(partieZeile).join('') + '</div>';
            Fenster._turnier = t;
            auf('ot-h2h-modal');
        }

        /* ── Spieler-Dossier ───────────────────────────────────────── */
        function dossierOeffnen(t, key, alleImPartienTab) {
            bauen();
            const info = (t.spieler || []).find(p => p.key === key);
            const st = t.partien ? spielerStatistik(t.partien).get(key) : null;
            const name = (info && info.name) || (st && st.name) || key;
            $('ot-dossier-kopf').innerHTML = '<h3 id="ot-dossier-titel">' + titelTag((info && info.titel) || (st && st.titel)) + esc(name)
                + (info ? ' <span class="ot-abzeichen gold">Platz ' + info.rang + '</span>' : '') + '</h3>'
                + '<small>@' + esc(name) + ' · Rating ' + ((info && info.rating) || (st && st.rating) || '–') + (info && info.leistung ? ' · Leistung ' + info.leistung : '') + '</small>';
            const kpi = (l, w) => '<div class="ot-kpi"><small>' + l + '</small><b>' + w + '</b></div>';
            const zeilen = st ? st.liste.map((e, i) => {
                const g = e.g;
                return '<tr><td>' + (g.runde ? 'R' + g.runde : '#' + (i + 1)) + '</td><td><span class="ot-punkt ' + (e.farbe === 'white' ? 'weiss' : 'schwarz') + '"></span></td>'
                    + '<td><b>' + esc(e.gegner.name) + '</b> <small>' + (e.gegner.rating || '–') + '</small></td>'
                    + '<td><span class="ot-abzeichen ' + (e.e === 'S' ? 'sieg' : e.e === 'R' ? 'remis' : 'niederlage') + '">' + (e.e === 'S' ? '1' : e.e === 'R' ? '½' : '0') + '</span></td>'
                    + '<td class="ot-klein"><span class="ot-eco">' + esc(g.eco) + '</span> ' + esc(g.eroeffnung) + '<br><small>' + esc(g.ende) + '</small></td>'
                    + '<td><button type="button" class="ot-knopf" data-ot-brett="' + esc(g.id) + '">▶</button></td></tr>';
            }).join('') : '';
            $('ot-dossier-inhalt').innerHTML =
                '<div class="ot-kpis">'
                + kpi('Punkte', info ? pkt(info.punkte) : '–')
                + kpi('Bilanz S/R/N', st ? st.s + ' / ' + st.r + ' / ' + st.n : '–')
                + kpi('Weiss / Schwarz', st ? pkt(st.wPkt) + '/' + st.wPartien + ' · ' + pkt(st.sPkt) + '/' + st.sPartien : '–')
                + kpi('Ø Gegner', st ? (schnitt(st.gegner) || '–') : '–')
                + '</div>'
                + '<div class="ot-zwischenkopf"><b>Partien im Turnier (' + (st ? st.liste.length : 0) + ')</b>'
                + '<button type="button" class="ot-knopf" data-ot-alle-partien>Im Partien-Tab zeigen →</button></div>'
                + (st ? '<div class="ot-tabelle-wrap"><table class="ot-daten" data-ot-turnier="' + esc(t.uid) + '"><thead><tr><th>Rd.</th><th>Farbe</th><th>Gegner</th><th>Erg.</th><th>Eröffnung</th><th></th></tr></thead><tbody>' + zeilen + '</tbody></table></div>'
                    : '<p class="ot-leer">Partien werden geladen …</p>');
            $('ot-dossier-inhalt').querySelector('[data-ot-alle-partien]').onclick = () => { zu('ot-dossier'); alleImPartienTab(key); };
            Fenster._turnier = t;
            auf('ot-dossier');
        }

        /** Dossier-Fenster mit beliebigem Inhalt (Laufbahn ueber die Serie). */
        function inhaltOeffnen(kopf, inhalt) {
            bauen();
            $('ot-dossier-kopf').innerHTML = kopf;
            $('ot-dossier-inhalt').innerHTML = inhalt;
            Fenster._turnier = null;
            auf('ot-dossier');
        }

        // Klicks in H2H und Dossier: Sprung ins Turnier, Brett oder anderer Spieler
        function klickInFenster(ev, oeffneSpieler) {
            const zt = ev.target.closest('[data-ot-zu-turnier]');
            if (zt) { const teile = zt.dataset.otZuTurnier.split('|'); zu('ot-dossier'); if (Serie._zuTurnier) Serie._zuTurnier(teile[0], teile[1]); return; }
            const li = ev.target.closest('[data-ot-liste]');
            if (li) { if (Serie._liste) Serie._liste(li.dataset.otListe); return; }
            const b = ev.target.closest('[data-ot-brett]');
            if (b && Fenster._turnier) {
                const g = (Fenster._turnier.partien || []).find(x => x.id === b.dataset.otBrett);
                if (g) brettOeffnen(g);
                return;
            }
            const s = ev.target.closest('[data-ot-spieler]');
            if (s && Fenster._turnier && Fenster._turnier.auswahl) { if (Serie._serienSpieler) Serie._serienSpieler(s.dataset.otSpieler); return; }
            if (s && Fenster._turnier) { zu('ot-h2h-modal'); oeffneSpieler(Fenster._turnier, s.dataset.otSpieler); }
        }

        return { bauen, brettOeffnen, offenePartie, brettZu: () => { if (offenePartie().partie) zu('ot-brett-modal'); }, vergleichOeffnen, dossierOeffnen, inhaltOeffnen, klickInFenster, vergleichKopf, _turnier: null, $ };
    })();

    /* ═══════════════════════════════════════════════════════════════════
       EINLADUNG: Kalender, Teilen, Bild, Anleitung fuer Neulinge
       ═══════════════════════════════════════════════════════════════════ */

    const SYMBOL = {};
    Object.entries({
        kalender: 'M8 3v4M16 3v4M4 10h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z',
        pokal: 'M8 4h8v5a4 4 0 01-8 0V4zM8 5H4v1a4 4 0 004 4M16 5h4v1a4 4 0 01-4 4M12 13v4M8 20h8M9 20c0-2 1-3 3-3s3 1 3 3',
        personen: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20v-1a5 5 0 015-5h2a5 5 0 015 5v1M16 4.3a3.5 3.5 0 010 6.4M18 14.4a5 5 0 013 4.6v1',
        ton: 'M4 9v6h4l5 4V5L8 9H4zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11',
        tonAus: 'M4 9v6h4l5 4V5L8 9H4zM17 9.5l5 5M22 9.5l-5 5',
        balken: 'M5 20v-9M12 20V4M19 20v-6',
        teilen: 'M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5',
        bild: 'M4 16l4.6-4.6a2 2 0 012.8 0L16 16m-2-2l1.6-1.6a2 2 0 012.8 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z'
    }).forEach(([k, d]) => { SYMBOL[k] = '<svg class="ot-symbol" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; });

    const ruhig = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const artText = t => (t.typ === 'swiss' ? 'Swiss' : 'Arena') + ' · ' + t.dauer + ' · ' + t.bedenkzeit;

    function einladungAktionen(t) {
        return '<div class="ot-einladung">' + [['kalender', 'In den Kalender'], ['teilen', 'Einladung teilen'], ['bild', 'Einladungsbild']]
            .map(([k, l]) => '<button type="button" class="ot-knopf" data-ot-einladung="' + k + '|' + esc(t.uid) + '">' + SYMBOL[k] + '<span>' + l + '</span></button>').join('') + '</div>';
    }

    const VARIANTEN = { chess960: 'Chess960', crazyhouse: 'Crazyhouse', antichess: 'Räuberschach', atomic: 'Atomschach', horde: 'Horde', kingOfTheHill: 'King of the Hill', racingKings: 'Racing Kings', threeCheck: 'Three-Check', fromPosition: 'ab einer vorgegebenen Stellung' };
    /** Was im Turnier auf Lichess eingestellt ist: Siegesserien, Berserk, Wertung, Variante, Teilnahmebedingungen. */
    function regelnLesen(i) {
        const zahl = (o, k) => o && Number(o[k]) || 0, b = [], v = typeof i.variant === 'object' && i.variant ? i.variant.key : i.variant;
        if (i.onlyTitled) b.push('nur mit Schachtitel');
        if (zahl(i.minRating, 'rating')) b.push('Rating ab ' + zahl(i.minRating, 'rating'));
        if (zahl(i.maxRating, 'rating')) b.push('Rating bis ' + zahl(i.maxRating, 'rating'));
        if (zahl(i.minRatedGames, 'nb')) b.push('mindestens ' + zahl(i.minRatedGames, 'nb') + ' gewertete Partien');
        if (Number(i.minAccountAgeInDays)) b.push('Konto seit mindestens ' + Number(i.minAccountAgeInDays) + ' Tagen');
        if (i.password || i.private) b.push('Passwort zum Turnier');
        // Swiss: Lichess nennt die Bedingungen nur als fertigen Text (in der Sprache des Browsers).
        if (!b.length && i.nbRounds && i.verdicts && Array.isArray(i.verdicts.list)) i.verdicts.list.forEach(x => { if (x && x.condition) b.push(String(x.condition)); });
        return { serien: !i.noStreak, berserk: i.berserkable === true, gewertet: typeof i.rated === 'boolean' ? i.rated : null, variante: VARIANTEN[v] || '', bedingungen: b };
    }

    /** Anleitung zum Aufklappen, anfangs zu. */
    function anleitung(t) {
        const link = (url, text) => ' <a href="' + esc(url) + '" target="_blank" rel="noopener">' + text + ' ↗</a>';
        const schritte = [['Konto auf Lichess', 'Kostenlos und ohne Werbung.' + link('https://lichess.org/signup', 'Konto erstellen')]];
        if (t.team) schritte.push(['Dem Team beitreten', 'Mitspielen können nur Mitglieder.' + link(t.team, 'Zum Team')]);
        else if (t.typ === 'swiss') schritte.push(['Dem Team beitreten', 'Swiss-Turniere gehören auf Lichess immer zu einem Team. Welches, steht auf der Turnierseite.']);
        schritte.push(['Zum Turnier anmelden', 'Turnier öffnen und auf Teilnehmen klicken.' + link(t.url, 'Zum Turnier')]);
        schritte.push(['Pünktlich da sein', 'Zum Start auf der Turnierseite sein – die Gegner werden dir automatisch zugelost.']);
        const regeln = t.typ === 'swiss' ? [
            'Gespielt werden <b>' + esc(t.dauer) + '</b>. Jede Runde beginnt für alle gleichzeitig.',
            'Du triffst jeweils auf jemanden mit etwa gleich vielen Punkten.',
            'Sieg <b>1</b> Punkt, Remis <b>½</b>, Niederlage <b>0</b>.'
        ] : [
            'Du spielst <b>' + esc(t.dauer.replace('Min.', 'Minuten')) + '</b> lang so viele Partien, wie du schaffst. Nach jeder Partie wartet gleich der nächste Gegner.',
            'Sieg <b>2</b> Punkte, Remis <b>1</b>, Niederlage <b>0</b>.',
            t.regeln.serien ? 'Nach <b>zwei Siegen in Folge</b> zählen die Punkte doppelt – bis du einmal nicht gewinnst.' : '',
            t.regeln.berserk ? '<b>Berserk</b> (freiwillig, zu Beginn der Partie): Du halbierst deine Zeit' + (/\+0$/.test(t.bedenkzeit) ? '' : ' und verzichtest auf den Zuschlag') + ' – ein Sieg bringt dafür einen Punkt mehr.' : '',
            'Später einsteigen oder eine Pause machen geht jederzeit.',
            'Läuft die Zeit ab, zählt eine noch laufende Partie nicht mehr.'
        ];
        const r = t.regeln, dazu = [
            r.variante ? 'Gespielt wird <b>' + esc(r.variante) + '</b>.' : '',
            r.gewertet === true ? 'Die Partien zählen für dein Lichess-Rating.' : r.gewertet === false ? 'Dein Lichess-Rating bleibt unverändert.' : '',
            r.bedingungen.length ? '<b>Voraussetzung:</b> ' + esc(r.bedingungen.join(', ')) + '.' : ''
        ];
        return '<details class="ot-anleitung"><summary>Zum ersten Mal dabei? So geht’s</summary>'
            + '<ol class="ot-schritte">' + schritte.map(([k, x]) => '<li><b>' + k + '</b><span>' + x + '</span></li>').join('') + '</ol>'
            + '<div class="ot-regeln"><b>' + (t.typ === 'swiss' ? 'So läuft ein Swiss-Turnier' : 'So läuft eine Arena') + '</b><ul>' + regeln.concat(dazu).filter(Boolean).map(x => '<li>' + x + '</li>').join('') + '</ul></div></details>';
    }

    /** Beginn in Schweizer Zeit, unabhaengig vom Geraet: { datum: '27.12.2026', zeit: '15:00', … }. */
    function ortszeit(ms) {
        const d = new Date(ms), f = o => new Intl.DateTimeFormat('de-CH', Object.assign({ timeZone: 'Europe/Zurich' }, o)).format(d);
        return {
            datum: f({ day: '2-digit', month: '2-digit', year: 'numeric' }), zeit: f({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
            wochentag: f({ weekday: 'long' }), tag: f({ day: 'numeric', month: 'long' }), jahr: f({ year: 'numeric' })
        };
    }
    /** Wie lange dauert es etwa? Arena genau, Swiss geschaetzt (Runden mal Partiedauer). */
    function dauerMinuten(t) {
        if (t.typ !== 'swiss') return t.minuten || 60;
        const [min, plus] = String(t.bedenkzeit).split('+').map(Number);
        return Math.min(300, Math.max(30, Math.round((t.runden || 5) * (2 * (min || 5) + (plus || 0) * 1.3 + 2))));
    }

    function inKalender(t, seite) {
        const a = ortszeit(t.start), e = ortszeit(new Date(t.start).getTime() + dauerMinuten(t) * 60000);
        window.generateICSFromEvents([{ title: t.name + ' (online)', date: a.datum, endDate: e.datum, time: a.zeit, endTime: e.zeit, location: t.url,
            content: artText(t) + '<br>Turnier: ' + t.url + (t.team ? '<br>Zuerst dem Team beitreten: ' + t.team : '') + '<br>Mehr dazu: ' + seite }], slug(t.name) + '.ics');
    }

    async function einladungTeilen(t, seite, knopf) {
        const o = ortszeit(t.start);
        const text = '♟️ ' + t.name + '\n' + o.wochentag + ', ' + o.tag + ' ' + o.jahr + ', ' + o.zeit + ' Uhr\n' + artText(t)
            + '\nOnline auf Lichess, ' + (t.team || t.typ === 'swiss' ? 'mit kostenlosem Konto.' : 'ein kostenloses Konto genügt.') + (t.team ? '\nZuerst dem Team beitreten: ' + t.team : t.typ === 'swiss' ? '\nZuerst dem Team des Turniers beitreten.' : '') + '\nSpiel mit!';
        const s = knopf.querySelector('span'), alles = text + '\n' + seite;
        // Link IM Text: Bekommt eine App Text und Link getrennt, uebernehmen viele nur den Link.
        if (navigator.share && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
            try { await navigator.share({ text: alles }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
        }
        try { await navigator.clipboard.writeText(alles); } catch (e) { window.prompt('Einladung kopieren:', alles); return; }
        s.textContent = 'Text kopiert ✓';
        clearTimeout(knopf._ot); knopf._ot = setTimeout(() => { s.textContent = 'Einladung teilen'; }, 1800);
    }

    /* ── Bilder zum Teilen (Zeichenwerkzeug aus shared.js) ───────────────── */
    const SERIF = '"Playfair Display", serif', SANS = 'Outfit, sans-serif';

    /** Leinwand mit Grund und Goldrand; schreib() und passend() dazu. */
    function leinwand(hoehe) {
        const K = window.bildwerkzeug.tafel(), hell = document.body.classList.contains('light-theme'), B = 1080;
        const canvas = document.createElement('canvas'); canvas.width = B; canvas.height = hoehe;
        const c = canvas.getContext('2d'), gold = hell ? '#a87b0c' : '#d4af37';
        const g = c.createLinearGradient(0, 0, 0, hoehe); g.addColorStop(0, K.grund); g.addColorStop(1, K.grundTief);
        c.fillStyle = g; c.fillRect(0, 0, B, hoehe);
        const schreib = (text, x, y, schrift, farbe, wo) => { c.font = schrift; c.fillStyle = farbe; c.textAlign = wo || 'center'; c.fillText(text, x, y); };
        /** Groesste Schrift, in der der Text in die Breite passt. */
        const passend = (text, max, gr, fam, dicke) => { do { c.font = (dicke || 700) + ' ' + gr + 'px ' + fam; if (c.measureText(text).width <= max) break; gr -= 2; } while (gr > 20); return c.font; };
        const verein = (document.getElementById('nav-club-name') || {}).textContent || 'Schach Rheinfelden';
        const fuss = () => { c.fillStyle = gold; c.fillRect(0, hoehe - 10, B, 10); schreib([verein.trim(), location.hostname.replace(/^www\./, '')].filter(Boolean).join(' · '), B / 2, hoehe - 44, '600 28px ' + SANS, K.textLeise); };
        return { K, hell, B, H: hoehe, canvas, c, gold, schreib, passend, fuss };
    }

    async function einladungsbild(t, cfg, ohneFoto) {
        const W = window.bildwerkzeug; await W.schriftenBereit();
        const foto = !ohneFoto && cfg.bild ? await W.foto(cfg.bild) : null;
        const L = leinwand(1350), { K, B, c, gold, schreib, passend } = L, m = B / 2, o = ortszeit(t.start), band = 560;
        if (foto) {
            const f = Math.max(B / foto.naturalWidth, band / foto.naturalHeight), w = foto.naturalWidth * f, h = foto.naturalHeight * f;
            c.save(); c.beginPath(); c.rect(0, 0, B, band); c.clip(); c.drawImage(foto, (B - w) / 2, (band - h) / 2, w, h); c.restore();
        } else for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) { c.fillStyle = 'rgba(212,175,55,.13)'; c.fillRect(i * 90, j * 90 - 70, 90, 90); }
        const v = W.farbe(K.grund), dunst = c.createLinearGradient(0, band * 0.45, 0, band + 4), rgb = v.r + ',' + v.g + ',' + v.b;
        dunst.addColorStop(0, 'rgba(' + rgb + ',0)'); dunst.addColorStop(1, 'rgba(' + rgb + ',1)');
        c.fillStyle = dunst; c.fillRect(0, band * 0.45, B, band * 0.55);
        const grund = c.createLinearGradient(0, band, 0, L.H); grund.addColorStop(0, K.grund); grund.addColorStop(1, K.grundTief);
        c.fillStyle = grund; c.fillRect(0, band - 1, B, L.H - band + 1);

        schreib('EINLADUNG ZUM ONLINE-TURNIER', m, 590, '700 30px ' + SANS, gold);
        let gr = 78, zeilen;
        do { c.font = '700 ' + gr + 'px ' + SERIF; zeilen = W.zeilen(c, t.name, B - 150); gr -= 4; } while (zeilen.length > 2 && gr > 44);
        gr += 4; let y = (zeilen.length > 1 ? 600 : 640) + gr * 1.15;
        zeilen.slice(0, 3).forEach(z => { schreib(z, m, y, '700 ' + gr + 'px ' + SERIF, K.text); y += gr * 1.15; });

        y = 850;   // Datumskasten
        const verlauf = c.createLinearGradient(140, y, B - 140, y + 210); verlauf.addColorStop(0, '#f9d976'); verlauf.addColorStop(1, '#c4961a');
        W.rundeck(c, 120, y, B - 240, 210, 34); c.fillStyle = verlauf; c.fill();
        schreib(o.wochentag + ', ' + o.tag, m, y + 88, passend(o.wochentag + ', ' + o.tag, B - 320, 62, SERIF), '#1a1205');
        schreib(o.zeit + ' Uhr', m, y + 164, '800 58px ' + SANS, '#1a1205');

        const chips = [t.typ === 'swiss' ? 'Swiss' : 'Arena', t.dauer.replace('Min.', 'Minuten'), t.bedenkzeit]; c.font = '600 34px ' + SANS;
        const br = chips.map(x => c.measureText(x).width + 64), ges = br.reduce((a, b) => a + b + 20, -20); let x = (B - ges) / 2; y = 1100;
        chips.forEach((t2, i) => { W.rundeck(c, x, y, br[i], 66, 33); c.strokeStyle = gold; c.lineWidth = 2.5; c.stroke(); schreib(t2, x + br[i] / 2, y + 45, '600 34px ' + SANS, K.text); x += br[i] + 20; });
        const adr = t.url.replace('https://', '');
        schreib(t.team || t.typ === 'swiss' ? 'Mit kostenlosem Lichess-Konto – zuerst dem Team beitreten' : 'Kostenloses Lichess-Konto genügt', m, 1218, '400 32px ' + SANS, K.textLeise);
        schreib(adr, m, 1262, passend(adr, B - 160, 34, SANS, 700), gold);
        L.fuss();
        return L.canvas;
    }

    /** Knopf sperren, zeichnen (zweiter Versuch ohne Foto), weitergeben. */
    async function alsBild(knopf, zeichnen, titel) {
        const alt = knopf.innerHTML; knopf.disabled = true; knopf.textContent = 'Bild entsteht …';
        const W = window.bildwerkzeug;
        try {
            let blob;
            try { blob = await W.blob(await zeichnen(false)); } catch (e) { blob = await W.blob(await zeichnen(true)); }
            await window.bildWeitergeben(blob, window.bildDateiname(titel, 'Turnier'), titel);
        } catch (e) { console.error('Online-Turniere: Bild fehlgeschlagen', e); alert('Das Bild konnte nicht erstellt werden.'); }
        finally { knopf.disabled = false; knopf.innerHTML = alt; }
    }

    /* ═══════════════════════════════════════════════════════════════════
       RUECKBLICK: Podest und Hoehepunkte
       ═══════════════════════════════════════════════════════════════════ */

    /** Was war besonders? Alles aus den Partien gerechnet. Bei Gleichstand zaehlt, wer zuerst war. */
    function hoehepunkte(partien, spieler, typ) {
        const h = [], chrono = partien.filter(g => g.zugzahl > 0).sort((a, b) => a.zeit - b.zeit), st = spielerStatistik(chrono);
        const beste = (liste, wert) => liste.reduce((a, x) => a === null || wert(x) > wert(a) ? x : a, null);
        const sieger = g => g.ergebnis === 'white' ? g.white : g.black, verlierer = g => g.ergebnis === 'white' ? g.black : g.white;
        const halbzuege = g => g.zuege.split(/\s+/).length;

        const ge = rekorde(chrono, new Map()).find(x => x.art === 'genau');
        if (ge) h.push(ge);
        const u = beste(chrono.filter(g => g.upset >= 50), g => g.upset);
        if (u) h.push({ art: 'ueberraschung', titel: 'Grösste Überraschung', wert: '+' + u.upset + ' Elo', text: sieger(u).name + ' schlägt ' + verlierer(u).name, g: u });
        const m = beste(chrono.filter(g => g.status === 'mate'), g => -halbzuege(g));
        if (m) h.push({ art: 'matt', titel: 'Schnellstes Matt', wert: 'im ' + m.zugzahl + '. Zug', text: sieger(m).name + ' gegen ' + verlierer(m).name, g: m });
        const l = beste(chrono, g => halbzuege(g));
        if (l) h.push({ art: 'lang', titel: 'Längste Partie', wert: l.zugzahl + ' Züge', text: l.white.name + ' – ' + l.black.name, g: l });

        let serie = null;
        st.forEach(s => { let n = 0; s.liste.forEach(e => { n = e.e === 'S' ? n + 1 : 0; if (n >= 3 && (!serie || n > serie.n)) serie = { n, s }; }); });
        if (serie) h.push({ art: 'serie', titel: 'Längste Siegesserie', wert: serie.n + ' Siege in Folge', text: serie.s.name, key: serie.s.key });
        const ueber = beste(spieler.filter(p => p.leistung && p.rating && p.leistung - p.rating >= 50 && (st.get(p.key) || { liste: [] }).liste.length >= 3), p => p.leistung - p.rating);
        if (ueber) h.push({ art: 'leistung', titel: 'Über sich hinausgewachsen', wert: '+' + (ueber.leistung - ueber.rating) + ' über dem Rating', text: ueber.name + ' · Leistung ' + ueber.leistung, key: ueber.key });
        if (typ === 'arena') {
            const f = beste(Array.from(st.values()), s => s.liste.length);
            if (f && f.liste.length >= 3) h.push({ art: 'fleiss', titel: 'Am fleissigsten', wert: f.liste.length + ' Partien', text: f.name, key: f.key });
        }
        const eroeffnungen = new Map();
        chrono.forEach(g => { const e = g.eroeffnung.split(/[:,]/)[0].trim(); if (e) eroeffnungen.set(e, (eroeffnungen.get(e) || 0) + 1); });
        const e = beste(Array.from(eroeffnungen), x => x[1]);
        if (e && e[1] >= 2) h.push({ art: 'eroeffnung', titel: 'Beliebteste Eröffnung', wert: e[0], text: 'in ' + e[1] + ' von ' + chrono.length + ' Partien', suche: e[0] });
        return h;
    }

    /* ── Statistik: ein Turnier oder die ganze Serie ─────────────────── */
    const familie = g => g.eroeffnung.split(/[:,]/)[0].trim();
    const uhrText = cs => { const s = cs / 100; return s < 10 ? s.toFixed(1).replace('.', ',') + ' Sek.' : s < 60 ? Math.floor(s) + ' Sek.' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + ' Min.'; };
    const dauerText = ms => { const m = Math.round(ms / 60000); return m < 60 ? m + ' Min.' : Math.floor(m / 60) + ' Std.' + (m % 60 ? ' ' + m % 60 + ' Min.' : ''); };
    /** Kuerzel im Kreis. Die Buchstaben stehen im Attribut, damit Suche und Vorlesen den Namen nicht doppelt haben. */
    const namensKreis = name => {
        const teile = name.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s_\-.]+/).filter(x => /[a-z]/i.test(x));
        return '<span class="ot-kreis" aria-hidden="true" data-k="' + esc((teile.length > 1 ? teile[0][0] + teile[1][0] : (teile[0] || name).slice(0, 2)).toUpperCase()) + '"></span>';
    };
    /** Form: die letzten fuenf Partien, die neueste rechts. Antippen oeffnet die Partie. */
    const formHtml = s => !s || !s.liste.length ? '<span class="ot-leise">–</span>' : '<span class="ot-form">' + s.liste.slice(-5).map(e => {
        const w = { S: 'Sieg', R: 'Remis', N: 'Niederlage' }[e.e] + ' gegen ' + e.gegner.name;
        return '<button type="button" class="lc-form ' + (e.e === 'R' ? 'U' : e.e) + '" data-ot-brett="' + esc(e.g.id) + '" title="' + esc(w) + '" aria-label="' + esc(w + ', Partie öffnen') + '">' + e.e + '</button>';
    }).join('') + '</span>';
    const wertBalken = (w, max, text) => '<span class="lc-ep"><i style="width:' + (max > 0 ? Math.max(0, w / max * 100) : 0).toFixed(1) + '%"></i><b>' + text + '</b></span>';
    const mittel = l => l.length ? l.reduce((a, x) => a + x, 0) / l.length : null;
    const anderer = f => f === 'white' ? 'black' : 'white';

    /** Alles, was sich aus den Partien ueber die Personen sagen laesst. */
    function personenStatistik(partien) {
        const map = spielerStatistik(partien.filter(g => g.zugzahl > 0));
        map.forEach(s => {
            const siege = s.liste.filter(e => e.e === 'S');
            s.partien = s.liste.length;
            s.quote = (s.s + s.r / 2) / s.partien * 100;
            s.genau = s.liste.map(e => e.g.genau[e.farbe]).filter(x => x != null);
            s.genauigkeit = mittel(s.genau);
            s.matt = siege.filter(e => e.g.status === 'mate').length;
            s.berserk = siege.filter(e => e.g.berserk[e.farbe]).length;
            s.riesen = siege.filter(e => e.g.upset >= 100).length;
            s.bester = siege.reduce((a, e) => e.gegner.rating && (!a || e.gegner.rating > a.gegner.rating) ? e : a, null);
            s.schnitt = schnitt(s.gegner);
            let a = 0, u = 0; s.folge = 0; s.ungeschlagen = 0;
            s.liste.forEach(e => {
                a = e.e === 'S' ? a + 1 : 0; u = e.e === 'N' ? 0 : u + 1;
                s.folge = Math.max(s.folge, a); s.ungeschlagen = Math.max(s.ungeschlagen, u);
                if (e.g[e.farbe].rating) s.rating = e.g[e.farbe].rating;
            });
        });
        return map;
    }

    /** "Anna", "Anna, Ben und Cleo", "Anna, Ben und 2 weitere" - bei Gleichstand gehoert der Rekord allen. */
    const namenText = l => l.length <= 3 ? l.join(', ').replace(/, ([^,]*)$/, ' und $1') : l.slice(0, 2).join(', ') + ' und ' + (l.length - 2) + ' weitere';

    function rekorde(partien, personen) {
        const h = [], alle = Array.from(personen.values()), gespielt = partien.filter(g => g.zugzahl > 0).sort((a, b) => a.zeit - b.zeit);
        const beste = (liste, wert) => liste.reduce((a, x) => a === null || wert(x) > wert(a) ? x : a, null);
        const sieger = g => g.ergebnis === 'draw' ? null : g.ergebnis, gegen = (g, f) => g[f].name + ' gegen ' + g[anderer(f)].name;
        const halb = g => g.zuege.split(/\s+/).length;
        const partie = (art, titel, g, wert, text) => h.push({ art, titel, wert, text, g });
        // "hoechstens": Haben zu viele denselben Wert, ist es kein Rekord.
        const person = (art, titel, feld, ab, wert, hoechstens) => {
            const max = Math.max(0, ...alle.map(s => s[feld]));
            if (max < ab) return;
            const l = alle.filter(s => s[feld] === max);
            if (hoechstens && l.length > hoechstens) return;
            h.push({ art, titel, wert: wert(max), text: namenText(l.map(s => s.name)), key: l[0].key });
        };
        // Genauigkeit: erst ab 15 Zuegen, sonst gewinnt jede kurze Eroeffnungsfalle.
        const einzel = gespielt.filter(g => g.zugzahl >= 15).flatMap(g => ['white', 'black'].filter(f => g.genau[f] != null).map(f => ({ g, f, x: g.genau[f] })));
        const ge = beste(einzel, e => e.x + e.g.zugzahl / 1000);
        if (ge) partie('genau', 'Genaueste Partie', ge.g, ge.x + ' %', gegen(ge.g, ge.f) + ' · ' + ge.g.zugzahl + ' Züge');
        const du = beste(gespielt.filter(g => g.zugzahl >= 15 && g.genau.white != null && g.genau.black != null), g => g.genau.white + g.genau.black + g.zugzahl / 1000);
        if (du && einzel.length > 2) partie('duell', 'Beide stark gespielt', du, du.genau.white + ' % / ' + du.genau.black + ' %', du.white.name + ' – ' + du.black.name);
        const up = beste(gespielt.filter(g => g.upset >= 50), g => g.upset);
        if (up) partie('ueberraschung', 'Grösste Überraschung', up, '+' + up.upset + ' Elo', up[sieger(up)].name + ' schlägt ' + up[anderer(sieger(up))].name);
        const m = beste(gespielt.filter(g => g.status === 'mate'), g => -halb(g));
        if (m) partie('matt', 'Schnellstes Matt', m, 'im ' + m.zugzahl + '. Zug', gegen(m, sieger(m)));
        const l = beste(gespielt, halb);
        if (l) partie('lang', 'Längste Partie', l, l.zugzahl + ' Züge', l.white.name + ' – ' + l.black.name);
        const n = beste(gespielt.filter(g => sieger(g) && g.uhr[sieger(g)] > 0 && g.uhr[sieger(g)] < 3000), g => -g.uhr[sieger(g)]);
        if (n) partie('nerven', 'Nerven aus Stahl', n, 'noch ' + uhrText(n.uhr[sieger(n)]), gegen(n, sieger(n)) + ', trotzdem gewonnen');
        person('serie', 'Längste Siegesserie', 'folge', 3, x => x + ' Siege in Folge');
        if (Math.max(0, ...alle.map(s => s.ungeschlagen)) > Math.max(0, ...alle.map(s => s.folge))) person('ungeschlagen', 'Am längsten ungeschlagen', 'ungeschlagen', 4, x => x + ' Partien');
        person('mattkoenig', 'Meiste Mattsiege', 'matt', 2, x => x + '× Matt', 3);
        person('riesen', 'Favoritenschreck', 'riesen', 2, x => x + ' Überraschungen', 3);
        person('berserk', 'Berserker', 'berserk', 1, x => x + (x === 1 ? ' Sieg' : ' Siege') + ' mit halber Zeit', 3);
        person('fleiss', 'Am fleissigsten', 'partien', 3, x => x + ' Partien', 3);
        const paare = new Map();
        gespielt.forEach(g => { const k = [g.white.key, g.black.key].sort().join('|'); if (!paare.has(k)) paare.set(k, []); paare.get(k).push(g); });
        const p = beste(Array.from(paare), x => x[1].length);
        if (p && p[1].length >= 3 && Array.from(paare.values()).filter(x => x.length === p[1].length).length === 1) h.push({ art: 'rivalen', titel: 'Häufigstes Duell', wert: p[1].length + ' Partien', text: p[1][0].white.name + ' – ' + p[1][0].black.name, liste: 'paar|' + p[0] });
        return h;
    }

    /* ═══════════════════════════════════════════════════════════════════
       DAS RENNEN: ein Turnier (Minute fuer Minute bzw. Runde fuer Runde)
       oder die ganze Serie zum Abspielen, dazu der Platzverlauf.
       Aussehen wie in der Vereins-Zeitreise (Klassen zr-*, lc-*).
       ═══════════════════════════════════════════════════════════════════ */

    /**
     * Arenapunkte je Partie, wie Lichess sie vergibt (ArenaSheet.scala):
     * Sieg 2, Remis 1; nach zwei Siegen in Folge doppelt, bis einer ausbleibt.
     * Berserk +1 bei Sieg ab 7 Zuegen. Remis vor Zug 10 zaehlt nichts, das zweite
     * Remis seit dem letzten Sieg nur, wenn es mindestens 30 Zuege dauerte.
     */
    function arenaPunkte(partien, key, serien) {
        const LANG = { antichess: 40, crazyhouse: 40, kingOfTheHill: 40, threeCheck: 20, atomic: 20, racingKings: 20 };
        const bisher = [];   // 'S' | 'R' | 'N', neueste zuletzt
        return partien.map(g => {
            const f = schluessel((g.players.white.user || {}).name || (g.players.white.user || {}).id) === key ? 'white' : 'black';
            const halb = g.moves ? g.moves.trim().split(/\s+/).filter(Boolean).length : 0, l = bisher.length;
            const heiss = serien && bisher[l - 1] === 'S' && bisher[l - 2] === 'S';
            let p = 0, e = 'N';
            if (g.winner === f) { e = 'S'; p = (heiss ? 4 : 2) + (g.players[f].berserk && halb >= 14 ? 1 : 0); }
            else if (!g.winner) {
                e = 'R';
                const seitSieg = bisher.slice(bisher.lastIndexOf('S') + 1);
                p = halb < 20 ? 0 : heiss ? 2 : seitSieg.includes('R') && halb < (LANG[g.variant] || 60) ? 0 : 1;
            }
            bisher.push(e);
            return { g, f, e, p, heiss: heiss && p > 0 };
        });
    }

    // Ein Turnier hat Punkte; in der Serie muss klar sein, welche: Serien- oder Turnierpunkte.
    const massName = (m, k) => k === 'punkte' && m.id === 'serie' ? 'Turnierpunkte' : MASSE[k][0];
    const rennTitel = m => (m.id === 'serie' ? 'Serie' : 'Turnier') + ' im Zeitraffer';
    /** Was gerade zu sehen ist: "#1 Jans Arena · Turnierpunkte, Minute für Minute". */
    const rennZeile = (m, k) => (m.id === 'serie' ? (m.max === 2 ? 'Beide' : 'Alle ' + m.max) + ' Turniere' : m.name) + ' · ' + (k === 'punkte' ? 'Turnierpunkte' : MASSE[k][0]) + ', ' + m.takt;
    const MASSE = { gesamt: ['Serienpunkte', 'Serienpunkte'], punkte: ['Punkte', 'Punkte'], siege: ['Siege', 'Siege'], partien: ['Partien', 'Partien'], quote: ['Erfolgsquote', '%'] };
    const partieZahl = (e, f) => e.reduce((a, x) => a + (x.e === 'S' ? f : x.e === 'R' ? f / 2 : 0), 0);

    /** Stand aus Ereignissen: personen = [{key,name,titel,ev:[{t,e,p}]}] */
    function standAusEreignissen(personen, t, mass) {
        const l = [];
        personen.forEach(q => {
            const ev = q.ev.filter(x => x.t <= t + 1e-6), n = ev.length;
            if (!n) return;
            const siege = ev.filter(x => x.e === 'S').length, punkte = ev.reduce((a, x) => a + x.p, 0);
            l.push({ q, n, siege, w: mass === 'siege' ? siege : mass === 'partien' ? n : mass === 'quote' ? partieZahl(ev, 100) / n : punkte });
        });
        return ordne(l, mass);
    }
    function ordne(l, mass) {
        l.sort((a, b) => (b.w - a.w) || (mass === 'quote' ? b.n - a.n : b.siege - a.siege) || (a.n - b.n) || a.q.name.localeCompare(b.q.name, 'de'));
        l.forEach((e, i) => { e.rang = i && Math.abs(l[i - 1].w - e.w) < 1e-9 ? l[i - 1].rang : i + 1; });
        return l;
    }

    /** Ein Turnier als Rennen. null, solange nichts gespielt ist. */
    function turnierModell(t) {
        if (!t.roh || !t.spieler || !t.partien || t.partienGekappt) return null;
        const start = new Date(t.start).getTime(), arena = t.typ === 'arena', runde = new Map(t.partien.map(g => [g.id, g.runde]));
        const alle = Array.from(t.roh.values()).filter(g => !['created', 'started', 'aborted'].includes(g.status)).sort((a, b) => a.createdAt - b.createdAt);
        const wer = g => ['white', 'black'].map(f => { const u = g.players[f] && g.players[f].user; return u ? schluessel(u.name || u.id) : ''; });
        const zeit = g => arena ? Math.max(0, (g.ende || g.createdAt) - start) / 60000 : runde.get(g.id) || 1;
        const jetzt = (Date.now() - start) / 60000, letzte = Math.max(0, ...alle.map(zeit));
        const max = arena ? (t.status === 'laeuft' ? Math.max(1, Math.min(t.minuten || jetzt, Math.max(jetzt, letzte))) : Math.max(1, t.minuten || letzte)) : Math.max(1, ...Array.from(runde.values()).map(Number));
        const personen = t.spieler.map(p => {
            const meine = alle.filter(g => wer(g).includes(p.key));
            const ev = arena ? arenaPunkte(meine, p.key, !t.regeln || t.regeln.serien !== false)
                : meine.map(g => { const f = wer(g)[0] === p.key ? 'white' : 'black', e = !g.winner ? 'R' : g.winner === f ? 'S' : 'N'; return { g, f, e, p: e === 'S' ? 1 : e === 'R' ? 0.5 : 0 }; });
            ev.forEach(x => { x.t = Math.min(max, zeit(x.g)); });
            // Kampflos ist kein Spiel: zaehlt fuer die Punkte, nicht fuer Siege und Partien.
            return { key: p.key, name: p.name, titel: p.titel, p, ev };
        });
        if (!personen.some(q => q.ev.length)) return null;
        const genau = personen.every(q => Math.abs(q.ev.reduce((a, x) => a + x.p, 0) - q.p.punkte) < 1e-6);
        const ende = t.status === 'fertig', doppelt = arena && (!t.regeln || t.regeln.serien !== false);
        // Laufende Siegesserie zum Zeitpunkt x. Ab zwei Siegen zaehlt der naechste doppelt - dann brennt es.
        const serieBei = (q, x) => { let n = 0; q.ev.forEach(v => { if (v.t <= x + 1e-6) n = v.e === 'S' ? n + 1 : 0; }); return n >= 2 ? n : 0; };
        const mitFeuer = (l, x) => { if (doppelt) { const m = new Map(personen.map(q => [q.key, serieBei(q, x)])); l.forEach(e => { e.feuer = m.get(e.q.key) || 0; }); } return l; };
        /* Wer spielt gerade, wer macht Pause, wer hat aufgehoert? Lichess meldet Pausen nicht, die
           Paarungen verraten sie aber: Wer nach seiner Partie zwei Paarungsrunden lang fehlt, war
           nicht da. (Eine einzige sagt nichts - bei ungerader Zahl bleibt immer jemand uebrig.) */
        const beginn = g => Math.max(0, g.createdAt - start) / 60000, namen = new Map(t.spieler.map(p => [p.key, p.name]));
        const angesetzt = arena ? Array.from(t.roh.values()).filter(g => !['created', 'aborted'].includes(g.status)).sort((a, b) => a.createdAt - b.createdAt) : [];
        const wellen = [];
        angesetzt.forEach(g => { const a = beginn(g); let w = wellen[wellen.length - 1]; if (!w || a - w.bis > 0.34) wellen.push(w = { t: a, wer: new Set() }); w.bis = a; wer(g).forEach(k => w.wer.add(k)); });
        personen.forEach(q => {
            q.pausen = [];
            if (arena) {
                q.spiele = angesetzt.filter(g => g.status !== 'noStart' && wer(g).includes(q.key)).map(g => ({ a: beginn(g), b: g.status === 'started' ? Infinity : Math.max(beginn(g), Math.min(max, zeit(g))), gegen: namen.get(wer(g).find(k => k !== q.key)) || '' }));
                const verpasst = (a, b) => wellen.filter(w => w.t > a + 0.25 && w.t < b - 0.34 && !w.wer.has(q.key)).length;
                q.spiele.forEach((s, i) => {
                    const n = q.spiele[i + 1], bis = n ? n.a : max;
                    if (s.b < bis && verpasst(s.b, n ? bis : Infinity) >= 2) q.pausen.push({ ab: s.b, von: s.b + 0.2, bis: n ? bis : Infinity, art: n || !ende ? 'pause' : 'weg' });
                });
                q.spaet = q.spiele[0] && q.spiele[0].a > 1 && verpasst(-1, q.spiele[0].a) >= 1;
            } else {
                q.spiele = [];
                const dabei = q.ev.filter(v => v.g.status !== 'noStart').map(v => v.t), zuletzt = Math.max(0, ...dabei);
                for (let r = Math.min(...dabei) + 1; r <= max; r++) if (!dabei.includes(r)) q.pausen.push({ ab: zuletzt, von: r, bis: r + 1, art: r > zuletzt && ende && max - zuletzt >= 2 ? 'weg' : 'pause' });
            }
        });
        const lage = (q, x) => {
            const s = q.spiele.find(y => y.a <= x && x < y.b), p = q.pausen.find(y => y.von <= x && x < y.bis);
            // Laeuft das Turnier noch, sagt Lichess fuer JETZT selbst, wer den Pausenknopf gedrueckt hat.
            if (!s && !ende && x >= max - 0.05) return q.p.pause ? { art: 'pause' } : null;
            return p ? { art: p.art, ab: p.ab } : s ? { art: 'spielt', gegen: s.gegen } : null;
        };
        // Was in jeder Partie geschah - fuer die kleinen Szenen beim Abspielen.
        const szenen = alle.filter(g => g.status !== 'noStart').map(g => {
            const [w, s] = wer(g), a = g.winner === 'black' ? s : w, b = a === w ? s : w, elo = f => Number(g.players[f].rating) || 0, plus = g.winner && elo('white') && elo('black') ? elo(anderer(g.winner)) - elo(g.winner) : 0;
            return { t: Math.min(max, zeit(g)), a, b, remis: !g.winner, matt: g.status === 'mate', plus: plus >= 100 ? plus : 0 };
        }).sort((x, y) => x.t - y.t);
        const LAGE = arena ? { pause: 'Pause', weg: 'aufgehört' } : { pause: 'setzt aus', weg: 'aufgehört' };
        const schritte = arena ? (() => { const s = [5, 10, 15, 20, 30, 60, 120].find(x => max / x <= 8) || max / 8, l = []; for (let x = s; x < max - s * 0.3; x += s) l.push(x); l.push(max); return l; })() : Array.from({ length: max }, (_, i) => i + 1);
        return {
            id: t.uid, name: t.name, takt: arena ? 'Minute für Minute' : 'Runde für Runde', beendet: ende, personen, max, masse: ['punkte', 'siege', 'partien', 'quote'], genau, schritte, feuer: doppelt, ruhe: arena, szenen,
            // Viele Partien brauchen mehr Zeit, sonst ueberschlagen sich die Szenen.
            dauer: arena ? Math.max(24, Math.min(50, szenen.length * 1.1)) : Math.max(5, max * 2.2), anfang: arena ? Math.max(0, (wellen[0] ? wellen[0].t : 0) - max * 0.01) : 0.7,
            gross: x => arena ? Math.min(Math.ceil(max), Math.ceil(x - 1e-6)) + '′' : String(Math.min(max, Math.max(1, Math.floor(x + 1e-6)))),
            klein: x => ende && x >= max - 1e-6 ? 'Endstand' : arena ? 'Minute' : 'Runde',
            schritt: x => arena ? Math.round(x) + '′' : 'R' + x,
            satz: x => arena ? 'Minute ' + Math.ceil(x) : 'Runde ' + Math.floor(x),
            stand(x, mass) {
                // Am Schluss gilt der Schlussstand von Lichess, auch bei Punktgleichheit.
                if (ende && mass === 'punkte' && x >= max - 1e-6) return mitFeuer(personen.filter(q => q.p).map(q => ({ q, w: q.p.punkte, rang: q.p.rang, n: q.ev.length })), x);
                return mitFeuer(standAusEreignissen(mass === 'punkte' ? personen : personen.map(q => Object.assign({}, q, { ev: q.ev.filter(v => v.g.status !== 'noStart') })), x, mass), x);
            },
            /** Wie stand(), dazu wer gerade erst begonnen hat und was jeder tut. */
            live(x, mass) {
                const l = this.stand(x, mass);
                // Schlussbild: Niemand spielt mehr, aber wer vorher gegangen ist, bleibt als solcher erkennbar.
                const schluss = ende && x >= max - 1e-6;
                if (mass !== 'quote' && !schluss) {
                    const da = new Set(l.map(e => e.q.key)), neu = personen.filter(q => !da.has(q.key) && q.spiele.some(s => s.a <= x)).map(q => ({ q, w: 0, n: 0, siege: 0, feuer: 0 }));
                    if (neu.length) ordne(l.concat(neu).map(e => Object.assign(e, { siege: e.siege || 0 })), mass).forEach((e, i) => { l[i] = e; });
                }
                l.forEach(e => {
                    const s = lage(e.q, x);
                    e.lage = s && (!schluss || s.art === 'weg') ? s.art : '';
                    e.lageText = !e.lage ? '' : s.art === 'spielt' ? 'spielt gegen ' + s.gegen : LAGE[s.art] + (s.art === 'weg' ? (arena ? ' (' + Math.ceil(s.ab) + '′)' : ' (nach R' + s.ab + ')') : '');
                    if (e.lage === 'weg') e.feuer = 0;          // es gibt keinen naechsten Sieg mehr
                });
                return l;
            },
            ticker(x) {
                const l = [], wechsel = [];
                if (arena) personen.forEach(q => {
                    const w = (t1, text) => { if (t1 <= x + 1e-6 && t1 < Infinity) wechsel.push({ t: t1, k: q.key, html: '<b>' + esc(q.name) + '</b> ' + text }); };
                    if (q.spaet) w(q.spiele[0].a, 'steigt ein');
                    q.pausen.forEach(p => { w(p.von, p.art === 'weg' ? 'hört auf' : 'macht Pause'); if (p.art === 'pause') w(p.bis, 'ist zurück'); });
                });
                personen.forEach(q => q.ev.forEach(v => { if (v.t <= x + 1e-6 && v.g.status !== 'noStart' && (v.e === 'S' || (v.e === 'R' && v.f === 'white'))) l.push(v); }));
                const n = (g, f) => (g.players[f].user || {}).name || '?', plus = (g, f) => { for (const q of personen) { const v = q.ev.find(y => y.g === g && y.f === f); if (v) return v.p; } return 0; };
                return l.concat(wechsel).sort((a, b) => (b.t - a.t) || ((b.g ? b.g.createdAt : 0) - (a.g ? a.g.createdAt : 0))).slice(0, 3).map(v => !v.g ? { id: v.k + '|' + v.t, still: true, zeit: Math.ceil(v.t) + '′', html: v.html } : ({
                    id: v.g.id, zeit: arena ? Math.ceil(v.t) + '′' : 'R' + v.t,
                    html: v.e === 'R' ? '<b>' + esc(n(v.g, 'white')) + '</b> und <b>' + esc(n(v.g, 'black')) + '</b> trennen sich remis' + (!arena ? '' : ' <span>' + (plus(v.g, 'white') || plus(v.g, 'black') ? '+' + plus(v.g, 'white') + ' / +' + plus(v.g, 'black') : 'ohne Punkte') + '</span>')
                        : '<b>' + esc(n(v.g, v.f)) + '</b> schlägt <b>' + esc(n(v.g, anderer(v.f))) + '</b>' + (arena ? ' <span>+' + v.p + (v.heiss ? ' 🔥' : '') + '</span>' : '')
                }));
            }
        };
    }

    /** Die Serie als Rennen: ein Schritt je beendetem Turnier. */
    function serienModell(turniere, cfg, streich) {
        const l = turniere.filter(t => t.status === 'fertig' && t.spieler && t.partien).sort((a, b) => new Date(a.start) - new Date(b.start));
        if (l.length < 2) return null;
        const pers = new Map();
        l.forEach((t, i) => t.spieler.forEach(p => {
            if (!pers.has(p.key)) pers.set(p.key, { key: p.key, name: p.name, titel: p.titel, ev: [], punkte: [] });
            pers.get(p.key).punkte.push({ t: i + 1, p: p.punkte });
        }));
        l.forEach((t, i) => t.partien.forEach(g => ['white', 'black'].forEach(f => {
            const q = pers.get(g[f].key);
            if (q) q.ev.push({ t: i + 1, p: 0, e: g.ergebnis === 'draw' ? 'R' : g.ergebnis === f ? 'S' : 'N' });
        })));
        const personen = Array.from(pers.values()), je = new Map();
        const gesamt = k => { if (!je.has(k)) je.set(k, k < 1 ? [] : gesamtwertung(l.slice(0, k), cfg, 'platz', streich).zeilen.map(r => ({ q: pers.get(r.key), w: r.summe, rang: r.rang, n: r.teil, siege: r.siege }))); return je.get(k); };
        const nr = x => Math.min(l.length, Math.max(1, Math.ceil(x - 1e-6)));
        const nach = (k, mass) => {
            if (mass === 'gesamt') return gesamt(k).slice();
            if (mass !== 'punkte') return standAusEreignissen(personen, k, mass);
            return ordne(personen.map(q => { const p = q.punkte.filter(y => y.t <= k), ev = q.ev.filter(y => y.t <= k); return { q, n: p.length, siege: ev.filter(y => y.e === 'S').length, w: p.reduce((a, y) => a + y.p, 0) }; }).filter(e => e.n), mass);
        };
        return {
            id: 'serie', name: 'Ganze Serie', takt: 'von Turnier zu Turnier', beendet: true, personen, max: l.length, genau: true, schritte: l.map((_, i) => i + 1),
            masse: (cfg.wertung ? ['gesamt'] : []).concat('punkte', 'siege', 'partien', 'quote'), dauer: Math.max(7, l.length * 3), anfang: 0.02,
            gross: x => '#' + l[nr(x) - 1].nr, klein: x => l[nr(x) - 1].name, schritt: x => '#' + l[x - 1].nr, satz: x => 'Turnier ' + l[nr(x) - 1].nr,
            stand(x, mass) {
                const k = Math.floor(x + 1e-6), f = x - k;
                if (f < 1e-3 || k >= l.length) return nach(k, mass);
                // Zwischen zwei Turnieren wachsen die Balken gleichmaessig weiter - sonst springt das Rennen.
                const vor = new Map(nach(k, mass).map(e => [e.q.key, e.w]));
                return ordne(nach(k + 1, mass).map(e => { const a = vor.has(e.q.key) ? vor.get(e.q.key) : mass === 'quote' ? e.w : 0; return Object.assign({}, e, { w: a + (e.w - a) * f, zwischen: true }); }), mass);
            },
            ticker: () => []
        };
    }

    /** Platzverlauf: Spalten = Schritte, in den Punkten steht der Rang. */
    function platzSvg(m, mass, folge, breite, an) {
        const staende = m.schritte.map(s => new Map(m.stand(s, mass).map((e, i) => [e.q.key, { platz: i + 1, rang: e.rang }])));
        const schluss = m.stand(m.max, mass), wer = schluss.slice(0, 12), f = folge && schluss.find(e => e.q.key === folge);
        if (f && !wer.includes(f)) wer[wer.length - 1] = f;
        const n = m.schritte.length, W = Math.max(280, breite || 700), eng = W < 460, lang = eng ? 13 : 22, rechts = eng ? 110 : 180, links = 16, zh = 36, r = 10;
        const hoch = Math.min(16, Math.max(...wer.map(e => Math.max(...staende.map(s => (s.get(e.q.key) || { platz: 0 }).platz))))), H = hoch * zh + 30;
        const X = i => links + (n > 1 ? i / (n - 1) : 1) * (W - rechts - links), Y = p => 4 + (Math.min(p, hoch) - 0.5) * zh, kurz = s => s.length > lang ? s.slice(0, lang - 1) + '…' : s;
        const spalte = m.schritte.reduce((a, s, i) => s <= an + 1e-6 ? i : a, 0), eigen = folge || (wer[0] && wer[0].q.key);
        const linie = e => {
            const pt = staende.map((s, i) => Object.assign({ i }, s.get(e.q.key))).filter(q => q.platz);
            const d = pt.map((q, k) => { const x = X(q.i), y = Y(q.platz); if (!k) return 'M' + x + ',' + y; const v = pt[k - 1], mx = (X(v.i) + x) / 2; return 'C' + mx + ',' + Y(v.platz) + ' ' + mx + ',' + y + ' ' + x + ',' + y; }).join('');
            return '<g class="lc-linie' + (e.q.key === eigen ? ' eigen fokus' : '') + '" data-r-person="' + esc(e.q.key) + '"><title>' + esc(e.q.name) + '</title><path class="greif" d="' + d + '"/><path d="' + d + '"/>'
                + pt.map(q => '<circle cx="' + X(q.i) + '" cy="' + Y(q.platz) + '" r="' + r + '"/><text class="z" x="' + X(q.i) + '" y="' + (Y(q.platz) + 4) + '" text-anchor="middle">' + q.rang + '</text>').join('')
                + '<text x="' + (X(n - 1) + r + 9) + '" y="' + (Y(staende[n - 1].get(e.q.key).platz) + 4) + '">' + esc(kurz(e.q.name)) + '</text></g>';
        };
        return '<svg class="lc-verlauf raenge" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Platz im Verlauf"><rect class="jetzt" x="' + (X(spalte) - 14) + '" y="0" width="28" height="' + (hoch * zh + 6) + '" rx="14"/>'
            + wer.slice().sort((a, b) => (a.q.key === eigen) - (b.q.key === eigen)).map(linie).join('')
            + m.schritte.map((s, i) => '<text class="ot-r-schritt' + (i === spalte ? ' an' : '') + '" data-r-schritt="' + s + '" x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(m.schritt(s)) + '</text>').join('') + '</svg>';
    }

    /**
     * Einladung zum Rennen mit einem kleinen, echten Rennen der drei Besten (wie auf der
     * Bestenliste). Laeuft zweimal, dann bleibt der Schlussstand stehen.
     */
    function RennVerweis(m) {
        const wurzel = document.createElement('button'), schluss = m.stand(m.max, m.masse[0]), a = schluss[0], b = schluss[1], ab = b ? a.w - b.w : 0;
        wurzel.type = 'button'; wurzel.className = 'zr-verweis ot-r-verweis'; wurzel.dataset.otRennenAuf = m.id;
        const wie = m.id === 'serie' ? ' führt mit ' : ' gewann mit ';
        wurzel.innerHTML = '<span class="zr-verweis-text"><b>' + rennTitel(m) + '</b><small>' + (!b ? 'Spiel den Verlauf ab.' : ab > 0 ? esc(a.q.name) + wie + pkt(ab) + (ab <= 1 ? ' Punkt' : ' Punkten') + ' Vorsprung auf ' + esc(b.q.name) + '. Schau, wie es dazu kam!' : esc(a.q.name) + ' und ' + esc(b.q.name) + ' liegen punktgleich vorne. Schau, wie es dazu kam!')
            + '</small><span class="zr-verweis-knopf"><i>▶</i> Zeitraffer starten</span></span><span class="zr-mini" aria-hidden="true"><b></b></span>';
        const feld = wurzel.querySelector('.zr-mini'), reihen = new Map(), BILDER = m.id === 'serie' ? Math.min(14, m.max * 3) : 14, anzahl = schluss.filter(e => e.w > 0).length;
        let ORTE = 3, stelle = BILDER;
        function zeige(i) {
            stelle = i;
            const t = m.max * i / BILDER, st = m.stand(t, m.masse[0]).filter(e => e.w > 0).slice(0, ORTE), da = new Set(st.map(e => e.q.key));
            feld.firstChild.textContent = m.gross(t);
            st.forEach((e, platz) => {
                let r = reihen.get(e.q.key);
                if (!r) { r = document.createElement('span'); r.innerHTML = '<i></i><em>' + esc(e.q.name) + '</em>'; r.style.setProperty('--y', ORTE); feld.appendChild(r); reihen.set(e.q.key, r); r.getBoundingClientRect(); }
                r.style.setProperty('--y', platz); r.style.setProperty('--w', (e.w / st[0].w).toFixed(3)); r.className = platz ? '' : 'erster';
            });
            reihen.forEach((r, k) => { if (!da.has(k)) { r.className = 'weg'; r.style.setProperty('--y', ORTE); r.style.setProperty('--w', 0); } });
        }
        /* So viele Spieler, wie Platz haben: Neben einer hohen Kachel (Startseite) ist das Feld
           hoeher als drei Balken. Balken und Abstaende bleiben gleich, die Gruppe steht in der Mitte. */
        function einpassen() {
            const h = feld.clientHeight, weit = h >= 128;
            const orte = weit ? Math.max(1, Math.min(anzahl, 8, Math.floor((h + 8) / 34))) : 3;
            feld.style.setProperty('--oben', (weit ? Math.round((h - orte * 34 + 8) / 2) : 0) + 'px');
            if (orte !== ORTE) { ORTE = orte; zeige(stelle); }
        }
        zeige(BILDER);
        if (typeof ResizeObserver !== 'undefined') new ResizeObserver(einpassen).observe(feld);
        let laeufe = 0, i = 0;
        const weiter = () => {
            if (!wurzel.isConnected) { laeufe = 0; return; }      // beim naechsten Zeigen von vorne
            zeige(i);
            if (i++ < BILDER) setTimeout(weiter, 480); else if (++laeufe < 2) { i = 0; setTimeout(weiter, 2600); }
        };
        if (!ruhig() && typeof IntersectionObserver !== 'undefined') new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); i = 0; setTimeout(weiter, 500); } }, { threshold: 0.5 }).observe(wurzel);
        return wurzel;
    }

    /** Die Tafel selbst. Ein Element, das beim Neuzeichnen der Seite erhalten bleibt. */
    function RennTafel(waehlen) {
        const wurzel = document.createElement('section');
        wurzel.className = 'zeitreise ot-rennen';
        wurzel.setAttribute('aria-label', 'Zeitraffer');
        const z = { m: null, t: 0, mass: 'punkte', ansicht: 'rennen', spielt: false, tempo: 1, folge: '' };
        let optionen = [], takt = 0, letzte = 0, sprung = true, max = 1, bremse = 0, vorne = '', regent = [], stand1 = '', ton = new Map(), breite1 = 0;
        const gelaufen = new Set();   // je Turnier nur einmal von selbst
        const balken = new Map(), teil = k => wurzel.querySelector('[data-r="' + k + '"]'), eng = () => wurzel.clientWidth > 0 && wurzel.clientWidth < 560;
        const farbe = k => 'hsl(' + (ton.get(k) || 0) + ' 58% 42%)';
        const kopf = (q, g) => {
            const teile = q.name.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s_\-.]+/).filter(x => /[a-z]/i.test(x));
            const b = (teile.length > 1 ? teile[0][0] + teile[1][0] : (teile[0] || q.name).slice(0, 2)).toUpperCase();
            return '<span class="bl-avatar bl-avatar-leer" style="width:' + g + 'px;height:' + g + 'px;font-size:' + Math.round(g * 0.4) + 'px">' + esc(b) + '</span>';
        };
        const wertText = e => z.mass === 'quote' ? (Math.round(e.w * 10) / 10).toFixed(1).replace('.', ',') + ' %' : pkt(e.zwischen ? Math.round(e.w) : e.w);

        function bauen() {
            const m = z.m, schalter = (k, l) => '<button type="button" data-r-ansicht="' + k + '" class="' + (z.ansicht === k ? 'aktiv' : '') + '" aria-pressed="' + (z.ansicht === k) + '">' + l + '</button>';
            balken.clear(); sprung = true; stand1 = '';
            wurzel.innerHTML = '<div class="ot-r-kopf"><div style="flex:1 1 17rem;min-width:0"><h3 class="ot-mittel">' + rennTitel(m) + '</h3><small>' + esc(rennZeile(m, z.mass)) + '</small></div>'
                + (m.schritte.length > 1 ? '<div class="zr-schalter" role="group" aria-label="Darstellung">' + schalter('rennen', 'Balken') + schalter('platz', 'Platzverlauf') + '</div>' : '')
                + (optionen.length > 1 ? '<label class="zr-wahl"><span>Zeige</span><select data-r="wahl">' + optionen.map(o => '<option value="' + esc(o.id) + '"' + (o.id === m.id ? ' selected' : '') + '>' + esc(o.name) + '</option>').join('') + '</select></label>' : '') + '</div>'
                + '<div class="zr-werte" role="group" aria-label="Worum geht es?">' + m.masse.map(k => '<button type="button" class="ot-pille' + (k === z.mass ? ' aktiv' : '') + '" data-r-mass="' + k + '" aria-pressed="' + (k === z.mass) + '">' + massName(m, k) + '</button>').join('') + '</div>'
                + '<div class="zr-buehne glass-card">' + (z.ansicht === 'rennen'
                    ? '<div class="zr-jahr" aria-hidden="true"><b></b><small></small></div><div class="zr-bahn ' + (z.mass === 'gesamt' ? 'punkte' : z.mass) + '" data-r="bahn"></div><p class="zr-leer" hidden>Gleich geht es los …</p><div class="zr-moment" data-r="moment" aria-hidden="true"></div>'
                    : '<div data-r="platz"></div>') + '</div>'
                + '<div class="zr-pult glass-card"><div class="zr-pult-oben"><button type="button" class="zr-play" data-r-knopf="play"></button>'
                + '<div class="zr-zeit"><div class="zr-regent" data-r="regent"></div><input type="range" min="0" max="' + m.max + '" step="0.01" data-r="regler" aria-label="Zeitpunkt"><div class="zr-marken" aria-hidden="true">' + marken() + '</div></div>'
                + '<button type="button" class="zr-tempo" data-r-knopf="tempo" title="Tempo ändern"></button></div>'
                + '<p class="zr-regent-text">Der farbige Streifen zeigt, wer vorne lag. Antippen springt dorthin.' + (m.feuer ? ' 🔥 heisst Siegesserie mit Anzahl: Der nächste Sieg zählt doppelt.' : '') + (m.ruhe ? ' Pulsiert der Kreis, läuft gerade eine Partie. Vereist: macht Pause (aus den Paarungen abgeleitet).' : '') + (m.genau ? '' : ' Zwischenstände sind hier näherungsweise, der Endstand stimmt.') + '</p></div>'
                + '<ul class="ot-r-ticker" data-r="ticker" aria-live="off"></ul>';
            fuehrung(); pult(); male(0);
            if (kommtInsBild) { kommtInsBild.disconnect(); kommtInsBild.observe(wurzel.querySelector('.zr-buehne')); }
        }
        function marken() {
            const m = z.m, l = m.schritte.filter((s, i) => m.schritte.length <= 9 || i % 2 || i === m.schritte.length - 1);
            return l.map(s => '<span style="left:' + s / m.max * 100 + '%">' + esc(m.schritt(s)) + '</span>').join('');
        }
        /** Wer lag wann vorne? Geprueft an jedem Zeitpunkt, an dem sich etwas aendert. */
        function fuehrung() {
            const m = z.m, zeiten = Array.from(new Set(m.personen.flatMap(q => q.ev.map(e => e.t)))).sort((a, b) => a - b);
            regent = [];
            zeiten.forEach(t => {
                const e = m.stand(Math.min(t, m.max - (m.id === 'serie' ? 0 : 1e-3)), z.mass)[0], k = e ? e.q.key : '', v = regent[regent.length - 1];
                if (v) v.bis = t;
                if (!v || v.key !== k) regent.push({ key: k, name: e ? e.q.name : '', von: t, bis: m.max });
            });
            if (regent.length) regent[regent.length - 1].bis = m.max;
            // In Schritten gezaehlt (Runde, Turnier) gehoert ein Schritt dem, der nach ihm vorne steht.
            const ganz = m.schritte.length === m.max && m.schritte[0] === 1;
            const von = i => ganz ? (i ? regent[i].von - 1 : 0) : regent[i].von, bis = i => i < regent.length - 1 ? von(i + 1) : m.max;
            teil('regent').innerHTML = (regent.length && von(0) > 0 ? '<span class="ot-r-leer" style="flex:' + von(0) + '" title="Noch keine Partie beendet"></span>' : '') + regent.map((q, i) => '<button type="button" data-r-regent="' + q.von + '" style="flex:' + Math.max(0.001, bis(i) - von(i)) + ';background:' + farbe(q.key) + '" title="' + esc(q.name) + '" aria-label="' + esc('Spitze ab ' + m.satz(q.von) + ': ' + q.name) + '"><span>' + ((bis(i) - von(i)) / m.max > 0.16 ? esc(q.name) : '') + '</span></button>').join('');
        }
        function pult() {
            const p = wurzel.querySelector('[data-r-knopf="play"]'), r = teil('regler'), t = wurzel.querySelector('[data-r-knopf="tempo"]');
            if (!p) return;
            p.textContent = z.spielt ? '❚❚' : '▶'; p.classList.toggle('laeuft', z.spielt); p.classList.toggle('ruft', !z.spielt && !ruhig());
            p.setAttribute('aria-label', z.spielt ? 'Anhalten' : z.t >= z.m.max ? 'Zeitraffer von vorne starten' : 'Weiterspielen');
            t.textContent = String(z.tempo).replace('.', ',') + '×'; t.setAttribute('aria-label', 'Tempo ' + t.textContent + ', ändern');
            r.value = z.t; r.style.setProperty('--fuell', z.t / z.m.max * 100 + '%'); r.setAttribute('aria-valuetext', z.m.satz(z.t));
        }
        function maleTicker() {
            const l = z.m.ticker(z.t), k = l.map(x => x.id).join();
            if (k === stand1) return;
            stand1 = k;
            teil('ticker').innerHTML = l.map(x => x.still ? '<li><div class="ot-r-still"><time>' + x.zeit + '</time><span>' + x.html + '</span></div></li>' : '<li><button type="button" data-ot-brett="' + esc(x.id) + '"><time>' + x.zeit + '</time><span>' + x.html + '</span></button></li>').join('');
        }
        /** Ein Bild. dt = 0: sofort hinstellen, ohne Gleiten. Gibt zurueck, ob alles ruht. */
        function male(dt) {
            maleTicker();
            if (z.ansicht === 'platz') {
                const sp = z.m.schritte.reduce((a, s, i) => s <= z.t + 1e-6 ? i : a, 0), ziel = teil('platz'), k = [sp, z.folge, z.mass, ziel.clientWidth].join('|');
                if (ziel.dataset.k !== k) { ziel.dataset.k = k; ziel.innerHTML = platzSvg(z.m, z.mass, z.folge, ziel.clientWidth, z.t); }
                return true;
            }
            const stand = z.m.live ? z.m.live(z.t, z.mass) : z.m.stand(z.t, z.mass), alle = z.m.personen.length, zeilen = Math.max(1, Math.min(12, alle)), hoehe = eng() ? 36 : 42, kasten = teil('bahn');
            const oben = stand.slice(0, zeilen), verfolgt = z.folge && stand.find(e => e.q.key === z.folge);
            if (verfolgt && !oben.includes(verfolgt)) oben[zeilen - 1] = verfolgt;
            const weich = dt && !sprung ? 1 - Math.exp(-dt * 0.0085) : 1, ziel = z.mass === 'quote' ? 100 : oben.length ? Math.max(oben[0].w, 4) : 1;
            max += (ziel - max) * weich;
            kasten.style.height = zeilen * hoehe + 'px';
            const breite = Math.max(200, kasten.clientWidth || 900), rand = eng() ? 26 : 34, kg = hoehe - 10, platz = breite - rand, da = new Set();
            let ruht = Math.abs(ziel - max) < 0.02;
            oben.forEach((e, i) => {
                const k = e.q.key, y = i * hoehe;
                da.add(k);
                let q = balken.get(k);
                if (!q) {
                    const b = document.createElement('button');
                    b.type = 'button'; b.className = 'zr-balken'; b.dataset.rPerson = k;
                    b.innerHTML = '<span class="zr-rang"></span><span class="zr-stab" style="background:' + farbe(k) + '"></span><span class="zr-kopf">' + kopf(e.q, kg) + '</span><span class="zr-text"><b>' + esc(e.q.name) + '</b><i><span></span><em class="ot-feuer" hidden></em><em class="ot-lage" hidden></em></i></span>';
                    kasten.appendChild(b);
                    q = { el: b, y: sprung || !dt ? y : zeilen * hoehe, v: sprung || !dt ? e.w : 0, rang: b.children[0], stab: b.children[1], kopf: b.children[2], text: b.children[3] };
                    q.zahl = q.text.lastChild.firstChild; q.flamme = q.text.lastChild.children[1]; q.schild = q.text.lastChild.lastChild; q.zb0 = z.mass === 'quote' ? 66 : 40; q.nb = q.text.firstChild.offsetWidth || 100;
                    balken.set(k, q);
                }
                q.y += (y - q.y) * weich; if (Math.abs(y - q.y) < 0.4) q.y = y; else ruht = false;
                q.v += (e.w - q.v) * weich; if (Math.abs(e.w - q.v) < 0.02) q.v = e.w; else ruht = false;
                const f = e.feuer || 0, la = e.lage || '', ruht1 = la === 'pause' || la === 'weg', schild = ruht1 ? eng() ? e.lageText.replace(/ \(.*/, '') : e.lageText : '';
                q.zb = q.zb0 + (f ? 36 : 0) + (ruht1 ? (la === 'pause' ? 26 : 14) + schild.length * (eng() ? 5.6 : 6.6) : 0);
                if (q.la !== la) { q.la = la; q.schild.hidden = !ruht1; q.schild.dataset.t = schild; q.el.classList.toggle('ruht', la === 'weg'); q.el.classList.toggle('friert', la === 'pause'); q.el.classList.toggle('spielt', la === 'spielt'); }
                q.el.title = la === 'spielt' ? e.lageText : '';
                // Punktgewinn waehrend des Abspielens: "+4" steigt vom Balken auf.
                if (z.spielt && dt && z.mass === 'punkte' && q.w0 != null && e.w > q.w0 && !ruhig()) { const p = document.createElement('em'); p.className = 'ot-plus'; p.dataset.p = '+' + pkt(e.w - q.w0); q.kopf.appendChild(p); setTimeout(() => p.remove(), 1300); }
                q.w0 = e.w;
                if (q.f !== f) { q.f = f; q.flamme.hidden = !f; q.flamme.dataset.n = f || ''; q.flamme.title = f + ' Siege in Folge, der nächste zählt doppelt'; q.el.classList.toggle('brennt', !!f); }
                const l = Math.max(kg + 4, platz * Math.min(1, q.v / (max || 1))), ganz = q.nb + q.zb, frei = l - kg - 14;
                const innen = l > ganz + kg + (q.innen ? 6 : 18) || platz - l - 8 < ganz, knapp = innen && frei < ganz, geteilt = knapp && frei >= q.nb && platz - l - 8 >= q.zb - 8;
                q.innen = innen; q.x = rand + Math.max(kg + 4, platz * Math.min(1, e.w / (ziel || 1))) - kg / 2; q.ziel = y + hoehe / 2;
                q.el.style.transform = 'translateY(' + q.y.toFixed(1) + 'px)'; q.el.style.height = hoehe + 'px'; q.el.style.opacity = '1'; q.el.style.zIndex = k === z.folge ? 200 : 150 - i;
                q.stab.style.width = l.toFixed(1) + 'px';
                q.kopf.style.transform = 'translateX(' + (rand + l - kg - 2).toFixed(1) + 'px)';
                q.text.style.transform = geteilt ? 'translateX(' + (rand + l - kg - 10 - q.nb) + 'px)' : innen ? 'translateX(' + (rand + l - kg - 10) + 'px) translateX(-100%)' : 'translateX(' + (rand + l + 8) + 'px)';
                q.text.classList.toggle('innen', innen); q.text.classList.toggle('geteilt', geteilt);
                q.text.style.gap = geteilt ? kg + 18 + 'px' : ''; q.text.firstChild.style.maxWidth = knapp && !geteilt ? Math.max(30, Math.round(frei - q.zb)) + 'px' : '';
                const wt = wertText(e); if (q.zahl.textContent !== wt) q.zahl.textContent = wt;
                q.rang.textContent = e.rang; q.el.classList.toggle('erster', e.rang === 1); q.el.classList.toggle('verfolgt', k === z.folge);
                q.el.setAttribute('aria-label', 'Rang ' + e.rang + ': ' + e.q.name + ', ' + wt + (z.mass === 'quote' ? '' : ' ' + MASSE[z.mass][1]) + (f ? ', ' + f + ' Siege in Folge' : '') + (la ? ', ' + e.lageText : '') + '. Antippen zum Verfolgen.');
            });
            balken.forEach((q, k) => {
                if (da.has(k)) return;
                q.y += (zeilen * hoehe - q.y) * weich; q.el.style.transform = 'translateY(' + q.y.toFixed(1) + 'px)'; q.el.style.opacity = '0';
                if (!dt || sprung || Math.abs(zeilen * hoehe - q.y) < 1) { q.el.remove(); balken.delete(k); } else ruht = false;
            });
            sprung = false;
            wurzel.querySelector('.zr-leer').hidden = !!oben.length;
            const j = wurzel.querySelector('.zr-jahr'); j.children[0].textContent = z.m.gross(z.t); j.children[1].textContent = z.m.klein(z.t);
            if (z.spielt) moment(stand);
            return ruht;
        }
        /** Fuehrungswechsel gross zeigen und kurz abbremsen - nur wer allein vorne liegt. */
        function moment(stand) {
            const e = stand[0];
            if (!e || !e.w || (stand[1] && stand[1].rang === 1) || e.q.key === vorne) return;
            const erst = !vorne; vorne = e.q.key;
            if (erst) return;
            bremse = 1500;
            const el = teil('moment');
            el.innerHTML = '<div>' + kopf(e.q, eng() ? 48 : 66) + '<p><small>👑 Neue Nummer 1</small><b>' + esc(e.q.name) + '</b></p></div>';
            el.classList.remove('an'); void el.offsetWidth; el.classList.add('an');
        }
        /* ── Kleine Szenen: Handschlag, Matt, Ueberraschung, Siegerehrung ── */
        /** Element kurz zeigen und wieder wegraeumen. */
        function kurz(ziel, html, ms) {
            const d = document.createElement('div'); d.innerHTML = html;
            const e = d.firstChild; ziel.appendChild(e); setTimeout(() => e.remove(), ms); return e;
        }
        function geste(q, klasse) { q.el.classList.remove(klasse); void q.el.offsetWidth; q.el.classList.add(klasse); setTimeout(() => q.el.classList.remove(klasse), 900); }
        function szene(s) {
            const feld = teil('bahn'), a = balken.get(s.a), b = balken.get(s.b);
            if (!feld || !wurzel.isConnected || z.ansicht !== 'rennen') return;
            if (s.remis) {
                // Bei beiden schuetteln sich im Kreis die Haende.
                [a, b].forEach(q => { if (q) kurz(q.kopf, '<em class="ot-hand" aria-hidden="true"><i>🤝</i></em>', 1900); });
                bremse = Math.max(bremse, 700);
                return;
            }
            if (a) geste(a, 'jubelt');
            if (b) { geste(b, 'verliert'); if (s.matt) kurz(b.kopf, '<em class="ot-matt" aria-hidden="true">♚</em>', 1500); }
            if (a && s.plus) { const x = Math.min((feld.clientWidth || 900) - 90, Math.max(90, a.x)); kurz(feld, '<div class="ot-knall" style="left:' + x.toFixed(0) + 'px;top:' + a.ziel.toFixed(0) + 'px"><span>⚡ Überraschung +' + s.plus + '</span></div>', 1900); bremse = Math.max(bremse, 700); }
        }
        /** Nach dem Abspielen eines beendeten Turniers: Sieger und Konfetti. */
        function finale() {
            const l = z.m.stand(z.m.max, z.mass), e = l[0], buehne = wurzel.querySelector('.zr-buehne');
            if (!z.m.szenen || !z.m.beendet || z.mass !== 'punkte' || !e || (l[1] && l[1].rang === 1) || !buehne) return;
            const m = teil('moment');
            m.innerHTML = '<div>' + kopf(e.q, eng() ? 48 : 66) + '<p><small>🏆 Turniersieg</small><b>' + esc(e.q.name) + '</b></p></div>';
            m.classList.remove('an'); void m.offsetWidth; m.classList.add('an');
            kurz(buehne, '<div class="ot-konfetti" style="--ab:-1.1s" aria-hidden="true">' + Array.from({ length: 34 }, (_, i) => '<i style="left:' + (i * 37 + 11) % 100 + '%;--v:' + (i * 53) % 90 / 100 + 's;--d:' + ((i * 29) % 60 - 30) + 'px;--f:' + ['#d4af37', '#f9d976', '#38bdf8', '#10b981', '#f8fafc'][i % 5] + '"></i>').join('') + '</div>', 3200);
        }
        function bild(jetzt) {
            takt = 0;
            const vorT = z.t; let aus = false;
            if (!wurzel.isConnected || !z.m) { z.spielt = false; letzte = 0; return; }
            const dt = letzte ? Math.min(60, jetzt - letzte) : 16; letzte = jetzt;
            if (z.spielt) {
                bremse = Math.max(0, bremse - dt);
                z.t = Math.min(z.m.max, z.t + dt / 1000 * z.m.max / z.m.dauer * z.tempo * (bremse ? 0.1 : 1));
                if (z.t >= z.m.max) { z.spielt = false; aus = true; }
                pult();
            }
            const ruht = male(ruhig() ? 0 : dt);
            if ((z.spielt || aus) && z.ansicht === 'rennen' && !ruhig()) {
                // Enden mehrere Partien zugleich (Swiss-Runde), folgen die Szenen kurz nacheinander.
                (z.m.szenen || []).filter(s => s.t > vorT && s.t <= z.t).slice(0, 8).forEach((s, i) => i ? setTimeout(() => szene(s), i * 170) : szene(s));
                if (aus) setTimeout(() => { if (wurzel.isConnected && !z.spielt && z.t >= z.m.max) finale(); }, 700);
            }
            if (z.spielt || !ruht) an(); else letzte = 0;
        }
        const an = () => { if (!takt) takt = requestAnimationFrame(bild); };
        function starten() {
            gelaufen.add(z.m.id);
            if (z.t >= z.m.max) { z.t = z.m.anfang; sprung = true; }
            const l = z.m.stand(z.t, z.mass); vorne = l[0] && l[0].w > 0 ? l[0].q.key : ''; bremse = 0; letzte = 0; z.spielt = true;
            pult(); an();
        }
        /** Kommt das Rennen ins Bild, laeuft es einmal von selbst los. Danach nur noch auf Knopfdruck. */
        const kommtInsBild = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(e => {
            if (!e.some(x => x.isIntersecting) || !z.m || gelaufen.has(z.m.id) || z.spielt || ruhig() || !z.m.beendet || z.ansicht !== 'rennen') return;
            starten();
        }, { threshold: 0.6 });
        function springe(t) { gelaufen.add(z.m.id); z.spielt = false; z.t = Math.max(0, Math.min(z.m.max, t)); pult(); an(); }
        function neu() { z.spielt = false; bauen(); }

        wurzel.addEventListener('click', ev => {
            const k = ev.target.closest('button, [data-r-person], [data-r-schritt]');
            if (!k) return;
            const d = k.dataset;
            if (d.rAnsicht || d.rMass) gelaufen.add(z.m.id);
            if (d.rAnsicht) { z.ansicht = d.rAnsicht; neu(); }
            else if (d.rMass) { z.mass = d.rMass; neu(); }
            else if (d.rRegent !== undefined) springe(Number(d.rRegent));
            else if (d.rSchritt !== undefined) springe(Number(d.rSchritt));
            else if (d.rPerson) { z.folge = z.folge === d.rPerson ? '' : d.rPerson; an(); }
            else if (d.rKnopf === 'tempo') { z.tempo = { 1: 2, 2: 4, 4: 0.5, 0.5: 1 }[z.tempo]; pult(); }
            else if (d.rKnopf === 'play') {
                if (z.spielt) { z.spielt = false; pult(); an(); } else starten();
            }
        });
        wurzel.addEventListener('input', ev => { if (ev.target === teil('regler')) { gelaufen.add(z.m.id); z.spielt = false; z.t = Number(ev.target.value); pult(); an(); } });
        wurzel.addEventListener('change', ev => { if (ev.target === teil('wahl')) waehlen(ev.target.value); });
        window.addEventListener('resize', () => { if (wurzel.isConnected && z.m && wurzel.clientWidth !== breite1) { breite1 = wurzel.clientWidth; sprung = true; an(); } });

        return {
            el: wurzel, z, regent: () => regent, starten: () => { z.ansicht = 'rennen'; z.t = z.m.max; bauen(); starten(); },
            /** Neue Daten (oder ein anderes Turnier). Steht das Rennen am Schluss, bleibt es am Schluss. */
            setze(m, auswahl) {
                const gleich = z.m && z.m.id === m.id, amEnde = !gleich || z.t >= z.m.max - 1e-6, bild1 = q => JSON.stringify([q.max, q.masse, q.personen.map(p => [p.key, p.ev.length, p.p && p.p.punkte, (p.spiele || []).length, (p.pausen || []).length, p.p && p.p.pause])]);
                const unveraendert = gleich && bild1(z.m) === bild1(m) && JSON.stringify(optionen) === JSON.stringify(auswahl);
                z.m = m; optionen = auswahl;
                if (unveraendert) { sprung = true; an(); return; }
                if (!gleich) { z.folge = ''; z.mass = m.masse[0]; z.spielt = false; }
                if (!m.masse.includes(z.mass)) z.mass = m.masse[0];
                if (z.ansicht === 'platz' && m.schritte.length < 2) z.ansicht = 'rennen';
                if (amEnde) z.t = m.max;
                ton = new Map(m.stand(m.max, m.masse[0]).map((e, i) => { const h = (i * 137.508 + 205) % 360; return [e.q.key, Math.round(h >= 30 && h <= 66 ? h + 40 : h)]; }));
                const lief = z.spielt; bauen(); z.spielt = lief; breite1 = wurzel.clientWidth; if (lief) pult(); an();
            }
        };
    }

    /** Schlussstellung als kleines Brett, aus Sicht des Siegers. Leer, wenn das Brett nicht folgen kann. */
    function miniBrett(g) {
        if (g._mini !== undefined) return g._mini;
        const r = Schach.nachspielen(g.zuege, g.startFen);
        if (r.hinweis || r.stellungen.length < 2) return (g._mini = '');
        const st = r.stellungen[r.stellungen.length - 1], um = g.ergebnis === 'black';
        let felder = '', figuren = '';
        for (let r0 = 0; r0 < 8; r0++) for (let c0 = 0; c0 < 8; c0++) {
            const x = (um ? 7 - c0 : c0) * 45, y = (um ? 7 - r0 : r0) * 45, sq = 'abcdefgh'[c0] + (8 - r0), p = st.brett[r0][c0];
            const kl = st.schachFeld === sq ? ' schach' : st.von === sq || st.nach === sq ? ' letzter' : '';
            felder += '<rect class="' + ((r0 + c0) % 2 ? 'dunkel' : 'hell') + '" x="' + x + '" y="' + y + '" width="45" height="45"/>' + (kl ? '<rect class="' + kl.trim() + '" x="' + x + '" y="' + y + '" width="45" height="45"/>' : '');
            if (p && FIG[p]) figuren += '<g transform="translate(' + x + ',' + y + ')">' + FIG[p] + '</g>';
        }
        return (g._mini = '<svg class="ot-mini" viewBox="0 0 360 360" aria-hidden="true">' + felder + figuren + '</svg>');
    }

    /** Brett aus einer FEN (Live-Partien), letzter Zug hervorgehoben. */
    function fenBrett(fen, zug) {
        const reihen = String(fen || '').split(' ')[0].split('/'), von = (zug || '').slice(0, 2), nach = (zug || '').slice(2, 4);
        let felder = '', figuren = '';
        for (let r = 0; r < 8; r++) {
            const reihe = String(reihen[r] || '8').replace(/\d/g, n => ' '.repeat(+n));
            for (let c = 0; c < 8; c++) {
                const x = c * 45, y = r * 45, sq = 'abcdefgh'[c] + (8 - r), p = reihe[c];
                felder += '<rect class="' + ((r + c) % 2 ? 'dunkel' : 'hell') + '" x="' + x + '" y="' + y + '" width="45" height="45"/>' + (sq === von || sq === nach ? '<rect class="letzter" x="' + x + '" y="' + y + '" width="45" height="45"/>' : '');
                if (p && FIG[p]) figuren += '<g transform="translate(' + x + ',' + y + ')">' + FIG[p] + '</g>';
            }
        }
        return '<svg class="ot-mini" viewBox="0 0 360 360" aria-hidden="true">' + felder + figuren + '</svg>';
    }

    /**
     * Live-Bretter eines laufenden Turniers. Lichess schickt jeden Zug von selbst
     * (/api/stream/game), um drei Halbzuege verzoegert, damit niemand vorsagen kann.
     *   zeigen(t, wahl) - passende Bretter oeffnen oder schliessen; t = null: alles zu
     */
    function LiveTafel(ziel, beiEnde) {
        const bretter = new Map();
        let turnier = null, gesperrtBis = 0, wahl = '', stand = 0, zuletzt = '';
        const kannStrom = typeof TextDecoder !== 'undefined' && typeof AbortController !== 'undefined';
        const uhr = s => s == null ? '' : s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

        function laufende() {
            const rang = new Map((turnier.spieler || []).map(p => [p.key, p.rang])), da = new Map();
            (turnier.roh ? Array.from(turnier.roh.values()) : []).filter(g => g.status === 'started').forEach(g => {
                const n = f => { const u = g.players[f] && g.players[f].user; return u ? u.name || u.id : '?'; };
                da.set(g.id, { id: g.id, namen: [n('white'), n('black')] });
            });
            (turnier.duelle || []).forEach(d => { if (!da.has(d.id) && !(turnier.roh && turnier.roh.has(d.id))) da.set(d.id, d); });
            const wert = g => g.namen.reduce((s, n) => s + (rang.get(schluessel(n)) || 999), 0);
            return Array.from(da.values()).filter(g => !(bretter.get(g.id) || {}).fertig).sort((a, b) => wert(a) - wert(b));
        }

        function zu(id) { const b = bretter.get(id); if (!b) return; clearTimeout(b.weg); ['white', 'black'].forEach(f => cancelAnimationFrame((b.uhren[f] || {}).bild)); if (b.abbruch) b.abbruch.abort(); if (b.el) b.el.remove(); bretter.delete(id); }

        function auf(g) {
            const a = document.createElement('a');
            a.className = 'ot-lb'; a.href = 'https://lichess.org/' + encodeURIComponent(g.id); a.target = '_blank'; a.rel = 'noopener';
            const zeile = f => '<span class="ot-lb-zeile" data-f="' + f + '"><b></b><small></small><i></i></span>';
            a.innerHTML = zeile('black') + '<span class="ot-lb-brett"></span>' + zeile('white');
            const b = { id: g.id, el: a, abbruch: new AbortController(), uhren: {}, fertig: false };
            bretter.set(g.id, b);
            namen(b, g.namen);
            brett(b, { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w' });
            folgen(b);
            return b;
        }
        function namen(b, [w, s], daten) {
            const setze = (f, name, d) => {
                const z = b.el.querySelector('[data-f="' + f + '"]'), p = (turnier && turnier.spieler || []).find(x => x.key === schluessel(name));
                z.querySelector('b').innerHTML = titelTag(d && d.user && d.user.title) + esc(name);
                z.querySelector('small').textContent = [p ? p.rang + '.' : '', d && d.rating || ''].filter(Boolean).join(' · ');
            };
            setze('white', w, daten && daten.white); setze('black', s, daten && daten.black);
            b.el.setAttribute('aria-label', w + ' gegen ' + s + ' auf Lichess öffnen');
        }
        /** Uhr auf den neuen Stand: in einer halben Sekunde hinzaehlen statt springen.
            Dazwischen steht sie - wegen der Verzoegerung waere eine laufende Uhr geraten. */
        function uhrStellen(b, f, el, ziel) {
            const u = b.uhren[f] || (b.uhren[f] = {}), von = u.wert;
            if (von === ziel) return;
            cancelAnimationFrame(u.bild); u.wert = ziel;
            if (von == null || ziel == null || ruhig()) { el.textContent = uhr(ziel); return; }
            const start = performance.now();
            const schritt = () => {
                const x = Math.min(1, (performance.now() - start) / 500);
                el.textContent = uhr(Math.round(von + (ziel - von) * (1 - (1 - x) * (1 - x))));
                if (x < 1) u.bild = requestAnimationFrame(schritt);
            };
            schritt();
        }
        function brett(b, m) {
            b.el.querySelector('.ot-lb-brett').innerHTML = fenBrett(m.fen, m.lm) + (b.ergebnis ? '<em>' + b.ergebnis + '</em>' : '');
            const zug = String(m.fen).split(' ')[1] === 'b' ? 'black' : 'white';
            ['white', 'black'].forEach(f => {
                const z = b.el.querySelector('[data-f="' + f + '"]');
                z.classList.toggle('amzug', !b.fertig && f === zug);
                uhrStellen(b, f, z.querySelector('i'), f === 'white' ? m.wc : m.bc);
            });
            b.stand = m;
        }
        async function folgen(b) {
            let bild = null, neu = null;
            const malen = () => { bild = null; if (neu && bretter.get(b.id) === b) { brett(b, neu); neu = null; } };
            const nimm = m => {
                if (m.players) {
                    const n = f => { const u = m.players[f] && m.players[f].user; return u ? u.name || u.id : '?'; };
                    namen(b, [n('white'), n('black')], m.players);
                    const st = m.status && (m.status.name || m.status);
                    if (st && !NIE_BEGONNEN.has(st) && st !== 'started') { b.fertig = true; b.ergebnis = m.winner === 'white' ? '1 – 0' : m.winner === 'black' ? '0 – 1' : '½ – ½'; }
                    else if (NIE_BEGONNEN.has(st) && st !== 'created') b.fertig = true;
                }
                // Am Anfang kommen alle bisherigen Zuege auf einmal: nur den letzten malen.
                if (m.fen) { neu = m; if (!bild) bild = setTimeout(malen, 120); }
            };
            try {
                const r = await fetch(API + '/stream/game/' + b.id, { headers: { Accept: 'application/x-ndjson' }, signal: b.abbruch.signal });
                if (r.status === 429) { gesperrtBis = Date.now() + 60000; zu(b.id); kopf(); return; }
                if (!r.ok || !r.body || !r.body.getReader) throw new Error('kein Strom');
                const leser = r.body.getReader(), dec = new TextDecoder('utf-8');
                let puffer = '';
                for (;;) {
                    const { value, done } = await leser.read();
                    if (done) break;
                    puffer += dec.decode(value, { stream: true });
                    const teile = puffer.split('\n'); puffer = teile.pop() || '';
                    teile.forEach(z => { if (z.trim()) try { nimm(JSON.parse(z)); } catch (e) { /* kaputte Zeile */ } });
                }
                if (puffer.trim()) try { nimm(JSON.parse(puffer)); } catch (e) { /* kaputte Zeile */ }
            } catch (e) { if (b.abbruch.signal.aborted) return; }
            clearTimeout(bild); malen();
            if (bretter.get(b.id) !== b) return;
            // Zu Ende: Ergebnis ein paar Sekunden stehen lassen, dann macht das Brett Platz.
            // (Ohne Ergebnis ist die Verbindung abgerissen - dann beim naechsten Abgleich neu.)
            const echt = b.fertig; b.fertig = true;
            if (b.stand) brett(b, b.stand);
            b.el.classList.add('fertig');
            b.weg = setTimeout(() => { zu(b.id); if (turnier) zeigen(turnier, wahl); }, echt ? 9000 : 1500);
            if (echt) beiEnde();
        }

        function kopf(liste) {
            if (!turnier) return;
            liste = liste || laufende();
            const mehr = liste.filter(g => !bretter.has(g.id)), gesperrt = Date.now() < gesperrtBis;
            const html = '<div class="ot-lb-titel"><h3 class="ot-mittel"><span class="ot-live-punkt" aria-hidden="true"></span> Live</h3><small>Stand ' + new Date(stand || Date.now()).toLocaleTimeString('de-CH') + ' · aktualisiert sich von selbst</small></div>';
            const fuss = gesperrt ? '<p class="ot-leise">Lichess lässt von diesem Anschluss gerade keine weiteren Live-Bretter zu. Es wird gleich nochmals versucht.</p>'
                : !kannStrom ? '' : !liste.length && !bretter.size ? '<p class="ot-leise">Gerade läuft keine Partie. Sobald neu gepaart wird, erscheinen hier die Bretter.</p>'
                    : (mehr.length ? '<p class="ot-lb-mehr"><small>Weitere laufende Partien:</small> ' + mehr.slice(0, 12).map(g => '<button type="button" class="ot-pille" data-ot-live="' + esc(g.id) + '">' + esc(g.namen.join(' – ')) + '</button>').join('') + '</p>' : '')
                        + '<p class="ot-leise ot-lb-hinweis">Die Züge erscheinen mit kleiner Verzögerung (drei Halbzüge, Vorgabe von Lichess gegen Vorsagen). Uhren: Stand nach dem gezeigten Zug.</p>';
            if (html + fuss === zuletzt) return;
            zuletzt = html + fuss;
            ziel.querySelector('.ot-lb-oben').innerHTML = html; ziel.querySelector('.ot-lb-unten').innerHTML = fuss;
        }

        function zeigen(t, welche) {
            if (turnier && (!t || t !== turnier)) { Array.from(bretter.keys()).forEach(zu); ziel.innerHTML = ''; zuletzt = ''; }
            turnier = t; wahl = welche || '';
            if (!t) return;
            if (!ziel.firstChild) ziel.innerHTML = '<section class="ot-karte ot-lb-karte" aria-label="Laufende Partien"><div class="ot-lb-oben"></div><div class="ot-lb-reihe"></div><div class="ot-lb-unten"></div></section>';
            const liste = laufende(), reihe = ziel.querySelector('.ot-lb-reihe');
            if (kannStrom && Date.now() >= gesperrtBis) {
                if (wahl && !bretter.has(wahl) && liste.some(g => g.id === wahl)) {
                    // Gewaehlte Partie nach vorne; ist alles belegt, weicht das letzte Brett.
                    if (bretter.size >= LIVE_BRETTER) zu(Array.from(bretter.keys()).pop());
                    reihe.insertBefore(auf(liste.find(g => g.id === wahl)).el, reihe.firstChild);
                }
                liste.forEach(g => { if (bretter.size < LIVE_BRETTER && !bretter.has(g.id)) reihe.appendChild(auf(g).el); });
            }
            kopf(liste);
        }
        return { zeigen, gestempelt: () => { stand = Date.now(); }, offen: () => Array.from(bretter.keys()) };
    }

    function hoehepunktKarten(liste, spielerFeld) {
        return '<div class="ot-kpis ot-hoehen">' + liste.map(h => '<button type="button" class="ot-kpi klickbar ot-hoehe' + (h.g ? ' mit-brett' : '') + '" '
            + (h.g ? 'data-ot-brett="' + esc(h.g.id) + '"' : h.liste ? 'data-ot-liste="' + esc(h.liste) + '"' : h.key ? (spielerFeld || 'data-ot-spieler') + '="' + esc(h.key) + '"' : 'data-ot-suche="' + esc(h.suche) + '"') + '>'
            + (h.g ? miniBrett(h.g) : '') + '<span class="ot-hoehe-text"><small>' + h.titel + '</small><b title="' + esc(h.wert) + '">' + esc(h.wert) + '</b><span>' + esc(h.text) + '</span></span></button>').join('') + '</div>';
    }

    const PODEST_MS = 3200;
    /** Podest. "seit" = Millisekunden seit dem ersten Zeigen: Wird waehrend der Bewegung neu
        gezeichnet (die Partien treffen ein), laeuft sie an derselben Stelle weiter. */
    function podestHtml(t, seit) {
        const drei = t.spieler.filter(mitgespielt).slice(0, 3);
        if (!drei.length) return '';
        const lebt = seit < PODEST_MS && !ruhig();
        const stufe = i => { const p = drei[i]; return p ? '<button type="button" class="ot-stufe p' + (i + 1) + '" data-ot-spieler="' + esc(p.key) + '"><span class="ot-stufe-wer"><i aria-hidden="true">' + medaille(i + 1) + '</i><b>' + titelTag(p.titel) + esc(p.name) + '</b><small>' + pkt(p.punkte) + (p.punkte === 1 ? ' Punkt' : ' Punkte') + '</small></span><span class="ot-stufe-block"><em>' + p.rang + '</em></span></button>' : ''; };
        let konfetti = '';
        if (lebt) for (let i = 0; i < 26; i++) konfetti += '<i style="left:' + ((i * 37 + 11) % 100) + '%;--v:' + ((i * 53) % 90) / 100 + 's;--d:' + ((i * 29) % 60 - 30) + 'px;--f:' + ['#d4af37', '#f9d976', '#38bdf8', '#10b981', '#f8fafc'][i % 5] + '"></i>';
        return '<div class="ot-karte ot-podest' + (lebt ? ' lebt' : '') + '" style="--ab:-' + Math.round(seit) + 'ms">' + (konfetti ? '<div class="ot-konfetti" aria-hidden="true">' + konfetti + '</div>' : '')
            + '<div class="ot-podest-reihe">' + stufe(1) + stufe(0) + stufe(2) + '</div>'
            + '<div class="ot-podest-fuss"><button type="button" class="ot-knopf" data-ot-podestbild>' + SYMBOL.bild + '<span>Als Bild teilen</span></button></div></div>';
    }

    async function podestbild(t, liste) {
        const W = window.bildwerkzeug; await W.schriftenBereit();
        const zeigen = liste.slice(0, 5), L = leinwand(910 + (zeigen.length ? 40 + zeigen.length * 84 : 0)), { K, B, c, gold, schreib, passend } = L, m = B / 2;
        const licht = c.createRadialGradient(m, 340, 0, m, 340, 600); licht.addColorStop(0, 'rgba(212,175,55,.28)'); licht.addColorStop(1, 'rgba(212,175,55,0)');
        c.fillStyle = licht; c.fillRect(0, 0, B, 1000);
        schreib('SIEGEREHRUNG', m, 92, '700 30px ' + SANS, gold);
        schreib(t.name, m, 168, passend(t.name, B - 140, 66, SERIF), K.text);
        schreib(datumText(t.start, false) + ' · ' + artText(t), m, 222, '400 30px ' + SANS, K.textLeise);
        const drei = t.spieler.filter(mitgespielt).slice(0, 3), boden = 800, br = 300;
        [[1, m - 310, 250, '#b8c1cc'], [0, m, 340, '#d4af37'], [2, m + 310, 180, '#b9784a']].forEach(([i, x, h, f]) => {
            const p = drei[i]; if (!p) return;
            const g = c.createLinearGradient(0, boden - h, 0, boden); g.addColorStop(0, f); g.addColorStop(1, f + '55');
            W.rundeck(c, x - br / 2, boden - h, br, h, 22); c.fillStyle = g; c.fill();
            schreib(String(p.rang), x, boden - h + 110, '700 100px ' + SERIF, '#1a1205');
            schreib(p.name, x, boden - h - 62, passend(p.name, br, 40, SANS), K.text);
            schreib(pkt(p.punkte) + (p.punkte === 1 ? ' Punkt' : ' Punkte'), x, boden - h - 22, '600 30px ' + SANS, gold);
        });
        let y = boden + 74;
        zeigen.forEach(h => {
            c.strokeStyle = K.linie; c.lineWidth = 2; c.beginPath(); c.moveTo(80, y - 46); c.lineTo(B - 80, y - 46); c.stroke();
            schreib(h.titel, 80, y + 6, '400 28px ' + SANS, K.textLeise, 'left');
            schreib(h.wert, B - 80, y - 6, passend(h.wert, 520, 32, SANS), K.text, 'right');
            schreib(h.text, B - 80, y + 26, passend(h.text, 520, 24, SANS, 400), K.textLeise, 'right');
            y += 84;
        });
        L.fuss();
        return L.canvas;
    }

    /* ═══════════════════════════════════════════════════════════════════
       GESAMTWERTUNG: Verlauf und "Wer kann noch gewinnen?"
       ═══════════════════════════════════════════════════════════════════ */

    /** Platz jedes Spielers nach dem 1., 2., 3. … Turnier: [{ t, plaetze: Map key -> Platz }]. */
    function wertungsVerlauf(turniere, cfg, modus, streich) {
        const liste = turniere.filter(t => t.status === 'fertig' && t.spieler && !t.weitere).sort((a, b) => new Date(a.start) - new Date(b.start));
        return liste.map((t, i) => ({ t, plaetze: new Map(gesamtwertung(liste.slice(0, i + 1), cfg, modus, streich).zeilen.map((r, k) => [r.key, k + 1])) }));
    }

    function verlaufSvg(stufen, zeilen, fokus, breite) {
        const n = stufen.length, zh = 34, W = Math.max(280, breite || 520), eng = W < 460, lang = eng ? 13 : 20, rechts = eng ? 112 : 160, links = 28;
        const wer = zeilen.slice(0, 10), hoch = Math.min(14, Math.max(...wer.map(r => Math.max(...stufen.map(s => s.plaetze.get(r.key) || 0))))), H = hoch * zh + 28;
        const X = i => links + i / (n - 1) * (W - rechts - links), Y = p => 4 + (Math.min(p, hoch) - 0.5) * zh, kurz = s => s.length > lang ? s.slice(0, lang - 1) + '…' : s;
        const linie = r => {
            const pt = stufen.map((s, i) => ({ i, p: s.plaetze.get(r.key) })).filter(q => q.p);
            const d = pt.map((q, k) => { const x = X(q.i), y = Y(q.p); if (!k) return 'M' + x + ',' + y; const v = pt[k - 1], mx = (X(v.i) + x) / 2; return 'C' + mx + ',' + Y(v.p) + ' ' + mx + ',' + y + ' ' + x + ',' + y; }).join('');
            const kl = (r.key === wer[0].key ? ' eigen' : '') + (r.key === fokus ? ' fokus' : '');
            return '<g class="lc-linie' + kl + '" data-ot-fokus="' + esc(r.key) + '"><title>' + esc(r.name) + '</title><path class="greif" d="' + d + '"/><path d="' + d + '"/>'
                + pt.map(q => '<circle cx="' + X(q.i) + '" cy="' + Y(q.p) + '" r="4.5"/>').join('') + '<text x="' + (X(n - 1) + 13) + '" y="' + (Y(stufen[n - 1].plaetze.get(r.key)) + 4) + '">' + esc(kurz(r.name)) + '</text></g>';
        };
        return '<svg class="lc-verlauf" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Platz in der Gesamtwertung nach jedem Turnier">'
            + stufen.map((s, i) => '<text x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="middle">#' + s.t.nr + '</text>').join('') + Array.from({ length: hoch }, (_, i) => '<text x="2" y="' + (Y(i + 1) + 4) + '">' + (i + 1) + '</text>').join('')
            + wer.slice().sort((a, b) => (a.key === fokus) - (b.key === fokus) || (a === wer[0]) - (b === wer[0])).map(linie).join('') + '</svg>';
    }

    /**
     * Wer kann nach "rest" weiteren Turnieren noch vorne sein? Jeder bekommt dafuer in allen
     * restlichen Turnieren die Hoechstpunkte; die anderen gehen leer aus. Streichresultate
     * zaehlen mit: Am Ende zaehlen die besten (gespielt + rest - streich) Ergebnisse.
     */
    function chancen(zeilen, gespielt, cfg, streich, rest) {
        const max = Math.max(...cfg.punkte) + cfg.teilnahme, ende = gespielt + rest, zaehlen = Math.max(1, ende - Math.min(streich, ende - 1));
        const summe = werte => werte.slice().sort((a, b) => b - a).slice(0, zaehlen).reduce((a, b) => a + b, 0);
        const voll = Array(rest).fill(max);
        const liste = zeilen.map(r => { const w = r.zellen.filter(Boolean).map(c => c.wert); return { r, jetzt: r.summe, sicher: summe(w), moeglich: summe(w.concat(voll)) }; });
        const latte = e => Math.max(0, ...liste.filter(x => x !== e).map(x => x.sicher));
        liste.forEach(e => { e.kann = e.moeglich >= latte(e); });
        return { liste, neue: summe(voll) >= Math.max(0, ...liste.map(x => x.sicher)), max };
    }

    /* ═══════════════════════════════════════════════════════════════════
       COUNTDOWN / LIVE
       ═══════════════════════════════════════════════════════════════════ */

    function zeichneVorschau(ziel, turniere, zeigeOhne, einzel) {
        const alt = ziel.querySelector('.ot-countdown'); if (alt) clearInterval(alt._uhr);
        // Wer sich anmeldet, soll vorher wissen, ob es um Punkte fuer die Gesamtwertung geht.
        const ohne = t => zeigeOhne && t.weitere ? ' <small class="ot-leise">· ohne Gesamtwertung</small>' : '';
        const laufend = turniere.filter(t => t.status === 'laeuft');
        const geplant = turniere.filter(t => t.status === 'geplant' && t.start).sort((a, b) => new Date(a.start) - new Date(b.start));
        let html = laufend.map(t => '<div class="glass-card ot-live"><span class="ot-live-punkt" aria-hidden="true"></span>'
            + '<span class="ot-live-text"><b>Läuft gerade:</b> ' + esc(t.name) + ohne(t) + '</span>'
            + (t.team ? '<a class="ot-live-team" href="' + esc(t.team) + '" target="_blank" rel="noopener" title="Mitspielen können nur Mitglieder des Lichess-Teams">👥 Team beitreten ↗</a>' : '')
            + (einzel ? '' : '<button type="button" class="btn btn-primary ot-live-knopf" data-ot-wahl="' + esc(t.uid) + '">Hier live verfolgen</button>')
            + '<a class="' + (einzel ? 'btn btn-primary ot-live-knopf' : 'ot-live-team ot-live-lichess') + '" href="' + esc(t.url) + '" target="_blank" rel="noopener">Auf Lichess mitspielen ↗</a></div>').join('');
        const n = geplant[0];
        if (n) {
            html += '<div class="glass-card ot-countdown" data-ot-start="' + esc(n.start) + '">'
                + '<div class="ot-countdown-kopf">Nächstes Turnier</div><h3 class="ot-countdown-name">' + esc(n.name) + '</h3>'
                + '<div class="ot-countdown-meta">' + esc(datumText(n.start)) + ' · ' + (n.typ === 'swiss' ? 'Swiss' : 'Arena') + ' · ' + esc(n.dauer) + ' · ' + esc(n.bedenkzeit)
                + (n.spielerZahl ? ' · ' + n.spielerZahl + ' angemeldet' : '') + (zeigeOhne && n.weitere ? ' · ohne Gesamtwertung' : '') + '</div>'
                + '<div class="ot-uhr" role="timer" aria-live="off">' + ['tage', 'std', 'min', 'sek'].map(e => '<div class="ot-uhr-feld"><b data-ot-uhr="' + e + '">–</b><span>'
                    + { tage: 'Tage', std: 'Std', min: 'Min', sek: 'Sek' }[e] + '</span></div>').join('') + '</div>'
                + teamHinweis(n, 'mittig')
                + '<a class="btn btn-primary ot-countdown-knopf" href="' + esc(n.url) + '" target="_blank" rel="noopener">Zum Turnier auf Lichess ↗</a>' + einladungAktionen(n) + anleitung(n) + '</div>';
        }
        ziel.innerHTML = html;
        const box = ziel.querySelector('.ot-countdown');
        if (!box) return;
        const ende = new Date(box.dataset.otStart).getTime();
        const f = k => box.querySelector('[data-ot-uhr="' + k + '"]');
        const zwei = x => String(x).padStart(2, '0');
        function ticken() {
            let rest = Math.max(0, Math.floor((ende - Date.now()) / 1000));
            if (rest === 0) {
                clearInterval(box._uhr);
                const uhr = box.querySelector('.ot-uhr');
                if (uhr) uhr.outerHTML = '<div class="ot-uhr-los">♟️ Es geht los!</div>';
                box.querySelector('.ot-countdown-kopf').textContent = 'Läuft gerade';
                return;
            }
            const tage = Math.floor(rest / 86400); rest %= 86400;
            const std = Math.floor(rest / 3600); rest %= 3600;
            f('tage').textContent = tage; f('std').textContent = zwei(std);
            f('min').textContent = zwei(Math.floor(rest / 60)); f('sek').textContent = zwei(rest % 60);
        }
        ticken();
        box._uhr = setInterval(ticken, 1000);
    }

    /* ═══════════════════════════════════════════════════════════════════
       EINE SERIE (= ein Block auf der Seite)
       ═══════════════════════════════════════════════════════════════════ */

    /** Einstellungen einer Serie aus den data-Angaben ihres Blocks. */
    function blockEinstellungen(block) {
        return {
            // Name der Serie fuer den Kopf. Frueher hiess die Vorgabe "Gesamtwertung" -
            // als Serienname ergibt das keinen Sinn, also gilt es als nicht gesetzt.
            serie: (block.dataset.serie && block.dataset.serie !== 'Gesamtwertung') ? block.dataset.serie : 'Online-Turniere',
            punkte: (function () { const p = (block.dataset.punkte || '').split(/[,;\s\-–]+/).filter(x => x !== '').map(Number).filter(n => !isNaN(n) && n >= 0); return p.length ? p : VORGABE_PUNKTE; })(),
            teilnahme: block.dataset.teilnahme !== undefined && block.dataset.teilnahme !== '' ? Number(block.dataset.teilnahme) || 0 : VORGABE_TEILNAHME,
            streich: Math.max(0, Number(block.dataset.streich) || 0),
            // Gesamtpunkte ueberhaupt? "nein" = Serie ohne Wertung.
            wertung: !/^(nein|no|0|false|aus)$/i.test(String(block.dataset.wertung || '').trim()),
            modus: String(block.dataset.modus || '').trim().toLowerCase(),
            // Kurzer Text unter dem Seriennamen (aus dem Blatt, darf Formatierung enthalten).
            beschreibung: String(block.dataset.beschreibung || '').trim(),
            team: String(block.dataset.team || '').trim(),
            bild: String(block.dataset.bild || '').trim(),
            // Wie viele Turniere die Serie insgesamt haben soll (0 = nicht festgelegt).
            anzahl: Math.max(0, parseInt(block.dataset.anzahl, 10) || 0)
        };
    }

    function Serie(block, hub, id) {
        const cfg = blockEinstellungen(block);
        const z = {
            turniere: [], aktiv: null, tab: 'rangliste',
            bereich: 'gesamt',          // gesamt | turniere | spieler | turnier
            gpSuche: '', gpMehr: false, svSuche: '', svSort: 'gp', svMehr: false,
            ktLimit: 12, ktSuche: '', rlSuche: '',
            f: { a: '', b: '', erg: 'alle', upset: 'alle', suche: '' }, arenaSeite: 1,
            gpModus: 'platz', gpStreich: cfg.streich, gpFokus: '', stSort: 'quote', stMin: 3,
            podestAb: new Map(),        // seit wann ein Podest zu sehen ist (fuer die Bewegung)
            partieWunsch: null          // Partie aus dem Link, solange sie noch laedt
        };
        const links = linksLesen(block);
        block.classList.add('ot-bereit');   // ab jetzt keine rohen Links/Ueberschriften mehr zeigen
        // Nur Turniere ohne Gesamtwertung eingetragen? Dann sind das einfach "die Turniere".
        if (links.length && links.every(l => l.weitere)) { links.forEach(l => { l.weitere = false; }); cfg.wertung = false; }
        /* Ein einzelnes Turnier braucht keine Serie drumherum: kein Kopf, keine
           Bereiche, keine Gesamtwertung - nur das Turnier selbst. */
        // Ausdruecklich "Gesamtwertung ja" = eine Serie, auch wenn erst ein Turnier gespielt ist.
        const wertungAusdruecklich = /^(ja|j|yes|1|true|x)$/i.test(String(block.dataset.wertung || '').trim());
        const einzel = cfg.modus === 'einzel' || (cfg.modus !== 'serie' && links.length === 1 && !wertungAusdruecklich);
        if (einzel) block.classList.add('ot-einzel');
        if (!cfg.wertung) z.svSort = 'teil';
        /* Aufbau von oben nach unten:
             Kopf der Serie (Zahlen auf einen Blick)
             Countdown / Live
             Hauptbereiche: Gesamtwertung · Turniere · Spieler
             im Turnier: "← Alle Turniere" und Rangliste · Kreuztabelle · Partien
             die Ansicht selbst */
        block.innerHTML = '<div class="ot-held"></div><div class="ot-vorschau"></div>'
            + '<nav class="ot-reiter-leiste ot-navi" aria-label="Bereiche"></nav><div class="ot-unternavi"></div><div class="ot-live-tafel"></div>'
            + '<div class="ot-ansicht"><p class="ot-leer">Turniere werden geladen …</p></div>';
        block.classList.add('ot-bereit');
        const el = { held: block.querySelector('.ot-held'), vorschau: block.querySelector('.ot-vorschau'), navi: block.querySelector('.ot-navi'),
            unter: block.querySelector('.ot-unternavi'), ansicht: block.querySelector('.ot-ansicht') };

        /* ── Von selbst aktuell ──────────────────────────────────────── */
        /* Solange die Seite offen und sichtbar ist, holt sie sich den Stand selbst:
           offenes laufendes Turnier alle 15 s, sonstige laufende jede Minute, geplante
           alle 2 Minuten (Anmeldungen) und genau zum Start. Ist nichts los, ruht alles. */
        const tafel = LiveTafel(block.querySelector('.ot-live-tafel'), () => bald(4000));
        let taktUhr = null, taktAn = false, holt = false, zuletztGeholt = 0, strafe = 0, offenNeu = false, fehlerKarten = '';
        const imBlick = () => block.isConnected && !document.hidden;
        const tafelNeu = () => { const t = aktivesTurnier(); tafel.zeigen(t && t.status === 'laeuft' && aktiv() && imBlick() ? t : null, z.liveWahl); };
        /** Wann ist dieses Turnier das naechste Mal dran? (Zeitpunkt in ms, Infinity = nie) */
        function wann(t) {
            const seit = t.geholt || zuletztGeholt, start = new Date(t.start).getTime();
            if (t.fehlschlaege >= 5) return Infinity;                  // z. B. Turnier geloescht; Rueckkehr zur Seite versucht es neu
            if (t.status === 'laeuft' || t.nachlauf) return seit + (aktiv() && aktivesTurnier() === t ? LIVE_MS : RUHIG_MS);
            if (t.status !== 'geplant' || !(start > Date.now() - 7200000)) return Infinity;
            const naechstes = z.turniere.every(x => x.status !== 'geplant' || new Date(x.start).getTime() >= start);
            return Math.min(Math.max(start + 3000, seit + LIVE_MS), aktiv() && naechstes ? seit + ANMELDUNG_MS : Infinity);
        }
        function planen() {
            clearTimeout(taktUhr);
            if (!taktAn || holt || !imBlick()) return;
            const jetzt = Date.now(), in_ = Math.min(...z.turniere.map(wann), Infinity) - jetzt;
            // Laengere Wartezeiten in Stuecken (Zeitgeber koennen hoechstens 24 Tage).
            if (isFinite(in_)) taktUhr = setTimeout(takt, Math.min(600000, Math.max(in_, strafe - jetzt, 250)));
        }
        function bald(ms) { const t = aktivesTurnier(); if (t) t.geholt = Math.min(t.geholt || 0, Date.now() - LIVE_MS + ms); planen(); }
        async function takt() {
            if (holt || !imBlick()) return;
            holt = true;
            let anders = false, wechsel = false;
            for (const t of z.turniere.filter(x => wann(x) <= Date.now() + 500)) {
                const vorher = standBild(t), status = t.status, offen = aktiv() && aktivesTurnier() === t;
                t.geholt = Date.now();
                try {
                    await turnierAuffrischen(t, offen);
                    if (t.status === 'geplant' && t.angemeldet) await angemeldeteLaden(t);
                    if (offen) tafel.gestempelt();
                    strafe = 0; t.fehlschlaege = 0;
                } catch (e) { t.fehlschlaege = (t.fehlschlaege || 0) + 1; strafe = Date.now() + (/Pause/.test(e.message) ? 90000 : 30000); if (/Pause/.test(e.message)) break; }
                if (status !== t.status) wechsel = true;
                if (standBild(t) !== vorher) anders = true;
            }
            holt = false;
            if (!block.isConnected) return;
            if (wechsel) vorschauNeu();
            if (anders || offenNeu) zeichneSchonend(); else tafelNeu();
            if (hub && (anders || wechsel)) hub.melden();
            planen();
        }
        function vorschauNeu() {
            zeichneVorschau(el.vorschau, z.turniere, !einzel && cfg.wertung, einzel);
            el.vorschau.insertAdjacentHTML('beforeend', fehlerKarten);
        }
        /** Neu zeichnen, ohne jemanden zu stoeren: Blaettern und Tippen bleiben, wo sie sind;
            ist gerade eine Auswahlliste offen, wird bis zum naechsten Mal gewartet. */
        function zeichneSchonend() {
            const a = document.activeElement;
            offenNeu = !!(a && a.tagName === 'SELECT' && el.ansicht.contains(a));
            if (offenNeu) { zeichneSchalter(); tafelNeu(); return; }
            const roll = Array.from(el.ansicht.querySelectorAll('.ot-kreuz-scroll, .ot-tabelle-wrap')).map(x => [x.scrollLeft, x.scrollTop]);
            zeichneMitFokus(true);
            el.ansicht.querySelectorAll('.ot-kreuz-scroll, .ot-tabelle-wrap').forEach((x, i) => { if (roll[i]) { x.scrollLeft = roll[i][0]; x.scrollTop = roll[i][1]; } });
        }
        document.addEventListener('visibilitychange', () => { if (!block.isConnected || !bereit) return; if (!document.hidden) z.turniere.forEach(t => { t.fehlschlaege = 0; }); tafelNeu(); planen(); analysenHolen(10000); });

        /* ── Adresse und Serien-Uebersicht ───────────────────────────── */
        let bereit = false, ersterStand = true, wunsch = null;
        const aktiv = () => !hub || hub.aktivId === id;
        (function () {
            const p = Adresse.lesen();
            // Auch alte Links ohne (oder mit veraltetem) serie= finden ihr Turnier: Steht es in dieser Serie, gilt der Link ihr.
            const meins = !hub || p.serie === id || (p.turnier && links.some(l => l.id === p.turnier));
            if (meins && (p.bereich || p.turnier || p.reiter || p.partie)) wunsch = p;
        })();
        const api = {
            id, block,
            get bereit() { return bereit; },
            name: () => (block.dataset.serie || !einzel || !z.turniere[0]) ? cfg.serie : z.turniere[0].name,
            beschreibung: () => cfg.beschreibung,
            bild: () => cfg.bild,
            zusammenfassung: () => zusammenfassung(),
            anwenden: p => anwenden(p),
            melde: m => melde(m),
            binden: () => binden(),
            sichtbar: () => { if (bereit) { tafelNeu(); planen(); } },
            _takt: { takt, planen, tafel },
            _rennen: () => rennTafel,
            hatTurnier: tid => links.some(l => l.id === tid)
        };

        if (!links.length) {
            el.ansicht.innerHTML = '<div class="glass-card ot-bald"><div class="ot-bald-symbol" aria-hidden="true">♞</div>'
                + '<h3>Das erste Online-Turnier steht vor der Tür</h3><p>Sobald gespielt wird, findest du hier Ranglisten und alle Partien. Schau bald wieder vorbei!</p></div>';
            if (window.console) console.info('Online-Turniere: Noch keine Lichess-Links im Block eingetragen (pages.csv).');
            return api;
        }

        const aktivesTurnier = () => z.bereich === 'turnier' ? (z.turniere.find(t => t.uid === z.aktiv) || null) : null;
        const sichtbar = () => z.turniere.filter(t => t.status !== 'geplant');
        // Turniere ohne Gesamtwertung: eigener Abschnitt "Weitere Turniere", keine Nummer,
        // keine Serien-Zahlen, keine Gesamtwertung. (Bei einem einzelnen Turnier egal.)
        const istWeitere = t => !einzel && t.weitere;
        const serie = () => z.turniere.filter(t => !istWeitere(t));
        const fertige = () => serie().filter(t => t.status === 'fertig');
        const gewertete = fertige;

        /* ── Fortschritt ohne alles neu zu zeichnen ──────────────────── */
        /* Waehrend etwas eintrifft, die sichtbare Ansicht alle 0,7 s neu zeichnen
           (Rangliste und Arena-Partien zeigen dann schon die ersten Zeilen).
           Ein Suchfeld, in dem gerade getippt wird, behaelt dabei den Fokus. */
        let liveWartet = null, liveZuletzt = 0;
        function liveNeu() {
            const los = () => {
                liveWartet = null;
                const t = aktivesTurnier();
                if (!t || !((z.tab === 'rangliste' && !t.spieler) || (z.tab === 'partien' && t.typ === 'arena' && !t.partien))) return;
                liveZuletzt = Date.now();
                zeichneMitFokus();
            };
            if (liveWartet) return;
            // Das erste Paket sofort zeigen, danach hoechstens alle 0,7 s.
            const seit = Date.now() - liveZuletzt;
            if (seit > 700) los();
            else liveWartet = setTimeout(los, 700 - seit);
        }
        function zeichneMitFokus(leise) {
            const a = document.activeElement;
            const k = a && block.contains(a) && a.dataset ? a.dataset.otFeld : null;
            const pos = k && a.selectionStart;
            if (leise) zeichneJetzt(); else zeichne();   // leise: Adresse nicht anfassen
            if (k) {
                const neu = block.querySelector('[data-ot-feld="' + k + '"]');
                if (neu) { neu.focus(); try { neu.setSelectionRange(pos, pos); } catch (e) { /* select */ } }
            }
        }

        let fortschrittWartet = null;
        function fortschritt() {
            liveNeu();
            if (fortschrittWartet) return;
            fortschrittWartet = setTimeout(() => {
                fortschrittWartet = null;
                block.querySelectorAll('[data-ot-fortschritt]').forEach(e => {
                    const t = z.turniere.find(x => x.uid === e.dataset.otFortschritt);
                    if (!t) return;
                    const art = e.dataset.otArt;
                    const n = art === 'partien' ? t.partienGeladen : t.spielerGeladen;
                    const g = art === 'partien' ? Math.min(t.partienZahl || 0, MAX_PARTIEN) : t.spielerZahl;
                    e.querySelector('b').textContent = n + (g ? ' / ' + g : '');
                    const bal = e.querySelector('i');
                    if (bal && g) bal.style.width = Math.min(100, n / g * 100) + '%';
                });
            }, 150);
        }
        function fortschrittHTML(t, art) {
            const g = art === 'partien' ? Math.min(t.partienZahl || 0, MAX_PARTIEN) : t.spielerZahl;
            const n = art === 'partien' ? t.partienGeladen : t.spielerGeladen;
            return '<div class="ot-fortschritt" data-ot-fortschritt="' + esc(t.uid) + '" data-ot-art="' + art + '">'
                + '<span>' + (art === 'partien' ? 'Partien' : 'Rangliste') + ' von Lichess werden geladen … <b>' + n + (g ? ' / ' + g : '') + '</b></span>'
                + '<span class="ot-fortschritt-balken"><i style="width:' + (g ? Math.min(100, n / g * 100) : 5) + '%"></i></span>'
                + (art === 'partien' && g > 300 ? '<small>Lichess gibt grosse Turniere nur langsam heraus (etwa 25 Partien pro Sekunde).</small>' : '')
                + '</div>';
        }

        /** Kurzfassung fuer die Serienkarte in der Uebersicht. */
        function zusammenfassung() {
            if (!links.length) return { leer: true, anzahl: 0, einzel };
            const live = z.turniere.find(t => t.status === 'laeuft') || null;
            const naechstes = z.turniere.filter(t => t.status === 'geplant' && t.start).sort((a, b) => new Date(a.start) - new Date(b.start))[0] || null;
            const gw = cfg.wertung && !einzel && bereit ? gesamtwertung(z.turniere, cfg, 'platz', cfg.streich).zeilen : [];
            return { leer: false, einzel, geladen: bereit, anzahl: z.turniere.length || links.length, spieler: einzel ? 0 : alleSpielerKeys().size,
                live, naechstes, fuehrend: gw[0] || null, wertung: cfg.wertung && !einzel };
        }
        function zustandJetzt() {
            // serie= immer mitschreiben - so fuehren geteilte Links auch dann noch in diese Serie,
            // wenn spaeter weitere Serien dazukommen (und die Seite mit einer Uebersicht beginnt).
            const zu = Object.assign({ serie: id, bereich: '', turnier: '', reiter: '' }, z.partieWunsch);
            if (z.bereich === 'turnier') {
                const t = aktivesTurnier();
                if (t && !einzel) zu.turnier = t.id;
                if (t && z.tab !== 'rangliste') zu.reiter = z.tab;
                if (!t && !einzel) zu.bereich = 'turniere';
            } else if (!einzel) zu.bereich = z.bereich;
            return zu;
        }
        /** Aktuelle Ansicht in die Adresszeile (nur die sichtbare Serie). */
        function melde(modus) {
            if (!bereit || !aktiv()) return;
            const m = modus || (ersterStand ? 'replace' : 'auto');
            ersterStand = false;
            Adresse.schreiben(zustandJetzt(), m);
        }
        const standardBereich = () => cfg.wertung && gewertete().length ? 'gesamt' : 'turniere';
        /** Ansicht aus einem Link (oder der Zurueck-Taste) herstellen. */
        function anwenden(p) {
            if (!bereit) { wunsch = p; return; }
            const reiter = ['rangliste', 'kreuz', 'partien', 'statistik'].includes(p.reiter) ? p.reiter : 'rangliste';
            const t = p.turnier ? z.turniere.find(x => x.id === p.turnier) : null;
            if (einzel) z.tab = reiter;
            else if (t) {
                if (z.bereich !== 'turnier' || z.aktiv !== t.uid) { z.f = { a: '', b: '', erg: 'alle', upset: 'alle', suche: '' }; z.arenaSeite = 1; }
                z.bereich = 'turnier'; z.aktiv = t.uid; z.tab = reiter;
            } else z.bereich = ['turniere', 'spieler', 'statistik'].includes(p.bereich) || (p.bereich === 'gesamt' && cfg.wertung) ? p.bereich : standardBereich();
            z.partieWunsch = null;
            if (p.partie) partieOeffnen(aktivesTurnier(), p.partie, Math.max(0, parseInt(p.zug, 10) || 0));
            zeichne();
        }
        // Die Fenster (Brett, Spieler) gehoeren immer zur Serie, in der zuletzt geklickt wurde.
        function binden() { Serie._spielerOeffnen = spielerOeffnen; Serie._zuTurnier = zuTurnier; Serie._serienSpieler = serienSpielerOeffnen; Serie._liste = listeOeffnen; }

        /* ── Kopf der Serie ──────────────────────────────────────────── */
        const turnierTitel = t => (t.nr ? '#' + t.nr + ' · ' : '') + esc(t.name);
        // Nur wer wirklich gespielt hat - Angemeldete ohne Partie zaehlen nicht als Teilnehmer.
        /** Wird noch eine Rangliste geladen? (Geplante Turniere haben keine - dort gibt es nichts zu warten.) */
        function laedtNoch() { return serie().some(t => t.status !== 'geplant' && !t.spieler); }
        function alleSpielerKeys() { const n = new Set(); serie().filter(t => t.status !== 'geplant').forEach(t => (t.spieler || t.spielerTeil || []).forEach(p => { if (mitgespielt(p)) n.add(p.key); })); return n; }

        function zeichneHeld() {
            // Einzelnes Turnier: kein Zahlenkopf - aber Name und Beschreibung der Serie, wenn es welche gibt.
            if (einzel) {
                el.held.innerHTML = block.dataset.serie || cfg.beschreibung || cfg.bild ? '<div class="glass-card ot-held-karte ot-held-schlank' + (cfg.bild ? ' mit-bild' : '') + '">'
                    + (cfg.bild ? '<div class="ot-held-bild" style="' + bildStil(cfg.bild) + '" aria-hidden="true"></div>' : '')
                    + '<div class="ot-held-text"><small>Online-Turniere auf Lichess</small>'
                    + '<h2>' + esc(cfg.serie) + '</h2>' + (cfg.beschreibung ? '<div class="ot-held-beschreibung">' + cfg.beschreibung + '</div>' : '') + '</div></div>' : '';
                return;
            }
            if (!serie().length) { el.held.innerHTML = ''; return; }
            const fertig = fertige(), offen = serie().filter(t => t.status !== 'fertig');
            const namen = alleSpielerKeys();
            const partien = serie().filter(t => t.status !== 'geplant').reduce((s, t) => s + (t.partien ? t.partien.length : (t.partienZahl || 0)), 0);
            const gw = gesamtwertung(z.turniere, cfg, z.gpModus, z.gpStreich).zeilen;
            const zahl = (w, l) => '<div class="ot-held-zahl"><b>' + w + '</b><span>' + l + '</span></div>';
            el.held.innerHTML = '<div class="glass-card ot-held-karte' + (cfg.bild ? ' mit-bild' : '') + '">'
                + (cfg.bild ? '<div class="ot-held-bild" style="' + bildStil(cfg.bild) + '" aria-hidden="true"></div>' : '')
                + '<div class="ot-held-text"><small>Online-Turnierserie auf Lichess</small><h2>' + esc(cfg.serie) + '</h2>'
                + (cfg.beschreibung ? '<div class="ot-held-beschreibung">' + cfg.beschreibung + '</div>' : '') + '</div>'
                + '<div class="ot-held-zahlen">'
                + zahl(fertig.length + (cfg.anzahl > fertig.length ? ' / ' + cfg.anzahl : ''), fertig.length === 1 && cfg.anzahl <= 1 ? 'Turnier gespielt' : 'Turniere gespielt')
                + (offen.length ? zahl(offen.length, offen.some(t => t.status === 'laeuft') ? 'läuft / geplant' : 'geplant') : '')
                + zahl(namen.size || '–', 'Teilnehmer')
                + zahl(partien || '–', 'Partien')
                + (cfg.wertung && gw[0] ? '<button type="button" class="ot-held-zahl klickbar" data-ot-serienspieler="' + esc(gw[0].key) + '"><b>' + titelTag(gw[0].titel) + esc(gw[0].name) + '</b><span>Spitzenreiter · ' + pkt(gw[0].summe) + ' Pkt.</span></button>' : '')
                + '</div></div>';
        }

        /* ── Navigation: drei Hauptbereiche, im Turnier zusaetzlich Reiter ── */
        function zeichneNavi() {
            const haupt = z.bereich === 'turnier' ? 'turniere' : z.bereich;
            const chip = x => '<span class="ot-zahl-chip">' + x + '</span>';
            el.navi.hidden = einzel;
            el.navi.innerHTML = einzel ? '' : [['gesamt', SYMBOL.pokal + ' Gesamtwertung', gewertete().length], ['turniere', SYMBOL.kalender + ' Turniere', z.turniere.length], ['spieler', SYMBOL.personen + ' Spieler', alleSpielerKeys().size || (laedtNoch() ? '…' : 0)],
                ['statistik', SYMBOL.balken + ' Serien-Statistik', null]]
                .filter(([k]) => k === 'gesamt' ? cfg.wertung && serie().length : k !== 'statistik' || serie().some(t => t.status !== 'geplant'))
                .map(([k, l, n]) => '<button type="button" class="ot-reiter' + (haupt === k ? ' aktiv' : '') + '" data-ot-bereich="' + k + '">' + l + (n == null ? '' : ' ' + chip(n)) + '</button>').join('');

            const t = aktivesTurnier();
            if (!t) { el.unter.innerHTML = ''; return; }
            // Einzelturnier, noch nicht begonnen: Der Countdown oben sagt schon alles.
            if (einzel && t.status === 'geplant') { el.unter.innerHTML = ''; return; }
            // Einzelturnier: keine Pfadzeile - Name und Datum stehen gleich darunter in der Zusammenfassung.
            el.unter.innerHTML = (einzel ? '' : '<div class="ot-pfad"><button type="button" class="ot-knopf" data-ot-bereich="turniere">← Alle Turniere</button>'
                + '<span class="ot-pfad-titel"><b>' + turnierTitel(t) + '</b><small>' + esc(datumText(t.start))
                + (istWeitere(t) && cfg.wertung ? ' · ohne Gesamtwertung' : '') + '</small></span>'
                + (t.status === 'laeuft' ? '<span class="ot-abzeichen live">Läuft</span>' : '')
                + '<button type="button" class="ot-knopf ot-link-knopf" data-ot-link title="Direkten Link auf dieses Turnier kopieren">🔗 Link</button></div>')
                + (t.status === 'geplant' ? '' : '<div class="ot-reiter-leiste ot-unterreiter">' + [['rangliste', t.status === 'fertig' ? 'Rückblick & Rangliste' : 'Rangliste', t.spieler ? t.spieler.length : t.spielerZahl],
                    ['kreuz', 'Kreuztabelle', t.spieler ? t.spieler.length : t.spielerZahl],
                    ['partien', 'Partien & Paarungen', t.partien ? t.partien.length : (t.partienZahl || '…')], ['statistik', 'Turnier-Statistik', null]]
                    .map(([k, l, n]) => '<button type="button" class="ot-reiter' + (z.tab === k ? ' aktiv' : '') + '" data-ot-tab="' + k + '">' + esc(l) + (n == null ? '' : ' ' + chip(n)) + '</button>').join('') + '</div>');
        }
        const zeichneSchalter = () => { zeichneHeld(); zeichneNavi(); };

        function zeichne() { zeichneJetzt(); melde(); }
        function zeichneJetzt() { ansichtNeu(); tafelNeu(); }
        function ansichtNeu() {
            zeichneHeld();
            zeichneNavi();
            if (z.bereich === 'gesamt' && !cfg.wertung) z.bereich = 'turniere';
            if (z.bereich === 'gesamt') return zeichneGesamt();
            if (z.bereich === 'turniere') return zeichneTurnierListe();
            if (z.bereich === 'spieler') return zeichneSpielerVerzeichnis();
            if (z.bereich === 'statistik') return zeichneStatistik(serie().filter(t => t.status !== 'geplant'), null);
            const t = aktivesTurnier();
            if (!t) { if (einzel) { el.ansicht.innerHTML = ''; return; } z.bereich = 'turniere'; return zeichne(); }
            if (t.status === 'geplant') { if (einzel) { angemeldeteAuffrischen(t); el.ansicht.innerHTML = '<div class="ot-karte">' + angemeldetHtml(t) + '</div>'; return; } return zeichneGeplant(t); }
            if (z.tab === 'kreuz') return zeichneKreuz(t);
            if (z.tab === 'statistik') return zeichneStatistik([t], t);
            if (z.tab === 'partien') return zeichnePartien(t);
            return zeichneRangliste(t);
        }

        /* ── Turniere: Kartenuebersicht ──────────────────────────────── */
        const bisStart = t => bisStartText(t.start);
        function zeichneTurnierListe() {
            // Live und Kommendes zuerst, dann Beendete - das neueste oben.
            const rang = x => x.status === 'laeuft' ? 0 : x.status === 'geplant' ? 1 : 2;
            const sortiert = liste => liste.slice().sort((a, b) => (rang(a) - rang(b))
                || (rang(a) === 1 ? new Date(a.start) - new Date(b.start) : new Date(b.start) - new Date(a.start)));
            const karte = t => {
                const sieger = t.status === 'fertig' && t.spieler && t.spieler[0];
                const statusText = t.status === 'fertig' ? 'Beendet' : t.status === 'laeuft' ? 'Läuft gerade' : 'Geplant';
                const fuss = sieger ? '<span>🥇 <b>' + titelTag(sieger.titel) + esc(sieger.name) + '</b> · ' + pkt(sieger.punkte) + ' Pkt.</span>'
                    : t.status === 'geplant' ? '<span class="ot-gold">⏳ ' + bisStart(t) + '</span>'
                    : t.status === 'laeuft' ? '<span class="ot-gruen">● Live – Rangliste ansehen</span>'
                    : '<span class="ot-leise">Rangliste wird geladen …</span>';
                return '<article class="glass-card ot-tkarte ' + t.status + '">'
                    + '<button type="button" class="ot-tkarte-flaeche" data-ot-wahl="' + esc(t.uid) + '" aria-label="' + esc((t.nr ? 'Turnier #' + t.nr : t.name) + ' öffnen') + '">'
                    + '<span class="ot-tkarte-kopf"><span class="ot-tkarte-nr">' + (t.nr ? '#' + t.nr : '') + '</span>'
                    + '<span class="ot-abzeichen ' + (t.status === 'laeuft' ? 'live' : t.status === 'geplant' ? 'gold' : '') + '">' + statusText + '</span></span>'
                    + '<span class="ot-tkarte-name">' + esc(t.name) + '</span>'
                    + '<span class="ot-tkarte-datum">' + esc(datumText(t.start)) + '</span>'
                    + '<span class="ot-tkarte-meta"><span>' + (t.typ === 'swiss' ? 'Swiss' : 'Arena') + ' · ' + esc(t.dauer) + '</span><span>' + esc(t.bedenkzeit) + '</span><span>'
                    + (t.spielerZahl || 0) + ' ' + (t.status === 'geplant' ? 'angemeldet' : 'Spieler') + '</span></span>'
                    + '<span class="ot-tkarte-fuss">' + fuss + '<span aria-hidden="true">→</span></span>'
                    + '</button>'
                    + (t.status !== 'fertig' ? '<div class="ot-tkarte-links"><a class="ot-tkarte-lichess" href="' + esc(t.url) + '" target="_blank" rel="noopener">' + (t.status === 'geplant' ? 'Auf Lichess beitreten ↗' : 'Live auf Lichess ↗') + '</a>'
                        + (t.team ? '<a class="ot-tkarte-lichess ot-tkarte-team" href="' + esc(t.team) + '" target="_blank" rel="noopener" title="Mitspielen können nur Mitglieder des Lichess-Teams">👥 Zuerst Team beitreten ↗</a>' : '') + '</div>' : '')
                    + '</article>';
            };
            const weitere = z.turniere.filter(istWeitere), haupt = serie();
            const abschnitt = (titel, text) => '<div class="ot-abschnitt"><h3>' + titel + '</h3>' + (text ? '<span>' + text + '</span>' : '') + '</div>';
            const gruppe = l => '<div class="ot-turnier-karten">' + sortiert(l).map(karte).join('') + '</div>';
            // Nur wenn es beide Arten gibt, braucht es Ueberschriften.
            el.ansicht.innerHTML = !weitere.length ? gruppe(haupt)
                : (haupt.length ? abschnitt(cfg.wertung ? '🏆 Mit Gesamtwertung' : '🏆 ' + esc(cfg.serie), cfg.wertung ? 'Turniere der Serie «' + esc(cfg.serie) + '»' : '') + gruppe(haupt) : '')
                + abschnitt('♟️ Weitere Turniere', cfg.wertung ? 'Ohne Gesamtwertung' : '') + gruppe(weitere);
        }

        /** Liste der Angemeldeten eines geplanten Turniers. */
        function angemeldetHtml(t, mitTitel) {
            const liste = t.angemeldet;
            const kopf = mitTitel ? '<h4 class="ot-angemeldet-titel">' + esc(t.name) + ' <small>' + esc(datumText(t.start)) + '</small></h4>' : '<h4 class="ot-angemeldet-titel">Angemeldet' + (liste && liste.length ? ' (' + liste.length + ')' : '') + '</h4>';
            if (!liste) return '<div class="ot-angemeldet">' + kopf + '<p class="ot-leise">Anmeldungen werden geladen …</p></div>';
            if (!liste.length) return '<div class="ot-angemeldet">' + kopf + '<p class="ot-leise">Noch niemand angemeldet – sei die oder der Erste!</p></div>';
            return '<div class="ot-angemeldet">' + kopf + '<ol class="ot-angemeldet-liste">' + liste.map(p => '<li><b>' + titelTag(p.titel) + esc(p.name) + '</b>'
                + (p.rating ? ' <small>' + p.rating + '</small>' : '') + '</li>').join('') + '</ol></div>';
        }
        /** Angemeldete holen, wenn noch nicht da oder aelter als 2 Minuten - dann neu zeichnen. */
        function angemeldeteAuffrischen(t) {
            if (t.status !== 'geplant' || t.angemeldetLaedt || (t.angemeldet && Date.now() - (t.angemeldetZeit || 0) < 120000)) return;
            t.angemeldetLaedt = true;
            angemeldeteLaden(t).catch(() => { if (!t.angemeldet) t.angemeldet = []; })
                .then(() => { t.angemeldetLaedt = false; if ((z.bereich === 'turnier' && z.aktiv === t.uid) || z.bereich === 'spieler' || einzel) zeichneMitFokus(); });
        }
        const naechstesGeplante = () => z.turniere.filter(t => t.status === 'geplant' && t.start).sort((a, b) => new Date(a.start) - new Date(b.start))[0];
        function zeichneGeplant(t) {
            angemeldeteAuffrischen(t);
            el.ansicht.innerHTML = '<div class="ot-karte ot-mittig-karte"><div class="ot-bald-symbol" aria-hidden="true">⏳</div>'
                + '<h3 class="ot-mittel">Dieses Turnier hat noch nicht begonnen</h3>'
                + '<p>' + esc(datumText(t.start)) + ' · ' + bisStart(t) + ' · ' + ((t.angemeldet ? t.angemeldet.length : t.spielerZahl) || 0) + ' angemeldet</p>'
                + teamHinweis(t, 'mittig')
                + '<a class="btn btn-primary" href="' + esc(t.url) + '" target="_blank" rel="noopener">Auf Lichess beitreten ↗</a>'
                + (naechstesGeplante() === t ? '' : einladungAktionen(t)) + angemeldetHtml(t) + '</div>';
        }

        /* ── Spieler der ganzen Serie ────────────────────────────────── */
        function serienSpieler() {
            const gw = new Map(gesamtwertung(z.turniere, cfg, z.gpModus, z.gpStreich).zeilen.map(r => [r.key, r]));
            const map = new Map();
            serie().filter(t => t.spieler && t.status !== 'geplant').forEach(t => t.spieler.forEach(p => {
                if (!mitgespielt(p)) return;
                if (!map.has(p.key)) map.set(p.key, { key: p.key, name: p.name, titel: p.titel, rating: p.rating, teil: 0, bester: Infinity, siege: 0, podest: 0, punkte: 0, liste: [] });
                const e = map.get(p.key);
                e.teil++; e.bester = Math.min(e.bester, p.rang); e.punkte += p.punkte;
                if (t.status === 'fertig' && p.rang === 1) e.siege++;
                if (t.status === 'fertig' && p.rang <= 3) e.podest++;
                if (p.rating) e.rating = p.rating;
                if (p.titel) e.titel = p.titel;
                e.liste.push({ t, p });
            }));
            map.forEach(e => { const g = gw.get(e.key); e.gp = g ? g.summe : 0; e.gpRang = g ? g.rang : null; });
            return map;
        }

        function zeichneSpielerVerzeichnis() {
            const alle = Array.from(serienSpieler().values());
            // Noch kein Turnier gespielt: statt einer leeren Tabelle die Anmeldungen der geplanten zeigen.
            const geplant = serie().filter(t => t.status === 'geplant').sort((a, b) => new Date(a.start) - new Date(b.start));
            if (!alle.length && !laedtNoch() && geplant.length) {
                geplant.forEach(angemeldeteAuffrischen);
                el.ansicht.innerHTML = '<div class="ot-karte"><h3 class="ot-mittel">👥 Spieler der Serie</h3>'
                    + '<p class="ot-leise">Noch ist kein Turnier gespielt. Wer schon dabei ist:</p>'
                    + geplant.map(t => angemeldetHtml(t, true)).join('') + '</div>';
                return;
            }
            const q = z.svSuche.trim().toLowerCase();
            const sortierer = {
                gp: (a, b) => (b.gp - a.gp) || (a.bester - b.bester) || a.name.localeCompare(b.name, 'de'),
                teil: (a, b) => (b.teil - a.teil) || (b.gp - a.gp),
                bester: (a, b) => (a.bester - b.bester) || (b.gp - a.gp),
                rating: (a, b) => (b.rating - a.rating),
                name: (a, b) => a.name.localeCompare(b.name, 'de'),
                punkte: (a, b) => (b.punkte - a.punkte) || (b.teil - a.teil)
            }[z.svSort];
            const liste = alle.filter(e => !q || e.name.toLowerCase().includes(q)).sort(sortierer);
            const zeig = z.svMehr || q ? liste : liste.slice(0, 50), gespielt = serie().filter(t => t.status !== 'geplant');
            const pers = gespielt.every(t => t.partien) ? personenStatistik(gespielt.flatMap(t => t.partien)) : null, hoch = Math.max(0, ...alle.map(e => e.punkte)), gpHoch = Math.max(0, ...alle.map(e => e.gp));
            if (!pers && !laedtNoch()) allePartien(gespielt);
            el.ansicht.innerHTML = '<div class="ot-karte ot-ohne-polster"><div class="ot-werkzeug"><div><h3 class="ot-mittel">👥 Spieler der Serie</h3></div>'
                + '<div class="ot-werkzeug-rechts"><input type="search" class="search-bar ot-suche" data-ot-feld="svSuche" placeholder="Spieler suchen …" value="' + esc(z.svSuche) + '">'
                + '<select class="search-bar ot-klein-select" data-ot-feld="svSort" aria-label="Sortierung">'
                + [['gp', 'Nach Gesamtwertung'], ['teil', 'Nach Teilnahmen'], ['punkte', 'Nach Turnierpunkten'], ['bester', 'Nach bester Platzierung'], ['rating', 'Nach Rating'], ['name', 'Nach Name']]
                    .filter(([v]) => v !== 'gp' || cfg.wertung)
                    .map(([v, l]) => '<option value="' + v + '"' + (z.svSort === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div></div>'
                + '<div class="ot-tabelle-wrap"><table class="ot-daten ot-schoen"><thead><tr><th>Spieler</th><th title="Die letzten fünf Partien, die neueste rechts">Form</th><th class="r">Teilnahmen</th><th class="r">Beste Platzierung</th><th class="r">Siege</th><th class="r">Podest</th><th class="r">Turnierpunkte</th>'
                + (cfg.wertung ? '<th class="r gold">Gesamtwertung</th>' : '') + '</tr></thead><tbody>'
                + (zeig.map(e => '<tr class="klickbar" data-ot-serienspieler="' + esc(e.key) + '"><td class="ot-wer">' + namensKreis(e.name) + '<b>' + titelTag(e.titel) + esc(e.name) + '</b> <small>' + (e.rating || '') + '</small></td><td>' + (pers ? formHtml(pers.get(e.key)) : '…') + '</td>'
                    + '<td class="r">' + e.teil + '</td><td class="r">' + platzText(e.bester) + '</td><td class="r">' + (e.siege || '–') + '</td><td class="r">' + (e.podest || '–') + '</td>'
                    + '<td class="r">' + wertBalken(e.punkte, hoch, pkt(e.punkte)) + '</td>' + (cfg.wertung ? '<td class="r gold">' + (e.gpRang ? wertBalken(e.gp, gpHoch, pkt(e.gp) + ' <small>(' + e.gpRang + '.)</small>') : '–') + '</td>' : '') + '</tr>').join('')
                    || '<tr><td colspan="' + (cfg.wertung ? 8 : 7) + '" class="ot-leer">' + (alle.length ? 'Kein Spieler gefunden.' : laedtNoch() ? 'Ranglisten werden geladen …' : 'Noch keine Spieler – sobald das erste Turnier gespielt ist, stehen hier alle Teilnehmenden.') + '</td></tr>')
                + '</tbody></table></div>'
                + (zeig.length < liste.length ? '<div class="ot-mittig"><button type="button" class="ot-knopf" data-ot-mehr="svMehr">Alle ' + liste.length + ' Spieler anzeigen</button></div>' : '')
                + '</div>';
        }

        /** Laufbahn eines Spielers ueber alle Turniere der Serie. */
        function serienSpielerOeffnen(key) {
            const e = serienSpieler().get(key);
            if (!e) return;
            const kpi = (l, w) => '<div class="ot-kpi"><small>' + l + '</small><b>' + w + '</b></div>';
            const zeilen = e.liste.slice().sort((a, b) => new Date(b.t.start) - new Date(a.t.start)).map(({ t, p }) => {
                const wert = cfg.wertung && t.status === 'fertig' ? (z.gpModus === 'punkte' ? p.punkte : (cfg.punkte[p.rang - 1] || 0) + cfg.teilnahme) : null;
                return '<tr><td><b>#' + t.nr + '</b> ' + esc(t.name) + '<br><small>' + esc(datumText(t.start)) + '</small></td>'
                    + '<td class="r">' + (t.status === 'fertig' ? medaille(p.rang) : p.rang) + ' <small>von ' + (t.spieler ? t.spieler.length : '?') + '</small></td>'
                    + '<td class="r">' + pkt(p.punkte) + '</td>' + (cfg.wertung ? '<td class="r gold">' + (wert == null ? '<small>läuft</small>' : '+' + pkt(wert)) + '</td>' : '')
                    + '<td><button type="button" class="ot-knopf" data-ot-zu-turnier="' + esc(t.uid) + '|' + esc(key) + '">Partien →</button></td></tr>';
            }).join('');
            Fenster.inhaltOeffnen(
                '<h3 id="ot-dossier-titel">' + titelTag(e.titel) + esc(e.name) + (cfg.wertung && e.gpRang ? ' <span class="ot-abzeichen gold">' + e.gpRang + '. der Gesamtwertung</span>' : '') + '</h3>'
                + '<small>Rating ' + (e.rating || '–') + ' · <a href="https://lichess.org/@/' + encodeURIComponent(e.name) + '" target="_blank" rel="noopener">Profil auf Lichess ↗</a></small>',
                '<div class="ot-kpis">' + (cfg.wertung ? kpi('Gesamtwertung', e.gpRang ? pkt(e.gp) + ' Pkt.' : '–') : kpi('Turnierpunkte', pkt(e.punkte))) + kpi('Teilnahmen', e.teil)
                + kpi('Beste Platzierung', platzText(e.bester)) + kpi('Turniersiege / Podest', e.siege + ' / ' + e.podest) + '</div>' + personHtml(key)
                + '<div class="ot-zwischenkopf"><b>Alle Turniere (' + e.liste.length + ')</b></div>'
                + '<div class="ot-tabelle-wrap"><table class="ot-daten"><thead><tr><th>Turnier</th><th class="r">Platz</th><th class="r">Punkte</th>' + (cfg.wertung ? '<th class="r">Wertung</th>' : '') + '<th></th></tr></thead><tbody>' + zeilen + '</tbody></table></div>');
        }

        /** Aus der Laufbahn direkt in die Partien eines Turniers - gefiltert auf den Spieler. */
        function zuTurnier(uid, key) {
            z.bereich = 'turnier'; z.aktiv = uid; z.tab = 'partien';
            z.f = { a: key || '', b: '', erg: 'alle', upset: 'alle', suche: '' }; z.arenaSeite = 1;
            zeichne();
            if (el.navi.scrollIntoView) el.navi.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }

        /** Partien sicherstellen, dann neu zeichnen - mit Fortschritt dazwischen. */
        function mitPartien(t, weiter) {
            if (t.partien) return true;
            if (t.status === 'geplant') return true;
            partienLaden(t, fortschritt).then(() => { if (aktivesTurnier() === t) zeichneMitFokus(); if (weiter) weiter(); })
                .catch(e => { t.fehler = e.message; if (aktivesTurnier() === t) zeichne(); });
            return false;
        }

        /* ── Rangliste ───────────────────────────────────────────────── */
        function zeichneRangliste(t) {
            // Waehrend Lichess die Rangliste liefert: schon anzeigen, was da ist.
            const teil = !t.spieler;
            const spieler = t.spieler || t.spielerTeil || [];
            if (!spieler.length) { el.ansicht.innerHTML = '<div class="ot-karte">' + fortschrittHTML(t, 'spieler') + '</div>'; return; }
            // Partien erst nach der Rangliste anfordern - zwei Abrufe zugleich
            // mag Lichess nicht und bremst dann beide.
            const da = teil ? false : mitPartien(t);
            const g = t.partien || [];
            const st = t.partien ? spielerStatistik(g) : null;
            const ws = g.filter(x => x.ergebnis === 'white').length, rs = g.filter(x => x.ergebnis === 'draw').length, bs = g.filter(x => x.ergebnis === 'black').length;
            const pz = n => g.length ? Math.round(n / g.length * 100) : 0;

            // Kennzahlen (brauchen die Partien)
            const schnittZuege = g.length ? Math.round(g.reduce((s, x) => s + x.zugzahl, 0) / g.length) : 0;
            const kpi = (l, w, sub, attr) => '<button type="button" ' + attr + ' class="ot-kpi klickbar"><small>' + l + '</small><b>' + w + '</b><span>' + sub + '</span></button>';
            const hoehen = da ? hoehepunkte(g, spieler, t.typ) : [];
            if (t.status === 'fertig' && !teil && !z.podestAb.has(t.uid)) z.podestAb.set(t.uid, Date.now());

            const q = z.rlSuche.trim().toLowerCase();
            const liste = spieler.filter(p => !q || p.name.toLowerCase().includes(q)), hoch = Math.max(0, ...spieler.map(p => p.punkte));

            el.ansicht.innerHTML =
                '<div class="ot-karte ot-zusammenfassung"><div>'
                + '<div class="ot-abzeichen-reihe"><span class="ot-abzeichen">' + (t.typ === 'swiss' ? 'Schweizer System' : 'Arena') + '</span><span class="ot-abzeichen">' + esc(t.bedenkzeit) + '</span><span class="ot-abzeichen">' + esc(t.dauer) + '</span>'
                + (t.status === 'laeuft' ? '<span class="ot-abzeichen live">Läuft</span>' : '') + '</div>'
                + '<h3 class="ot-gross">' + esc(t.name) + '</h3>'
                + '<div class="ot-meta"><span><b>' + spieler.length + '</b> Spieler</span><span><b>' + (t.partien ? g.length : (t.partienZahl || '…')) + '</b> Partien</span><span>' + esc(datumText(t.start)) + '</span>'
                + '<a href="' + esc(t.url) + '" target="_blank" rel="noopener">Auf Lichess ↗</a></div></div>'
                + '<div>' + (t.partien ? '<div class="ot-meta-klein"><span>Ergebnisverteilung</span><span>Ø ' + schnittZuege + ' Züge pro Partie</span></div>'
                    + '<div class="ot-wdl farben"><i class="w" style="width:' + pz(ws) + '%"></i><i class="r" style="width:' + pz(rs) + '%"></i><i class="b" style="width:' + pz(bs) + '%"></i></div>'
                    + '<div class="ot-wdl-legende"><span>Weiss ' + pz(ws) + ' % (' + ws + ')</span><span>Remis ' + pz(rs) + ' % (' + rs + ')</span><span>Schwarz ' + pz(bs) + ' % (' + bs + ')</span></div>'
                    : fortschrittHTML(t, teil ? 'spieler' : 'partien')) + '</div></div>'

                + (t.status === 'fertig' ? (teil ? '' : podestHtml(t, Date.now() - z.podestAb.get(t.uid)) + '<div data-ot-verweis></div>')
                    : spieler[0] ? '<div class="ot-kpis">' + kpi('Spitze', esc(spieler[0].name), 'Turnier läuft noch', 'data-ot-spieler="' + esc(spieler[0].key) + '"') + '</div>' : '')
                + (hoehen.length ? '<h3 class="ot-mittel ot-hoehen-titel">Höhepunkte</h3>' + hoehepunktKarten(hoehen) : !da && !teil ? '<p class="ot-leer">Höhepunkte werden berechnet …</p>' : '')

                + '<div class="ot-karte ot-ohne-polster"><div class="ot-werkzeug"><div><h3 class="ot-mittel">Rangliste</h3><small>Klick auf eine Zeile öffnet das Spieler-Dossier.</small></div>'
                + '<div class="ot-werkzeug-rechts"><input type="search" class="search-bar ot-suche" data-ot-feld="rlSuche" placeholder="Spieler filtern …" value="' + esc(z.rlSuche) + '">'
                + '<button type="button" class="ot-knopf" data-ot-csv="rangliste">CSV</button></div></div>'
                + '<div class="ot-tabelle-wrap"><table class="ot-daten ot-schoen"><thead><tr><th>Rang</th><th>Spieler</th><th title="Die letzten fünf Partien, die neueste rechts">Form</th><th class="r">Punkte</th><th class="r">Partien</th><th>S / R / N</th><th class="r">Sieg-%</th>'
                + '<th class="r">' + (t.typ === 'swiss' ? 'Feinw. / Leist.' : 'Leistung') + '</th><th class="r">Ø Gegner</th></tr></thead><tbody>'
                + (liste.map(p => {
                    const s = st && st.get(p.key), gs = s ? s.s + s.r + s.n : null;
                    return '<tr class="klickbar' + (p.rang <= 3 && t.status === 'fertig' ? ' podest' : '') + '" data-ot-spieler="' + esc(p.key) + '">'
                        + '<td class="ot-rangzelle">' + (t.status === 'fertig' ? medaille(p.rang) : p.rang) + '</td>'
                        + '<td class="ot-wer">' + namensKreis(p.name) + '<b>' + titelTag(p.titel) + esc(p.name) + '</b> <small>' + (p.rating || '') + '</small></td>'
                        + '<td>' + (st ? formHtml(s) : '…') + '</td>'
                        + '<td class="r gold">' + wertBalken(p.punkte, hoch, pkt(p.punkte)) + '</td>'
                        + '<td class="r">' + (gs == null ? '…' : gs) + '</td>'
                        + '<td>' + (s ? quoteBalken(s) : st ? '0 / 0 / 0' : '…') + '</td>'
                        + '<td class="r">' + (gs ? Math.round(s.s / gs * 100) + ' %' : '–') + '</td>'
                        + '<td class="r">' + (t.typ === 'swiss' ? (p.feinwertung != null ? dez(p.feinwertung) : '–') + ' <small>/ ' + (p.leistung || '–') + '</small>' : (p.leistung || '–') + (p.leistung && p.rating ? '<small class="' + (p.leistung >= p.rating ? 'auf' : 'ab') + '" title="Gegenüber dem Rating">' + (p.leistung >= p.rating ? '+' : '−') + Math.abs(p.leistung - p.rating) + '</small>' : '')) + '</td>'
                        + '<td class="r">' + (s ? (schnitt(s.gegner) || '–') : '…') + '</td></tr>';
                }).join('') || '<tr><td colspan="9" class="ot-leer">Keine Spieler gefunden.</td></tr>')
                + '</tbody></table></div>' + ohnePartieHtml(t) + '</div>';
            verweisEinsetzen(() => turnierModell(t));
        }
        /** Angemeldete ohne eine einzige gespielte Partie: genannt, aber ohne Platz und Punkte. */
        function ohnePartieHtml(t) {
            const o = t.spieler ? t.ohnePartie : [];
            if (!o.length) return '';
            return '<p class="ot-ohne-partie">' + (t.status === 'laeuft' ? 'Angemeldet, noch ohne Partie: ' : 'Angemeldet, aber nicht gespielt: ')
                + (o.length > 20 ? o.length + ' Personen' : o.map(p => esc(p.name)).join(', ')) + '.'
                + (t.status === 'laeuft' ? '' : ' Ohne Platz' + (cfg.wertung && !istWeitere(t) ? ' und ohne Punkte in der Gesamtwertung.' : '.')) + '</p>';
        }

        /** Einladung zum Rennen einsetzen. Das Element bleibt beim Neuzeichnen erhalten, damit es weiterlaeuft. */
        const verweise = new Map();
        function verweisEinsetzen(modell) {
            const platz = el.ansicht.querySelector('[data-ot-verweis]');
            if (!platz) return;
            const m = modell();
            if (!m || !m.beendet || m.personen.length < 2) { platz.remove(); return; }
            const k = m.id + '|' + m.max + '|' + m.personen.map(q => q.ev.length).join();
            if (!verweise.has(k)) verweise.set(k, RennVerweis(m));
            platz.replaceWith(verweise.get(k));
        }

        /* ── Kreuztabelle ────────────────────────────────────────────── */
        function zeichneKreuz(t) {
            if (!t.spieler) { el.ansicht.innerHTML = '<div class="ot-karte">' + fortschrittHTML(t, 'spieler') + '</div>'; return; }
            const kopf = '<div class="ot-werkzeug"><div><h3 class="ot-mittel">Kreuztabelle</h3><small>Klick auf eine gespielte Zelle: Direktvergleich. Klick auf einen Namen: Spieler-Dossier.</small></div>'
                + '<div class="ot-werkzeug-rechts"><div class="ot-segment">' + [[12, 'Top 12'], [20, 'Top 20'], [0, 'Alle']].map(([n, l]) => '<button type="button" data-ot-limit="' + n + '" class="' + (z.ktLimit === n ? 'aktiv' : '') + '">' + l + '</button>').join('') + '</div>'
                + '<input type="search" class="search-bar ot-suche" data-ot-feld="ktSuche" placeholder="Spieler markieren …" value="' + esc(z.ktSuche) + '"></div></div>'
                + '<div class="ot-legende"><span><span class="ot-punkt weiss"></span> mit Weiss</span><span><span class="ot-punkt schwarz"></span> mit Schwarz</span>'
                + '<span><b class="s">1</b> Sieg</span><span><b class="r">½</b> Remis</span><span><b class="n">0</b> Niederlage</span>'
                + (t.typ === 'arena' ? '<span>Mehrfache Begegnungen (Arena): Gesamtpunkte und je Partie ein Punkt.</span>' : '') + '</div>';
            if (!mitPartien(t)) { el.ansicht.innerHTML = '<div class="ot-karte ot-ohne-polster">' + kopf + '<div class="ot-polster">' + fortschrittHTML(t, 'partien') + '</div></div>'; return; }

            let liste = z.ktLimit > 0 ? t.spieler.slice(0, z.ktLimit) : t.spieler.slice();
            const q = z.ktSuche.trim().toLowerCase(), treffer = new Set();
            if (q) {
                t.spieler.forEach(p => { if (p.name.toLowerCase().includes(q)) treffer.add(p.key); });
                const drin = new Set(liste.map(p => p.key));
                t.spieler.forEach(p => { if (treffer.has(p.key) && !drin.has(p.key)) liste.push(p); });
            }
            const m = kreuzMatrix(t.partien);
            let h = '<div class="ot-kreuz-scroll"><table class="ot-kreuz"><thead><tr><th class="ecke">Spieler</th>';
            liste.forEach((p, ci) => {
                h += '<th class="spalte' + (treffer.has(p.key) ? ' treffer' : '') + '" data-ot-c="' + ci + '" data-ot-spieler="' + esc(p.key) + '" title="' + esc('#' + p.rang + ' ' + p.name + ' (' + (p.rating || '–') + ')') + '">'
                    + '<small>#' + p.rang + '</small><span>' + esc(p.name.slice(0, 10)) + '</span><small>' + (p.rating || '–') + '</small></th>';
            });
            h += '<th class="pkt">Pkt.</th></tr></thead><tbody>';
            liste.forEach((zp, ri) => {
                h += '<tr data-ot-r="' + ri + '"><th class="zeile' + (treffer.has(zp.key) ? ' treffer' : '') + '" data-ot-rk="' + ri + '" data-ot-spieler="' + esc(zp.key) + '">'
                    + '<span class="r">' + zp.rang + '.</span><span class="n">' + titelTag(zp.titel) + esc(zp.name) + '</span><small>' + (zp.rating || '–') + '</small></th>';
                liste.forEach((sp, ci) => {
                    if (zp.key === sp.key) { h += '<td class="zelle diag" data-ot-r="' + ri + '" data-ot-c="' + ci + '"></td>'; return; }
                    const c = m.get(zp.key + '|' + sp.key);
                    if (!c) { h += '<td class="zelle leer" data-ot-r="' + ri + '" data-ot-c="' + ci + '">·</td>'; return; }
                    const kl = c.pz > c.ps ? 's' : c.pz < c.ps ? 'n' : 'r';
                    const inhalt = c.partien.length === 1
                        ? '<span class="eins"><span class="ot-punkt ' + (c.partien[0].farbe === 'white' ? 'weiss' : 'schwarz') + '"></span>' + (c.partien[0].e === 'S' ? '1' : c.partien[0].e === 'R' ? '½' : '0') + '</span>'
                        : '<span class="mehr">' + dez(c.pz) + '/' + c.partien.length + '</span><span class="pips">' + c.punkte.slice(0, 8).map(e => '<i class="' + e + '"></i>').join('') + '</span>';
                    h += '<td class="zelle gespielt ' + kl + '" data-ot-r="' + ri + '" data-ot-c="' + ci + '" data-ot-h2h="' + esc(zp.key) + '|' + esc(sp.key) + '" title="'
                        + esc(zp.name + ' gegen ' + sp.name + ': ' + dez(c.pz) + ' : ' + dez(c.ps)) + '">' + inhalt + '</td>';
                });
                h += '<td class="pkt">' + pkt(zp.punkte) + '</td></tr>';
            });
            h += '</tbody></table></div>';
            el.ansicht.innerHTML = '<div class="ot-karte ot-ohne-polster">' + kopf + h + '</div>';

            // Fadenkreuz: Zeile und Spalte unter der Maus hervorheben.
            const tab = el.ansicht.querySelector('.ot-kreuz');
            let lr = -1, lc = -1;
            const weg = () => { tab.querySelectorAll('.hl, .hl-kopf, .fokus').forEach(x => x.classList.remove('hl', 'hl-kopf', 'fokus')); lr = lc = -1; };
            tab.addEventListener('mouseover', ev => {
                const td = ev.target.closest('td[data-ot-r]');
                if (!td) return;
                const r = td.dataset.otR, c = td.dataset.otC;
                if (r === lr && c === lc) return;
                weg(); lr = r; lc = c;
                tab.querySelectorAll('td[data-ot-r="' + r + '"], td[data-ot-c="' + c + '"]').forEach(x => x.classList.add('hl'));
                const a = tab.querySelector('th[data-ot-rk="' + r + '"]'), b = tab.querySelector('th[data-ot-c="' + c + '"]');
                if (a) a.classList.add('hl-kopf');
                if (b) b.classList.add('hl-kopf');
                td.classList.add('fokus');
            });
            tab.addEventListener('mouseleave', weg);
        }

        /* ── Partien & Paarungen ─────────────────────────────────────── */
        function zeichnePartien(t) {
            const f = z.f;
            const kopf = '<div class="ot-werkzeug"><div><h3 class="ot-mittel">Partien &amp; Paarungen</h3><small>Alle Begegnungen – jede Partie lässt sich direkt nachspielen.</small></div></div>';
            if (t.fehler && !t.partien && !t.partienLaeuft) { el.ansicht.innerHTML = '<div class="ot-karte ot-fehler">' + esc(t.fehler) + '</div>'; return; }
            const fertigGeladen = mitPartien(t);
            /* Arena: Partien schon zeigen, waehrend sie eintreffen. Bei Swiss
               nicht - die Runden lassen sich erst aus allen Partien bestimmen. */
            const teilPartien = !fertigGeladen && t.typ === 'arena' && t.partienTeilRoh && t.partienTeilRoh.length
                ? t.partienTeilRoh.map(g => partieNormalisieren(g, t)).filter(Boolean) : null;
            if (!fertigGeladen && !teilPartien) { el.ansicht.innerHTML = '<div class="ot-karte ot-ohne-polster">' + kopf + '<div class="ot-polster">' + fortschrittHTML(t, 'partien') + '</div></div>'; return; }
            const allePartien = t.partien || teilPartien;

            const spieler = new Map();
            allePartien.forEach(g => { spieler.set(g.white.key, g.white); spieler.set(g.black.key, g.black); });
            const sortiert = Array.from(spieler.values()).sort((a, b) => a.name.localeCompare(b.name, 'de'));
            const optionen = (leer, wert) => '<option value="">' + leer + '</option>' + sortiert.map(p => '<option value="' + esc(p.key) + '"' + (wert === p.key ? ' selected' : '') + '>' + esc(p.name) + (p.rating ? ' (' + p.rating + ')' : '') + '</option>').join('');

            const liste = allePartien.filter(g => {
                const w = g.white.key, b = g.black.key;
                if (f.a && f.b) { if (!((w === f.a && b === f.b) || (w === f.b && b === f.a))) return false; }
                else if (f.a) { if (w !== f.a && b !== f.a) return false; }
                else if (f.b) { if (w !== f.b && b !== f.b) return false; }
                if (f.erg === 'white' && g.ergebnis !== 'white') return false;
                if (f.erg === 'black' && g.ergebnis !== 'black') return false;
                if (f.erg === 'draw' && g.ergebnis !== 'draw') return false;
                if (f.upset !== 'alle' && g.upset < Number(f.upset)) return false;
                if (f.suche.trim()) {
                    const q = f.suche.trim().toLowerCase();
                    if (![g.white.name, g.black.name, g.eco, g.eroeffnung, g.eroeffnungEn, g.ende].join(' ').toLowerCase().includes(q)) return false;
                }
                return true;
            });
            const gefiltert = !!(f.a || f.b || f.erg !== 'alle' || f.upset !== 'alle' || f.suche.trim());

            let liste_html;
            if (!liste.length) liste_html = '<div class="ot-karte ot-leer">Keine Partien für diese Filter.</div>';
            else if (t.typ === 'swiss') {
                const runden = new Map();
                liste.forEach(g => { const r = g.runde || 1; if (!runden.has(r)) runden.set(r, []); runden.get(r).push(g); });
                liste_html = Array.from(runden.keys()).sort((a, b) => a - b).map(r => '<div class="ot-runde"><div class="ot-runde-kopf"><h4>Runde ' + r + '</h4><small>'
                    + runden.get(r).length + ' ' + (runden.get(r).length === 1 ? 'Partie' : 'Partien') + '</small></div><div class="ot-partienliste">' + runden.get(r).map(partieZeile).join('') + '</div></div>').join('');
            } else {
                const bis = z.arenaSeite * ANZEIGE_PARTIEN;
                liste_html = '<div class="ot-partienliste">' + liste.slice(0, bis).map(partieZeile).join('') + '</div>'
                    + (liste.length > bis ? '<div class="ot-mittig"><button type="button" class="ot-knopf" data-ot-mehr-partien>Weitere ' + Math.min(ANZEIGE_PARTIEN, liste.length - bis) + ' von ' + (liste.length - bis) + ' Partien anzeigen</button></div>' : '');
            }

            const a = f.a && spieler.get(f.a), b = f.b && spieler.get(f.b);
            el.ansicht.innerHTML = '<div class="ot-karte ot-ohne-polster">' + kopf
                + (teilPartien ? '<div class="ot-polster">' + fortschrittHTML(t, 'partien') + '</div>' : '')
                + '<div class="ot-filter-raster">'
                + '<label><small>Spieler A</small><select class="search-bar" data-ot-feld="f.a">' + optionen('Alle Spieler', f.a) + '</select></label>'
                + '<label><small>Gegen Spieler B</small><select class="search-bar" data-ot-feld="f.b">' + optionen('Alle Gegner', f.b) + '</select></label>'
                + '<label><small>Ergebnis</small><select class="search-bar" data-ot-feld="f.erg">' + [['alle', 'Alle Ergebnisse'], ['white', 'Weiss gewinnt (1–0)'], ['black', 'Schwarz gewinnt (0–1)'], ['draw', 'Remis (½–½)']]
                    .map(([v, l]) => '<option value="' + v + '"' + (f.erg === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
                + '<label><small>Überraschungen</small><select class="search-bar" data-ot-feld="f.upset">' + [['alle', 'Alle Partien'], ['100', 'Nur Überraschungen (≥ 100 Elo)'], ['200', 'Grosse (≥ 200 Elo)']]
                    .map(([v, l]) => '<option value="' + v + '"' + (f.upset === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
                + '<label><small>Suche (Spieler / Eröffnung)</small><input type="search" class="search-bar" data-ot-feld="f.suche" placeholder="z. B. Sizilianisch, B90 …" value="' + esc(f.suche) + '"></label>'
                + '</div><div class="ot-fussleiste"><span>' + liste.length + ' von ' + allePartien.length + ' Partien'
                + (t.partienGekappt ? ' (Lichess-Abruf bei ' + MAX_PARTIEN + ' begrenzt)' : '') + '</span><span>'
                + (t.typ === 'swiss' ? '<small class="ot-leise">Runden aus den Ansetzungszeiten ermittelt</small> ' : '')
                + (gefiltert ? '<button type="button" class="ot-knopf" data-ot-filter-weg>Filter zurücksetzen</button>' : '') + '</span></div></div>'
                + (a && b && f.a !== f.b ? '<div class="ot-karte ot-h2h-zusammen">' + Fenster.vergleichKopf(a, b, liste) + '</div>' : '')
                + liste_html;
        }

        /* ── Statistik ───────────────────────────────────────────────── */
        /** Partien mehrerer Turniere nacheinander holen (zwei Abrufe zugleich mag Lichess nicht). */
        let holtAlle = false;
        async function allePartien(liste) {
            if (holtAlle) return;
            holtAlle = true;
            for (const t of liste) {
                if (t.partien || t.partienFehler) continue;
                try { await partienLaden(t, fortschritt); } catch (e) { t.partienFehler = e.message; }
                if (!block.isConnected) break;
                if (z.bereich === 'statistik' || z.bereich === 'spieler') zeichneSchonend();
            }
            holtAlle = false;
        }
        const farbBalken = (w, s, n) => '<span class="ot-wdl farben"><i class="w" style="width:' + w / n * 100 + '%"></i><i class="r" style="width:' + (n - w - s) / n * 100 + '%"></i><i class="b" style="width:' + s / n * 100 + '%"></i></span>';
        const stKpi = (l, wert, sub) => '<div class="ot-kpi"><small>' + l + '</small><b>' + wert + '</b><span>' + sub + '</span></div>';
        const mitZahl = (n, eins, viele) => n + ' ' + (n === 1 ? eins : viele);
        const balkenListe = l => { const max = Math.max(1, ...l.map(x => x[1])); return '<ul class="ot-st-balken">' + l.map(([name, x]) => '<li><b>' + esc(name) + '</b><small>' + x + '</small><span><i style="width:' + x / max * 100 + '%"></i></span></li>').join('') + '</ul>'; };
        const quoteBalken = s => '<span class="ot-st-wdl">' + wdlBalken(s.s, s.r, s.n) + '<small>' + s.s + ' / ' + s.r + ' / ' + s.n + '</small></span>';

        function zeichneStatistik(turniere, einTurnier) {
            const fehlt = turniere.filter(t => !t.partien && !t.partienFehler);
            if (fehlt.length) {
                if (einTurnier) mitPartien(einTurnier); else allePartien(turniere);
                if (fehlt.length === turniere.length) { el.ansicht.innerHTML = einTurnier && einTurnier.fehler ? '<div class="ot-karte ot-fehler">' + esc(einTurnier.fehler) + '</div>' : '<div class="ot-karte">' + fortschrittHTML(fehlt[0], 'partien') + '</div>'; return; }
            }
            const partien = turniere.flatMap(t => t.partien || []).filter(g => g.zugzahl > 0);
            if (!partien.length) {
                el.ansicht.innerHTML = '<div class="ot-karte ot-leer">' + (turniere.some(t => t.partienFehler) ? 'Die Partien konnten gerade nicht geladen werden. Bitte später nochmals versuchen.' : 'Noch keine beendete Partie. Die Statistik wächst mit jeder gespielten.') + '</div>';
                return;
            }
            const pers = personenStatistik(partien), alle = Array.from(pers.values()), n = partien.length;
            const w = partien.filter(g => g.ergebnis === 'white').length, s = partien.filter(g => g.ergebnis === 'black').length, pz = x => Math.round(x / n * 100);
            const zuege = partien.reduce((a, g) => a + g.zugzahl, 0), mitDauer = partien.filter(g => g.dauer), dauer = mitDauer.reduce((a, g) => a + g.dauer, 0);
            const analysiert = partien.filter(g => g.genau.white != null), feld = einTurnier ? 'data-ot-spieler' : 'data-ot-serienspieler', rek = rekorde(partien, pers);
            el.ansicht.innerHTML = (fehlt.length ? '<div class="ot-karte">' + fortschrittHTML(fehlt[0], 'partien') + '</div>' : '')
                + '<div class="ot-kpis ot-st-kpis">' + stKpi('Partien', n, mitZahl(alle.length, 'Person', 'Personen') + (einTurnier ? '' : ', ' + mitZahl(turniere.length, 'Turnier', 'Turniere')))
                + stKpi('Züge', zuege.toLocaleString('de-CH'), 'Ø ' + Math.round(zuege / n) + ' pro Partie')
                + (dauer ? stKpi('Zeit am Brett', dauerText(dauer), 'Ø ' + dauerText(dauer / mitDauer.length) + ' pro Partie') : '')
                + '<div class="ot-kpi ot-st-farben"><small>Weiss oder Schwarz?</small>' + farbBalken(w, s, n) + '<span>Weiss ' + pz(w) + ' % · Remis ' + pz(n - w - s) + ' % · Schwarz ' + pz(s) + ' %</span></div></div>'
                + '<div data-ot-rennplatz></div>'
                + (rek.length ? '<h3 class="ot-mittel ot-hoehen-titel">Rekorde</h3>' + hoehepunktKarten(rek, feld) : '')
                + personenTabelle(alle, feld, analysiert.length > 0)
                + '<div class="ot-zwei">' + eroeffnungsKarte(partien) + endenKarte(partien) + '</div>'
                + analyseKarte(partien, analysiert);
            rennenEinsetzen(turniere, einTurnier);
            analysenHolen(120000);
        }

        /** Analysen erscheinen nachtraeglich: beim Oeffnen der Statistik, beim Zurueckkehren
            von Lichess und auf Knopfdruck nachsehen, sonst nie. "alt" = Mindestabstand in ms. */
        let holtAnalysen = false;
        async function analysenHolen(alt) {
            const t0 = aktivesTurnier();
            if (holtAnalysen || !aktiv() || document.hidden || !(z.bereich === 'statistik' || (t0 && z.tab === 'statistik'))) return;
            const faellig = (t0 ? [t0] : serie()).filter(t => ohneAnalyse(t) && Date.now() - (t.analyseZeit || 0) >= alt);
            if (!faellig.length) return;
            holtAnalysen = true;
            const k = el.ansicht.querySelector('[data-ot-analysen]');
            if (k) { k.disabled = true; k.textContent = 'Wird nachgesehen …'; }
            let neu = false;
            for (const t of faellig) { try { if (await analysenNachladen(t)) neu = true; } catch (e) { break; } }
            holtAnalysen = false;
            if (!block.isConnected) return;
            if (neu) { zeichneSchonend(); return; }
            const k2 = el.ansicht.querySelector('[data-ot-analysen]');
            if (k2) { k2.disabled = false; k2.textContent = 'Nochmals nachsehen'; }
        }

        /** Rennen einsetzen: das Turnier selbst, in der Serie "Ganze Serie" oder ein einzelnes. */
        let rennTafel = null;
        function rennenEinsetzen(turniere, einTurnier) {
            const platz = el.ansicht.querySelector('[data-ot-rennplatz]');
            if (!platz) return;
            const chrono = turniere.slice().sort((a, b) => new Date(b.start) - new Date(a.start)), modelle = [];
            const ganze = einTurnier ? null : serienModell(turniere, cfg, cfg.streich);
            if (ganze) modelle.push(ganze);
            chrono.forEach(t => { const m = turnierModell(t); if (m) { if (!einTurnier) m.name = '#' + t.nr + ' ' + t.name; modelle.push(m); } });
            if (!modelle.length) { platz.remove(); return; }
            if (!rennTafel) rennTafel = RennTafel(v => { z.rennWahl = v; zeichneSchonend(); });
            platz.replaceWith(rennTafel.el);
            rennTafel.setze(modelle.find(m => m.id === z.rennWahl) || modelle[0], modelle.map(m => ({ id: m.id, name: m.name })));
        }

        function personenTabelle(alle, feld, mitGenau) {
            // Haben zu wenige so viele Partien, gilt die naechsttiefere Schwelle.
            const stufen = [1, 3, 5, 10, 20].filter(x => x === 1 || alle.filter(s => s.partien >= x).length >= 2);
            const min = stufen.filter(x => x <= z.stMin).pop() || 1;
            const arten = [['quote', 'Nach Erfolgsquote'], ['genauigkeit', 'Nach Genauigkeit'], ['partien', 'Nach Partien'], ['s', 'Nach Siegen'], ['matt', 'Nach Mattsiegen'], ['riesen', 'Nach Überraschungen'], ['schnitt', 'Nach Ø Gegner']].filter(([k]) => k !== 'genauigkeit' || mitGenau);
            const sort = arten.some(([k]) => k === z.stSort) ? z.stSort : 'quote', wert = s => s[sort] || 0;
            const liste = alle.filter(s => s.partien >= min && (sort !== 'genauigkeit' || s.genauigkeit != null))
                .sort((a, b) => (wert(b) - wert(a)) || (b.partien - a.partien) || a.name.localeCompare(b.name, 'de'));
            const zeig = z.stMehr ? liste : liste.slice(0, 20), proz = (p, von) => von ? Math.round(p / von * 100) + ' %' : '–';
            const wahl = (k, name, optionen) => '<select class="search-bar ot-klein-select" data-ot-feld="' + k + '" aria-label="' + name + '">' + optionen.map(([v, l, an]) => '<option value="' + v + '"' + (an ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>';
            let rang = 0;
            return '<div class="ot-karte ot-ohne-polster ot-st-tabelle"><div class="ot-werkzeug"><div><h3 class="ot-mittel">Wer spielt wie?</h3><small>Antippen öffnet die Person.</small></div>'
                + '<div class="ot-werkzeug-rechts">' + wahl('stSort', 'Sortierung', arten.map(([k, l]) => [k, l, k === sort]))
                + (stufen.length > 1 ? wahl('stMin', 'Mindestzahl Partien', stufen.map(x => [x, 'ab ' + mitZahl(x, 'Partie', 'Partien'), x === min])) : '') + '</div></div>'
                + '<div class="ot-tabelle-wrap"><table class="ot-daten"><thead><tr><th>Rang</th><th>Spieler</th><th class="r">Partien</th><th>S / R / N</th><th class="r">Quote</th><th class="r">mit Weiss</th><th class="r">mit Schwarz</th>'
                + (mitGenau ? '<th class="r" title="Durchschnitt der analysierten Partien">Genauigkeit</th>' : '') + '<th class="r" title="Siege durch Matt">Matt</th><th class="r" title="Siege gegen mindestens 100 Elo Stärkere">Überr.</th><th class="r">Ø Gegner</th></tr></thead><tbody>'
                + zeig.map((s, i) => {
                    if (!i || wert(zeig[i - 1]) !== wert(s)) rang = i + 1;
                    return '<tr class="klickbar" ' + feld + '="' + esc(s.key) + '"><td class="ot-rangzelle">' + rang + '</td><td><b>' + titelTag(s.titel) + esc(s.name) + '</b> <small>' + (s.rating || '') + '</small></td><td class="r">' + s.partien + '</td><td>' + quoteBalken(s) + '</td>'
                        + '<td class="r gold">' + Math.round(s.quote) + ' %</td><td class="r">' + proz(s.wPkt, s.wPartien) + '</td><td class="r">' + proz(s.sPkt, s.sPartien) + '</td>'
                        + (mitGenau ? '<td class="r">' + (s.genauigkeit == null ? '–' : Math.round(s.genauigkeit) + ' % <small>(' + s.genau.length + ')</small>') + '</td>' : '')
                        + '<td class="r">' + (s.matt || '–') + '</td><td class="r">' + (s.riesen || '–') + '</td><td class="r">' + (s.schnitt || '–') + '</td></tr>';
                }).join('') + '</tbody></table></div>'
                + (zeig.length < liste.length ? '<div class="ot-mittig"><button type="button" class="ot-knopf" data-ot-mehr="stMehr">Alle ' + liste.length + ' anzeigen</button></div>' : '') + '</div>';
        }

        function eroeffnungsKarte(partien) {
            const m = new Map();
            partien.forEach(g => {
                const f = familie(g);
                if (!f) return;
                if (!m.has(f)) m.set(f, { f, n: 0, w: 0, s: 0 });
                const e = m.get(f); e.n++;
                if (g.ergebnis === 'white') e.w++; else if (g.ergebnis === 'black') e.s++;
            });
            const l = Array.from(m.values()).sort((a, b) => (b.n - a.n) || a.f.localeCompare(b.f, 'de')).slice(0, 8);
            if (!l.length) return '';
            return '<div class="ot-karte"><h3 class="ot-mittel">Beliebteste Eröffnungen</h3><p>Hell gewinnt Weiss, dunkel Schwarz. Antippen zeigt die Partien.</p><div class="ot-st-liste">'
                + l.map(e => '<button type="button" data-ot-liste="eroeffnung|' + esc(e.f) + '"><b>' + esc(e.f) + '</b><small>' + e.n + '×</small>' + farbBalken(e.w, e.s, e.n) + '</button>').join('') + '</div></div>';
        }

        function endenKarte(partien) {
            const m = new Map();
            partien.forEach(g => { const e = g.ergebnis === 'draw' ? 'Remis' : g.ende; m.set(e, (m.get(e) || 0) + 1); });
            const laengen = [['bis 20 Züge', 1, 20], ['21–30 Züge', 21, 30], ['31–40 Züge', 31, 40], ['41–60 Züge', 41, 60], ['über 60 Züge', 61, 9999]].map(([l, a, b]) => [l, partien.filter(g => g.zugzahl >= a && g.zugzahl <= b).length]);
            return '<div class="ot-karte"><h3 class="ot-mittel">So enden die Partien</h3>' + balkenListe(Array.from(m).sort((a, b) => b[1] - a[1]))
                + '<h3 class="ot-mittel">So lang sind sie</h3>' + balkenListe(laengen) + '</div>';
        }

        /** Genauigkeit gibt es nur fuer Partien, die auf Lichess analysiert sind - mit Links zum Nachholen. */
        function analyseKarte(partien, analysiert) {
            const offen = partien.filter(g => g.genau.white == null).sort((a, b) => b.zugzahl - a.zugzahl);
            if (!offen.length) return '';
            return '<details class="ot-karte ot-st-analyse"' + (z.stAnalyse ? ' open' : '') + '><summary><b>Genauigkeit</b> <span>' + (analysiert.length ? analysiert.length + ' von ' + partien.length + ' Partien sind analysiert' : 'Noch keine Partie ist analysiert') + '</span></summary>'
                + '<p>Lichess berechnet die Genauigkeit erst, wenn jemand die Computeranalyse anfordert. Das ist kostenlos und geht mit jedem Lichess-Konto: Partie öffnen und unter dem Brett die Computeranalyse anfordern. Einmal pro Partie genügt. Kommst du danach hierher zurück, erscheint der Wert von selbst. Ist die Analyse auf Lichess noch nicht fertig, hilft der Knopf.</p><p><button type="button" class="ot-knopf" data-ot-analysen>Jetzt nachsehen</button></p>'
                + '<div class="ot-st-offen">' + offen.slice(0, 24).map(g => '<a class="ot-pille" href="https://lichess.org/' + encodeURIComponent(g.id) + '" target="_blank" rel="noopener">' + esc(g.white.name + ' – ' + g.black.name) + ' <small>' + g.zugzahl + ' Züge ↗</small></a>').join('')
                + (offen.length > 24 ? '<small>… und ' + (offen.length - 24) + ' weitere</small>' : '') + '</div></details>';
        }

        /** Fenster mit einer Auswahl von Partien: "eroeffnung|Name" oder "paar|a|b". */
        function listeOeffnen(wahl) {
            const [art, x, y] = wahl.split('|'), t = aktivesTurnier(), paar = (a, b) => [a, b].sort().join('|');
            const partien = (t ? [t] : serie()).flatMap(q => q.partien || []).filter(g => g.zugzahl > 0 && (art === 'paar' ? paar(g.white.key, g.black.key) === paar(x, y) : familie(g) === x)).sort((a, b) => b.zeit - a.zeit);
            if (!partien.length) return;
            const finde = k => partien[0].white.key === k ? partien[0].white : partien[0].black;
            Fenster.inhaltOeffnen('<h3 id="ot-dossier-titel">' + (art === 'paar' ? esc(finde(x).name) + ' gegen ' + esc(finde(y).name) : esc(x)) + '</h3><small>' + mitZahl(partien.length, 'Partie', 'Partien') + (t ? ' in diesem Turnier' : ' in der Serie') + '</small>',
                (art === 'paar' ? '<div class="ot-karte ot-h2h-zusammen">' + Fenster.vergleichKopf(finde(x), finde(y), partien) + '</div>' : '') + '<div class="ot-partienliste">' + partien.map(partieZeile).join('') + '</div>');
            Fenster._turnier = { auswahl: true, partien, spieler: [] };
        }

        /** Zusatz im Personenfenster der Serie: Bilanz, Staerken, Gegner, Eroeffnungen. */
        function personHtml(key) {
            const s = personenStatistik(serie().flatMap(t => t.partien || [])).get(key);
            if (!s) return '';
            const q = (p, von) => von ? Math.round(p / von * 100) + ' %' : '–', gegner = new Map(), er = new Map();
            s.liste.forEach(e => {
                if (!gegner.has(e.gegner.key)) gegner.set(e.gegner.key, { key: e.gegner.key, name: e.gegner.name, s: 0, r: 0, n: 0 });
                gegner.get(e.gegner.key)[e.e.toLowerCase()]++;
                const f = familie(e.g); if (f) er.set(f, (er.get(f) || 0) + 1);
            });
            const zahl = g => g.s + g.r + g.n, gl = Array.from(gegner.values()).sort((a, b) => (zahl(b) - zahl(a)) || a.name.localeCompare(b.name, 'de')).slice(0, 6);
            const el2 = Array.from(er).sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0], 'de')).slice(0, 5);
            return '<div class="ot-kpis ot-st-person">' + stKpi('Sieg / Remis / Niederlage', s.s + ' / ' + s.r + ' / ' + s.n, Math.round(s.quote) + ' % aus ' + mitZahl(s.partien, 'Partie', 'Partien'))
                + stKpi('Mit Weiss / Schwarz', q(s.wPkt, s.wPartien) + ' / ' + q(s.sPkt, s.sPartien), s.wPartien + '× Weiss, ' + s.sPartien + '× Schwarz')
                + (s.genauigkeit != null ? stKpi('Genauigkeit', Math.round(s.genauigkeit) + ' %', 'Ø aus ' + mitZahl(s.genau.length, 'Partie', 'Partien') + ', beste ' + Math.max(...s.genau) + ' %') : '')
                + (s.bester ? stKpi('Stärkster besiegter Gegner', s.bester.gegner.rating, esc(s.bester.gegner.name)) : '')
                + (s.folge >= 2 ? stKpi('Längste Siegesserie', s.folge + ' in Folge', s.ungeschlagen > s.folge ? s.ungeschlagen + ' Partien ungeschlagen' : '') : '') + '</div>'
                + '<div class="ot-zwei ot-st-person-unten"><div><div class="ot-zwischenkopf"><b>Gegen wen?</b></div><div class="ot-st-gegner">' + gl.map(g => '<button type="button" data-ot-liste="paar|' + esc(key) + '|' + esc(g.key) + '"><b>' + esc(g.name) + '</b>' + quoteBalken(g) + '</button>').join('') + '</div></div>'
                + (el2.length ? '<div><div class="ot-zwischenkopf"><b>Eröffnungen</b></div>' + balkenListe(el2) + '</div>' : '') + '</div>';
        }

        /* ── Gesamtwertung ───────────────────────────────────────────── */
        function zeichneGesamt() {
            if (!gewertete().length) {
                el.ansicht.innerHTML = '<div class="ot-karte ot-mittig-karte"><div class="ot-bald-symbol" aria-hidden="true">🏆</div><h3 class="ot-mittel">Noch kein Turnier beendet</h3>'
                    + '<p>Die Gesamtwertung beginnt mit dem ersten abgeschlossenen Turnier der Serie.</p><button type="button" class="ot-knopf" data-ot-bereich="turniere">Zu den Turnieren →</button></div>';
                return;
            }
            const fehlt = gewertete().filter(t => !t.spieler);
            const { zeilen, turniere, gestrichenZahl } = gesamtwertung(z.turniere, cfg, z.gpModus, z.gpStreich);
            const q = z.gpSuche.trim().toLowerCase();
            const gefiltert = zeilen.filter(r => !q || r.name.toLowerCase().includes(q));
            const zeig = z.gpMehr || q ? gefiltert : gefiltert.slice(0, 50);
            /* Kopf: Titel und Bedienung in einer Zeile, darunter die Regeln als
               kleine Kaertchen - statt eines langen Satzes, den niemand liest. */
            const schluessel = z.gpModus === 'platz'
                ? '<span class="ot-info ot-schluessel" title="Punkte je Platz"><small>Punkte je Platz</small>'
                    + cfg.punkte.map((pk, i) => '<span><i>' + (i + 1) + '.</i>' + pk + '</span>').join('') + '</span>'
                    + (cfg.teilnahme ? '<span class="ot-info"><b>+' + cfg.teilnahme + '</b> je Teilnahme</span>' : '')
                : '<span class="ot-info">Gewertet werden die <b>erzielten Turnierpunkte</b></span>';
            let h = '<div class="ot-karte ot-ohne-polster"><div class="ot-werkzeug">'
                + '<h3 class="ot-mittel">🏆 Gesamtwertung</h3>'
                + '<div class="ot-werkzeug-rechts"><input type="search" class="search-bar ot-suche" data-ot-feld="gpSuche" placeholder="Spieler suchen …" value="' + esc(z.gpSuche) + '">'
                + '<div class="ot-segment"><button type="button" data-ot-gp="platz" class="' + (z.gpModus === 'platz' ? 'aktiv' : '') + '">Platzierung</button>'
                + '<button type="button" data-ot-gp="punkte" class="' + (z.gpModus === 'punkte' ? 'aktiv' : '') + '">Turnierpunkte</button></div>'
                // Streichresultate ergeben erst ab zwei Turnieren Sinn.
                + (turniere.length > 1 ? '<select class="search-bar ot-klein-select" data-ot-feld="gpStreich" aria-label="Streichresultate">' + [0, 1, 2, 3].filter(n => n < turniere.length)
                    .map(n => '<option value="' + n + '"' + (z.gpStreich === n ? ' selected' : '') + '>' + (n === 0 ? 'Keine Streichresultate' : n + ' Streichresultat' + (n > 1 ? 'e' : '')) + '</option>').join('') + '</select>' : '')
                + '<button type="button" class="ot-knopf" data-ot-csv="gesamt">CSV</button></div></div>'
                + '<div class="ot-infoleiste"><span class="ot-info"><b>' + turniere.length + '</b> ' + (turniere.length === 1 ? 'Turnier' : 'Turniere') + ' gewertet</span>'
                + schluessel
                + (gestrichenZahl ? '<span class="ot-info"><b>' + gestrichenZahl + '</b> Streichresultat' + (gestrichenZahl > 1 ? 'e' : '') + '</span>' : '')
                + '</div>';
            if (!fehlt.length && z.pruefend) h += '<p class="ot-ohne-partie">Es wird noch geprüft, wer wirklich gespielt hat …</p>';
            if (fehlt.length) h += '<div class="ot-polster">' + fehlt.map(t => fortschrittHTML(t, 'spieler')).join('') + '</div>';
            const mitForm = turniere.every(t => t.partien), pers = mitForm ? personenStatistik(turniere.flatMap(t => t.partien)) : null, spitze = zeilen[0] ? zeilen[0].summe : 0;
            // Veraenderung durch das letzte Turnier
            const letztes = turniere.reduce((a, t) => !a || new Date(t.start) > new Date(a.start) ? t : a, null);
            const davor = turniere.length > 1 ? new Map(gesamtwertung(turniere.filter(t => t !== letztes), cfg, z.gpModus, z.gpStreich).zeilen.map(r => [r.key, r.rang])) : null;
            const trend = r => { if (!davor) return ''; const d = davor.has(r.key) ? davor.get(r.key) - r.rang : null; return d === null ? '<i class="auf" title="Zum ersten Mal dabei">neu</i>' : d ? '<i class="' + (d > 0 ? 'auf' : 'ab') + '" title="Vor dem letzten Turnier: Rang ' + davor.get(r.key) + '">' + (d > 0 ? '▲' : '▼') + Math.abs(d) + '</i>' : ''; };
            h += '<div class="ot-tabelle-wrap"><table class="ot-daten ot-schoen"><thead><tr><th>Rang</th><th>Spieler</th><th title="Die letzten fünf Partien, die neueste rechts">Form</th><th class="r">Teiln.</th>'
                + turniere.map(t => '<th class="r" title="' + esc('#' + t.nr + ' ' + t.name + ' · ' + datumText(t.start)) + '">#' + t.nr + '<br><small>' + kurzDatum(t.start) + '</small></th>').join('')
                + '<th class="r gold">Gesamt</th></tr></thead><tbody>'
                + (zeig.map(r => '<tr class="klickbar' + (r.rang <= 3 ? ' podest' : '') + '" data-ot-serienspieler="' + esc(r.key) + '" title="Laufbahn von ' + esc(r.name) + ' anzeigen"><td class="ot-rangzelle">' + medaille(r.rang) + trend(r) + '</td>'
                    + '<td class="ot-wer">' + namensKreis(r.name) + '<b>' + titelTag(r.titel) + esc(r.name) + '</b>' + (r.siege ? ' <small>' + r.siege + '× Sieg</small>' : '') + '</td>'
                    + '<td>' + (pers ? formHtml(pers.get(r.key)) : '…') + '</td>'
                    + '<td class="r">' + r.teil + '/' + turniere.length + '</td>'
                    + r.zellen.map(c => c ? '<td class="r' + (c.gestrichen ? ' gestrichen' : '') + '" title="Platz ' + c.rang + (c.gestrichen ? ' (gestrichen)' : '') + '">' + pkt(c.wert) + '<small class="ot-platz p' + c.rang + '">' + c.rang + '.</small></td>' : '<td class="r ot-leise">–</td>').join('')
                    + '<td class="r gold gross">' + wertBalken(r.summe, spitze, pkt(r.summe)) + '</td></tr>').join('')
                    || '<tr><td colspan="' + (turniere.length + 5) + '" class="ot-leer">' + (q ? 'Kein Spieler gefunden.' : fehlt.length ? 'Ranglisten werden geladen …' : 'Noch keine Einträge.') + '</td></tr>')
                + '</tbody></table></div>'
                + (zeig.length < gefiltert.length ? '<div class="ot-mittig"><button type="button" class="ot-knopf" data-ot-mehr="gpMehr">Alle ' + gefiltert.length + ' Spieler anzeigen</button></div>' : '')
                + '<div class="ot-fussleiste"><span>' + turniere.map(t => '#' + t.nr + ' = ' + esc(t.name) + ', ' + kurzDatum(t.start)).join(' · ') + '</span></div></div>';
            // Verlauf und Chancen brauchen alle Ranglisten - vorher waeren sie falsch.
            const zusatz = fehlt.length ? '' : (turniere.length > 1 ? '<div class="ot-karte"><h3 class="ot-mittel">Verlauf</h3><p>Platz nach jedem Turnier. Linie antippen, um jemanden hervorzuheben.</p><div data-ot-verlauf></div></div>' : '') + chancenHtml(zeilen, turniere.length);
            el.ansicht.innerHTML = h + (fehlt.length ? '' : '<div data-ot-verweis></div>') + (zusatz ? '<div class="ot-zwei">' + zusatz + '</div>' : '');
            // Ab zwei Turnieren die ganze Serie, vorher das eine Turnier.
            verweisEinsetzen(() => serienModell(serie(), cfg, cfg.streich) || turnierModell(turniere[0]));
            const v = el.ansicht.querySelector('[data-ot-verlauf]');
            if (v) v.innerHTML = verlaufSvg(wertungsVerlauf(z.turniere, cfg, z.gpModus, z.gpStreich), zeilen, z.gpFokus || zeilen[0].key, v.clientWidth);
        }
        /** Mit "anzahl" im Blatt: Wer kann die Serie noch gewinnen? Sonst: Wer kann nach dem naechsten Turnier vorne liegen? */
        function chancenHtml(zeilen, n) {
            const rest = cfg.anzahl ? cfg.anzahl - n : 1;
            if (z.gpModus !== 'platz' || !zeilen.length || rest < 1) return '';
            const { liste, neue, max } = chancen(zeilen, n, cfg, z.gpStreich, rest), kann = liste.filter(x => x.kann).sort((a, b) => b.moeglich - a.moeglich || b.sicher - a.sicher), zeig = kann.slice(0, 8);
            const oben = Math.max(...liste.map(x => x.moeglich), 1), latte = Math.max(...liste.map(x => x.sicher)), pz = x => (x / oben * 100).toFixed(1) + '%';
            const frage = cfg.anzahl ? 'Wer kann noch gewinnen?' : 'Wer kann nach dem nächsten Turnier führen?';
            const lage = kann.length === 1 && !neue ? '<b>' + esc(kann[0].r.name) + '</b> ist nicht mehr einzuholen.'
                : 'Noch ' + (rest === 1 ? 'höchstens <b>' + max + '</b> Punkte' : '<b>' + rest + '</b> Turniere mit je höchstens <b>' + max + '</b> Punkten') + ' zu holen. Gold: sicher. Gestreift: möglich. Strich: der heutige Spitzenwert.' + (z.gpStreich ? ' Streichresultate sind auf den Schluss gerechnet – darum können die Zahlen von der Tabelle abweichen.' : '');
            return '<div class="ot-karte"><h3 class="ot-mittel">' + frage + '</h3><p>' + lage + '</p><ol class="ot-chancen">'
                + zeig.map(x => '<li><b>' + esc(x.r.name) + '</b><span>' + pkt(x.sicher) + ' → bis ' + pkt(x.moeglich) + '</span><div class="ot-chance"><i class="kann" style="width:' + pz(x.moeglich) + '"></i><i class="hat" style="width:' + pz(x.sicher) + '"></i><i class="latte" style="left:' + pz(latte) + '"></i></div></li>').join('') + '</ol>'
                + '<p class="ot-chancen-fuss">' + [kann.length > zeig.length ? 'Dazu ' + (kann.length - zeig.length) + ' weitere mit Chancen.' : '', liste.length > kann.length ? (liste.length - kann.length) + ' ' + (liste.length - kann.length === 1 ? 'Spieler kann' : 'Spieler können') + ' nicht mehr ganz nach vorne kommen.' : '', neue ? 'Auch wer neu einsteigt, kann es noch schaffen.' : ''].filter(Boolean).join(' ') + '</p></div>';
        }

        /* ── CSV ─────────────────────────────────────────────────────── */
        function csv(art) {
            if (art === 'gesamt') {
                const { zeilen, turniere } = gesamtwertung(z.turniere, cfg, z.gpModus, z.gpStreich);
                csvHerunterladen('gesamtwertung.csv', [['Rang', 'Spieler', 'Teilnahmen'].concat(turniere.map(t => t.name), ['Gesamt'])]
                    .concat(zeilen.map(r => [r.rang, r.name, r.teil].concat(r.zellen.map(c => c ? c.wert : ''), [r.summe]))));
                return;
            }
            const t = aktivesTurnier();
            if (!t || !t.spieler) return;
            const st = t.partien ? spielerStatistik(t.partien) : new Map();
            csvHerunterladen(t.id + '_rangliste.csv', [['Rang', 'Spieler', 'Rating', 'Punkte', 'Partien', 'Siege', 'Remis', 'Niederlagen', 'Leistung', 'Ø Gegner']]
                .concat(t.spieler.map(p => { const s = st.get(p.key); return [p.rang, p.name, p.rating, p.punkte, s ? s.s + s.r + s.n : '', s ? s.s : '', s ? s.r : '', s ? s.n : '', p.leistung || '', s ? schnitt(s.gegner) || '' : '']; })));
        }

        /** Adresse dieses Turniers auf unserer Seite - fuer Einladung und Kalender. */
        function seitenLink(t) {
            const u = new URL(location.pathname, location.href), p = new URLSearchParams(location.search).get('page');
            if (p) u.searchParams.set('page', p);
            u.searchParams.set('serie', id);
            if (!einzel) u.searchParams.set('turnier', t.id);
            return u.href;
        }

        /**
         * Partie aus einem Link oeffnen. Eine einzelne Partie gibt Lichess sofort heraus; alle
         * Partien des Turniers zu laden dauert bei grossen Arenen eine Minute. Klappt der
         * schnelle Weg nicht, wird doch das ganze Turnier geladen.
         */
        async function partieOeffnen(t, pid, zug) {
            if (!t || t.status === 'geplant' || !/^[A-Za-z0-9]{8}$/.test(pid)) return;
            z.partieWunsch = { partie: pid, zug };
            const suche = () => (t.partien || []).find(g => g.id === pid);
            let g = suche();
            if (!g && !(t.status === 'fertig' && cacheLesen('g:' + t.uid))) {
                try {
                    const r = await fetch('https://lichess.org/game/export/' + pid + PARTIEN_FELDER, { headers: { Accept: 'application/json' } });
                    const roh = r.ok ? await r.json() : null, von = roh && (roh.tournament || roh.swiss);
                    if (roh && roh.id === pid && (!von || von === t.id)) g = partieNormalisieren(roh, t);
                } catch (e) { /* dann eben alle */ }
            }
            if (!g) { try { await partienLaden(t, fortschritt); g = suche(); } catch (e) { /* bleibt beim Turnier */ } }
            if (!z.partieWunsch || z.partieWunsch.partie !== pid) return;   // inzwischen woanders
            z.partieWunsch = null;
            if (aktivesTurnier() !== t || !aktiv()) return;
            if (g) { Fenster._turnier = t; Fenster.brettOeffnen(g, zug); } else melde('replace');
        }

        /* ── Bedienung ───────────────────────────────────────────────── */
        function spielerOeffnen(t, key) {
            if (!t) return;
            Fenster.dossierOeffnen(t, key, k => { z.f = { a: k, b: '', erg: 'alle', upset: 'alle', suche: '' }; z.tab = 'partien'; z.aktiv = t.uid; zeichne(); el.ansicht.scrollIntoView({ block: 'start' }); });
            if (!t.partien) partienLaden(t, fortschritt).then(() => { const d = document.getElementById('ot-dossier'); if (d && !d.hidden) Fenster.dossierOeffnen(t, key, k => { z.f = { a: k, b: '', erg: 'alle', upset: 'alle', suche: '' }; z.tab = 'partien'; z.aktiv = t.uid; zeichne(); }); }).catch(() => {});
        }

        block.addEventListener('click', ev => {
            const x = ev.target;
            binden();
            const lk = x.closest('[data-ot-link]');
            if (lk) { linkKopieren(lk); return; }
            const ein = x.closest('[data-ot-einladung]');
            if (ein) {
                const [art, uid] = ein.dataset.otEinladung.split('|'), t = z.turniere.find(q => q.uid === uid);
                if (art === 'kalender') inKalender(t, seitenLink(t));
                else if (art === 'teilen') einladungTeilen(t, seitenLink(t), ein);
                else alsBild(ein, ohne => einladungsbild(t, cfg, ohne), 'Einladung ' + t.name);
                return;
            }
            const fok = x.closest('[data-ot-fokus]');
            if (fok) { z.gpFokus = fok.dataset.otFokus; zeichne(); return; }
            const ber = x.closest('[data-ot-bereich]');
            if (ber) { z.bereich = ber.dataset.otBereich; zeichne(); return; }
            const lw = x.closest('[data-ot-live]');
            if (lw) { z.liveWahl = lw.dataset.otLive; tafelNeu(); return; }
            const ra = x.closest('[data-ot-rennen-auf]');
            if (ra) {
                if (z.bereich === 'turnier') z.tab = 'statistik'; else z.bereich = 'statistik';
                z.rennWahl = ra.dataset.otRennenAuf;
                zeichne();
                if (rennTafel && rennTafel.el.isConnected) { rennTafel.el.scrollIntoView({ block: 'start', behavior: ruhig() ? 'auto' : 'smooth' }); rennTafel.starten(); }
                return;
            }
            const wahl = x.closest('[data-ot-wahl]');
            if (wahl) {
                z.bereich = 'turnier'; z.aktiv = wahl.dataset.otWahl; z.tab = 'rangliste';
                z.f = { a: '', b: '', erg: 'alle', upset: 'alle', suche: '' }; z.arenaSeite = 1;
                zeichne();
                bald(0);
                if (el.navi.scrollIntoView) el.navi.scrollIntoView({ block: 'start', behavior: 'smooth' });
                return;
            }
            const mehr = x.closest('[data-ot-mehr]');
            if (mehr) { z[mehr.dataset.otMehr] = true; zeichne(); return; }
            if (x.closest('[data-ot-analysen]')) { analysenHolen(3000); return; }
            const li = x.closest('[data-ot-liste]');
            if (li) { listeOeffnen(li.dataset.otListe); return; }
            const fo = x.closest('.ot-form [data-ot-brett]');
            if (fo) { const g = z.turniere.flatMap(q => q.partien || []).find(p => p.id === fo.dataset.otBrett); if (g) Fenster.brettOeffnen(g); return; }
            const ssp = x.closest('[data-ot-serienspieler]');
            if (ssp) { serienSpielerOeffnen(ssp.dataset.otSerienspieler); return; }
            const tab = x.closest('[data-ot-tab]');
            if (tab) { z.tab = tab.dataset.otTab; zeichne(); return; }
            const lim = x.closest('[data-ot-limit]');
            if (lim) { z.ktLimit = Number(lim.dataset.otLimit); zeichne(); return; }
            const gp = x.closest('[data-ot-gp]');
            if (gp) { z.gpModus = gp.dataset.otGp; zeichne(); return; }
            const c = x.closest('[data-ot-csv]');
            if (c) { csv(c.dataset.otCsv); return; }
            if (x.closest('[data-ot-filter-weg]')) { z.f = { a: '', b: '', erg: 'alle', upset: 'alle', suche: '' }; zeichne(); return; }
            if (x.closest('[data-ot-mehr-partien]')) { z.arenaSeite++; zeichne(); return; }
            const t = aktivesTurnier();
            const brett = x.closest('[data-ot-brett]');
            if (brett && !t) { const g = serie().flatMap(q => q.partien || []).find(p => p.id === brett.dataset.otBrett); if (g) Fenster.brettOeffnen(g); return; }
            if (brett && t) { const g = (t.partien || (t.partienTeilRoh || []).map(r => partieNormalisieren(r, t)).filter(Boolean)).find(p => p.id === brett.dataset.otBrett); if (g) Fenster.brettOeffnen(g); return; }
            const pb = x.closest('[data-ot-podestbild]');
            if (pb && t) { alsBild(pb, () => podestbild(t, t.partien ? hoehepunkte(t.partien, t.spieler, t.typ) : []), 'Siegerehrung ' + t.name); return; }
            const su = x.closest('[data-ot-suche]');
            if (su) { z.f = { a: '', b: '', erg: 'alle', upset: 'alle', suche: su.dataset.otSuche }; z.arenaSeite = 1; z.tab = 'partien'; zeichne(); return; }
            const h2h = x.closest('[data-ot-h2h]');
            if (h2h && t && t.partien) { const [a, b] = h2h.dataset.otH2h.split('|'); Fenster.vergleichOeffnen(t, a, b); return; }
            const sp = x.closest('[data-ot-spieler]');
            if (sp && t) { spielerOeffnen(t, sp.dataset.otSpieler); }
        });

        // Felder: Suchfelder zeichnen beim Tippen neu - der Fokus bleibt dabei im Feld.
        function feldGeaendert(ev) {
            const feld = ev.target.closest('[data-ot-feld]');
            if (!feld) return;
            const k = feld.dataset.otFeld, v = feld.value;
            if (k.indexOf('f.') === 0) { z.f[k.slice(2)] = v; z.arenaSeite = 1; }
            else if (k === 'gpStreich' || k === 'stMin') z[k] = Number(v) || 0;
            else z[k] = v;
            const pos = feld.selectionStart;
            zeichne();
            if (feld.tagName === 'INPUT') {
                const neu = el.ansicht.querySelector('[data-ot-feld="' + k + '"]');
                if (neu) { neu.focus(); try { neu.setSelectionRange(pos, pos); } catch (e) { /* type=search */ } }
            }
        }
        // Aufgeklapptes bleibt beim Auffrischen offen (toggle steigt nicht auf, darum in der Einfangphase).
        block.addEventListener('toggle', ev => { if (ev.target.matches && ev.target.matches('.ot-st-analyse')) z.stAnalyse = ev.target.open; }, true);
        let tippen = null;
        block.addEventListener('input', ev => {
            if (!ev.target.matches('input[data-ot-feld]')) return;
            clearTimeout(tippen);
            tippen = setTimeout(() => feldGeaendert(ev), 180);
        });
        block.addEventListener('change', ev => { if (ev.target.matches('select[data-ot-feld]')) feldGeaendert(ev); });

        // Klicks in den Fenstern (Brett, Spieler) - an diese Serie gebunden.
        Fenster.bauen();
        ['ot-h2h-modal', 'ot-dossier'].forEach(id => {
            const m = document.getElementById(id);
            if (m && !m._otGebunden) {
                m._otGebunden = true;
                m.addEventListener('click', ev => Fenster.klickInFenster(ev, (tt, k) => Serie._spielerOeffnen && Serie._spielerOeffnen(tt, k)));
            }
        });
        binden();

        /* ── Start: Eckdaten parallel, Ranglisten nacheinander ─────────── */
        (async function () {
            const ergebnisse = await Promise.all(links.map(l => infoLaden(l).then(t => ({ t }), e => ({ fehler: e.message, l }))));
            z.turniere = ergebnisse.filter(e => e.t).map(e => e.t).sort((a, b) => new Date(b.start) - new Date(a.start));
            z.turniere.forEach(t => { t.team = teamUrl((block._otTeams && block._otTeams.get(t.id)) || cfg.team || t.nurTeam); });
            const fehler = ergebnisse.filter(e => e.fehler);
            /* Nummern in zeitlicher Reihenfolge: #1 ist das erste Turnier der Serie.
               So lassen sich auch gleich heissende Turniere auseinanderhalten -
               etwa zwei "Stuendliche Bullet-Arenen". */
            serie().slice().sort((a, b) => new Date(a.start) - new Date(b.start)).forEach((t, i) => { t.nr = i + 1; });
            fehlerKarten = fehler.map(f => '<div class="glass-card ot-fehler">Turnier ' + esc(f.l.id) + ': ' + esc(f.fehler) + '</div>').join('');
            zuletztGeholt = Date.now();
            vorschauNeu();
            const ts = sichtbar();
            // Mit einem beendeten Turnier gibt es schon eine Gesamtwertung.
            if (einzel) { z.bereich = 'turnier'; z.aktiv = z.turniere[0] ? z.turniere[0].uid : null; }
            else z.bereich = standardBereich();
            bereit = true;
            if (wunsch) { const w = wunsch; wunsch = null; anwenden(w); } else zeichne();
            if (hub) hub.melden();

            // Ranglisten: zuerst die gerade sichtbare, dann der Rest.
            const reihenfolge = ts.slice().sort((a, b) => (b.uid === z.aktiv) - (a.uid === z.aktiv));
            for (const t of reihenfolge) {
                try {
                    await ranglisteLaden(t, n => { t.spielerGeladen = n; fortschritt(); });
                } catch (e) { t.fehler = e.message; t.spieler = []; t.geholt = 0; }
                if (z.bereich !== 'turnier' || z.aktiv === t.uid) zeichneMitFokus(); else zeichneSchalter();
                if (hub) hub.melden();
            }
            // Geplante Turniere: Anmeldungen holen, sobald man sie ansieht (zeichneGeplant /
            // Spieler-Bereich). Ist gerade eines davon offen, gleich jetzt.
            const offen = aktivesTurnier();
            if (offen && offen.status === 'geplant') angemeldeteAuffrischen(offen);
            if (z.bereich === 'spieler') zeichneMitFokus();
            taktAn = true; tafelNeu(); planen();
            /* Serienpunkte nur fuer Leute, die gespielt haben: das zeigen allein die Partien.
               Abgeschlossene Turniere werden drei Tage gemerkt, danach geht das ohne Abruf. */
            const pruefen = cfg.wertung && !einzel ? gewertete().filter(t => t.spieler && t.spieler.length && !t.partien && t.spielerZahl <= PRUEFEN_BIS) : [];
            z.pruefend = pruefen.length > 0;
            if (z.pruefend && z.bereich === 'gesamt') zeichneSchonend();
            for (const t of pruefen) {
                if (!block.isConnected) return;
                try { await partienLaden(t, fortschritt); } catch (e) { /* dann gilt die Naeherung */ }
                if (t === pruefen[pruefen.length - 1]) z.pruefend = false;
                zeichneSchonend();
                if (hub) hub.melden();
            }
        })();
        return api;
    }

    /* ═══════════════════════════════════════════════════════════════════
       QUELLE: BLATT "online-turniere" (data/online-turniere.csv)
       ═══════════════════════════════════════════════════════════════════ */

    async function csvTextLaden(url) {
        const r = window.fetchCSVSource ? await window.fetchCSVSource(url)
            : await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return window.fetchTextWithEncoding ? window.fetchTextWithEncoding(r) : r.text();
    }

    /** Semikolon-CSV (wie der GitHub-Upload sie schreibt) -> Zeilen als Objekte, Spaltennamen klein. */
    function csvObjekte(text) {
        text = String(text || '').replace(/^\uFEFF/, '');
        const zeilen = [];
        let zeile = [], feld = '', inQ = false;
        for (let i = 0; i < text.length; i++) {
            const c = text[i];
            if (inQ) {
                if (c === '"') { if (text[i + 1] === '"') { feld += '"'; i++; } else inQ = false; }
                else feld += c;
            } else if (c === '"') inQ = true;
            else if (c === ';') { zeile.push(feld); feld = ''; }
            else if (c === '\n' || c === '\r') {
                if (c === '\r' && text[i + 1] === '\n') i++;
                zeile.push(feld); feld = '';
                if (zeile.some(f => f.trim())) zeilen.push(zeile);
                zeile = [];
            } else feld += c;
        }
        zeile.push(feld);
        if (zeile.some(f => f.trim())) zeilen.push(zeile);
        if (zeilen.length < 2) return [];
        const kopf = zeilen[0].map(h => String(h || '').trim().toLowerCase());
        return zeilen.slice(1).map(r => { const o = {}; kopf.forEach((k, i) => { o[k] = String(r[i] == null ? '' : r[i]).trim(); }); return o; });
    }

    /** ja / nein / leer (null) - grosszuegig gelesen. */
    function jaNein(v) {
        v = String(v == null ? '' : v).trim().toLowerCase();
        if (/^(ja|j|yes|y|x|1|true|wahr|✓|✔)$/.test(v)) return true;
        if (/^(nein|n|no|0|false|falsch|-)$/.test(v)) return false;
        return null;
    }

    /** Bild-Adresse -> sicheres style-Attribut (Pfade wie bei News: assets/…, Links). */
    function bildStil(url) {
        let u = String(url || '').trim();
        if (!u) return '';
        u = window.formatImageUrl ? window.formatImageUrl(u) : u;
        return 'background-image:url(&quot;' + esc(u.replace(/["'()\\\s]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'))) + '&quot;)';
    }

    /** Lichess-Team aus Link oder Kurzname -> Team-Adresse (oder ''). */
    function teamUrl(wert) {
        const v = String(wert || '').trim();
        const m = v.match(/lichess\.org\/team\/([A-Za-z0-9_-]+)/);
        if (m) return 'https://lichess.org/team/' + m[1];
        return /^[A-Za-z0-9_-]{2,}$/.test(v) ? 'https://lichess.org/team/' + v.toLowerCase() : '';
    }
    /** Hinweis "erst dem Team beitreten" - ueberall gleich formuliert. */
    function teamHinweis(t, klasse) {
        if (!t || !t.team || t.status === 'fertig') return '';
        return '<div class="ot-team-hinweis' + (klasse ? ' ' + klasse : '') + '"><span aria-hidden="true">👥</span> <span>Mitspielen können nur Mitglieder des Lichess-Teams.</span> '
            + '<a href="' + esc(t.team) + '" target="_blank" rel="noopener">Zuerst dem Team beitreten ↗</a></div>';
    }

    /** Die Matrix des Blatts -> Serien mit ihren Turnieren und Einstellungen. */
    function serienAusMatrix(objekte) {
        const serien = [], nachName = new Map();
        let letzte = '';
        objekte.forEach(o => {
            const name = String(o.serie || o.serienname || '').trim() || letzte;
            const link = String(o.link || o['lichess-link'] || o.lichess || o.turnier || '').trim();
            if (!name || (!link && !String(o.serie || '').trim())) { if (name) letzte = name; return; }
            letzte = name;
            let s = nachName.get(name.toLowerCase());
            if (!s) {
                s = { name, kurzname: '', wertung: null, punkte: '', teilnahme: '', streich: '', anzahl: '', beschreibung: '', bild: '', team: '', werbung: null, anzeigen: true, turniere: [] };
                nachName.set(name.toLowerCase(), s);
                serien.push(s);
            }
            const zeigen = jaNein(o.anzeigen) !== false;
            if (!link) {                                   // Einstellungszeile der Serie
                if (!zeigen) s.anzeigen = false;
                if (o.kurzname) s.kurzname = o.kurzname;
                if (jaNein(o.gesamtwertung) !== null) s.wertung = jaNein(o.gesamtwertung);
                ['punkte', 'teilnahme', 'streich', 'anzahl', 'beschreibung', 'team', 'bild'].forEach(k => { if (o[k]) s[k] = o[k]; });
                if (!s.bild && (o.image || o.bildlink)) s.bild = o.image || o.bildlink;
                if (jaNein(o.werbung) !== null) s.werbung = jaNein(o.werbung);
                return;
            }
            if (zeigen) s.turniere.push({ link, wertung: jaNein(o.gesamtwertung), werbung: jaNein(o.werbung), team: o.team || '' });
        });
        return serien.filter(s => s.anzeigen).map(s => {
            const mitWertung = s.wertung === true || (s.wertung === null && s.turniere.some(t => t.wertung === true));
            const zaehlt = t => mitWertung && (s.wertung === true ? t.wertung !== false : t.wertung === true);
            s.mitWertung = mitWertung;
            s.mit = s.turniere.filter(zaehlt).map(t => t.link);
            s.ohne = s.turniere.filter(t => !zaehlt(t)).map(t => t.link);
            return s;
        });
    }

    /** Aus jeder Serie einen gewoehnlichen Block machen - der Rest laeuft wie gehabt. */
    function bloeckeAusSerien(serien) {
        return serien.map(s => {
            const b = document.createElement('div');
            b.className = 'online-turniere';
            b.dataset.serie = s.name;
            if (s.kurzname) b.dataset.id = s.kurzname;
            b.dataset.wertung = s.mitWertung ? 'ja' : 'nein';
            if (s.punkte) b.dataset.punkte = s.punkte;
            if (s.teilnahme) b.dataset.teilnahme = s.teilnahme;
            if (s.streich) b.dataset.streich = s.streich;
            if (s.anzahl) b.dataset.anzahl = s.anzahl;
            if (s.beschreibung) b.dataset.beschreibung = s.beschreibung;
            if (s.team) b.dataset.team = s.team;
            if (s.bild) b.dataset.bild = s.bild;
            // Team je Turnier (ueberschreibt das der Serie) - als Eigenschaft, nicht im Text.
            b._otTeams = new Map(s.turniere.filter(t => t.team).map(t => [(t.link.match(/\/([A-Za-z0-9]{8})(?![A-Za-z0-9])/) || [])[1], t.team]));
            b.textContent = s.mitWertung ? 'MIT GESAMTWERTUNG: ' + s.mit.join(' ') + ' OHNE GESAMTWERTUNG: ' + s.ohne.join(' ')
                : s.turniere.map(t => t.link).join(' ');
            return b;
        });
    }

    /* ═══════════════════════════════════════════════════════════════════
       DIREKTE LINKS UND MEHRERE SERIEN
       ═══════════════════════════════════════════════════════════════════ */

    /** HTML -> reiner Text; Zeilenumbrueche (<br>, Absaetze) bleiben erhalten. */
    function nurText(html) {
        const d = document.createElement('div');
        d.innerHTML = String(html).replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '$&\n');
        return d.textContent.split('\n').map(z => z.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
    }

    function slug(text) {
        return String(text || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
            .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'serie';
    }

    function bisStartText(start) {
        const s = Math.round((new Date(start) - Date.now()) / 1000);
        if (s <= 0) return 'beginnt jetzt';
        if (s < 3600) return 'startet in ' + Math.max(1, Math.round(s / 60)) + ' Min.';
        if (s < 86400) return 'startet in ' + Math.round(s / 3600) + ' Std.';
        const tage = Math.round(s / 86400);
        return 'startet in ' + tage + (tage === 1 ? ' Tag' : ' Tagen');
    }

    /** Die Adresszeile spiegelt, was offen ist: serie, bereich, turnier, reiter.
        Dazu partie und zug, solange das Brett offen ist.
        Wechsel von Serie/Bereich/Turnier gibt einen neuen Verlaufseintrag (Zurueck-Taste),
        ein Reiterwechsel ersetzt nur den aktuellen. "page" & Co. bleiben unberuehrt. */
    const Adresse = {
        still: false,
        SCHLUESSEL: ['serie', 'bereich', 'turnier', 'reiter', 'partie', 'zug'],
        lesen() {
            const p = new URLSearchParams(location.search), o = {};
            Adresse.SCHLUESSEL.forEach(k => { o[k] = p.get(k) || ''; });
            return o;
        },
        schreiben(zu, modus) {
            try {
                const jetzt = Adresse.lesen();
                zu = Object.assign({}, zu, Fenster.offenePartie());      // ein offenes Brett gehoert immer dazu
                if (Adresse.SCHLUESSEL.every(k => jetzt[k] === String(zu[k] || ''))) return;
                const wichtig = ['serie', 'bereich', 'turnier'].some(k => jetzt[k] !== (zu[k] || ''));
                const url = new URL(location.href);
                Adresse.SCHLUESSEL.forEach(k => { if (zu[k]) url.searchParams.set(k, zu[k]); else url.searchParams.delete(k); });
                const push = !Adresse.still && (modus === 'push' || (modus === 'auto' && wichtig));
                history[push ? 'pushState' : 'replaceState']({ ot: 1 }, '', url.pathname + url.search + url.hash);
            } catch (e) { /* Die Adresszeile ist eine Zugabe - nie ein Grund zum Abbrechen. */ }
        }
    };

    function linkKopieren(knopf) {
        const url = location.href, alt = knopf.innerHTML;
        const zeig = text => { knopf.innerHTML = text; clearTimeout(knopf._ot); knopf._ot = setTimeout(() => { knopf.innerHTML = alt; }, 1800); };
        const notfall = () => { try { window.prompt('Link zum Kopieren:', url); } catch (e) { /* kein Dialog */ } };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(() => zeig('✓ Kopiert'), notfall);
        else notfall();
    }

    /** Zuerst eine Karte pro Serie (auch bei nur einer), ein Klick oeffnet sie. */
    function Hub(bloecke) {
        const kopf = document.createElement('div');
        kopf.className = 'ot-hub';
        bloecke[0].parentNode.insertBefore(kopf, bloecke[0]);
        const hub = { aktivId: null, serien: [], melden };
        const ids = new Set();
        bloecke.forEach(b => {
            const basis = slug(b.dataset.id || b.dataset.serie);
            let id = basis, n = 2;
            while (ids.has(id)) id = basis + '-' + n++;
            ids.add(id);
            b.hidden = true;
            hub.serien.push(Serie(b, hub, id));
        });

        let wartet = null;
        function melden() {
            if (wartet) return;
            wartet = setTimeout(() => { wartet = null; if (!hub.aktivId) zeichneUebersicht(); }, 150);
        }

        function karte(s) {
            const d = s.zusammenfassung();
            const infos = [];
            if (d.live) infos.push('<span class="ot-gruen">● Läuft gerade: ' + esc(d.live.name) + '</span>');
            if (d.naechstes) infos.push('<span class="ot-gold">⏳ Nächstes: ' + esc(kurzDatum(d.naechstes.start)) + ' · ' + bisStartText(d.naechstes.start) + '</span>');
            if (d.fuehrend) infos.push('<span>🏆 Spitzenreiter: <b>' + titelTag(d.fuehrend.titel) + esc(d.fuehrend.name) + '</b> · ' + pkt(d.fuehrend.summe) + ' Pkt.</span>');
            const art = d.einzel ? 'Turnier' : d.wertung ? 'Serie mit Gesamtwertung' : 'Turnierserie';
            return '<button type="button" class="glass-card ot-serienkarte' + (d.live ? ' live' : '') + (s.bild() ? ' mit-bild' : '') + '" data-ot-hub="' + esc(s.id) + '">'
                + (s.bild() ? '<span class="ot-serienkarte-bild" style="' + bildStil(s.bild()) + '" aria-hidden="true"></span>' : '')
                + '<span class="ot-serienkarte-art">' + art + '</span>'
                + '<span class="ot-serienkarte-name">' + esc(s.name()) + '</span>'
                + (s.beschreibung() ? '<span class="ot-serienkarte-text">' + esc(nurText(s.beschreibung())) + '</span>' : '')
                + '<span class="ot-serienkarte-zahlen">' + (d.leer ? '<span>Noch keine Turniere eingetragen</span>'
                    : '<span><b>' + d.anzahl + '</b> ' + (d.anzahl === 1 ? 'Turnier' : 'Turniere') + '</span>'
                    + (d.spieler ? '<span><b>' + d.spieler + '</b> Spieler</span>' : '')) + '</span>'
                + (infos.length ? '<span class="ot-serienkarte-infos">' + infos.join('') + '</span>' : (d.geladen || d.leer ? '' : '<span class="ot-leise">Wird geladen …</span>'))
                + '<span class="ot-serienkarte-fuss"><span>' + (d.einzel ? 'Zum Turnier' : 'Zur Serie') + '</span><span aria-hidden="true">→</span></span></button>';
        }
        function zeichneUebersicht() {
            // Nur eine Serie: die Karte breit wie der Serienkopf, statt allein in einer schmalen Spalte.
            kopf.innerHTML = '<div class="ot-serien-karten' + (hub.serien.length === 1 ? ' eine' : '') + '">' + hub.serien.map(karte).join('') + '</div>';
        }
        function zeichneLeiste() {
            kopf.innerHTML = '<div class="ot-hub-leiste"><button type="button" class="ot-knopf" data-ot-hub="">← Alle Serien</button>'
                + (hub.serien.length < 2 ? '<div class="ot-hub-serien"></div>' : '<div class="ot-hub-serien">' + hub.serien.map(s => '<button type="button" class="ot-pille' + (s.id === hub.aktivId ? ' aktiv' : '')
                    + '" data-ot-hub="' + esc(s.id) + '">' + esc(s.name()) + '</button>').join('') + '</div>')
                + '<button type="button" class="ot-knopf ot-link-knopf" data-ot-link title="Direkten Link auf diese Ansicht kopieren">🔗 Link</button></div>';
        }
        function uebersicht(modus) {
            hub.aktivId = null;
            hub.serien.forEach(s => { s.block.hidden = true; });
            hub.serien.forEach(s => s.sichtbar());
            zeichneUebersicht();
            if (modus) Adresse.schreiben({}, modus);
        }
        function zeigen(s, modus) {
            hub.aktivId = s.id;
            hub.serien.forEach(x => { x.block.hidden = x !== s; });
            hub.serien.forEach(x => x.sichtbar());
            zeichneLeiste();
            s.binden();
            if (modus) { if (s.bereit) s.melde(modus); else Adresse.schreiben({ serie: s.id }, modus); }
        }
        hub.ausAdresse = function (p, modus, nachZurueck) {
            let s = p.serie ? hub.serien.find(x => x.id === p.serie) : null;
            // Alter Link (aus der Zeit mit nur einer Serie) oder umbenannte Serie: ueber das Turnier finden.
            if (!s && p.turnier) s = hub.serien.find(x => x.hatTurnier(p.turnier)) || null;
            // Link ohne Serie (z. B. ...&bereich=turniere): Uebersicht zeigen und die Adresse aufraeumen.
            if (!s) return uebersicht(modus || 'replace');
            zeigen(s, modus);
            if (nachZurueck) s.anwenden(p);
        };
        kopf.addEventListener('click', ev => {
            const lk = ev.target.closest('[data-ot-link]');
            if (lk) { linkKopieren(lk); return; }
            const h = ev.target.closest('[data-ot-hub]');
            if (!h) return;
            const s = hub.serien.find(x => x.id === h.dataset.otHub);
            if (s) zeigen(s, 'push'); else uebersicht('push');
            if (kopf.scrollIntoView) kopf.scrollIntoView({ block: 'start', behavior: 'smooth' });
        });
        hub.ausAdresse(Adresse.lesen(), null);
        return hub;
    }

    /* ═══════════════════════════════════════════════════════════════════
       STARTSEITE: die laufenden Turnierserien auf einen Blick
       <div class="ot-start" data-quelle="data/online-turniere.csv"></div>
       Eine Karte je Serie: was laeuft oder kommt, die drei Besten, der letzte Sieger.
       Gerechnet wird mit denselben Funktionen wie auf der Turnierseite.
       ═══════════════════════════════════════════════════════════════════ */
    const START_KARTEN = 3, START_TAGE = 120;   // hoechstens so viele Serien; so lange nach dem letzten Turnier noch "laufend"
    async function startseite(feld) {
        const rahmen = feld.closest('section') || feld, weg = () => { rahmen.hidden = true; };
        let serien;
        try { serien = bloeckeAusSerien(serienAusMatrix(csvObjekte(await csvTextLaden(feld.dataset.quelle || 'data/online-turniere.csv')))); } catch (e) { return weg(); }
        const alle = serien.map(b => {
            const links = linksLesen(b), cfg = blockEinstellungen(b);
            if (links.every(l => l.weitere)) { links.forEach(l => { l.weitere = false; }); cfg.wertung = false; }
            return { id: slug(b.dataset.id || b.dataset.serie), cfg, links, teams: b._otTeams, turniere: [] };
        }).filter(s => s.links.length);
        await Promise.all(alle.map(async s => {
            s.turniere = (await Promise.all(s.links.map(l => infoLaden(l).catch(() => null)))).filter(Boolean).sort((a, b) => new Date(a.start) - new Date(b.start));
            s.turniere.filter(t => !t.weitere).forEach((t, i) => { t.nr = i + 1; });
        }));
        const lage = s => {
            const f = s.turniere.filter(t => t.status === 'fertig');
            s.live = s.turniere.find(t => t.status === 'laeuft') || null;
            s.naechstes = s.turniere.find(t => t.status === 'geplant') || null;
            s.letztes = f[f.length - 1] || null;
            const g = f.filter(t => !t.weitere).length;
            s.offen = s.cfg.anzahl ? g < s.cfg.anzahl : !s.letztes || Date.now() - new Date(s.letztes.start) < START_TAGE * 864e5;
        };
        alle.forEach(lage);
        const da = alle.filter(s => s.turniere.length), zeit = t => new Date(t.start).getTime();
        // Laufendes zuerst, dann das naechste Turnier, dann das juengste Ergebnis.
        const rang = s => s.live ? [0, 0] : s.naechstes ? [1, zeit(s.naechstes)] : [2, -zeit(s.letztes)];
        da.sort((a, b) => rang(a)[0] - rang(b)[0] || rang(a)[1] - rang(b)[1]);
        const laufend = da.filter(s => s.live || s.naechstes || s.offen), zeig = (laufend.length ? laufend : da).slice(0, laufend.length ? START_KARTEN : 1);
        if (!zeig.length) return weg();

        const seite = (s, mehr) => 'index.html?page=online-turniere&serie=' + encodeURIComponent(s.id) + (mehr || '');
        const drei = (l, wert, max) => '<ol class="ot-sk-drei">' + l.map(e => '<li><i aria-hidden="true">' + medaille(e.rang) + '</i>' + namensKreis(e.name) + '<b>' + titelTag(e.titel) + esc(e.name) + '</b>' + wertBalken(wert(e), max, pkt(wert(e))) + '</li>').join('') + '</ol>';
        function karte(s) {
            const { cfg, live, naechstes: n, letztes: l } = s, gespielt = s.turniere.filter(t => t.status === 'fertig' && !t.weitere), bereit = t => t && t.spieler;
            let stand = '';
            if (live && bereit(live) && live.spieler.length) stand = '<h4>Zwischenstand</h4>' + drei(live.spieler.slice(0, 3), p => p.punkte, live.spieler[0].punkte);
            else if (cfg.wertung && gespielt.length && gespielt.every(bereit)) {
                const z = gesamtwertung(s.turniere, cfg, 'platz', cfg.streich).zeilen;
                if (z.length) stand = '<h4>Gesamtwertung <small>nach ' + gespielt.length + (cfg.anzahl ? ' von ' + cfg.anzahl + ' Turnieren' : gespielt.length === 1 ? ' Turnier' : ' Turnieren') + '</small></h4>' + drei(z.slice(0, 3), r => r.summe, z[0].summe);
            } else if (bereit(l) && l.spieler.length) stand = '<h4>Letztes Turnier <small>' + esc(kurzDatum(l.start)) + '</small></h4>' + drei(l.spieler.slice(0, 3), p => p.punkte, l.spieler[0].punkte);
            else if (l || live) stand = '<p class="ot-sk-warte">Rangliste wird geladen …</p>';
            const sieger = cfg.wertung && !live && bereit(l) && l.spieler[0];
            const team = teamUrl((s.teams && s.teams.get((n || {}).id)) || cfg.team || (n || {}).nurTeam);
            const status = live ? '<p class="ot-sk-lage live"><span class="ot-live-punkt" aria-hidden="true"></span><span><b>Läuft gerade</b> ' + esc(live.name) + '</span></p>'
                : n ? '<p class="ot-sk-lage"><span><b>Nächstes Turnier</b> ' + esc(datumText(n.start)) + '<em>' + bisStartText(n.start) + (n.spielerZahl ? ' · ' + n.spielerZahl + ' angemeldet' : '') + '</em></span></p>'
                    : '<p class="ot-sk-lage"><span><b>Nächstes Turnier</b> ' + (cfg.anzahl && gespielt.length >= cfg.anzahl ? 'Serie abgeschlossen' : 'Termin folgt') + '</span></p>';
            const knopf = (url, text, gold, neu) => '<a class="' + (gold ? 'zr-verweis-knopf' : 'ot-knopf') + '" href="' + esc(url) + '"' + (neu ? ' target="_blank" rel="noopener"' : '') + '>' + text + '</a>';
            return (cfg.bild ? '<div class="ot-sk-bild" style="' + bildStil(cfg.bild) + '" aria-hidden="true"></div>' : '')
                + '<div class="ot-sk-inhalt"><h3><a href="' + seite(s) + '">' + esc(cfg.serie) + '</a></h3>' + status + stand
                + (sieger ? '<p class="ot-sk-sieger">Zuletzt gewann <b>' + esc(sieger.name) + '</b> am ' + esc(kurzDatum(l.start)) + '.</p>' : '')
                + '<div class="ot-sk-knoepfe">' + (live ? knopf(seite(s, '&turnier=' + live.id), 'Live zuschauen', true) + knopf(live.url, 'Mitspielen ↗', false, true)
                    : n ? knopf(n.url, 'Auf Lichess anmelden ↗', true, true) + (team ? knopf(team, 'Team beitreten ↗', false, true) : '') : '')
                + knopf(seite(s), 'Zur Serie →', !live && !n) + (!live && !n && l ? knopf(seite(s, '&turnier=' + l.id), 'Rückblick', false) : '') + '</div></div>';
        }
        feld.innerHTML = '<div class="ot-sk-raster' + (zeig.length === 1 ? ' eine' : '') + '">' + zeig.map(s => '<article class="glass-card ot-sk' + (s.live ? ' live' : '') + '" data-serie="' + esc(s.id) + '"></article>').join('') + '</div>';
        const raster = feld.firstChild, male = s => { const e = raster.children[zeig.indexOf(s)]; if (e) { e.classList.toggle('live', !!s.live); const h = karte(s); if (e._h !== h) { e._h = h; e.innerHTML = h; } } };
        zeig.forEach(male);
        async function laden(s) {
            for (const t of s.turniere.filter(x => x.status !== 'geplant' && (!s.cfg.wertung || !x.weitere || x === s.live)).reverse()) {
                // Ohne Wertung genuegen das laufende und das letzte Turnier.
                if (!s.cfg.wertung && t !== s.live && t !== s.letztes) continue;
                try { if (!t.spieler) await ranglisteLaden(t); if (t.status === 'fertig' && !t.partien && t.spielerZahl <= PRUEFEN_BIS) await partienLaden(t); } catch (e) { /* dann ohne Stand */ }
            }
            male(s);
        }
        for (const s of zeig) await laden(s);
        // Eine einzelne Serie hat Platz daneben: Einladung zum Zeitraffer.
        if (zeig.length === 1 && feld.isConnected) {
            const s = zeig[0], m = serienModell(s.turniere.filter(t => !t.weitere), s.cfg, s.cfg.streich) || (s.letztes && turnierModell(s.letztes));
            if (m && m.personen.length > 1) {
                const v = RennVerweis(m);
                delete v.dataset.otRennenAuf;
                v.addEventListener('click', () => { location.href = seite(s, m.id === 'serie' ? '&bereich=statistik' : '&turnier=' + s.letztes.id + '&reiter=statistik'); });
                raster.appendChild(v);
            } else raster.classList.add('allein');
        }
        // Von selbst aktuell, solange die Seite sichtbar ist: Laufendes jede Minute, ein Start puenktlich.
        let uhr = null, holt = false;
        function planen() {
            clearTimeout(uhr);
            if (document.hidden || !feld.isConnected) return;
            const faellig = zeig.flatMap(s => s.live ? [60000] : s.naechstes ? [Math.max(15000, zeit(s.naechstes) - Date.now() + 5000)] : []);
            if (faellig.length) uhr = setTimeout(takt, Math.min(600000, ...faellig));
        }
        async function takt() {
            if (holt) return;
            holt = true;
            for (const s of zeig) {
                const t = s.live || (s.naechstes && zeit(s.naechstes) <= Date.now() ? s.naechstes : null);
                if (t) try { await turnierAuffrischen(t, false); lage(s); await laden(s); } catch (e) { /* beim naechsten Mal */ }
                male(s);
            }
            holt = false; planen();
        }
        document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (zeig.some(s => s.live)) takt(); else planen(); } });
        planen();
    }

    let hubInstanz = null;
    const einzelneSerien = [];
    function start() {
        // Platzhalter <div class="online-turniere" data-quelle="data/online-turniere.csv">:
        // erst das Blatt laden, daraus die Serien-Bloecke bauen, dann normal starten.
        const quellen = Array.from(document.querySelectorAll('.online-turniere[data-quelle]')).filter(q => !q.dataset.otGestartet);
        if (quellen.length) {
            quellen.forEach(q => { q.dataset.otGestartet = '1'; q.classList.add('ot-bereit'); q.innerHTML = '<p class="ot-leer">Turniere werden geladen …</p>'; });
            Promise.all(quellen.map(q => csvTextLaden(q.dataset.quelle).then(csvObjekte).then(serienAusMatrix).then(serien => {
                if (!serien.length) {
                    q.innerHTML = '<div class="glass-card ot-bald"><div class="ot-bald-symbol" aria-hidden="true">♞</div>'
                        + '<h3>Das erste Online-Turnier steht vor der Tür</h3><p>Sobald gespielt wird, findest du hier Ranglisten und alle Partien. Schau bald wieder vorbei!</p></div>';
                    return;
                }
                bloeckeAusSerien(serien).forEach(b => q.parentNode.insertBefore(b, q));
                q.remove();
            }).catch(e => {
                q.innerHTML = '<div class="glass-card ot-fehler">Die Liste der Online-Turniere konnte nicht geladen werden (' + esc(e.message) + ').</div>';
            }))).then(start);
            return;
        }
        const neu = Array.from(document.querySelectorAll('.online-turniere')).filter(b => !b.dataset.otGestartet);
        neu.forEach(b => { b.dataset.otGestartet = '1'; });
        // Immer zuerst die Serien-Uebersicht - auch wenn es (noch) nur eine Serie gibt.
        if (neu.length && !hubInstanz) hubInstanz = Hub(neu);
        else neu.forEach(b => einzelneSerien.push(Serie(b, null, slug(b.dataset.id || b.dataset.serie))));
        if (!start._zurueck) {
            start._zurueck = true;
            // Zurueck-/Vor-Taste: Ansicht aus der Adresse wiederherstellen, ohne neue Eintraege.
            window.addEventListener('popstate', () => {
                Adresse.still = true;
                try {
                    const p = Adresse.lesen();
                    if (!p.partie) Fenster.brettZu();
                    if (hubInstanz) hubInstanz.ausAdresse(p, null, true);
                    else einzelneSerien.forEach(s => s.anwenden(p));
                } finally { Adresse.still = false; }
            });
        }
    }

    // Fuer Tests und fuer Seiten, die den Block erst spaeter einsetzen.
    window.OnlineTurniere = { _hub: () => hubInstanz, start, gesamtwertung, linksLesen, Schach, kreuzMatrix, spielerStatistik, hoehepunkte, personenStatistik, rekorde, eroeffnungDeutsch, arenaPunkte, turnierModell, serienModell, wertungsVerlauf, chancen, slug, csvObjekte, serienAusMatrix, teamUrl, bildStil };

    document.querySelectorAll('.ot-start:not([data-ot-gestartet])').forEach(q => { 
        // Auf der Turnierseite steckt die Startseite unsichtbar mit im Dokument: dort nichts laden.
        const heim = q.closest('#home-content');
        if (heim && heim.style.display === 'none') return;
        q.dataset.otGestartet = '1'; startseite(q);
    });

    // pages.csv laedt dieses Skript erst, NACHDEM der Inhalt eingesetzt ist.
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
