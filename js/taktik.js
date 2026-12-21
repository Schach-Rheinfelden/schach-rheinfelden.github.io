/* ═══════════════════════════════════════════════════════════════════════
   Taktik-Training: Taktik-Leiter und Taktik-Sprint - Raetsel von Lichess
   ═══════════════════════════════════════════════════════════════════════
 * Seite: in der pages-Zelle nur ein Platzhalter
 *     <div class="taktik" data-modus="leiter"></div><script src="js/taktik.js?v=9"></script>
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
 * ZUEGE ANSEHEN: Mit ‹ › (oder den Pfeiltasten) unter dem Brett vor- und
 *   zurueckgehen - durch die ganze Partie bis zum Raetsel (Lichess liefert sie
 *   mit); ⏮ springt erst zur Raetselstellung, dann zum Partieanfang. Nach einem Fehler in der Leiter laesst
 *   sich so die ganze Loesung durchgehen.
 * TON: Zug, Schlagen, Schach, Matt (und richtig/falsch) - mit 🔊/🔇 in der
 *   Seitenleiste ein- und ausschalten; der Browser merkt sich die Wahl.
 *   Die Toene werden im Browser erzeugt (keine Tondateien).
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
 *     <div class="taktik-bestenliste"></div><script src="js/taktik.js?v=9"></script>
 *
 * Schachregeln: chess.js (js/chess.min.js, BSD-Lizenz) - wird erst geladen,
 * wenn die Seite das Spiel enthaelt.
 */
