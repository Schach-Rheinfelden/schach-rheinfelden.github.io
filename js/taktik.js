/* ═══════════════════════════════════════════════════════════════════════
   Taktik-Training: Taktik-Leiter und Taktik-Sprint - Raetsel von Lichess
   ═══════════════════════════════════════════════════════════════════════
 * Seite: in der pages-Zelle nur ein Platzhalter
 *     <div class="taktik" data-modus="leiter"></div><script src="js/taktik.js?v=18"></script>
 * (data-modus = Modus beim Oeffnen: "tag", "leiter", "sprint" oder "uebung"; oben kann man wechseln)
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
 * RAETSEL DES TAGES (?modus=tag)
 *   - Das Tagesraetsel von Lichess, fuer alle dasselbe. Drei Versuche. Geloeste
 *     Tage in Folge ergeben die Tagesserie; das Ergebnis laesst sich teilen.
 *   - Kleine Karte auf der Startseite: <div class="taktik-tag"></div>.
 * UEBEN (?modus=uebung)
 *   - Fehler-Training: Was irgendwo danebenging, kommt nach 1, 3 und 7 Tagen
 *     wieder, bis es dreimal sass.
 *   - Motive: Lichess nennt zu jedem Raetsel die Motive. Daraus entsteht je Motiv
 *     die Trefferquote der letzten 30 Raetsel; ein Klick uebt gezielt.
 * HERAUSFORDERUNG: Am Ende von Leiter und Sprint gibt es einen Link mit den
 *   Kennungen der Runde (?modus=…&duell=…&von=…&ziel=…) - der andere bekommt genau
 *   dieselben Raetsel. Solche Runden zaehlen nicht fuer Bestenliste und Rekord.
 * Tagesserie, Fehler und Motive stehen nur in diesem Browser.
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
        tag: { titel: 'Rätsel des Tages', kurz: 'Tagesrätsel', lichess: 'training/daily' },
        leiter: { titel: 'Taktik-Leiter', kurz: 'Leiter', liste: true, lichess: 'streak', schritt: 1, vorrat: 2, best: 'taktik-leiter-best',
            regel: 'Löse Rätsel, die immer schwerer werden. <b>Ein Fehler beendet die Runde.</b> Einmal darfst du einen Zug überspringen.' },
        sprint: { titel: 'Taktik-Sprint', kurz: 'Sprint', liste: true, lichess: 'storm', schritt: 2, vorrat: 4, best: 'taktik-sprint-best', dauer: 180000, strafe: 10000,
            regel: '<b>3 Minuten</b> – löse so viele Rätsel wie möglich. Die Uhr startet mit deinem ersten Zug. Ein Fehler kostet 10 Sekunden, viele richtige in Folge bringen Bonuszeit.' },
        uebung: { titel: 'Üben', kurz: 'Üben', lichess: 'training/themes' }
    };
    /** Reiter der Spielarten; die Bestenliste kennt nur Leiter und Sprint. */
    const reiterHtml = nurListe => Object.keys(MODI).filter(k => !nurListe || MODI[k].liste)
        .map(k => '<button type="button" role="tab" class="tk-modus" data-tk-modus="' + k + '" data-kurz="' + MODI[k].kurz + '">' + MODI[k].titel + '</button>').join('');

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
            themen: Array.isArray(p.themes) ? p.themes : [],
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

    /* ── Tage ────────────────────────────────────────────────────────── */
    const tagText = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const heute = () => tagText(new Date());
    /** "2026-12-30" + 3 -> "2027-01-02" (mittags gerechnet, damit die Sommerzeit nicht stoert) */
    function tagDazu(tag, n) { const d = new Date(tag + 'T12:00:00'); d.setDate(d.getDate() + n); return tagText(d); }
    const TEILEN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5"/></svg>';

    /** Teilen-Blatt am Handy, sonst Zwischenablage mit Rueckmeldung auf dem Knopf.
        Der Link steht IM Text: Bekommt eine App Text und Link getrennt, uebernehmen viele nur den Link. */
    async function teilen(text, url, knopf) {
        const s = knopf.querySelector('span') || knopf, alt = s.textContent, alles = text + '\n' + url;
        if (navigator.share && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
            try { await navigator.share({ text: alles }); return; } catch (e) { if (e && e.name === 'AbortError') return; /* sonst kopieren */ }
        }
        try { await navigator.clipboard.writeText(alles); } catch (e) { window.prompt('Zum Kopieren:', alles); return; }
        s.textContent = 'Kopiert ✓';
        setTimeout(() => { s.textContent = alt; }, 1800);
    }
    /** Adresse der Spielseite mit Angaben - auch von der Startseite aus richtig. */
    function spielLink(angaben) {
        const u = new URL(SEITE_SPIEL, document.baseURI);
        Object.entries(angaben).forEach(([k, v]) => u.searchParams.set(k, v));
        return u.href;
    }

    /* ── Raetsel des Tages: Ergebnisse je Raetsel { t: Tag, ok, f: Fehler, tipp } ── */
    const TAG = 'taktik-tag', TAG_VERSUCHE = 3;
    const tagLesen = () => { const e = lesen(TAG); return e && typeof e === 'object' && !Array.isArray(e) ? e : {}; };
    function tagMerken(id, teil) {
        const e = tagLesen();
        e[id] = Object.assign({ t: heute(), ok: null, f: 0 }, e[id], teil);
        schreiben(TAG, Object.fromEntries(Object.entries(e).sort((a, b) => a[1].t < b[1].t ? -1 : 1).slice(-400)));
    }
    /** Heutiges Ergebnis (geloest oder verspielt), sonst null. */
    const tagHeute = () => Object.values(tagLesen()).find(x => x.t === heute() && x.ok !== null) || null;
    /** Geloeste Tage in Folge; heute darf noch offen sein. */
    function tagSerie(eintraege, tag) {
        const geloest = new Set(Object.values(eintraege).filter(x => x.ok).map(x => x.t));
        let d = geloest.has(tag) ? tag : tagDazu(tag, -1), n = 0;
        while (geloest.has(d)) { n++; d = tagDazu(d, -1); }
        return n;
    }
    const tageText = n => n + (n === 1 ? ' Tag' : ' Tage') + ' in Folge';
    /** Die letzten sieben Tage als kleine Kreise. */
    function wocheHtml() {
        const e = Object.values(tagLesen()), h = heute();
        return '<div class="tk-woche">' + [6, 5, 4, 3, 2, 1, 0].map(n => {
            const t = tagDazu(h, -n), x = e.filter(y => y.t === t), art = x.some(y => y.ok) ? 'ok' : x.some(y => y.ok === false) ? 'falsch' : '';
            return '<span class="' + art + (n ? '' : ' heute') + '" title="' + t.slice(8) + '.' + t.slice(5, 7) + '.' + (art ? (art === 'ok' ? ' gelöst' : ' nicht gelöst') : '') + '"><i>' + (art === 'ok' ? '✓' : art ? '✗' : '') + '</i>'
                + ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(t + 'T12:00:00').getDay()] + '</span>';
        }).join('') + '</div>';
    }

    /* ── Fehler-Training: { Kennung: { s: Stufe, t: faellig ab, r: Staerke } } ── */
    const FEHLER = 'taktik-fehler', FEHLER_MAX = 150, ABSTAND = [1, 3, 7];
    const fehlerLesen = () => { const f = lesen(FEHLER); return f && typeof f === 'object' && !Array.isArray(f) ? f : {}; };
    const fehlerFaellig = () => { const h = heute(); return Object.entries(fehlerLesen()).filter(([, x]) => x.t <= h).sort((a, b) => a[1].t < b[1].t ? -1 : a[1].t > b[1].t ? 1 : (a[1].r || 0) - (b[1].r || 0)).map(([id]) => id); };
    /** Falsch: morgen wieder. Beim Ueben richtig: nach 3, dann nach 7 Tagen, dann sitzt es. */
    function fehlerBuchen(r, ok, beimUeben) {
        const f = fehlerLesen(), x = f[r.id], h = heute();
        if (!ok) f[r.id] = { s: 0, t: tagDazu(h, ABSTAND[0]), r: r.rating || 0 };
        else if (x && beimUeben && x.t <= h) { x.s++; if (x.s >= ABSTAND.length) delete f[r.id]; else x.t = tagDazu(h, ABSTAND[x.s]); }
        else return;
        schreiben(FEHLER, Object.fromEntries(Object.entries(f).slice(-FEHLER_MAX)));
    }

    /* ── Motive ──────────────────────────────────────────────────────── */
    const MOTIVE = {
        fork: ['Gabel', 'Eine Figur greift zwei Ziele zugleich an.'],
        pin: ['Fesselung', 'Eine Figur darf nicht weg, weil dahinter etwas Wertvolleres steht.'],
        skewer: ['Spiess', 'Die wertvollere Figur steht vorne: Weicht sie, fällt die dahinter.'],
        discoveredAttack: ['Abzugsangriff', 'Eine Figur zieht weg und gibt die Linie für eine andere frei.'],
        doubleCheck: ['Doppelschach', 'Zwei Figuren geben zugleich Schach – nur der König kann ziehen.'],
        hangingPiece: ['Ungedeckte Figur', 'Etwas steht ohne Schutz und lässt sich einfach nehmen.'],
        trappedPiece: ['Gefangene Figur', 'Eine Figur hat kein Feld mehr, auf das sie fliehen kann.'],
        capturingDefender: ['Verteidiger schlagen', 'Erst den Beschützer nehmen, dann das Ziel.'],
        deflection: ['Ablenkung', 'Eine Figur wird von ihrer Aufgabe weggezwungen.'],
        attraction: ['Hinlenkung', 'Eine Figur wird auf ein ungünstiges Feld gelockt.'],
        interference: ['Verstellung', 'Eine Figur stellt sich zwischen zwei gegnerische.'],
        clearance: ['Räumung', 'Ein Feld oder eine Linie wird für die eigene Figur frei gemacht.'],
        intermezzo: ['Zwischenzug', 'Vor dem erwarteten Zug kommt erst noch eine Drohung.'],
        sacrifice: ['Opfer', 'Material geben, um mehr zurückzubekommen.'],
        xRayAttack: ['Röntgenangriff', 'Eine Figur wirkt durch eine gegnerische hindurch.'],
        quietMove: ['Stiller Zug', 'Kein Schach, kein Schlagen – und doch entscheidend.'],
        defensiveMove: ['Verteidigungszug', 'Der einzige Zug, der die Stellung rettet.'],
        zugzwang: ['Zugzwang', 'Jeder Zug verschlechtert die eigene Stellung.'],
        advancedPawn: ['Weit vorgerückter Bauer', 'Ein Bauer kurz vor der Umwandlung.'],
        promotion: ['Umwandlung', 'Der Bauer wird zur Dame – oder zu etwas Besserem.'],
        exposedKing: ['Offener König', 'Der König steht fast ohne Schutz da.'],
        backRankMate: ['Grundreihenmatt', 'Matt auf der letzten Reihe hinter den eigenen Bauern.'],
        smotheredMate: ['Ersticktes Matt', 'Der Springer setzt matt, die eigenen Figuren versperren den Weg.'],
        mateIn1: ['Matt in 1', 'Ein Zug genügt.'], mateIn2: ['Matt in 2', 'Matt in zwei Zügen.'], mateIn3: ['Matt in 3', 'Matt in drei Zügen.']
    };
    const motivNamen = th => (th || []).filter(k => MOTIVE[k]).map(k => MOTIVE[k][0]);
    const MOTIV_SPEICHER = 'taktik-motive', MOTIV_LETZTE = 30, MOTIV_AB = 4;
    /** Je Motiv die letzten 30 Ergebnisse als Folge aus 1 und 0. */
    function motiveBuchen(themen, ok) {
        const m = lesen(MOTIV_SPEICHER) || {};
        (themen || []).filter(k => MOTIVE[k]).forEach(k => { m[k] = (String(m[k] || '') + (ok ? '1' : '0')).slice(-MOTIV_LETZTE); });
        schreiben(MOTIV_SPEICHER, m);
    }
    /** Auswertung: zuerst die schwaechsten mit genug Raetseln, dann die uebrigen, zuletzt ungeuebte. */
    function motiveStand() {
        const m = lesen(MOTIV_SPEICHER) || {};
        const alle = Object.keys(MOTIVE).map(k => { const s = String(m[k] || '').replace(/[^01]/g, ''), n = s.length, ok = s.split('1').length - 1; return { k, name: MOTIVE[k][0], n, ok, quote: n ? ok / n : 0 }; });
        const genug = alle.filter(x => x.n >= MOTIV_AB).sort((a, b) => a.quote - b.quote || b.n - a.n);
        return { genug, wenig: alle.filter(x => x.n > 0 && x.n < MOTIV_AB).sort((a, b) => b.n - a.n), keine: alle.filter(x => !x.n) };
    }
    const AUSWAHL = 'taktik-auswahl', auswahl = () => (Array.isArray(lesen(AUSWAHL)) ? lesen(AUSWAHL) : []).filter(k => MOTIVE[k]);
    /* Stufen mit der Staerke, die Lichess ohne Login dafuer vorsieht. Bei haeufigen Motiven haelt
       Lichess den Bereich ein, bei seltenen (Zugzwang, Doppelschach …) kommt alles gemischt -
       darum prueft MotivQuelle die Staerke selbst. */
    const SCHWER = 'taktik-schwer', SCHWER_STUFEN = { easier: ['Leicht', 1000, 1300], normal: ['Mittel', 1300, 1600], harder: ['Schwer', 1600, 1900], hardest: ['Sehr schwer', 1900, 2200] };
    const stufeText = k => SCHWER_STUFEN[k][0] + ' · ' + SCHWER_STUFEN[k][1] + '–' + SCHWER_STUFEN[k][2];
    /** "mix" = zufaellige Aufgaben aus allen Motiven, ohne Hinweis. */
    const ZUFALL = 'mix';
    const schwer = () => SCHWER_STUFEN[lesen(SCHWER)] ? lesen(SCHWER) : 'normal';

    /** Feste Liste von Raetseln (Fehler-Training, Herausforderung). Danach uebernimmt
        "danach" (eine gewoehnliche Quelle), sonst kommt null. */
    function ListeQuelle(liste, vorratN, danach) {
        let ids = liste.slice(), pos = 0;
        const vorrat = new Map();
        const holen = id => {
            if (!vorrat.has(id)) { const v = json(API + 'puzzle/' + id).then(raetsel); v.catch(() => vorrat.delete(id)); vorrat.set(id, v); }
            return vorrat.get(id);
        };
        const vorladen = () => ids.slice(pos, pos + vorratN).forEach(id => { holen(id).catch(() => {}); });
        return {
            stand() { return { ids: ids.slice(), pos, danach: pos >= ids.length && danach ? danach.stand() : null }; },
            fortsetzen(st) { if (!st) return; ids = st.ids || ids; pos = st.pos || 0; if (st.danach && danach) danach.fortsetzen(st.danach); vorladen(); },
            async start() { vorladen(); },
            async naechstes() {
                if (pos >= ids.length) return danach ? danach.naechstes() : null;
                const id = ids[pos], r = await holen(id);
                pos++; vorrat.delete(id); gesehenMerken(id); vorladen();
                return r;
            }
        };
    }
    /**
     * Raetsel zu einem oder mehreren Motiven (oder ZUFALL), jedes gleich oft, zufaellige Reihenfolge.
     * Lichess gibt gleich mehrere Vorschlaege samt Staerke heraus; gespielt wird, was zur Stufe
     * passt und noch nicht dran war - sonst das, was der Stufe am naechsten kommt. Die Stellung
     * dazu wird einzeln geholt. Faellt der Sammelabruf aus, geht es einzeln weiter.
     */
    function MotivQuelle(motive, stufe) {
        // Fast alles gewaehlt? Dann ist das "zufaellig" - und spart viele Abrufe.
        const wahl = motive.length >= 20 ? [ZUFALL] : motive, NB = wahl.length <= 4 ? 30 : wahl.length <= 10 ? 15 : 8;
        let topf = [], vor = null, n = 0;
        const korb = new Map(), dran = new Set();
        const naechstesMotiv = () => { if (!topf.length) topf = wahl.map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]); return topf.pop(); };
        const abstand = r => { const [, von, bis] = SCHWER_STUFEN[stufe]; return r < von ? von - r : r > bis ? r - bis : 0; };
        async function fuellen(motiv) {
            const fuer = stufe, d = await json(API + 'puzzle/batch/' + encodeURIComponent(motiv) + '?nb=' + NB + '&difficulty=' + stufe + '&n=' + (++n)), gesehen = gesehenLesen();
            if (fuer !== stufe) return;   // inzwischen umgeschaltet
            const alle = (d.puzzles || []).map(x => x.puzzle).filter(q => q && q.id && !dran.has(q.id)), neu = alle.filter(q => !gesehen[q.id]);
            korb.set(motiv, (neu.length ? neu : alle).map(q => ({ id: q.id, a: abstand(q.rating || 0), z: Math.random() })).sort((a, b) => a.a - b.a || a.z - b.z));
        }
        async function neu() {
            const motiv = naechstesMotiv();
            // Nachfuellen, wenn nichts Passendes mehr da ist - hoechstens einmal je Raetsel.
            if (!(korb.get(motiv) || []).some(q => !q.a)) try { const rest = korb.get(motiv) || []; await fuellen(motiv); if (!(korb.get(motiv) || []).length) korb.set(motiv, rest); } catch (e) { if (e.status === 429 && !(korb.get(motiv) || []).length) throw e; }
            const q = (korb.get(motiv) || []).shift();
            if (q) { dran.add(q.id); return raetsel(await json(API + 'puzzle/' + q.id)); }
            const r = raetsel(await json(API + 'puzzle/next?angle=' + encodeURIComponent(motiv) + '&difficulty=' + stufe + '&n=' + (++n)));
            dran.add(r.id); return r;
        }
        return {
            stand() { return null; }, fortsetzen() {}, async start() {},
            /** Neue Stufe gilt ab dem naechsten Raetsel. */
            stufe(k) { stufe = k; korb.clear(); vor = null; },
            async naechstes() { const v = vor || neu(); vor = null; const r = await v, s = stufe; gesehenMerken(r.id); const w = neu(); vor = w; w.catch(() => { if (vor === w) vor = null; }); if (s !== stufe) vor = null; return r; }
        };
    }

    /* ── Herausforderung im Link: &duell=<Kennungen>&von=<Name>&ziel=<Punkte> ── */
    const DUELL_MAX = 80, nameSauber = n => String(n || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);
    function einladungLesen() {
        const p = new URLSearchParams(location.search), roh = p.get('duell') || '', ziel = parseInt(p.get('ziel'), 10);
        if (!/^([A-Za-z0-9]{5}){2,}$/.test(roh) || !(ziel >= 1 && ziel <= 400)) return null;
        return { ids: [...new Set(roh.match(/.{5}/g))].slice(0, DUELL_MAX), ziel, von: nameSauber(p.get('von')) || 'Jemand' };
    }

    /* ── Karte auf der Startseite ────────────────────────────────────── */
    async function TagKarte(el) {
        let r;
        try { r = raetsel(await json(API + 'puzzle/daily')); } catch (e) { return; }   // dann eben ohne
        if (!r.fen) return;
        const e = tagLesen(), fertig = e[r.id] && e[r.id].ok !== null, serie = tagSerie(e, heute()), weiss = r.fen.split(' ')[1] === 'w', marks = {};
        if (r.letzterZug) { marks[r.letzterZug.slice(0, 2)] = 'l'; marks[r.letzterZug.slice(2, 4)] = 'l'; }
        el.innerHTML = FIG_SPRITE + '<section class="section glass-section"><div class="container"><h2 class="section-title">Rätsel des <span class="accent">Tages</span></h2><a class="tk-tagkarte glass-card" href="' + esc(spielLink({ modus: fertig ? 'leiter' : 'tag' })) + '">'
            + '<span class="tk-tagkarte-brett">' + miniBrett(r.fen, marks) + '</span><span class="tk-tagkarte-text">'
            + '<b>' + (fertig ? (e[r.id].ok ? 'Heute gelöst ✓' : 'Morgen klappt’s wieder') : (weiss ? 'Weiss' : 'Schwarz') + ' am Zug') + '</b>'
            + '<span>' + (fertig ? 'Morgen wartet ein neues Rätsel. Bis dahin: Wie weit kommst du in der Taktik-Leiter?' : 'Findest du den besten Zug? Heute lösen alle dasselbe Rätsel – du hast drei Versuche.') + '</span>'
            + (serie ? '<em>🔥 ' + tageText(serie) + (fertig ? '' : ' – bleib dran!') + '</em>' : '')
            + '<i class="btn btn-primary">' + (fertig ? 'Weiter trainieren' : 'Jetzt lösen') + '</i></span></a></div></section>';
        // Sobald chess.js da ist, wird aus dem Link ein Brett zum Spielen. Ohne bleibt der Link.
        if (!r.loesung.length) return;
        try { await chessLaden(); } catch (f) { return; }
        const alt = el.querySelector('.tk-tagkarte');
        if (!alt) return;
        const neu = document.createElement('div');
        neu.className = 'tk-tagkarte spielbar glass-card'; neu.dataset.modus = 'tag';
        alt.replaceWith(neu);
        el._taktik = Spiel(neu, r);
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
    /** "vorgabe" (Tagesraetsel, schon geladen): kleine Fassung fuer die Startseite - nur Brett und
        kurzer Text, gleiche Regeln und gleiches Gedaechtnis wie auf der Spielseite. */
    function Spiel(wurzel, vorgabe) {
        const klein = !!vorgabe;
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
            rb: null, rbFilter: 'alle', rbSicherung: null,
            duell: null, training: null, tipp: false, uebersprungen: false,
            einladung: null   // Herausforderung aus dem Link, noch nicht angenommen
        };
        let comboAlt = { anteil: 0, zahl: 0 };
        const M = () => MODI[z.modus];

        const brettHtml = '<div class="tk-brett-rahmen"><div class="tk-brett" data-tk="brett" aria-label="Schachbrett"></div>'
            + '<svg class="tk-pfeile" data-tk="pfeile" viewBox="0 0 8 8" aria-hidden="true"></svg>'
            + '<div class="tk-ueber" data-tk="ueber"></div></div><div class="tk-nav" data-tk="nav"></div>';
        wurzel.innerHTML = klein ? '<div class="tk-tagkarte-brett">' + brettHtml + '</div><div class="tk-tagkarte-text" data-tk="seite"></div>'
            : '<div class="tk-modi" role="tablist" aria-label="Spielart">'
            + reiterHtml(false) + '</div>'
            + '<div class="tk-spiel">'
            + '<div class="tk-brett-spalte">' + brettHtml + '</div>'
            + '<aside class="tk-seite glass-card" data-tk="seite"></aside></div>'
            + '<section class="tk-profil glass-card" data-tk="profil" aria-label="Deine Motive" hidden></section>'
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
            if (!z.r || !z.ansichten.length || z.phase === 'start' || z.phase === 'laden' || (klein && z.phase !== 'ende')) { nav.innerHTML = ''; return; }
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
            if (aktuell) return (z.phase === 'ende' || z.phase === 'pause' || z.rb !== null ? 'Endstellung' : 'Aktuelle Stellung') + zuletzt;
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
            if (klein) { $('seite').innerHTML = seiteKlein(); return; }
            const best = bestleistung(), sprint = z.modus === 'sprint';
            const farbe = z.seite === 'w' ? 'Weiss' : 'Schwarz';
            let html = '<div class="tk-kopf"><small>Rätsel von Lichess</small><h2>' + seitenTitel() + '</h2>'
                + '<button type="button" class="tk-ton" data-tk-aktion="ton" aria-pressed="' + Ton.an() + '" title="' + (Ton.an() ? 'Ton ausschalten' : 'Ton einschalten') + '">' + (Ton.an() ? '🔊' : '🔇') + '</button></div>';
            if (!M().liste) html += seiteEigen();
            else {
            if (z.duell) html += duellHtml();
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
            }
            if (z.verlauf.length && z.modus !== 'tag') {
                // Kaestchen oeffnen den Rueckblick.
                html += '<div class="tk-verlauf" aria-label="Rätsel dieser Runde">' + z.verlauf.map((v, i) => rbErlaubt() && v.fen
                    ? '<button type="button" class="tk-chip ' + (v.ok ? 'ok' : 'falsch') + (z.rb === i ? ' aktiv' : '') + '" data-tk-rb="' + i + '" title="' + esc('Rätsel ' + (i + 1) + ' im Rückblick ansehen · Stärke ' + v.rating) + '">' + v.rating + '</button>'
                    : '<a class="tk-chip ' + (v.ok ? 'ok' : 'falsch') + '" href="' + esc('https://lichess.org/training/' + v.id)
                    + '" target="_blank" rel="noopener" title="' + esc('Rätsel ' + v.id + ' · Stärke ' + v.rating) + '">' + v.rating + '</a>').join('') + '</div>';
            }
            html += '<label class="tk-schalter"><input type="checkbox" data-tk-einstellung="autodame"' + (autoDame() ? ' checked' : '') + '>'
                + '<span class="tk-schalter-bahn" aria-hidden="true"><span class="tk-schalter-knopf">♛</span></span>'
                + '<span class="tk-schalter-text">Automatisch zur Dame umwandeln<small>' + (autoDame() ? 'Läufer, Springer oder Turm nur, wenn die Lösung es verlangt' : 'Bei jeder Umwandlung selbst wählen') + '</small></span></label>';
            html += '<p class="tk-fuss">' + (M().liste ? 'Rätsel und Reihenfolge' : 'Rätsel') + ': <a href="https://lichess.org/' + M().lichess + '" target="_blank" rel="noopener">lichess.org</a> · kein Login nötig</p>';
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
        function rbErlaubt() { return z.modus !== 'tag' && ['ende', 'pause', 'spiel', 'laden'].includes(z.phase); }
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
                + (motivNamen(v.th).length ? '<p class="tk-klein">Motiv: <b>' + esc(motivNamen(v.th).join(', ')) + '</b></p>' : '')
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
            if (z.phase !== 'ende' && z.phase !== 'pause' && (z.phase !== 'spiel' || z.sperre)) return;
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
            if (klein) { u.className = 'tk-ueber'; u.innerHTML = ''; return; }   // alles steht im Text daneben
            if (z.einladung && z.phase === 'start') {
                u.className = 'tk-ueber an';
                u.innerHTML = einladungHtml();
            } else if (!M().liste && (z.phase === 'start' || z.phase === 'ende')) {
                u.className = 'tk-ueber an tk-ende';
                u.innerHTML = z.modus === 'tag' ? tagKarteHtml() : uebungKarteHtml();
            } else if (z.phase === 'start') {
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
                    + (z.duell ? duellErgebnis() : z.neuerRekord ? '<p class="tk-rekord">Neue Bestleistung!</p>' : '<p>Bestleistung: ' + bestleistung() + '</p>')
                    + (sprint ? '<p class="tk-statistik">Fehler: ' + z.fehler + ' · beste Combo: ' + z.besteCombo + (z.hoechste ? ' · bis Stärke ' + z.hoechste : '') + '</p>' : '')
                    + (!sprint && z.loesungSan ? '<p>Richtig wäre <b>' + esc(z.loesungSan) + '</b> gewesen.</p>' : '')
                    + eintragFormular()
                    + '<div class="tk-ende-knoepfe"><button type="button" class="btn btn-primary" data-tk-aktion="start">Nochmal</button>'
                    + (z.punkte > 0 ? '<button type="button" class="ot-knopf" data-tk-aktion="fordern">' + TEILEN + '<span>' + (z.duell ? 'Zurückfordern' : 'Freunde herausfordern') + '</span></button>' : '') + '</div>'
                    + '<div class="tk-ende-links"><button type="button" class="tk-ueber-zu" data-tk-aktion="stellung">' + (sprint ? 'Letztes Rätsel ansehen' : 'Stellung ansehen') + '</button>'
                    + (z.verlauf.some(v => v.fen) ? '<button type="button" class="tk-ueber-zu tk-zum-rueckblick" data-tk-aktion="rueckblick">Alle Rätsel im Rückblick ↓</button>' : '')
                    + (z.verlauf.some(v => !v.ok) ? '<button type="button" class="tk-ueber-zu" data-tk-aktion="zu-uebung">Fehler sind fürs Üben gemerkt →</button>' : '') + '</div></div>';
            } else { u.className = 'tk-ueber'; u.innerHTML = ''; }
        }
        function zeichneModi() {
            wurzel.querySelectorAll('[data-tk-modus]').forEach(b => {
                const an = b.dataset.tkModus === z.modus;
                b.classList.toggle('aktiv', an);
                b.setAttribute('aria-selected', String(an));
                // Punkt = heute noch nicht geloest, Zahl = faellige Fehler
                const k = b.dataset.tkModus, n = k === 'uebung' ? fehlerFaellig().length : k === 'tag' && !tagHeute() ? '•' : '';
                if (n) b.dataset.marke = n; else delete b.dataset.marke;
            });
        }
        function zeichne() { if (klein) { zeichneBrett(); zeichneSeite(); zeichneUeber(); return; } zeichneModi(); zeichneBrett(); zeichneSeite(); zeichneUeber(); zeichneProfil(); zeichneRueckblick(); }
        function melde(text, art) { z.meldung = text; z.meldungArt = art || ''; zeichneSeite(); }

        /* ── Bestenliste unter dem Spiel ─────────────────────────────── */
        async function listeLaden(neu) {
            const modus = z.modus, el = $('liste');
            if (!M().liste) { el.hidden = true; return; }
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
            if (!M().liste || z.phase === 'start' || !z.startZeit || z.wiederherstellen) return;
            const e = z.eintrag && z.eintrag.fertig ? z.eintrag : null;
            schreiben(STAND + z.modus, {
                startZeit: z.startZeit, phase: z.phase, punkte: z.punkte, joker: z.joker, verlauf: z.verlauf, geloest: z.geloest, hoechste: z.hoechste,
                token: z.token, r: z.r, schritt: z.schritt, laeuft: z.laeuft, zeitEnde: z.zeitEnde, rest: z.rest, pausiert: !!z.pausiert,
                combo: z.combo, besteCombo: z.besteCombo, fehler: z.fehler, neuerRekord: z.neuerRekord, loesungSan: z.loesungSan, eintrag: e, duell: z.duell,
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
            rb: null, rbFilter: 'alle', rbSicherung: null, duell: null, training: null, tipp: false, uebersprungen: false });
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
                    fehler: st.fehler || 0, neuerRekord: !!st.neuerRekord, loesungSan: st.loesungSan || '', laeuft: !!st.laeuft, zeitEnde: st.zeitEnde || 0, rest: st.rest || 0, duell: st.duell || null
                });
                quelle = quellen[z.modus] = rundenQuelle();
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
                    z.eintrag = st.eintrag || (z.punkte > 0 && z.token && !z.duell ? { laeuft: false } : null);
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
        /** Raetselfolge der Runde: die von Lichess oder - bei einer Herausforderung - dieselbe wie beim Gegner. */
        function rundenQuelle() {
            const q = Quelle(M().schritt, M().vorrat);
            return z.duell ? ListeQuelle(z.duell.ids, M().vorrat, q) : q;
        }
        async function start(duell) {
            if (z.modus === 'tag') return tagStart();
            if (z.modus === 'uebung') return uebungStart(z.training || { art: 'fehler' });
            uhrStopp();
            z.lauf++;
            Object.assign(z, LEER(), { phase: 'laden', startZeit: Date.now(), duell: duell && duell.ids ? duell : null });
            zeichne();
            const lauf = z.lauf;
            // Startmarke fuer die Bestenliste (darf scheitern - dann eben ohne Eintrag).
            if (!z.duell) bestenlisteHolen('start', z.modus).then(d => { if (lauf === z.lauf && d && d.ok) { z.token = d.token; merke(); if ($('liste').hidden) listeLaden(); } }).catch(() => {});
            try {
                Chess = await chessLaden();
                quelle = quellen[z.modus] = rundenQuelle();
                await quelle.start();
                if (lauf !== z.lauf) return;
                await naechstes();
            } catch (e) { fehler(e); }
        }
        async function naechstes() {
            const lauf = z.lauf;
            z.phase = 'laden'; z.wahl = null; z.ziele = []; z.uebersprungen = false;
            zeichneSeite();
            let r;
            try { r = await quelle.naechstes(); } catch (e) { if (lauf === z.lauf) fehler(e); return; }
            if (lauf !== z.lauf || z.phase !== 'laden') return;   // inzwischen neu gestartet oder Zeit um
            if (!r) { uebungEnde(); return; }                      // Fehler-Training: alles durch
            z.r = r; z.chess = new Chess(r.fen); z.schritt = 0; z.seite = z.chess.turn();
            z.hoechste = Math.max(z.hoechste, r.rating);
            markiereZug(r.letzterZug, 'letzter');
            ansichtenAufbauen(0);
            z.phase = 'spiel'; z.sperre = false;
            if (z.modus !== 'sprint') z.meldung = '';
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
            if (!richtig) {
                Ton.falsch();
                if (z.modus === 'tag') { z.fehler++; tagMerken(z.r.id, { f: z.fehler }); if (z.fehler < TAG_VERSUCHE) return tagFehler(gespielt); }
                return z.modus === 'sprint' ? sprintFehler(gespielt) : falsch(gespielt, erwartet);
            }
            ansichtDazu(gespielt, zug);
            z.schritt++;
            markiereZug(gespielt, 'tk-richtig');
            z.sperre = true;
            zeichneBrett();
            if (z.schritt >= z.r.loesung.length) return geloest();
            if (z.modus !== 'sprint') melde(uebersprungen ? 'Zug übersprungen.' : 'Richtig! Weiter …', 'gut');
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
                if (z.modus !== 'sprint') melde('', '');
            }
            if (z.schritt >= z.r.loesung.length) geloest();
        }

        /** Eintrag fuer Verlauf und Rueckblick: genug, um das Raetsel spaeter nochmal zu zeigen. */
        function verlaufEintrag(ok, gespielt) {
            const r = z.r, e = { id: r.id, rating: r.rating, ok, fen: r.fen, lz: r.letzterZug || '', l: r.loesung || [], f: ok ? '' : (gespielt || ''), th: r.themen || [] };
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
            ergebnisMerken(z.modus !== 'tag' || !z.fehler);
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
                const mn = z.modus === 'uebung' ? motivNamen(z.r.themen).join(', ') : '';
                melde('✓ Gelöst!' + (mn ? ' <b>' + esc(mn) + '</b>' : ''), 'gut');
                await warte(mn ? (z.training && z.training.art === 'motiv' && (z.training.motive.length > 1 || z.training.motive[0] === ZUFALL) ? 1700 : 1000) : 650);
            }
            if (lauf === z.lauf && z.phase === 'spiel') { if (z.modus === 'tag') tagEnde(true); else naechstes(); }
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
            ergebnisMerken(false);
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
            ergebnisMerken(false);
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
            if (z.modus === 'uebung') { z.phase = 'pause'; z.wahl = null; z.ziele = []; zeichne(); }   // Loesung in Ruhe ansehen
            else ende();
            z.meldung = 'Richtig wäre <b>' + esc(z.loesungSan) + '</b> gewesen.';
            z.meldungArt = 'schlecht';
            zeichneSeite();
            gleiten(erwartet.slice(0, 2), erwartet.slice(2, 4));
        }

        function ende() {
            if (z.phase === 'ende') return;
            if (z.modus === 'tag') return tagEnde(false);
            // Zeit um, waehrend ein altes Raetsel im Rueckblick offen ist: erst zurueck zur Runde.
            if (z.rb !== null) rueckblickZurueck();
            uhrStopp();
            if (z.laeuft) { z.laeuft = false; z.rest = 0; }
            z.phase = 'ende'; z.sperre = true; z.wahl = null; z.ziele = [];
            const best = lesen(M().best) || { punkte: 0 };
            z.neuerRekord = !z.duell && z.punkte > (best.punkte || 0);
            if (z.neuerRekord) schreiben(M().best, { punkte: z.punkte, datum: new Date().toISOString().slice(0, 10), staerke: z.hoechste });
            if (z.modus === 'sprint') { z.meldung = ''; sprintLoesungAnhaengen(); }
            z.eintrag = null;
            zeichne();
            // Bestenliste nur, wenn eingerichtet und ueberhaupt etwas geloest wurde.
            if (z.punkte > 0 && !z.duell) bestenlisteAdresse().then(url => { if (url && z.phase === 'ende' && !z.eintrag) { z.eintrag = { laeuft: false }; zeichneUeber(); fokusName(); } });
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
            z.joker--; z.uebersprungen = true;
            spielerZug(z.r.loesung[z.schritt], true);
        }
        /** Ergebnis eines Raetsels verbuchen: Motive und Fehler-Training. Uebersprungene zaehlen nicht. */
        function ergebnisMerken(ok) {
            if (z.uebersprungen) return;
            motiveBuchen(z.r.themen, ok);
            fehlerBuchen(z.r, ok, z.modus === 'uebung');
        }
        /** Raetsel aufs Brett; "bis" Loesungszuege sind schon gespielt. */
        function aufsBrett(r, bis) {
            z.r = r; z.chess = new Chess(r.fen); z.seite = z.chess.turn(); z.schritt = bis;
            for (let i = 0; i < bis; i++) ziehe(r.loesung[i]);
            markiereZug(bis ? r.loesung[bis - 1] : r.letzterZug, 'letzter');
            ansichtenAufbauen(bis);
        }
        const seitenTitel = () => z.modus !== 'uebung' || !z.training ? M().titel : z.training.art === 'fehler' ? 'Fehler-Training' : z.training.motive[0] === ZUFALL ? 'Zufällige Aufgaben' : z.training.motive.length > 1 ? 'Gemischte Motive' : MOTIVE[z.training.motive[0]][0];
        const amZug = () => '<div class="tk-zug"><span class="tk-farbe ' + z.seite + '" aria-hidden="true"></span><span>' + (z.phase === 'laden' ? 'Rätsel wird geladen …' : 'Du spielst <b>' + (z.seite === 'w' ? 'Weiss' : 'Schwarz') + '</b> – finde den besten Zug.') + '</span></div>';
        const meldungHtml = () => z.meldung ? '<div class="tk-meldung ' + z.meldungArt + '" role="status">' + z.meldung + '</div>' : '';

        /** Text neben dem Brett auf der Startseite. */
        function seiteKlein() {
            if (!z.r) return '';
            const uebrig = Math.max(0, TAG_VERSUCHE - z.fehler), serie = tagSerie(tagLesen(), heute()), motive = esc(motivNamen(z.r.themen).join(', '));
            const reihe = serie ? '<em>🔥 ' + tageText(serie) + (z.phase === 'ende' ? '' : ' – bleib dran!') + '</em>' : '', seite = m => esc(spielLink({ modus: m }));
            if (z.phase === 'ende') {
                const v = versuchText();
                return '<b>' + (z.punkte ? 'Heute gelöst ✓' : 'Heute nicht geschafft') + '</b><span role="status">' + (z.punkte ? v[0].toUpperCase() + v.slice(1) + '.' : (z.meldung || '') + ' Mit ‹ und › gehst du die Lösung durch.') + (motive ? ' Motiv: ' + motive + '.' : '') + ' Morgen wartet ein neues Rätsel.</span>' + reihe
                    + '<div class="tk-tagkarte-knoepfe"><a class="btn btn-primary" href="' + seite('leiter') + '">Weiter trainieren</a><button type="button" class="ot-knopf" data-tk-aktion="tag-teilen">' + TEILEN + '<span>Ergebnis teilen</span></button></div>';
            }
            return '<b>' + (z.seite === 'w' ? 'Weiss' : 'Schwarz') + ' am Zug</b>' + (meldungHtml() || '<span>Findest du den besten Zug? Figur ziehen oder antippen, gleich hier auf dem Brett.</span>')
                + '<span class="tk-herzen" role="img" aria-label="' + uebrig + ' Versuche übrig">' + '♥'.repeat(uebrig) + '<i>' + '♥'.repeat(TAG_VERSUCHE - uebrig) + '</i></span>' + reihe
                + '<div class="tk-tagkarte-knoepfe">' + (!motive ? '' : z.tipp ? '<small>Tipp: <b>' + motive + '</b></small>' : '<button type="button" class="ot-knopf" data-tk-aktion="tipp">Tipp: Motiv zeigen</button>') + '<a class="ot-knopf" href="' + seite('tag') + '">Zur Taktik-Seite →</a></div>';
        }
        /** Seitenleiste von Tagesraetsel und Ueben. */
        function seiteEigen() {
            let h = '';
            if (z.modus === 'tag') {
                const uebrig = Math.max(0, TAG_VERSUCHE - z.fehler), serie = tagSerie(tagLesen(), heute()), motive = z.r ? motivNamen(z.r.themen) : [];
                h += '<div class="tk-zahlen"><div><b>' + (serie || '–') + '</b><span>' + (serie === 1 ? 'Tag' : 'Tage') + ' in Folge</span></div><div><b class="tk-herzen" aria-label="' + uebrig + ' Versuche übrig">' + '♥'.repeat(uebrig) + '<i>' + '♥'.repeat(TAG_VERSUCHE - uebrig) + '</i></b><span>Versuche</span></div></div>' + wocheHtml();
                if (z.phase === 'spiel' || z.phase === 'laden') h += amZug();
                h += meldungHtml();
                if (z.phase === 'spiel' && motive.length) h += z.tipp ? '<p class="tk-klein">Tipp: <b>' + esc(motive.join(', ')) + '</b></p>' : '<button type="button" class="ot-knopf" data-tk-aktion="tipp">Tipp: Motiv zeigen</button>';
                if (z.phase === 'ende') h += (motive.length ? '<p class="tk-klein">Motiv: <b>' + esc(motive.join(', ')) + '</b> · Stärke <b>' + z.r.rating + '</b></p>' : '')
                    + '<div class="tk-knoepfe"><button type="button" class="ot-knopf" data-tk-aktion="tag-teilen">' + TEILEN + '<span>Ergebnis teilen</span></button><a class="ot-knopf" href="' + esc(z.r.link) + '" target="_blank" rel="noopener">Auf Lichess ↗</a></div>';
                return h + '<p class="tk-klein">Alle lösen heute dasselbe Rätsel. Morgen kommt ein neues.</p>';
            }
            if (!z.training) {
                const n = Object.keys(fehlerLesen()).length;
                return '<p class="tk-klein">Hier arbeitest du an dem, was noch nicht sitzt – ohne Uhr und ohne Bestenliste.</p>'
                    + '<div class="tk-zahlen"><div><b>' + fehlerFaellig().length + '</b><span>heute fällig</span></div><div><b>' + n + '</b><span>gemerkt</span></div></div>'
                    + '<p class="tk-klein"><b>So funktioniert es:</b> Ein falsch gelöstes Rätsel kommt morgen wieder, dann nach 3 und nach 7 Tagen. Nach drei richtigen Lösungen sitzt es.</p>';
            }
            const richtig = z.verlauf.filter(v => v.ok).length;
            h += z.training.art === 'motiv' ? '<p class="tk-klein">Stufe: <b>' + stufeText(schwer()) + '</b></p><p class="tk-klein">' + (z.training.motive[0] === ZUFALL ? 'Ohne Hinweis: Worum es geht, musst du selbst sehen. Das Motiv steht nach der Lösung da.' : z.training.motive.length > 1 ? '<b>' + esc(motivNamen(z.training.motive).join(', ')) + '</b><br>Welches gerade dran ist, siehst du nach der Lösung.' : esc(MOTIVE[z.training.motive[0]][1])) + '</p>' : '';
            // Nach einem Fehler steht der Weiter-Knopf zuoberst - am Handy sonst unter dem Bildrand.
            const pause = z.phase === 'pause' && z.rb === null, zahlen = '<div class="tk-zahlen"><div><b>' + richtig + '</b><span>richtig</span></div><div><b>' + (z.training.art === 'fehler' ? Math.max(0, z.training.anzahl - z.verlauf.length) : z.verlauf.length - richtig) + '</b><span>' + (z.training.art === 'fehler' ? 'noch offen' : 'falsch') + '</span></div></div>';
            if (!pause) h += zahlen;
            if ((z.phase === 'spiel' || z.phase === 'laden') && z.rb === null) h += amZug();
            if (z.rb !== null && z.verlauf[z.rb]) h += rbInfoHtml();
            h += meldungHtml();
            if (pause) {
                const m = motivNamen(z.r.themen);
                h += '<button type="button" class="btn btn-primary" data-tk-aktion="naechstes">Nächstes Rätsel</button>' + (m.length ? '<p class="tk-klein">Motiv: <b>' + esc(m.join(', ')) + '</b></p>' : '') + '<p class="tk-klein">Mit › gehst du die Lösung durch.' + (z.training.art === 'fehler' ? ' Morgen kommt das Rätsel nochmal.' : '') + '</p>'
                    + zahlen;
            }
            if (z.phase !== 'ende') h += '<button type="button" class="ot-knopf" data-tk-aktion="uebung-ende">Üben beenden</button>';
            return h;
        }

        /* ── Raetsel des Tages ───────────────────────────────────────── */
        async function tagStart() {
            uhrStopp();
            const lauf = ++z.lauf;
            Object.assign(z, LEER(), { phase: 'laden', startZeit: Date.now() });
            zeichne();
            try {
                Chess = await chessLaden();
                const r = vorgabe || raetsel(await json(API + 'puzzle/daily'));
                if (lauf !== z.lauf) return;
                if (!r.fen || !r.loesung.length) throw new LichessFehler('Lichess hat heute kein Rätsel geliefert.', 0);
                const e = tagLesen()[r.id];
                z.fehler = e ? e.f : 0; z.tipp = !!(e && e.tipp);
                gesehenMerken(r.id);
                if (e && e.ok !== null) {   // heute schon gespielt: Ergebnis und ganze Loesung zeigen
                    aufsBrett(r, r.loesung.length); z.phase = 'ende'; z.sperre = true; z.punkte = e.ok ? 1 : 0;
                    zeichne(); return;
                }
                aufsBrett(r, 0); z.phase = 'spiel';
                zeichne();
                if (r.letzterZug) gleiten(r.letzterZug.slice(0, 2), r.letzterZug.slice(2, 4));
            } catch (e) { if (lauf === z.lauf) { z.chess = null; fehler(e); } }
        }
        /** Falsch, aber noch Versuche uebrig: Zug zuruecknehmen. */
        async function tagFehler(gespielt) {
            const lauf = z.lauf, n = TAG_VERSUCHE - z.fehler;
            z.sperre = true;
            markiereZug(gespielt, 'tk-falsch');
            zeichneBrett();
            melde('Nicht ganz. Noch <b>' + (n === 1 ? 'ein Versuch' : n + ' Versuche') + '</b>.', 'schlecht');
            await warte(750);
            if (lauf !== z.lauf || z.phase !== 'spiel') return;
            z.chess.undo();
            markiereZug(z.ansichten[z.ansichten.length - 1].zug, 'letzter');
            z.sperre = false;
            zeichneBrett();
        }
        function tagEnde(ok) {
            z.phase = 'ende'; z.sperre = true; z.wahl = null; z.ziele = []; z.meldung = '';
            tagMerken(z.r.id, { ok, f: z.fehler, tipp: z.tipp, t: heute() });
            zeichne();
        }
        const versuchText = () => 'im ' + ['ersten', 'zweiten', 'dritten'][Math.min(z.fehler, 2)] + ' Versuch' + (z.tipp ? ' (mit Tipp)' : '');
        function tagKarteHtml() {
            if (z.phase !== 'ende') return '';
            const ok = z.punkte > 0, serie = tagSerie(tagLesen(), heute());
            return '<div class="tk-ueber-karte tk-tag-ende' + (ok ? ' ok' : '') + '"><h3>' + (ok ? 'Gelöst!' : 'Heute nicht geschafft') + '</h3>'
                + '<p>' + (ok ? versuchText().replace(/^i/, 'I') : 'Schau dir die Lösung an – das Rätsel ist fürs Üben gemerkt.') + '</p>'
                + (serie ? '<p class="tk-serie"><span aria-hidden="true">🔥</span> <b>' + serie + '</b> ' + (serie === 1 ? 'Tag' : 'Tage') + ' in Folge</p>' : '') + wocheHtml()
                + '<div class="tk-ende-knoepfe"><button type="button" class="btn btn-primary" data-tk-aktion="tag-teilen">' + TEILEN + '<span>Ergebnis teilen</span></button><button type="button" class="ot-knopf" data-tk-modus="leiter">Weiter zur Taktik-Leiter</button></div>'
                + '<div class="tk-ende-links"><button type="button" class="tk-ueber-zu" data-tk-aktion="stellung">Stellung ansehen</button></div></div>';
        }
        function tagTeilen(knopf) {
            const serie = tagSerie(tagLesen(), heute()), d = new Date(), v = versuchText();
            teilen('♟️ Rätsel des Tages · ' + d.getDate() + '. ' + MONATSNAMEN[d.getMonth()] + '\n' + (z.punkte ? '✅ ' + v[0].toUpperCase() + v.slice(1) + ' gelöst' : '❌ Heute nicht geschafft')
                + (serie > 1 ? '\n🔥 ' + tageText(serie) : '') + '\nLöst du es auch?', spielLink({ modus: 'tag' }), knopf);
        }

        /* ── Ueben ───────────────────────────────────────────────────── */
        async function uebungStart(training) {
            const alle = training.art === 'fehler' ? (fehlerFaellig().length ? fehlerFaellig() : Object.keys(fehlerLesen())) : null;
            const motive = (training.motive || []).filter(k => MOTIVE[k] || k === ZUFALL);
            if (alle ? !alle.length : !motive.length) { z.training = null; z.phase = 'start'; zeichne(); return; }
            uhrStopp();
            const lauf = ++z.lauf;
            Object.assign(z, LEER(), { phase: 'laden', startZeit: Date.now(), training: { art: training.art, motive, anzahl: alle ? alle.length : 0 } });
            zeichne();
            try {
                Chess = await chessLaden();
                quelle = quellen.uebung = alle ? ListeQuelle(alle, 2) : MotivQuelle(motive, schwer());
                await quelle.start();
                if (lauf === z.lauf) await naechstes();
            } catch (e) { if (lauf === z.lauf) fehler(e); }
        }
        function uebungEnde() {
            if (z.rb !== null) rueckblickZurueck();
            z.lauf++;                                   // noch laufendes Laden verwerfen
            z.sperre = true; z.meldung = ''; z.wahl = null; z.ziele = [];
            if (!z.verlauf.length) { Object.assign(z, LEER()); zeichne(); return; }
            z.phase = 'ende';
            zeichne();
        }
        function uebungKarteHtml() {
            const faellig = fehlerFaellig().length, alle = Object.entries(fehlerLesen());
            if (z.phase === 'ende') {
                const n = z.verlauf.length, ok = z.verlauf.filter(v => v.ok).length;
                return '<div class="tk-ueber-karte"><h3>' + ok + ' von ' + n + ' richtig</h3><p>' + (ok === n ? 'Stark – alles gewusst!' : z.training.art === 'fehler' ? 'Was noch nicht sass, kommt morgen wieder.' : 'Die Fehler kommen morgen im Fehler-Training wieder.') + '</p>'
                    + '<div class="tk-ende-knoepfe">' + (z.training.art === 'motiv' ? '<button type="button" class="btn btn-primary" data-tk-aktion="start">Weiter üben</button>' : '')
                    + '<button type="button" class="' + (z.training.art === 'motiv' ? 'ot-knopf' : 'btn btn-primary') + '" data-tk-aktion="uebersicht">Zur Übersicht</button></div>'
                    + '<div class="tk-ende-links"><button type="button" class="tk-ueber-zu tk-zum-rueckblick" data-tk-aktion="rueckblick">Alle Rätsel im Rückblick ↓</button></div></div>';
            }
            if (!alle.length) return '<div class="tk-ueber-karte"><h3>Noch keine Fehler</h3><p>Spiel eine Runde Leiter oder Sprint: Was danebengeht, kommt hierher und taucht morgen wieder auf.</p><p>Oder wähle unten ein oder mehrere <b>Motive</b> und leg gleich los.</p>'
                + '<div class="tk-ende-knoepfe"><button type="button" class="btn btn-primary" data-tk-aktion="zufall">Zufällig üben</button><button type="button" class="ot-knopf" data-tk-aktion="zu-motiven">Motive wählen ↓</button></div></div>';
            const wann = alle.map(x => x[1].t).sort()[0];
            return '<div class="tk-ueber-karte"><h3>' + (faellig ? faellig + (faellig === 1 ? ' Rätsel wartet' : ' Rätsel warten') + ' auf dich' : 'Heute ist nichts fällig') + '</h3>'
                + '<p>' + (faellig ? 'Hier hast du dich vertan. Weisst du es jetzt?' : 'Das nächste kommt ' + (wann === tagDazu(heute(), 1) ? 'morgen' : 'am ' + Number(wann.slice(8)) + '.' + Number(wann.slice(5, 7)) + '.') + ' wieder. Üben kannst du trotzdem.') + '</p>'
                + '<div class="tk-ende-knoepfe"><button type="button" class="btn btn-primary" data-tk-aktion="start">' + (faellig ? 'Los geht’s' : 'Trotzdem üben') + '</button><button type="button" class="ot-knopf" data-tk-aktion="zufall">Zufällig üben</button></div><div class="tk-ende-links"><button type="button" class="tk-ueber-zu" data-tk-aktion="zu-motiven">Motive wählen ↓</button></div></div>';
        }
        /** Staerken und Schwaechen: je Motiv ein Balken. Antippen waehlt aus - auch mehrere -, unten geht es los. */
        function zeichneProfil() {
            const el = $('profil');
            el.hidden = z.modus !== 'uebung';
            if (el.hidden) { el.innerHTML = ''; return; }
            const { genug, wenig, keine } = motiveStand(), an = auswahl(), laeuft = z.training && z.training.art === 'motiv' && z.phase !== 'ende' ? z.training.motive : null;
            const zeile = (x, i) => '<button type="button" aria-pressed="' + an.includes(x.k) + '" class="tk-motiv' + (an.includes(x.k) ? ' an' : '') + (i === 0 && x.quote < 0.8 ? ' tipp' : '') + '" data-tk-motiv="' + x.k + '" title="' + esc(MOTIVE[x.k][1]) + '"><span class="tk-motiv-name">' + esc(x.name) + (i === 0 && x.quote < 0.8 ? '<em>Hier lohnt es sich</em>' : '') + '</span>'
                + '<span class="tk-motiv-zahl"><b>' + Math.round(x.quote * 100) + ' %</b><small>' + x.ok + ' von ' + x.n + '</small></span><span class="tk-motiv-balken"><i style="width:' + Math.max(3, x.quote * 100).toFixed(0) + '%"></i></span></button>';
            const chip = x => '<button type="button" aria-pressed="' + an.includes(x.k) + '" class="tk-motiv-chip' + (an.includes(x.k) ? ' an' : '') + '" data-tk-motiv="' + x.k + '" title="' + esc(MOTIVE[x.k][1]) + '">' + esc(x.name) + (x.n ? ' <small>' + x.ok + '/' + x.n + '</small>' : '') + '</button>';
            el.innerHTML = '<div class="tk-profil-kopf"><div><h3>Stärken und Schwächen</h3><p class="tk-klein">' + (genug.length ? 'Deine letzten Rätsel je Motiv, das schwächste zuerst. Wähle eines oder mehrere zum Üben.' : 'Nach ein paar Rätseln siehst du hier, welche Motive dir liegen. Wähle eines oder mehrere und leg los.') + '</p></div></div>'
                + '<div class="tk-zufall"><div><b>Zufällige Aufgaben</b><span>Ohne Hinweis auf das Motiv – wie in einer echten Partie.</span></div><button type="button" class="btn btn-primary" data-tk-aktion="zufall">Zufällig üben</button></div>'
                + '<div class="tk-stufen"><span>Stärke</span>'
                + '<div class="tk-rb-filter" role="group" aria-label="Schwierigkeit">' + Object.keys(SCHWER_STUFEN).map(k => '<button type="button" data-tk-schwer="' + k + '" class="' + (schwer() === k ? 'aktiv' : '') + '" aria-pressed="' + (schwer() === k) + '">' + SCHWER_STUFEN[k][0] + '<small>' + SCHWER_STUFEN[k][1] + '–' + SCHWER_STUFEN[k][2] + '</small></button>').join('') + '</div></div>'
                + (genug.length ? '<div class="tk-motive">' + genug.map(zeile).join('') + '</div>' : '')
                + (wenig.length || keine.length ? (genug.length ? '<h4>Noch wenig gesehen</h4>' : '') + '<div class="tk-motiv-chips">' + wenig.concat(keine).map(chip).join('') + '</div>' : '')
                + '<div class="tk-auswahl' + (an.length ? ' an' : '') + '"><span>' + (an.length ? '<b>' + (an.length === 1 ? '1 Motiv' : an.length + ' Motive') + '</b> ' + esc(motivNamen(an).join(', ')) : 'Noch nichts gewählt.') + '</span><div>'
                + (genug.length > 2 && !an.length ? '<button type="button" class="ot-knopf" data-tk-aktion="schwaechste">Meine drei schwächsten</button>' : '') + (an.length ? '<button type="button" class="ot-knopf" data-tk-aktion="abwaehlen">Abwählen</button>' : '')
                + '<button type="button" class="btn btn-primary" data-tk-aktion="motive-start"' + (an.length ? '' : ' disabled') + '>' + (laeuft ? 'Neu starten' : 'Üben starten') + '</button></div></div>';
        }
        function hochZumBrett() { try { if (brett.getBoundingClientRect().top < 0) brett.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { /* alt */ } }

        /* ── Herausforderung ─────────────────────────────────────────── */
        /** Link mit genau den Raetseln dieser Runde - und ein paar mehr, falls der andere weiter kommt. */
        function duellLink() {
            const feld = wurzel.querySelector('input[name="spielername"]'), st = quelle ? quelle.stand() : null;
            const ids = z.duell ? z.duell.ids : [...new Set(z.verlauf.map(v => v.id).concat(z.r ? [z.r.id] : [], st && st.ids ? st.ids.slice(st.pos) : []))].filter(id => /^[A-Za-z0-9]{5}$/.test(id)).slice(0, Math.min(DUELL_MAX, z.verlauf.length + 25));
            const von = nameSauber(feld && feld.value) || nameSauber(lesen(NAME_SPEICHER)), a = { modus: z.modus, duell: ids.join(''), ziel: z.punkte };
            if (von.length > 1) a.von = von;
            return spielLink(a);
        }
        function fordern(knopf) {
            teilen('♟️ ' + (z.duell && z.punkte > z.duell.ziel ? 'Geschlagen! ' : '') + 'Ich habe ' + (z.modus === 'sprint' ? 'im Taktik-Sprint' : 'in der Taktik-Leiter') + ' ' + z.punkte + ' Rätsel gelöst. Schaffst du mehr? Du bekommst genau dieselben:', duellLink(), knopf);
        }
        function einladungHtml() {
            const e = z.einladung, st = standLesen(z.modus), laeuft = st && st.phase !== 'ende' && st.punkte > 0;
            return '<div class="tk-ueber-karte tk-duell-karte"><small>Herausforderung</small><h3>' + esc(e.von) + ' hat ' + e.ziel + ' geschafft</h3><p>' + M().titel + ': Du bekommst genau dieselben Rätsel. Schaffst du mehr?</p>'
                + '<p class="tk-klein">' + M().regel + '</p>'
                + (laeuft ? '<p class="tk-klein"><b>Achtung:</b> Deine laufende Runde (' + st.punkte + ' gelöst) endet dabei.</p>' : '')
                + '<button type="button" class="btn btn-primary" data-tk-aktion="annehmen">Annehmen</button><button type="button" class="tk-ueber-zu" data-tk-aktion="ablehnen">Lieber normal spielen</button></div>';
        }
        function duellHtml() {
            const d = z.duell, p = Math.min(100, z.punkte / d.ziel * 100), fehlt = d.ziel - z.punkte;
            return '<div class="tk-duell' + (fehlt < 0 ? ' vorne' : '') + '"><span><b>' + z.punkte + '</b> du</span><span>' + esc(d.von) + ' <b>' + d.ziel + '</b></span><i><u style="width:' + p + '%"></u></i><small>'
                + (fehlt > 0 ? 'Noch ' + fehlt + ' bis zum Gleichstand' : fehlt === 0 ? 'Gleichstand!' : 'Du liegst vorne!') + '</small></div>';
        }
        function duellErgebnis() {
            const d = z.duell.ziel, v = esc(z.duell.von);
            return '<p class="tk-rekord">' + (z.punkte > d ? 'Gewonnen!' : z.punkte === d ? 'Unentschieden!' : v + ' bleibt vorne') + '</p><p>Du <b>' + z.punkte + '</b> : <b>' + d + '</b> ' + v + '</p>';
        }
        /** Adresse: Spielart; die Herausforderung verschwindet, sobald sie angenommen oder abgelehnt ist. */
        function adresseSchreiben() {
            try {
                const u = new URL(location.href);
                if (u.searchParams.get('page') !== 'taktik') return;
                u.searchParams.set('modus', z.modus);
                ['duell', 'von', 'ziel'].forEach(k => u.searchParams.delete(k));
                history.replaceState(history.state, '', u.pathname + u.search + u.hash);
            } catch (e) { /* gesperrt */ }
        }

        /** Knoepfe der neuen Bereiche. true = erledigt. */
        function eigeneAktion(was, knopf) {
            const ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (was === 'zufall') { uebungStart({ art: 'motiv', motive: [ZUFALL] }); hochZumBrett(); }
            else if (was === 'annehmen') { const d = z.einladung; z.einladung = null; adresseSchreiben(); start(d); }
            else if (was === 'ablehnen') { z.einladung = null; adresseSchreiben(); const st = standLesen(z.modus); if (st) wiederherstellen(st); else zeichne(); }
            else if (was === 'fordern') fordern(knopf);
            else if (was === 'tag-teilen') tagTeilen(knopf);
            else if (was === 'tipp') { z.tipp = true; tagMerken(z.r.id, { tipp: true }); zeichneSeite(); }
            else if (was === 'naechstes') { if (z.phase === 'pause') naechstes(); }
            else if (was === 'uebung-ende') uebungEnde();
            else if (was === 'uebersicht') { z.lauf++; Object.assign(z, LEER()); zeichne(); }
            else if (was === 'motive-start') { uebungStart({ art: 'motiv', motive: auswahl() }); hochZumBrett(); }
            else if (was === 'abwaehlen') { schreiben(AUSWAHL, []); zeichneProfil(); }
            else if (was === 'schwaechste') { schreiben(AUSWAHL, motiveStand().genug.slice(0, 3).map(x => x.k)); zeichneProfil(); }
            else if (was === 'zu-uebung') modusWechsel('uebung');
            else if (was === 'zu-motiven') { try { $('profil').scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'start' }); } catch (e) { /* alt */ } }
            else return false;
            return true;
        }
        function modusWechsel(m) {
            if (!MODI[m] || m === z.modus) return;
            merke();                 // laufende Runde bleibt gemerkt (Sprint-Uhr laeuft weiter)
            uhrStopp();
            z.lauf++;
            z.modus = m; z.einladung = null;
            Object.assign(z, LEER());
            adresseSchreiben();
            const st = MODI[m].liste ? standLesen(m) : null;
            if (m === 'tag') tagStart(); else if (st) wiederherstellen(st); else zeichne();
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

        let zug = null, finger = false;
        /* Startseite am Handy: Das Brett fuellt die Breite, darueber muss man scrollen koennen.
           Darum gilt dort erst das fertige Antippen (click), nicht schon das Aufsetzen des Fingers. */
        if (klein) brett.addEventListener('click', ev => {
            const f = ev.target.closest('[data-sq]');
            if (!finger || !f || z.phase !== 'spiel' || z.sperre) return;
            const sq = f.dataset.sq;
            if (z.wahl && z.wahl !== sq && z.ziele.includes(sq)) zielZug(z.wahl, sq);
            else if (z.wahl === sq || !eigeneFigur(sq)) { z.wahl = null; z.ziele = []; zeichneBrett(); }
            else waehle(sq);
        });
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
            finger = ev.pointerType === 'touch';
            if (klein && finger) return;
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
                else if (eigeneAktion(was, a)) return;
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
            const mo = ev.target.closest('[data-tk-motiv]');
            if (mo) {
                const k = mo.dataset.tkMotiv, a = auswahl();
                schreiben(AUSWAHL, a.includes(k) ? a.filter(x => x !== k) : a.concat(k));
                zeichneProfil();
                const f = $('profil').querySelector('[data-tk-motiv="' + k + '"]'); if (f) f.focus({ preventScroll: true });
                return;
            }
            const sw = ev.target.closest('[data-tk-schwer]');
            if (sw) { schreiben(SCHWER, sw.dataset.tkSchwer); if (z.training && z.training.art === 'motiv' && quelle && quelle.stufe) quelle.stufe(schwer()); zeichneProfil(); zeichneSeite(); return; }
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
            if (klein || !wurzel.isConnected || !z.r || ev.altKey || ev.ctrlKey || ev.metaKey) return;
            if (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
            const was = { ArrowLeft: '-1', ArrowRight: '1', Home: 'anfang', End: 'ende' }[ev.key];
            if (was) { ev.preventDefault(); blaettern(was); }
        });

        z.einladung = M().liste ? einladungLesen() : null;
        const gemerkt = M().liste && !z.einladung ? standLesen(z.modus) : null;
        zeichne();
        if (z.modus === 'tag') tagStart(); else if (gemerkt) wiederherstellen(gemerkt);
        if (!klein) listeLaden();
        return { z, start, spielerZug, joker, ende, modusWechsel, eintragen, blaettern, rueckblickZeigen, rueckblickZurueck, zielZug, uebungStart, duellLink };
    }

    /* ── Eigene Seite: Bestenliste ──────────────────────────────────────
       Podest, Rangliste, Monatssieger und je Person ein Fenster - alles aus
       data/taktik-bestenliste.csv gerechnet. Adresse: &modus=sprint
       &monat=2026-11 (oder allzeit) &spieler=Name. */
    /** Sieger jedes abgeschlossenen Monats, der neuste zuerst. */
    function monatssieger(zeilen, modus) {
        const jetzt = monatJetzt(), monate = [...new Set((zeilen || []).filter(e => e.modus === modus && /^\d{4}-\d{2}$/.test(e.monat) && e.monat < jetzt).map(e => e.monat))].sort().reverse();
        return monate.map(m => { const a = auswerten(zeilen, modus, m, 1).monat[0]; return { monat: m, name: a.name, punkte: a.punkte }; });
    }
    function Bestenseite(wurzel) {
        const p = new URLSearchParams(location.search), monatVon = m => m === 'allzeit' || /^\d{4}-\d{2}$/.test(m || '') ? m : '';
        const s = { modus: (MODI[p.get('modus')] || {}).liste ? p.get('modus') : 'leiter', monat: monatVon(p.get('monat')), person: p.get('spieler') || '', zeilen: undefined, gezeigt: '' };
        wurzel.innerHTML = '<div class="tk-modi" role="tablist" aria-label="Spielart">' + reiterHtml(true) + '</div>'
            + '<div class="tk-seite-liste" data-tk="inhalt"><p class="tk-leer">Wird geladen …</p></div>';
        const inhalt = wurzel.querySelector('[data-tk="inhalt"]');
        const gleich = (a, b) => a.toLowerCase() === String(b || '').toLowerCase();
        const wort = n => n + ' Rätsel';

        function adresse() {
            const u = new URL(location.href), q = (k, v) => v ? u.searchParams.set(k, v) : u.searchParams.delete(k);
            q('modus', s.modus); q('monat', s.monat === monatJetzt() ? '' : s.monat); q('spieler', s.person);
            return u;
        }
        const merken = () => { try { const u = adresse(); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) { /* gesperrt */ } };

        /** Wo stehst du, und was fehlt zum naechsten Platz? */
        function lageHtml(liste, laeuft) {
            const ich = lesen(NAME_SPEICHER) || '', i = ich ? liste.findIndex(e => gleich(e.name, ich)) : -1;
            let t;
            if (!liste.length) t = laeuft ? '<b>Der erste Platz ist noch frei.</b> Ein gelöstes Rätsel genügt.' : 'In diesem Monat hat niemand gespielt.';
            else if (i === 0) t = '<b>Du führst!</b>' + (liste[1] ? ' Vorsprung auf ' + esc(liste[1].name) + ': ' + (liste[0].punkte - liste[1].punkte) + '.' : '');
            else if (i > 0) t = '<b>Du bist ' + (i + 1) + '.</b> Mit ' + (liste[i - 1].punkte + 1) + ' gelösten Rätseln überholst du ' + esc(liste[i - 1].name) + '.';
            else if (laeuft) t = '<b>Du bist noch nicht dabei.</b> Ab ' + (liste[0].punkte + 1) + ' gelösten Rätseln übernimmst du die Spitze.';
            else return '';
            return '<p class="tk-lage">' + t + '</p>';
        }
        /** Podest; freie Plaetze laden zum Spielen ein. */
        function podestHtml(liste, neu, laeuft) {
            const stufe = i => {
                const e = liste[i], medaille = ['🥇', '🥈', '🥉'][i];
                if (!e && !laeuft) return '<span></span>';
                const wer = e ? '<i aria-hidden="true">' + medaille + '</i><b>' + esc(e.name) + '</b><small>' + wort(e.punkte) + (e.datum ? ' · ' + e.datum.slice(0, 6) : '') + '</small>' : '<i aria-hidden="true">' + medaille + '</i><b>noch frei</b><small>Hol ihn dir!</small>';
                return e ? '<button type="button" class="ot-stufe p' + (i + 1) + '" data-tk-person="' + esc(e.name) + '"><span class="ot-stufe-wer">' + wer + '</span><span class="ot-stufe-block"><em>' + (i + 1) + '</em></span></button>'
                    : '<a class="ot-stufe frei p' + (i + 1) + '" href="' + SEITE_SPIEL + '&modus=' + s.modus + '"><span class="ot-stufe-wer">' + wer + '</span><span class="ot-stufe-block"><em>' + (i + 1) + '</em></span></a>';
            };
            return '<div class="ot-podest tk-podest' + (neu ? ' lebt' : '') + '" style="--ab:0ms"><div class="ot-podest-reihe">' + stufe(1) + stufe(0) + stufe(2) + '</div></div>';
        }
        function zeichne() {
            wurzel.querySelectorAll('.tk-modi [data-tk-modus]').forEach(b => { const an = b.dataset.tkModus === s.modus; b.classList.toggle('aktiv', an); b.setAttribute('aria-selected', String(an)); });
            const zeilen = s.zeilen || [], jetzt = monatJetzt(), d = auswerten(zeilen, s.modus, s.monat, 100), allzeit = s.monat === 'allzeit';
            // Der gewaehlte Monat kann in dieser Spielart fehlen - dann der laufende.
            if (!allzeit && s.monat && !d.monate.some(m => m.wert === s.monat)) { s.monat = ''; return zeichne(); }
            const wahl = allzeit ? 'allzeit' : d.monatSchluessel, liste = allzeit ? d.allzeit : d.monat, laeuft = allzeit || d.aktuell, ich = lesen(NAME_SPEICHER) || '';
            const monate = d.monate.map(m => m.wert), i = monate.indexOf(wahl), n = new Date(), rest = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate() - n.getDate();
            const neu = s.gezeigt !== s.modus + wahl; s.gezeigt = s.modus + wahl;
            const pfeil = (ziel, zeichen, titel) => '<button type="button" class="tk-nav-knopf" data-tk-monat="' + (ziel || '') + '" aria-label="' + titel + '" title="' + titel + '"' + (ziel ? '' : ' disabled') + '>' + zeichen + '</button>';
            const spitze = liste.length ? liste[0].punkte : 1, rekord = d.allzeit[0], sieger = monatssieger(zeilen, s.modus);
            inhalt.innerHTML = '<div class="tk-liste-raster"><section class="tk-bestenliste glass-card"><div class="tk-liste-kopf"><div class="tk-monatwahl">' + pfeil(allzeit ? '' : monate[i + 1], '‹', 'Früherer Monat')
                + '<select data-tk="monat" aria-label="Zeitraum">' + d.monate.map(m => '<option value="' + esc(m.wert) + '"' + (m.wert === wahl ? ' selected' : '') + '>' + esc(m.name) + '</option>').join('') + '<option value="allzeit"' + (allzeit ? ' selected' : '') + '>Allzeit</option></select>'
                + pfeil(allzeit ? '' : monate[i - 1], '›', 'Späterer Monat') + '</div><span class="tk-frist">' + (allzeit ? 'bestes Ergebnis je Name' : !d.aktuell ? 'abgeschlossen' : rest ? 'noch ' + rest + (rest === 1 ? ' Tag' : ' Tage') : 'letzter Tag!') + '</span></div>'
                + podestHtml(liste, neu, laeuft) + lageHtml(liste, laeuft)
                + (liste.length > 3 ? '<ol class="tk-raenge">' + liste.slice(3, 50).map((e, k) => '<li><button type="button" data-tk-person="' + esc(e.name) + '"' + (gleich(e.name, ich) ? ' class="du"' : '') + (e.datum ? ' title="' + esc('aufgestellt am ' + e.datum + (e.uhrzeit ? ' um ' + e.uhrzeit : '')) + '"' : '') + '><span class="tk-platz">' + (k + 4) + '.</span><span class="tk-name">' + esc(e.name) + '</span><span class="tk-rang-balken"><i style="width:' + (e.punkte / spitze * 100).toFixed(1) + '%"></i></span><b>' + e.punkte + '</b></button></li>').join('') + '</ol>' : '')
                + '<div class="tk-ende-knoepfe tk-liste-fuss"><a class="btn btn-primary" href="' + SEITE_SPIEL + '&modus=' + s.modus + '">Jetzt spielen →</a>' + (liste.length ? '<button type="button" class="ot-knopf" data-tk-teilen>' + TEILEN + '<span>Rangliste teilen</span></button>' : '') + '</div></section>'
                + '<aside class="tk-neben">' + (rekord ? '<button type="button" class="tk-rekordkarte glass-card" data-tk-person="' + esc(rekord.name) + '"><small>Rekord aller Zeiten</small><b>' + rekord.punkte + '</b><span>' + esc(rekord.name) + (rekord.datum ? '<em>' + esc(rekord.datum) + '</em>' : '') + '</span></button>' : '')
                + '<section class="tk-bestenliste glass-card"><h3>Monatssieger</h3>' + (sieger.length ? '<ol class="tk-sieger">' + sieger.slice(0, 24).map(m => '<li><button type="button" data-tk-monat="' + m.monat + '"' + (m.monat === wahl ? ' class="an"' : '') + '><small>' + esc(monatName(m.monat)) + '</small><span>🥇 ' + esc(m.name) + '</span><b>' + m.punkte + '</b></button></li>').join('') + '</ol>'
                    : '<p class="tk-leer">Der erste Monatssieger steht am Monatsende fest.</p>') + '</section></aside></div>'
                + '<p class="tk-fuss">Je Name zählt das beste Ergebnis. Bei Gleichstand steht vorne, wer die Punkte zuerst erreicht hat. Ein Klick auf einen Namen zeigt alle Monate.</p>';
            merken();
        }

        /** Alle Monate einer Person in beiden Spielarten. */
        function personZeigen(name, herkunft) {
            const eigene = (s.zeilen || []).concat(eigeneEintraege).filter(e => gleich(e.name, name));
            if (!eigene.length) { s.person = ''; merken(); return; }
            s.person = eigene[0].name; merken();
            const teil = modus => {
                const von = eigene.filter(e => e.modus === modus), je = new Map();
                von.forEach(e => je.set(e.monat, Math.max(je.get(e.monat) || 0, e.punkte)));
                if (!je.size) return '<section><h3>' + MODI[modus].titel + '</h3><p class="tk-leer">Noch kein Eintrag.</p></section>';
                const monate = [...je.keys()].sort().slice(-12), best = Math.max(...je.values()), platz = auswerten(s.zeilen, modus, '', 1e6).allzeit.findIndex(e => gleich(e.name, name)) + 1, siege = monatssieger(s.zeilen, modus).filter(m => gleich(m.name, name)).length;
                return '<section><h3>' + MODI[modus].titel + '</h3><div class="tk-zahlen"><div><b>' + best + '</b><span>Bestwert</span></div><div><b>' + platz + '.</b><span>Allzeit</span></div><div><b>' + siege + '×</b><span>Monatssieg</span></div></div>'
                    + '<div class="tk-monatsbalken">' + monate.map(m => '<span title="' + esc(monatName(m)) + ': ' + je.get(m) + '"><b>' + je.get(m) + '</b><i class="' + (je.get(m) === best ? 'best' : '') + '" style="height:' + Math.max(6, je.get(m) / best * 100).toFixed(0) + '%"></i><small>' + MONATSNAMEN[Number(m.slice(5)) - 1].slice(0, 3) + '<br>' + m.slice(2, 4) + '</small></span>').join('') + '</div></section>';
            };
            const f = document.createElement('div');
            f.className = 'modal tk-person'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', s.person);
            f.innerHTML = '<div class="modal-overlay" data-zu></div><div class="modal-content glass-card"><button type="button" class="close-btn" data-zu aria-label="Schliessen">&times;</button><h2>' + esc(s.person) + '</h2><div class="tk-person-teile">' + teil('leiter') + teil('sprint') + '</div></div>';
            const zu = () => { f.remove(); document.body.style.overflow = ''; s.person = ''; merken(); const k = herkunft && [...inhalt.querySelectorAll('[data-tk-person]')].find(x => x.dataset.tkPerson === herkunft); if (k) k.focus({ preventScroll: true }); };
            f.addEventListener('click', ev => { if (ev.target.closest('[data-zu]')) zu(); });
            f.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); if (ev.key === 'Tab') { ev.preventDefault(); f.querySelector('.close-btn').focus(); } });
            document.body.appendChild(f); document.body.style.overflow = 'hidden';
            f.querySelector('.close-btn').focus({ preventScroll: true });
        }
        wurzel.addEventListener('click', ev => {
            const m = ev.target.closest('.tk-modi [data-tk-modus]'), mo = ev.target.closest('[data-tk-monat]'), pe = ev.target.closest('[data-tk-person]'), te = ev.target.closest('[data-tk-teilen]');
            if (m) { s.modus = m.dataset.tkModus; if (s.zeilen !== undefined) zeichne(); }
            else if (mo && mo.dataset.tkMonat) { s.monat = mo.dataset.tkMonat; zeichne(); }
            else if (pe) personZeigen(pe.dataset.tkPerson, pe.dataset.tkPerson);
            else if (te) {
                const d = auswerten(s.zeilen, s.modus, s.monat, 3), all = s.monat === 'allzeit';
                teilen('🏆 ' + MODI[s.modus].titel + ' · ' + (all ? 'Allzeit' : d.monatName) + '\n' + (all ? d.allzeit : d.monat).map((e, i) => ['🥇', '🥈', '🥉'][i] + ' ' + e.name + ' – ' + e.punkte).join('\n') + '\nSchaffst du mehr?', adresse().href, te);
            }
        });
        wurzel.addEventListener('change', ev => { if (ev.target.matches('[data-tk="monat"]')) { s.monat = ev.target.value; zeichne(); } });
        rangLaden().then(z => { s.zeilen = z || []; zeichne(); if (s.person) personZeigen(s.person); });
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
        document.querySelectorAll('.taktik-tag').forEach(w => {
            if (w.dataset.tkGestartet || new URLSearchParams(location.search).get('page')) return;   // nur auf der Startseite
            w.dataset.tkGestartet = '1';
            TagKarte(w);
        });
        document.querySelectorAll('.taktik-bestenliste').forEach(w => {
            if (w.dataset.tkGestartet) return;
            w.dataset.tkGestartet = '1';
            w._liste = Bestenseite(w);
        });
    }
    window.Taktik = { los, sanDeutsch, bonusFuer, Ton, comboStufe, miniBrett, tagSerie, tagDazu, monatssieger };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los);
    else los();
})();