(function () {
    'use strict';

    const API = 'https://lichess.org/api/';
    const CHESS_JS = 'js/chess.min.js?v=1';
    const NAME_SPEICHER = 'taktik-name';
    /** Umwandlung automatisch zur Dame (einstellbar, gemerkt; voreingestellt: an). */
    const AUTODAME = 'taktik-autodame';
    const autoDame = () => lesen(AUTODAME) !== false;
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

    /* ── Ton (im Browser erzeugt, keine Dateien) ─────────────────────── */
    /* Drei Klangsaetze; KLANGSATZ waehlt den aktiven. Alle bewusst leise und weich:
         holz    - Figuren wie Holz auf Holz, Glockenton bei Schach, Marimba fuer Matt
         marimba - alles tonal, wie ein kleines Xylophon
         leise   - nur ganz kurze, gedaempfte Klicks; Schach/Matt kaum hoerbar */
    const KLANGSATZ = 'holz';
    const Ton = (function () {
        const SCHALTER = 'taktik-ton';
        let ctx = null;
        const an = () => lesen(SCHALTER) !== false;   // Vorgabe: an
        function kontext(egal) {
            if (!egal && !an()) return null;
            const A = window.AudioContext || window.webkitAudioContext;
            if (!A) return null;
            try { if (!ctx) ctx = new A(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return null; }
            return ctx;
        }
        /** Weicher Ton mit Huellkurve; gleiten = Endfrequenz (fuer "Holz"-Plopp). */
        function ton(c, t, hz, dauer, lautst, art, gleiten) {
            const o = c.createOscillator(), g = c.createGain();
            o.type = art || 'sine';
            o.frequency.setValueAtTime(hz, t);
            if (gleiten) o.frequency.exponentialRampToValueAtTime(gleiten, t + dauer * 0.8);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(lautst, t + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
            o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dauer + 0.03);
        }
        /** Kurzes, gedaempftes Rauschen (Anschlag). */
        function anschlag(c, t, lautst, freq, dauer) {
            const n = Math.max(1, Math.floor(c.sampleRate * dauer)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
            const q = c.createBufferSource(); q.buffer = b;
            const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
            const g = c.createGain(); g.gain.value = lautst;
            q.connect(f); f.connect(g); g.connect(c.destination); q.start(t);
        }
        /** Marimba-Ton: Grundton + leiser hoher Oberton, schnell verklingend. */
        function marimba(c, t, hz, lautst, dauer) { ton(c, t, hz, dauer || 0.5, lautst); ton(c, t, hz * 4, (dauer || 0.5) * 0.35, lautst * 0.18); }
        const SAETZE = {
            holz: {
                zug: (c, t) => { ton(c, t, 190, 0.11, 0.22, 'sine', 95); anschlag(c, t, 0.08, 1800, 0.012); },
                schlag: (c, t) => { ton(c, t, 160, 0.14, 0.26, 'sine', 80); anschlag(c, t, 0.12, 1500, 0.018); ton(c, t + 0.05, 230, 0.09, 0.12, 'sine', 120); },
                schach: (c, t) => { marimba(c, t, 1047, 0.06, 0.45); },
                matt: (c, t) => { [523, 659, 784, 1047].forEach((h, i) => marimba(c, t + i * 0.09, h, 0.07, 0.7)); },
                richtig: (c, t) => { marimba(c, t, 784, 0.05, 0.35); marimba(c, t + 0.08, 1175, 0.05, 0.45); },
                falsch: (c, t) => { ton(c, t, 233, 0.28, 0.09, 'sine', 175); }
            },
            marimba: {
                zug: (c, t) => marimba(c, t, 587, 0.07, 0.22),
                schlag: (c, t) => { marimba(c, t, 494, 0.08, 0.22); marimba(c, t + 0.05, 659, 0.06, 0.2); },
                schach: (c, t) => { marimba(c, t, 880, 0.07, 0.35); marimba(c, t + 0.07, 1319, 0.05, 0.35); },
                matt: (c, t) => { [523, 659, 784, 1047, 1319].forEach((h, i) => marimba(c, t + i * 0.08, h, 0.07, 0.8)); },
                richtig: (c, t) => { marimba(c, t, 1047, 0.05, 0.3); marimba(c, t + 0.07, 1568, 0.04, 0.4); },
                falsch: (c, t) => { marimba(c, t, 330, 0.07, 0.3); marimba(c, t + 0.1, 247, 0.07, 0.4); }
            },
            leise: {
                zug: (c, t) => anschlag(c, t, 0.18, 1200, 0.02),
                schlag: (c, t) => { anschlag(c, t, 0.22, 1000, 0.025); anschlag(c, t + 0.04, 0.12, 1400, 0.015); },
                schach: (c, t) => ton(c, t, 1319, 0.2, 0.025),
                matt: (c, t) => { ton(c, t, 1047, 0.35, 0.03); ton(c, t + 0.1, 1568, 0.45, 0.03); },
                richtig: (c, t) => ton(c, t, 1568, 0.18, 0.02),
                falsch: (c, t) => ton(c, t, 262, 0.2, 0.04, 'sine', 220)
            }
        };
        function spiele(art, satz, egal) {
            const c = kontext(egal);
            if (!c) return;
            try { (SAETZE[satz || KLANGSATZ] || SAETZE.holz)[art](c, c.currentTime + 0.01); } catch (e) { /* Ton ist Zugabe */ }
        }
        return {
            an, setzen: v => schreiben(SCHALTER, !!v),
            zug: () => spiele('zug'), schlag: () => spiele('schlag'), schach: () => spiele('schach'),
            matt: () => spiele('matt'), richtig: () => spiele('richtig'), falsch: () => spiele('falsch'),
            /** Fuer die Klangprobe: einen Klang aus einem bestimmten Satz, unabhaengig vom Schalter. */
            probe: (satz, art) => spiele(art, satz, true), saetze: () => Object.keys(SAETZE)
        };
    })();
    /** Passender Ton zu einem Zug (chess.js-Zug + Stellung danach). */
    function zugTon(m, ch) {
        if (!m) return;
        if (ch && ch.isCheckmate()) Ton.matt();
        else if (ch && ch.inCheck()) Ton.schach();
        else if (m.captured) Ton.schlag();
        else Ton.zug();
    }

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

    /* ── Rückblick: Mini-Bretter ───────────────────────────────────────── */
    /** Figuren einmal als <symbol>, die Mini-Bretter verweisen nur darauf (<use>) -
        30 Bretter mit je ~20 Figuren bleiben so leicht. */
    const FIG_SPRITE = '<svg class="tk-sprite" aria-hidden="true" focusable="false"><defs>'
        + Object.keys(FIG).map(k => '<symbol id="tkf-' + (k === k.toUpperCase() ? 'w' : 'b') + k.toLowerCase() + '" viewBox="0 0 45 45">' + FIG[k] + '</symbol>').join('')
        + '</defs></svg>';
    /** Kleines Brett aus einer FEN (ohne chess.js), aus Sicht der Seite am Zug. */
    function miniBrett(fen, marks) {
        const teile = String(fen || '').split(' '), felder = [];
        (teile[0] || '').split('/').forEach((reihe, r) => {
            let c = 0;
            for (const ch of reihe) {
                if (/\d/.test(ch)) for (let k = 0; k < Number(ch); k++) felder.push({ sq: 'abcdefgh'[c++] + (8 - r), p: '' });
                else felder.push({ sq: 'abcdefgh'[c++] + (8 - r), p: ch });
            }
        });
        const liste = teile[1] === 'b' ? felder.slice().reverse() : felder;
        return '<div class="tk-mini" aria-hidden="true">' + liste.map(f => {
            const hell = ('abcdefgh'.indexOf(f.sq[0]) + Number(f.sq[1])) % 2 === 0;
            const m = marks && marks[f.sq];
            return '<i class="' + (hell ? 'h' : 'd') + (m ? ' ' + m : '') + '">'
                + (f.p ? '<svg viewBox="0 0 45 45"><use href="#tkf-' + (f.p === f.p.toUpperCase() ? 'w' : 'b') + f.p.toLowerCase() + '"/></svg>' : '') + '</i>';
        }).join('') + '</div>';
    }
    /** Sprint-Combo: zwischen welchen Bonus-Stufen stehen wir? (5, 12, 20, 30, dann alle 10) */
    function comboStufe(c) {
        const stufen = [5, 12, 20, 30];
        let vor = 0, nach = null;
        for (const t of stufen) { if (t <= c) vor = t; else { nach = t; break; } }
        if (nach === null) { vor = Math.max(30, Math.floor(c / 10) * 10); nach = vor + 10; }
        return { vor, nach, bonus: bonusFuer(nach), anteil: (c - vor) / (nach - vor) };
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
        return { id: p.id, rating: p.rating || 0, fen: p.fen, letzterZug: p.lastMove || '', loesung: p.solution || [], link: 'https://lichess.org/training/' + p.id,
            // Partie bis zum Raetsel - daraus die Stellung VOR dem letzten Gegnerzug (zum Zurueckblaettern).
            partie: (d.game && d.game.pgn) || '', ply: Number.isInteger(p.initialPly) ? p.initialPly : null };
    }

    /* ── Schon gesehene Raetsel (beide Modi gemeinsam) ─────────────────
       Lichess gibt die Streak-Folge fuer eine Weile allen gleich heraus. Ohne
       Gedaechtnis bekam man darum in Leiter und Sprint - und in der naechsten
       Runde - dieselben Raetsel. Gemerkt werden nur Kennungen mit Datum (max.
       4000, 90 Tage), nur in diesem Browser. */
    const GESEHEN = 'taktik-gesehen', GESEHEN_MAX = 4000, GESEHEN_TAGE = 90;
    function gesehenLesen() {
        const g = lesen(GESEHEN);
        return g && typeof g === 'object' && !Array.isArray(g) ? g : {};
    }
    function gesehenMerken(id) {
        if (!id) return;
        const g = gesehenLesen(), jetzt = Date.now(), grenze = jetzt - GESEHEN_TAGE * 864e5;
        g[id] = jetzt;
        let eintraege = Object.entries(g).filter(([, t]) => t >= grenze);
        if (eintraege.length > GESEHEN_MAX) eintraege = eintraege.sort((a, b) => b[1] - a[1]).slice(0, GESEHEN_MAX);
        schreiben(GESEHEN, Object.fromEntries(eintraege));
    }

    /** Folge wie Lichess "Puzzle Streak": aufsteigend schwer, einzeln nachgeladen.
        schritt 2 = jede zweite Kennung (fuer den Sprint: schneller schwerer).
        Schon gesehene Raetsel werden uebersprungen (Reihenfolge und Steigerung bleiben). */
    function Quelle(schritt, vorratN) {
        let ids = [], pos = 0, hoechste = 0;
        const SPIELRAUM = 150;   // so viel darf ein Raetsel unter der bisher hoechsten Staerke liegen
        const vorrat = new Map();
        async function folge(erste) {
            const d = await json(API + 'streak');
            const alle = String(d.streak || '').split(/\s+/).filter(Boolean);
            if (!alle.length) throw new LichessFehler('Lichess hat keine Rätsel geliefert.', 0);
            // Die Folge ist nach Schwierigkeit geordnet: die Position IST die Staerke.
            // Darum zuerst nach Position auswaehlen, dann erst Gesehenes weglassen.
            const auswahl = alle.filter((_, i) => i % schritt === 0);
            // Nach einer ganzen Folge: nur der schwerste Teil der neuen Folge - nie wieder leichter.
            const bereich = erste ? auswahl : auswahl.slice(-Math.ceil(12 / schritt));
            const gesehen = gesehenLesen(), neu = bereich.filter(id => !gesehen[id]);
            // Alles in diesem Bereich schon gesehen (z. B. die wenigen ganz schweren):
            // dann lieber diese nochmal als leichtere. Beim Rundenstart genuegen ein paar neue.
            ids = erste ? (neu.length >= Math.min(10, bereich.length) ? neu : bereich) : (neu.length ? neu : bereich);
            pos = 0;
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
            stand() { return { ids: ids.slice(), pos, hoechste }; },   // naechstes Raetsel = ids[pos]
            fortsetzen(st) { ids = (st && st.ids) || []; pos = (st && st.pos) || 0; hoechste = (st && st.hoechste) || 0; vorrat.clear(); vorladen(); },
            async start() { vorrat.clear(); hoechste = 0; await folge(true); },
            async naechstes() {
                if (pos >= ids.length) await folge(false);
                let id = ids[pos], r = await holen(id);
                pos++;
                // Nie leichter: deutlich leichtere ueberspringen, solange noch etwas kommt.
                // Kommt nichts Passendes mehr, wird das Schwerste der Folge genommen.
                while (hoechste && r.rating < hoechste - SPIELRAUM && pos < ids.length) {
                    vorrat.delete(id);
                    id = ids[pos]; r = await holen(id); pos++;
                }
                hoechste = Math.max(hoechste, r.rating || 0);
                gesehenMerken(id);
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
            loesungSan: '', umwandlung: null, sperre: false, neuerRekord: false, token: null, lauf: 0, ansichten: [], ansicht: null,
            // Sprint
            laeuft: false, zeitEnde: 0, rest: 0, combo: 0, besteCombo: 0, fehler: 0, bonus: null,
            eintrag: null, listen: {},
            // Rueckblick nach der Runde
            rb: null, rbFilter: 'alle', rbSicherung: null
        };
        let comboAlt = { anteil: 0, zahl: 0 };
        const M = () => MODI[z.modus];

        wurzel.innerHTML = '<div class="tk-modi" role="tablist" aria-label="Spielart">'
            + Object.keys(MODI).map(k => '<button type="button" role="tab" class="tk-modus" data-tk-modus="' + k + '">' + MODI[k].titel + '</button>').join('') + '</div>'
            + '<div class="tk-spiel">'
            + '<div class="tk-brett-spalte"><div class="tk-brett-rahmen"><div class="tk-brett" data-tk="brett" aria-label="Schachbrett"></div>'
            + '<svg class="tk-pfeile" data-tk="pfeile" viewBox="0 0 8 8" aria-hidden="true"></svg>'
            + '<div class="tk-ueber" data-tk="ueber"></div></div><div class="tk-nav" data-tk="nav"></div></div>'
            + '<aside class="tk-seite glass-card" data-tk="seite"></aside></div>'
            + '<section class="tk-rueckblick" data-tk="rueckblick" aria-label="Rückblick deiner Runde" hidden></section>'
            + '<section class="tk-bestenliste glass-card" data-tk="liste" hidden></section>';
        const $ = k => wurzel.querySelector('[data-tk="' + k + '"]');
        const brett = $('brett');

        /* ── Brett ───────────────────────────────────────────────────── */
        function feldName(r, c) { return 'abcdefgh'[c] + (8 - r); }
        function blickIndex() { return z.ansicht === null || z.ansicht === undefined ? z.ansichten.length - 1 : z.ansicht; }
        function zeichneBrett() {
            // Beim Zurueckblaettern: gezeigte Stellung statt der aktuellen, ohne Auswahl.
            // Nach Rundenende IMMER aus der Liste zeichnen: Nach einem Fehler haengt die
            // restliche Loesung an der Liste, z.chess steht aber noch nach dem ersten
            // richtigen Zug. Beim letzten Zug zeigte das Brett sonst z.chess - die
            // Notation stimmte, die Figuren nicht.
            const zurueck = z.ansicht !== null && z.ansicht !== undefined;
            const blick = (zurueck || z.rb !== null || (z.phase !== 'spiel' && z.ansichten.length)) ? z.ansichten[blickIndex()] : null;
            const ch = blick ? new Chess(blick.fen) : z.chess, gedreht = z.seite === 'b', zielSet = new Set(blick ? [] : z.ziele);
            // Steht die Liste genau auf dem Brettstand, bleiben die Farben des Zugs (gruen/rot) erhalten.
            const wieBrett = blick && !zurueck && z.rb === null && z.chess && blick.fen === z.chess.fen();
            let markiert = blick && !wieBrett ? (blick.zug ? { [blick.zug.slice(0, 2)]: 'letzter', [blick.zug.slice(2, 4)]: 'letzter' } : {}) : z.markiert;
            // Rueckblick: in der Raetselstellung zusaetzlich den eigenen Fehlzug rot zeigen.
            const rbV = z.rb !== null ? z.verlauf[z.rb] : null;
            if (rbV && rbV.f && (rbV.fs || !rbV.s) && blickIndex() === (z.raetselIndex || 0) + (rbV.fs ? rbV.s || 0 : 0)) markiert = Object.assign({}, markiert, { [rbV.f.slice(0, 2)]: 'tk-falsch', [rbV.f.slice(2, 4)]: 'tk-falsch' });
            const schach = ch && ch.inCheck() ? ch.turn() : null;
            let html = '';
            for (let vi = 0; vi < 8; vi++) for (let vj = 0; vj < 8; vj++) {
                const r = gedreht ? 7 - vi : vi, c = gedreht ? 7 - vj : vj, sq = feldName(r, c);
                const p = ch ? ch.get(sq) : null;
                const kl = ['ot-feld', (r + c) % 2 === 0 ? 'hell' : 'dunkel'];
                if (markiert[sq]) kl.push(markiert[sq]);
                if (!blick && z.wahl === sq) kl.push('tk-wahl');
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
            brett.classList.toggle('tk-aktiv', z.phase === 'spiel' && !z.sperre && !zurueck && z.rb === null);
            brett.classList.toggle('tk-blick', zurueck || z.rb !== null);
            zeichnePfeile(ch ? ch.fen() : '');
            zeichneNav();
            merke();
        }
        /* ── Pfeile und Kreise mit der rechten Maustaste (wie auf Lichess) ──
           Rechts ziehen = Pfeil, rechts klicken = Kreis; gleicher Pfeil nochmal = weg.
           Farbe: gruen, mit Shift rot, mit Alt blau, mit Strg gelb.
           Ein Linksklick oder eine neue Stellung raeumt alles weg. */
        const PFEILFARBEN = { g: '#15781b', r: '#882020', b: '#003088', y: '#e68f00' };
        let pfeile = [], pfeilFen = '', rechts = null;
        function pfeilFarbe(ev) { return ev.shiftKey ? 'r' : ev.altKey ? 'b' : (ev.ctrlKey || ev.metaKey) ? 'y' : 'g'; }
        function feldMitte(sq) {
            let c = 'abcdefgh'.indexOf(sq[0]), r = 8 - Number(sq[1]);
            if (z.seite === 'b') { c = 7 - c; r = 7 - r; }
            return [c + 0.5, r + 0.5];
        }
        function pfeilSvg(p, vorschau) {
            const f = PFEILFARBEN[p.farbe] || PFEILFARBEN.g, op = vorschau ? 0.55 : 0.82;
            const [x1, y1] = feldMitte(p.von);
            if (!p.nach || p.nach === p.von) return '<circle cx="' + x1 + '" cy="' + y1 + '" r="0.455" fill="none" stroke="' + f + '" stroke-width="0.075" opacity="' + op + '"/>';
            const [x2, y2] = feldMitte(p.nach), dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
            const kopf = 0.42, breit = 0.3, sx = x1 + ux * 0.18, sy = y1 + uy * 0.18, ex = x2 - ux * kopf, ey = y2 - uy * kopf;
            const nx = -uy, ny = ux;
            return '<g opacity="' + op + '"><line x1="' + sx + '" y1="' + sy + '" x2="' + ex + '" y2="' + ey + '" stroke="' + f + '" stroke-width="0.16" stroke-linecap="round"/>'
                + '<polygon points="' + (x2 - ux * 0.06) + ',' + (y2 - uy * 0.06) + ' ' + (ex + nx * breit) + ',' + (ey + ny * breit) + ' ' + (ex - nx * breit) + ',' + (ey - ny * breit) + '" fill="' + f + '"/></g>';
        }
        function zeichnePfeile(fen) {
            const svg = $('pfeile');
            if (!svg) return;
            if (fen !== undefined && fen !== pfeilFen) { pfeile = []; pfeilFen = fen; }
            svg.innerHTML = pfeile.map(p => pfeilSvg(p)).join('') + (rechts && rechts.nach && rechts.nach !== rechts.von ? pfeilSvg(rechts, true) : '');
        }
        function pfeileLeeren() { if (pfeile.length || rechts) { pfeile = []; rechts = null; zeichnePfeile(); } }
        function feldUnter(ev) {
            const el = document.elementFromPoint(ev.clientX, ev.clientY), f = el && el.closest && el.closest('[data-sq]');
            return f && brett.contains(f) ? f.dataset.sq : null;
        }
        function zeichneNav() {
            const nav = $('nav');
            if (!z.r || !z.ansichten.length || z.phase === 'start' || z.phase === 'laden') { nav.innerHTML = ''; return; }
            const i = blickIndex(), n = z.ansichten.length, aktuell = z.ansicht === null || z.ansicht === undefined;
            const knopf = (was, zeichen, titel, aus) => '<button type="button" class="tk-nav-knopf" data-tk-nav="' + was + '" title="' + titel + '" aria-label="' + titel + '"' + (aus ? ' disabled' : '') + '>' + zeichen + '</button>';
            nav.innerHTML = knopf('anfang', '⏮', i > (z.raetselIndex || 0) ? 'Zur Rätselstellung' : 'Zum Anfang der Partie', i === 0) + knopf('-1', '‹', 'Zug zurück (←)', i === 0)
                + '<span class="tk-nav-text">' + navText(i, n, aktuell) + '</span>'
                + knopf('1', '›', 'Zug vor (→)', i >= n - 1) + knopf('ende', '⏭', z.phase === 'spiel' ? 'Zur aktuellen Stellung' : 'Zum Ende', i >= n - 1);
            nav.classList.toggle('blick', !aktuell && z.phase === 'spiel');
        }
        function navText(i, n, aktuell) {
            const s0 = z.raetselIndex || 0, a = z.ansichten[i], zuletzt = a && a.text && a.text !== 'Anfangsstellung' ? ' · ' + a.text : '';
            if (i < s0) return 'Partie · ' + (a.text || '') + (i === s0 - 1 ? ' (vor dem letzten Zug)' : '');
            if (aktuell) return (z.phase === 'ende' || z.rb !== null ? 'Endstellung' : 'Aktuelle Stellung') + zuletzt;
            if (i === s0) return 'Rätselstellung' + zuletzt;
            return 'Zug ' + (i - s0) + ' von ' + (n - 1 - s0) + zuletzt;
        }
        /** Vor/zurueck in den Zuegen des Raetsels. */
        function blaettern(was) {
            if (!z.ansichten.length) return;
            const n = z.ansichten.length, alt = blickIndex();
            const s0 = z.raetselIndex || 0;
            let neu = was === 'anfang' ? (alt > s0 ? s0 : 0) : was === 'ende' ? n - 1 : alt + Number(was);
            neu = Math.max(0, Math.min(n - 1, neu));
            if (neu === alt) return;
            z.ansicht = neu === n - 1 ? null : neu;
            zeichneBrett();
            // Einen Zug vor: Figur gleiten lassen, mit Ton.
            if (neu === alt + 1 && z.ansichten[neu].zug) {
                const zg = z.ansichten[neu].zug;
                gleiten(zg.slice(0, 2), zg.slice(2, 4));
                try { const c = new Chess(z.ansichten[alt].fen); zugTon(c.move({ from: zg.slice(0, 2), to: zg.slice(2, 4), promotion: zg[4] || undefined }), c); } catch (e) { /* egal */ }
            }
        }
        /** Stellungen des Raetsels: (vor dem letzten Gegnerzug,) Startstellung, dann "bis" Loesungszuege. */
        /** "12. Sf3" bzw. "12… Kf8" - Zugnummer aus der Stellung vor dem Zug. */
        function zugText(m) {
            if (!m) return '';
            const nr = String(m.before || '').split(' ')[5] || '';
            return (nr ? nr + (m.color === 'w' ? '. ' : '… ') : '') + sanDeutsch(m.san);
        }
        const uciVon = m => m.from + m.to + (m.promotion || '');
        /** Stellungen: die ganze Partie bis zum Raetsel (aus der PGN von Lichess),
            dann die Raetselstellung und "bis" Loesungszuege. */
        function ansichtenAufbauen(bis) {
            const a = ansichtenAus(z.r, bis);
            z.letzterZugTon = a.ton; z.raetselIndex = a.raetselIndex;
            z.ansichten = a.liste; z.ansicht = null;
        }
        /** Partie bis zum Raetsel (falls bekannt), Raetselstellung, dann "bis" Loesungszuege. */
        function ansichtenAus(r, bis) {
            let liste = [], ton = null;
            if (r.partie && r.ply !== null && r.letzterZug) {
                try {
                    const c = new Chess(), zuege = r.partie.split(/\s+/).filter(Boolean), partie = [{ fen: c.fen(), zug: '', text: 'Anfangsstellung' }];
                    for (let k = 0; k < r.ply; k++) { const m = c.move(zuege[k]); partie.push({ fen: c.fen(), zug: uciVon(m), text: zugText(m) }); }
                    const m = c.move({ from: r.letzterZug.slice(0, 2), to: r.letzterZug.slice(2, 4), promotion: r.letzterZug[4] || undefined });
                    if (c.fen().split(' ')[0] === r.fen.split(' ')[0]) { liste = partie.concat([{ fen: r.fen, zug: r.letzterZug, text: zugText(m) }]); ton = { m, c }; }
                } catch (e) { liste = []; /* ohne Partie: nur ab der Raetselstellung */ }
            }
            if (!liste.length) liste.push({ fen: r.fen, zug: r.letzterZug || '', text: '' });
            const raetselIndex = liste.length - 1;
            const c = new Chess(r.fen);
            for (let i = 0; i < bis && i < r.loesung.length; i++) {
                const u = r.loesung[i];
                try { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); liste.push({ fen: c.fen(), zug: u, text: zugText(m) }); } catch (e) { break; }
            }
            return { liste, raetselIndex, ton };
        }
        function ansichtDazu(uci, m) { z.ansichten.push({ fen: z.chess.fen(), zug: uci, text: zugText(m) }); z.ansicht = null; }
        /** Restliche Loesung anhaengen (nach einem Fehler zum Durchgehen). */
        function loesungAnhaengen(ab) {
            const c = new Chess(z.chess.fen());
            for (let i = ab; i < z.r.loesung.length; i++) {
                const u = z.r.loesung[i];
                try { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); z.ansichten.push({ fen: c.fen(), zug: u, text: zugText(m) }); } catch (e) { break; }
            }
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
            let html = '<div class="tk-kopf"><small>Rätsel von Lichess</small><h2>' + M().titel + '</h2>'
                + '<button type="button" class="tk-ton" data-tk-aktion="ton" aria-pressed="' + Ton.an() + '" title="' + (Ton.an() ? 'Ton ausschalten' : 'Ton einschalten') + '">' + (Ton.an() ? '🔊' : '🔇') + '</button></div>';
            if (sprint) {
                const rest = restMs();
                html += '<div class="tk-uhr' + (z.laeuft && rest < 30000 ? ' knapp' : '') + (z.laeuft ? '' : ' steht') + '" role="timer" aria-live="off"><span data-tk="uhr">' + uhr(rest) + '</span>'
                    + (z.bonus ? '<em class="tk-bonus ' + (z.bonus > 0 ? 'plus' : 'minus') + '">' + (z.bonus > 0 ? '+' : '−') + Math.abs(z.bonus) + ' s</em>' : '') + '</div>';
            }
            html += '<div class="tk-zahlen"><div><b>' + z.punkte + '</b><span>gelöst</span></div>'
                + (sprint ? '<div><b>' + z.besteCombo + '</b><span>Beste Combo</span></div>' : '<div><b>' + Math.max(best, z.phase === 'ende' ? z.punkte : 0) + '</b><span>Bestleistung</span></div>') + '</div>';
            if (sprint && (z.phase === 'spiel' || z.phase === 'laden')) html += comboHtml();
            if (z.rb !== null && z.verlauf[z.rb]) html += rbInfoHtml();
            if (sprint) html += '<p class="tk-klein">Bestleistung: <b>' + Math.max(best, z.phase === 'ende' ? z.punkte : 0) + '</b>' + (z.fehler ? ' · Fehler: ' + z.fehler : '') + '</p>';
            if ((z.phase === 'spiel' || z.phase === 'laden') && z.rb === null) {
                html += '<div class="tk-zug"><span class="tk-farbe ' + z.seite + '" aria-hidden="true"></span><span>'
                    + (z.phase === 'laden' ? 'Nächstes Rätsel …' : 'Du spielst <b>' + farbe + '</b> – finde den besten Zug.') + '</span></div>';
                if (sprint && !z.laeuft && z.phase === 'spiel') html += '<p class="tk-klein">Die Uhr startet mit deinem ersten Zug.</p>';
            }
            if (z.meldung) html += '<div class="tk-meldung ' + z.meldungArt + '" role="status">' + z.meldung + '</div>';
            if (!sprint && (z.phase === 'spiel' || z.phase === 'laden')) {
                html += '<button type="button" class="ot-knopf tk-joker" data-tk-aktion="joker"' + (z.joker && z.phase === 'spiel' && !z.sperre && z.rb === null ? '' : ' disabled') + '>'
                    + '⤼ Zug überspringen <small>(' + z.joker + '× übrig)</small></button>';
            }
            if (z.phase === 'ende') {
                html += '<div class="tk-knoepfe"><button type="button" class="btn btn-primary" data-tk-aktion="start">Nochmal</button>'
                    + (z.r && !sprint ? '<a class="ot-knopf" href="' + esc(z.r.link) + '" target="_blank" rel="noopener">Rätsel auf Lichess ↗</a>' : '') + '</div>';
            }
            if (z.verlauf.length) {
                // Kaestchen oeffnen den Rueckblick.
                html += '<div class="tk-verlauf" aria-label="Rätsel dieser Runde">' + z.verlauf.map((v, i) => rbErlaubt() && v.fen
                    ? '<button type="button" class="tk-chip ' + (v.ok ? 'ok' : 'falsch') + (z.rb === i ? ' aktiv' : '') + '" data-tk-rb="' + i + '" title="' + esc('Rätsel ' + (i + 1) + ' im Rückblick ansehen · Stärke ' + v.rating) + '">' + v.rating + '</button>'
                    : '<a class="tk-chip ' + (v.ok ? 'ok' : 'falsch') + '" href="' + esc('https://lichess.org/training/' + v.id)
                    + '" target="_blank" rel="noopener" title="' + esc('Rätsel ' + v.id + ' · Stärke ' + v.rating) + '">' + v.rating + '</a>').join('') + '</div>';
            }
            html += '<label class="tk-schalter"><input type="checkbox" data-tk-einstellung="autodame"' + (autoDame() ? ' checked' : '') + '>'
                + '<span class="tk-schalter-bahn" aria-hidden="true"><span class="tk-schalter-knopf">♛</span></span>'
                + '<span class="tk-schalter-text">Automatisch zur Dame umwandeln<small>' + (autoDame() ? 'Läufer, Springer oder Turm nur, wenn die Lösung es verlangt' : 'Bei jeder Umwandlung selbst wählen') + '</small></span></label>';
            html += '<p class="tk-fuss">Rätsel und Reihenfolge: <a href="https://lichess.org/' + (sprint ? 'storm' : 'streak') + '" target="_blank" rel="noopener">lichess.org</a> · kein Login nötig</p>';
            $('seite').innerHTML = html;
            comboAnimieren();
            merke();
        }
        /* ── Sprint: Combo-Balken ───────────────────────────────────────── */
        function comboHtml() {
            const st = comboStufe(z.combo), noch = st.nach - z.combo;
            const bruch = z.combo === 0 && comboAlt.zahl > 0, knall = z.bonus > 0;
            const marken = [5, 12, 20, 30].map(t => '<span class="' + (z.combo >= t ? 'erreicht' : '') + '">' + t + '</span>').join('') + '<span class="' + (z.combo >= 40 ? 'erreicht' : '') + '">40+</span>';
            return '<div class="tk-combo' + (bruch ? ' bruch' : '') + (knall ? ' knall' : '') + (z.combo >= 12 ? ' heiss' : '') + '" data-tk="combo">'
                + '<div class="tk-combo-kopf"><span class="tk-combo-zahl"><b>' + z.combo + '</b> in Folge</span>'
                + '<span class="tk-combo-ziel">noch <b>' + noch + '</b> bis <em>+' + st.bonus + ' s</em></span></div>'
                + '<div class="tk-combo-balken" role="progressbar" aria-label="Combo bis zum nächsten Zeitbonus" aria-valuemin="0" aria-valuemax="' + (st.nach - st.vor) + '" aria-valuenow="' + (z.combo - st.vor) + '"><i></i></div>'
                + '<div class="tk-combo-stufen">' + marken + '</div></div>';
        }
        function comboAnimieren() {
            const i = wurzel.querySelector('.tk-combo-balken i');
            if (!i) { comboAlt = { anteil: 0, zahl: z.combo }; return; }
            const st = comboStufe(z.combo), neu = st.anteil * 100;
            const geschafft = z.combo > 0 && z.combo === st.vor && z.combo !== comboAlt.zahl;
            i.style.width = comboAlt.anteil + '%';
            i.getBoundingClientRect();
            if (geschafft) {   // Stufe erreicht: Balken voll laufen lassen, dann frisch beginnen
                i.style.width = '100%';
                setTimeout(() => { const j = wurzel.querySelector('.tk-combo-balken i'); if (j) j.style.width = neu + '%'; }, 480);
            } else i.style.width = neu + '%';
            comboAlt = { anteil: neu, zahl: z.combo };
        }

        /* ── Rueckblick nach der Runde ──────────────────────────────────── */
        /** Schon waehrend der Runde - lieber gleich nachschauen, solange man sich erinnert.
            Im Sprint laeuft die Uhr dabei weiter (eigene Entscheidung). */
        function rbErlaubt() { return z.phase === 'ende' || z.phase === 'spiel' || z.phase === 'laden'; }
        let rbGezeigt = 0;   // schon gezeigte Karten fliegen nicht jedes Mal neu ein
        function rbListe() {
            const alle = z.verlauf.map((v, i) => ({ v, i })).filter(x => x.v.fen);
            const fehler = alle.filter(x => !x.v.ok);
            return { alle, fehler, zeigen: z.rbFilter === 'falsch' && fehler.length ? fehler : alle };
        }
        function sanAus(fen, u, leerWennUnmoeglich) {
            if (!u || !Chess) return u || '';
            try { const m = new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); return sanDeutsch(m.san); }
            catch (e) { return leerWennUnmoeglich ? '' : u; }   // aeltere Eintraege ohne Fehlerstellung
        }
        function rbInfoHtml() {
            const v = z.verlauf[z.rb], { zeigen } = rbListe();
            const pos = zeigen.findIndex(x => x.i === z.rb);
            const vor = pos > 0 ? zeigen[pos - 1].i : null, nach = pos >= 0 && pos < zeigen.length - 1 ? zeigen[pos + 1].i : null;
            return '<div class="tk-rb-info ' + (v.ok ? 'ok' : 'falsch') + '">'
                + '<div class="tk-rb-info-kopf"><span class="tk-rb-info-zeichen">' + (v.ok ? '✓' : '✗') + '</span><span>Rätsel <b>' + (z.rb + 1) + '</b> von ' + z.verlauf.length + '</span><em>Stärke ' + v.rating + '</em></div>'
                + (v.ok ? '<p>Gelöst – schau dir die Lösung nochmal in Ruhe an.</p>'
                    : (() => { const vf = v.fs || v.fen, st = v.s || 0, dein = v.f ? sanAus(vf, v.f, true) : '';
                        return '<p>' + (dein ? 'Dein Zug: <b class="tk-rot">' + esc(dein) + '</b> · ' : '') + 'richtig: <b class="tk-gruen">' + esc(sanAus(vf, v.l[st])) + '</b>'
                            + (st ? ' <span class="tk-klein">(im ' + (st + 2) / 2 + '. Zug)</span>' : '') + '</p>'; })())
                + (v.l.length > 1 ? '<p class="tk-klein">Mit › gehst du die ganze Lösung durch.</p>' : '')
                + '<div class="tk-rb-info-knoepfe">'
                + '<button type="button" class="ot-knopf" data-tk-rb="' + (vor === null ? '' : vor) + '"' + (vor === null ? ' disabled' : '') + '>‹ Vorheriges</button>'
                + '<button type="button" class="ot-knopf" data-tk-rb="' + (nach === null ? '' : nach) + '"' + (nach === null ? ' disabled' : '') + '>Nächstes ›</button></div>'
                + '<a class="tk-rb-lichess" href="' + esc('https://lichess.org/training/' + v.id) + '" target="_blank" rel="noopener"><span>♞</span> Auf Lichess öffnen ↗</a>'
                + (z.phase === 'ende' ? '<button type="button" class="tk-ueber-zu" data-tk-aktion="rb-zurueck">Zurück zur Endstellung</button>'
                    : '<button type="button" class="btn btn-primary tk-rb-weiter" data-tk-aktion="rb-zurueck">Zurück zum aktuellen Rätsel</button>') + '</div>';
        }
        function zeichneRueckblick() {
            const el = $('rueckblick');
            if (!rbErlaubt()) { el.hidden = true; el.innerHTML = ''; rbGezeigt = 0; return; }
            const { alle, fehler, zeigen } = rbListe();
            if (!alle.length) { el.hidden = true; el.innerHTML = ''; rbGezeigt = 0; return; }
            const laeuft = z.phase !== 'ende';
            if (!fehler.length) z.rbFilter = 'alle';
            const staerke = Math.max.apply(null, alle.map(x => x.v.rating || 0));
            el.hidden = false;
            el.innerHTML = FIG_SPRITE
                + '<div class="tk-rb-kopf"><div class="tk-rb-titel"><small>Rückblick' + (laeuft ? ' · läuft mit' : '') + '</small><h3>' + (laeuft ? 'Bisher in dieser Runde' : 'Deine Runde im Überblick') + '</h3></div>'
                + '<div class="tk-rb-statistik"><span class="ok"><b>' + (alle.length - fehler.length) + '</b>gelöst</span><span class="falsch"><b>' + fehler.length + '</b>' + (fehler.length === 1 ? 'Fehler' : 'Fehler') + '</span>'
                + '<span class="stark"><b>' + staerke + '</b>höchste Stärke</span></div></div>'
                + (fehler.length ? '<div class="tk-rb-filter" role="tablist" aria-label="Rätsel filtern">'
                    + '<button type="button" role="tab" data-tk-rb-filter="alle" class="' + (z.rbFilter === 'alle' ? 'aktiv' : '') + '" aria-selected="' + (z.rbFilter === 'alle') + '">Alle <small>' + alle.length + '</small></button>'
                    + '<button type="button" role="tab" data-tk-rb-filter="falsch" class="' + (z.rbFilter === 'falsch' ? 'aktiv' : '') + '" aria-selected="' + (z.rbFilter === 'falsch') + '">Nur Fehler <small>' + fehler.length + '</small></button></div>' : '')
                + '<p class="tk-rb-tipp">' + (laeuft ? 'Tippe auf ein Rätsel, um es nochmal anzusehen. Dein aktuelles Rätsel wartet so lange' + (z.modus === 'sprint' ? ' – die Uhr läuft aber weiter.' : '.')
                    : 'Tippe auf ein Rätsel: Es erscheint oben auf dem Brett, mit ‹ › gehst du die Lösung durch.') + '</p>'
                + '<div class="tk-rb-gitter">' + zeigen.map((x, k) => rbKarte(x.v, x.i, k)).join('') + '</div>';
            rbGezeigt = Math.max(rbGezeigt, zeigen.length);
        }
        function rbKarte(v, i, k) {
            const marks = {}, st = v.s || 0, vorher = st ? v.l[st - 1] : v.lz;
            if (vorher) { marks[vorher.slice(0, 2)] = 'l'; marks[vorher.slice(2, 4)] = 'l'; }
            if (v.f && (st === 0 || v.fs)) { marks[v.f.slice(0, 2)] = 'f'; marks[v.f.slice(2, 4)] = 'f'; }
            return '<div class="tk-rb-karte ' + (v.ok ? 'ok' : 'falsch') + (z.rb === i ? ' aktiv' : '') + (k < rbGezeigt ? ' still' : '') + '" style="--i:' + Math.min(Math.max(0, k - rbGezeigt), 24) + '">'
                + '<button type="button" class="tk-rb-oeffnen" data-tk-rb="' + i + '" aria-label="' + esc('Rätsel ' + (i + 1) + ' ansehen, Stärke ' + v.rating + ', ' + (v.ok ? 'gelöst' : 'falsch')) + '">'
                + miniBrett(v.fs || v.fen, marks)
                + '<span class="tk-rb-nr">' + (i + 1) + '</span><span class="tk-rb-zeichen" aria-hidden="true">' + (v.ok ? '✓' : '✗') + '</span></button>'
                + '<div class="tk-rb-fuss"><span class="tk-rb-staerke"><small>Stärke</small>' + v.rating + '</span>'
                + '<a href="' + esc('https://lichess.org/training/' + v.id) + '" target="_blank" rel="noopener" title="Auf Lichess öffnen">Lichess ↗</a></div></div>';
        }
        function rueckblickZeigen(i) {
            const v = z.verlauf[i];
            if (!v || !v.fen || !Chess || !rbErlaubt()) return;
            // Waehrend der Runde nur, wenn gerade nichts passiert (kein Gegnerzug unterwegs, kein Laden).
            if (z.phase !== 'ende' && (z.phase !== 'spiel' || z.sperre)) return;
            if (!z.rbSicherung) z.rbSicherung = { ansichten: z.ansichten, ansicht: z.ansicht, raetselIndex: z.raetselIndex, seite: z.seite };
            const a = ansichtenAus({ fen: v.fen, letzterZug: v.lz, loesung: v.l, partie: v.p || '', ply: v.p ? v.ply : null }, v.l.length);
            const liste = a.liste;
            z.ansichten = liste; z.raetselIndex = a.raetselIndex;
            const fehlerAn = Math.min(a.raetselIndex + (v.fs ? v.s || 0 : 0), liste.length - 1);
            z.ansicht = fehlerAn === liste.length - 1 ? null : fehlerAn;
            z.seite = v.fen.split(' ')[1] === 'b' ? 'b' : 'w';
            z.rb = i;
            $('ueber').className = 'tk-ueber';
            zeichneBrett(); zeichneSeite(); zeichneRueckblick();
            const b = brett.getBoundingClientRect();
            if (b.top < 60 || b.bottom > window.innerHeight) {
                const ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                try { brett.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'center' }); } catch (e) { /* alt */ }
            }
        }
        function rueckblickZurueck() {
            if (!z.rbSicherung) return;
            Object.assign(z, z.rbSicherung, { rb: null, rbSicherung: null });
            zeichneBrett(); zeichneSeite(); zeichneRueckblick();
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
                    + '<div class="tk-ende-links"><button type="button" class="tk-ueber-zu" data-tk-aktion="stellung">' + (sprint ? 'Letztes Rätsel ansehen' : 'Stellung ansehen') + '</button>'
                    + (z.verlauf.some(v => v.fen) ? '<button type="button" class="tk-ueber-zu tk-zum-rueckblick" data-tk-aktion="rueckblick">Alle Rätsel im Rückblick ↓</button>' : '') + '</div></div>';
            } else { u.className = 'tk-ueber'; u.innerHTML = ''; }
        }
        function zeichneModi() {
            wurzel.querySelectorAll('[data-tk-modus]').forEach(b => {
                const an = b.dataset.tkModus === z.modus;
                b.classList.toggle('aktiv', an);
                b.setAttribute('aria-selected', String(an));
            });
        }
        function zeichne() { zeichneModi(); zeichneBrett(); zeichneSeite(); zeichneUeber(); zeichneRueckblick(); }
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
            laeuft: false, zeitEnde: 0, rest: 0, pausiert: false, combo: 0, besteCombo: 0, fehler: 0, bonus: null, eintrag: null, ansichten: [], ansicht: null,
            rb: null, rbFilter: 'alle', rbSicherung: null });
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
                    ansichtenAufbauen(bis);
                    if (st.phase === 'ende' && z.loesungSan) { loesungAnhaengen(bis); z.ansicht = bis < z.r.loesung.length ? z.ansichten.length - 1 - (z.r.loesung.length - bis) : null; }
                    else if (st.phase === 'ende' && z.modus === 'sprint') sprintLoesungAnhaengen();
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
            ansichtenAufbauen(0);
            z.phase = 'spiel'; z.sperre = false;
            if (z.modus === 'leiter') z.meldung = '';
            zeichne();
            if (r.letzterZug) gleiten(r.letzterZug.slice(0, 2), r.letzterZug.slice(2, 4));
            if (z.letzterZugTon) zugTon(z.letzterZugTon.m, z.letzterZugTon.c); else if (r.letzterZug) Ton.zug();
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
            if (z.phase !== 'spiel' || z.sperre || z.rb !== null) return;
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
            zugTon(zug, z.chess);
            if (!richtig) { Ton.falsch(); return z.modus === 'sprint' ? sprintFehler(gespielt) : falsch(gespielt, erwartet); }
            ansichtDazu(gespielt, zug);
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
            const az = ziehe(antwort);
            if (az) {
                ansichtDazu(antwort, az);
                zugTon(az, z.chess);
                z.schritt++;
                markiereZug(antwort, 'letzter');
                z.sperre = false;
                zeichneBrett();
                gleiten(antwort.slice(0, 2), antwort.slice(2, 4));
                if (z.modus === 'leiter') melde('', '');
            }
            if (z.schritt >= z.r.loesung.length) geloest();
        }

        /** Eintrag fuer Verlauf und Rueckblick: genug, um das Raetsel spaeter nochmal zu zeigen. */
        function verlaufEintrag(ok, gespielt) {
            const r = z.r, e = { id: r.id, rating: r.rating, ok, fen: r.fen, lz: r.letzterZug || '', l: r.loesung || [], f: ok ? '' : (gespielt || '') };
            // Partie bis zum Raetsel - damit man auch im Rueckblick sieht, wie es dazu kam.
            if (r.partie && r.ply !== null) { e.p = r.partie.split(/\s+/).slice(0, r.ply).join(' '); e.ply = r.ply; }
            // Fehler mitten im Raetsel: Stellung und Schritt genau VOR dem Fehlzug merken
            // (die letzte Ansicht ist immer die letzte richtige Stellung).
            if (!ok && z.schritt > 0 && z.ansichten.length) { e.s = z.schritt; e.fs = z.ansichten[z.ansichten.length - 1].fen; }
            return e;
        }
        async function geloest() {
            z.punkte++;
            z.geloest.push(z.r.id);
            z.verlauf.push(verlaufEintrag(true));
            z.sperre = true;
            const lauf = z.lauf;
            if (z.modus === 'sprint') {
                z.combo++; z.besteCombo = Math.max(z.besteCombo, z.combo);
                const b = bonusFuer(z.combo);
                if (b) { z.zeitEnde += b * 1000; zeigeBonus(b); }
                zeichneSeite();
                await warte(120);
            } else {
                setTimeout(() => Ton.richtig(), z.chess && z.chess.isCheckmate() ? 450 : 120);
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
            z.verlauf.push(verlaufEintrag(false, gespielt));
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
            z.verlauf.push(verlaufEintrag(false, gespielt));
            melde('✗ Leider falsch.', 'schlecht');
            const lauf = z.lauf;
            await warte(700);
            if (lauf !== z.lauf) return;
            z.chess.undo();
            const zug = ziehe(erwartet);
            z.loesungSan = zug ? sanDeutsch(zug.san) : '';
            markiereZug(erwartet, 'tk-richtig');
            // Loesung zum Durchgehen: richtiger Zug, dann der Rest der Loesung (mit › weiter).
            ansichtDazu(erwartet, zug);
            const hier = z.ansichten.length - 1;
            loesungAnhaengen(z.schritt + 1);
            z.ansicht = hier === z.ansichten.length - 1 ? null : hier;
            ende();
            z.meldung = 'Richtig wäre <b>' + esc(z.loesungSan) + '</b> gewesen.';
            z.meldungArt = 'schlecht';
            zeichneSeite();
            gleiten(erwartet.slice(0, 2), erwartet.slice(2, 4));
        }

        function ende() {
            if (z.phase === 'ende') return;
            // Zeit um, waehrend ein altes Raetsel im Rueckblick offen ist: erst zurueck zur Runde.
            if (z.rb !== null) rueckblickZurueck();
            uhrStopp();
            if (z.laeuft) { z.laeuft = false; z.rest = 0; }
            z.phase = 'ende'; z.sperre = true; z.wahl = null; z.ziele = [];
            const best = lesen(M().best) || { punkte: 0 };
            z.neuerRekord = z.punkte > (best.punkte || 0);
            if (z.neuerRekord) schreiben(M().best, { punkte: z.punkte, datum: new Date().toISOString().slice(0, 10), staerke: z.hoechste });
            if (z.modus === 'sprint') { z.meldung = ''; sprintLoesungAnhaengen(); }
            z.eintrag = null;
            zeichne();
            // Bestenliste nur, wenn eingerichtet und ueberhaupt etwas geloest wurde.
            if (z.punkte > 0) bestenlisteAdresse().then(url => { if (url && z.phase === 'ende' && !z.eintrag) { z.eintrag = { laeuft: false }; zeichneUeber(); fokusName(); } });
        }
        /** Sprint: Die Zeit endet mitten im Raetsel. Fuer "Letztes Rätsel ansehen" die
            restliche Loesung anhaengen - das Brett bleibt auf der Stellung beim Abpfiff,
            mit › geht man die Loesung durch. */
        function sprintLoesungAnhaengen() {
            if (!z.r || !z.chess || z.schritt >= z.r.loesung.length || !z.ansichten.length) return;
            // Endet die Zeit gerade nach einem Fehlzug, steht dieser noch auf z.chess -
            // massgebend ist die letzte richtige Stellung der Liste.
            const letzte = z.ansichten[z.ansichten.length - 1];
            if (z.chess.fen() !== letzte.fen) { z.chess = new Chess(letzte.fen); z.markiert = {}; }
            const hier = z.ansichten.length - 1;
            loesungAnhaengen(z.schritt);
            z.ansicht = z.ansichten.length - 1 > hier ? hier : null;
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
            if (zuege.some(m => m.promotion)) {
                // Auto-Dame (Schalter in der Seitenleiste): gleich zur Dame - spart im Sprint
                // Sekunden. Nur wenn die Loesung hier ausdruecklich eine andere Figur verlangt,
                // wird trotzdem gefragt.
                const soll = z.r && z.r.loesung[z.schritt];
                const andere = soll && soll.slice(0, 4) === von + nach && soll[4] && soll[4] !== 'q';
                if (autoDame() && !andere) { spielerZug(von + nach + 'q'); return true; }
                frageUmwandlung(von, nach); return true;
            }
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
        // Kein Browser-Menue auf dem ganzen Brett (Rahmen, Pfeile, Felder) - rechts gehoert den Pfeilen.
        brett.parentNode.addEventListener('contextmenu', ev => ev.preventDefault());
        brett.addEventListener('pointerdown', ev => {
            if (ev.button === 2) {
                const f = ev.target.closest('[data-sq]');
                if (!f) return;
                ev.preventDefault();
                rechts = { von: f.dataset.sq, nach: f.dataset.sq, farbe: pfeilFarbe(ev), id: ev.pointerId };
                try { brett.setPointerCapture(ev.pointerId); } catch (e) { /* alt */ }
                return;
            }
            if (ev.button === 0) pfeileLeeren();
            if (z.rb !== null) return;   // Rueckblick: nur ansehen, nicht ziehen
            // Beim Zurueckblaettern: ein Klick aufs Brett fuehrt zur aktuellen Stellung zurueck.
            if (z.ansicht !== null && z.ansicht !== undefined && z.phase === 'spiel') { z.ansicht = null; zeichneBrett(); return; }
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
            if (rechts && ev.pointerId === rechts.id) {
                const sq = feldUnter(ev);
                if (sq && sq !== rechts.nach) { rechts.nach = sq; zeichnePfeile(); }
                return;
            }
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
        brett.addEventListener('pointerup', ev => {
            if (rechts && ev.pointerId === rechts.id) {
                const p = { von: rechts.von, nach: feldUnter(ev) || rechts.nach, farbe: rechts.farbe };
                rechts = null;
                // gleicher Pfeil/Kreis nochmal: weg; gleiche Strecke in anderer Farbe: umfaerben
                const i = pfeile.findIndex(q => q.von === p.von && q.nach === p.nach);
                if (i >= 0 && pfeile[i].farbe === p.farbe) pfeile.splice(i, 1);
                else if (i >= 0) pfeile[i] = p;
                else pfeile.push(p);
                zeichnePfeile();
                return;
            }
            zugEnde(ev);
        });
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
                else if (was === 'stellung') { if (z.rb !== null) rueckblickZurueck(); $('ueber').className = 'tk-ueber'; }
                else if (was === 'rueckblick') {
                    $('ueber').className = 'tk-ueber';
                    const el = $('rueckblick'), ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                    if (el && !el.hidden) try { el.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'start' }); } catch (e) { /* alt */ }
                }
                else if (was === 'rb-zurueck') rueckblickZurueck();
                else if (was === 'ton') { Ton.setzen(!Ton.an()); zeichneSeite(); if (Ton.an()) Ton.zug(); }
                return;
            }
            const nv = ev.target.closest('[data-tk-nav]');
            if (nv) { blaettern(nv.dataset.tkNav); return; }
            const rb = ev.target.closest('[data-tk-rb]');
            if (rb && rb.dataset.tkRb !== '' && !rb.disabled) { rueckblickZeigen(Number(rb.dataset.tkRb)); return; }
            const rf = ev.target.closest('[data-tk-rb-filter]');
            if (rf) { z.rbFilter = rf.dataset.tkRbFilter; zeichneRueckblick(); zeichneSeite(); return; }
            const u = ev.target.closest('[data-tk-umwandlung]');
            if (u && z.umwandlung) {
                const { von, nach } = z.umwandlung; z.umwandlung = null;
                zeichneUeber();
                spielerZug(von + nach + u.dataset.tkUmwandlung);
            }
        });
        wurzel.addEventListener('change', ev => {
            const e = ev.target.closest('[data-tk-einstellung="autodame"]');
            if (e) { schreiben(AUTODAME, !!e.checked); zeichneSeite(); }
        });
        wurzel.addEventListener('submit', ev => {
            const f = ev.target.closest('[data-tk="eintrag"]');
            if (!f) return;
            ev.preventDefault();
            eintragen(f);
        });

        document.addEventListener('keydown', ev => {
            if (!wurzel.isConnected || !z.r || ev.altKey || ev.ctrlKey || ev.metaKey) return;
            if (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
            const was = { ArrowLeft: '-1', ArrowRight: '1', Home: 'anfang', End: 'ende' }[ev.key];
            if (was) { ev.preventDefault(); blaettern(was); }
        });

        const gemerkt = standLesen(z.modus);
        zeichne();
        if (gemerkt) wiederherstellen(gemerkt);
        listeLaden();
        return { z, start, spielerZug, joker, ende, modusWechsel, eintragen, blaettern, rueckblickZeigen, rueckblickZurueck, zielZug };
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
    window.Taktik = { los, sanDeutsch, bonusFuer, Ton, comboStufe, miniBrett };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los);
    else los();
})();
