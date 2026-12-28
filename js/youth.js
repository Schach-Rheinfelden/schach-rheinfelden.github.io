/* ═══════════════════════════════════════════════════════════════════════
   Jugendseite (youth.html)
   ═══════════════════════════════════════════════════════════════════════
 * Drei Quellen, alle aus dem Google Sheet:
 *   youth.csv    die festen Abschnitte (Treff, Ligen, Schulen ...)
 *   events.csv   Termine mit der Kategorie "Jugend"
 *   news.csv     Beitraege mit der Kategorie "Jugend"
 *
 * Termine und News stehen als Block "Was laeuft" gleich unter dem ersten
 * Abschnitt. Gepflegt wird dafuer nichts: Es genuegt, dass in der Spalte
 * "category" das Wort Jugend steht (auch zusammen mit anderen: "Jugend, Turnier").
 * Fehlt beides, erscheint der Block gar nicht.
 *
 * Beitraege und Termine oeffnen sich hier in einem Fenster - man bleibt auf der Seite.
 * Direkte Links: youth.html?newsId=7 bzw. youth.html?eventId=8
 */
(function () {
    'use strict';

    const KATEGORIE = 'jugend';
    const MAX_TERMINE = 4, MAX_NEWS = 3, MAX_ZULETZT = 2;
    let termine = [], news = [];

    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    async function blatt(url) {
        const r = await window.fetchCSVSource(url);
        if (!r || !r.ok) throw new Error(url + ' fehlt');
        const zeilen = parseCSVShared(await window.fetchTextWithEncoding(r)), kopf = (zeilen[0] || []).map(h => h.trim());
        return zeilen.slice(1).filter(z => z.length > 1).map(z => Object.fromEntries(kopf.map((k, i) => [k, String(z[i] || '').trim()])));
    }
    const istJugend = o => String(o.category || '').split(',').some(t => t.trim().toLowerCase() === KATEGORIE);
    const tag = o => { const d = window.parseDateSortable(o.date); return d instanceof Date ? d.getTime() : Number(d) || 0; };
    const datum = o => window.parseDate(o.date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

    /* ── Feste Abschnitte ────────────────────────────────────────────── */
    function karte(z) {
        const bild = z.image, k = document.createElement('div');
        k.className = 'youth-card' + (bild ? ' has-media' : '');
        // Der Alternativtext kommt aus dem Titel, damit keine weitere Spalte noetig ist.
        k.innerHTML = (bild ? '<img class="youth-media" src="' + esc(bild) + '" alt="' + esc(z.title) + '" loading="lazy" decoding="async">' : '')
            + '<div class="youth-icon">' + (z.icon || '♟️') + '</div><div class="youth-content"><h2>' + z.title + '</h2><div>' + (z.content || '') + '</div></div>';
        return k;
    }

    /* ── Was laeuft: Termine und News ────────────────────────────────── */
    // Farbe aus der Spalte "color", genau wie auf der Startseite und im Archiv.
    const farbStil = o => window.getEventCardColorStyles ? window.getEventCardColorStyles(o.color).cardStyle : '';
    const bildStil = u => 'background-image:url("' + String(window.formatImageUrl ? window.formatImageUrl(u) : u).replace(/["'()\\\s]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')) + '")';
    function terminZeile(t, vorbei) {
        const zeit = window.formatEventTimeDisplay ? window.formatEventTimeDisplay(t).replace(/^🕒\s*/, '') : t.time;
        return '<button type="button" class="yj-termin' + (vorbei ? ' vorbei' : '') + '" style="' + esc(farbStil(t)) + '" data-termin="' + esc(t.id) + '"><span class="event-date-box">' + window.formatEventDateBox(t) + '</span>'
            + '<span class="yj-text"><b>' + esc(t.title) + '</b>' + (zeit ? '<small>' + esc(zeit) + '</small>' : '') + (t.location ? '<small>' + esc(t.location) + '</small>' : '') + '</span></button>';
    }
    function newsZeile(n) {
        const text = window.getPreviewText ? window.getPreviewText(n.content, { hasGallery: !!n.gallery }) : '';
        return '<button type="button" class="yj-news' + (n.image ? ' mit-bild' : '') + '" style="' + esc(farbStil(n)) + '" data-news="' + esc(n.id) + '">' + (n.image ? '<span class="yj-bild" style="' + esc(bildStil(n.image)) + '" aria-hidden="true"></span>' : '')
            + '<span class="yj-text"><small>' + esc(datum(n)) + (n.author ? ' · ' + esc(n.author) : '') + '</small><b>' + esc(n.title) + '</b><span class="yj-vorschau">' + text + '</span></span></button>';
    }
    function aktuell() {
        const kommend = termine.filter(t => !window.istVergangenerTermin(t)).sort((a, b) => tag(a) - tag(b));
        const vorbei = termine.filter(t => window.istVergangenerTermin(t)).sort((a, b) => tag(b) - tag(a));
        const neu = news.slice().sort((a, b) => tag(b) - tag(a)).slice(0, MAX_NEWS);
        if (!termine.length && !neu.length) return null;
        // Steht wenig an, zeigen die letzten Termine, dass hier etwas laeuft.
        const rueck = kommend.length < 2 ? vorbei.slice(0, MAX_ZULETZT) : [];
        const b = document.createElement('section');
        b.className = 'yj-aktuell' + (termine.length && neu.length ? '' : ' eins');
        b.setAttribute('aria-label', 'Aktuelles aus der Jugend');
        b.innerHTML = (termine.length ? '<div class="yj-spalte"><div class="yj-kopf"><h2>Jugendtermine</h2><a href="events-archive.html?kategorie=Jugend">Alle ansehen →</a></div>'
            + (kommend.length ? kommend.slice(0, MAX_TERMINE).map(t => terminZeile(t)).join('') : '<p class="yj-leer">Zurzeit ist kein neuer Jugendtermin eingetragen.</p>')
            + (rueck.length ? '<h3>Zuletzt</h3>' + rueck.map(t => terminZeile(t, true)).join('') : '') + '</div>' : '')
            + (neu.length ? '<div class="yj-spalte"><div class="yj-kopf"><h2>News aus der Jugend</h2><a href="news-archive.html?kategorie=Jugend">Alle ansehen →</a></div>' + neu.map(newsZeile).join('') + '</div>' : '');
        return b;
    }

    /* ── Fenster ─────────────────────────────────────────────────────── */
    let vorher = null;
    function auf(id) { vorher = document.activeElement; $(id).classList.remove('hidden'); document.body.style.overflow = 'hidden'; const x = $(id).querySelector('.close-btn'); if (x) x.focus(); }
    function zu(id) { const m = $(id); if (!m || m.classList.contains('hidden')) return; m.classList.add('hidden'); document.body.style.overflow = ''; if (vorher && vorher.isConnected) vorher.focus(); }
    window.closeNewsModal = () => zu('news-modal');
    window.closeEventModal = () => { zu('event-modal'); window.offenerTermin = null; };
    document.addEventListener('keydown', e => {
        const bild = document.querySelector('.bb-offen, #bild-betrachter:not([hidden]):not(.hidden)');
        if (e.key === 'Escape' && !bild) { window.closeNewsModal(); window.closeEventModal(); }
    });

    const SYMBOL = {
        teilen: 'M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z',
        speichern: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4',
        bild: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z'
    };
    const knopf = (art, text, id) => '<button type="button" class="btn btn-secondary yj-knopf" data-art="' + art + '"' + (id ? ' id="' + id + '"' : '') + '><svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="' + SYMBOL[art] + '"/></svg>' + text + '</button>';

    function newsAuf(id) {
        const n = news.find(x => x.id === String(id));
        if (!n) return;
        const k = $('modal-body');
        k.innerHTML = (window.renderModalHeaderImage ? window.renderModalHeaderImage(n) : '')
            + '<div class="modal-head"><div class="modal-head-text"><span class="news-date">' + esc(datum(n)) + (n.author ? ' 👤 ' + esc(n.author) : '') + '</span><h2 style="margin-bottom:0.5rem;font-size:2rem;">' + esc(n.title) + '</h2></div>' + knopf('teilen', 'Teilen') + '</div>'
            + '<div class="news-text" style="font-size:1.1rem;">' + window.formatTextContent(n.content) + '</div>' + (window.renderGalleryHTML ? window.renderGalleryHTML(n.gallery, '') : '');
        k.querySelector('[data-art="teilen"]').onclick = () => window.shareContent(n.title, 'Lies diese News auf unserer Website!', window.buildShareUrl('news', n.id));
        auf('news-modal');
    }
    function terminAuf(id) {
        const t = termine.find(x => x.id === String(id));
        if (!t) return;
        window.offenerTermin = t;      // "Als Bild" in shared.js nimmt den offenen Termin
        const k = $('event-modal-body'), farbe = window.parseEventColor ? window.parseEventColor(t.color) : null;
        $('event-modal').classList.toggle('modal-vergangen', window.istVergangenerTermin(t));
        k.closest('.modal-content').style.borderTop = farbe ? '4px solid ' + farbe : '';
        k.innerHTML = (window.renderModalHeaderImage ? window.renderModalHeaderImage(t) : '')
            + '<div class="modal-head"><div class="modal-head-text"><div class="yj-meta" style="color:' + (farbe || 'var(--accent-color)') + '">' + window.formatEventMetaHeader(t) + '</div><h2 style="margin-bottom:0.5rem;font-size:2rem;">' + esc(t.title) + '</h2></div>' + knopf('teilen', 'Teilen') + '</div>'
            + (t.location ? '<p class="yj-ort">📍 ' + (t.locationUrl ? '<a href="' + esc(t.locationUrl) + '" target="_blank" rel="noopener">' + esc(t.location) + '</a>' : esc(t.location)) + '</p>' : '')
            + (t.content ? '<div class="news-text" style="font-size:1.1rem;line-height:1.6;">' + window.formatTextContent(t.content) + '</div>' : '') + (window.renderGalleryHTML ? window.renderGalleryHTML(t.gallery, '') : '')
            + '<div class="modal-aktionen">' + knopf('speichern', 'Termin speichern') + knopf('bild', 'Als Bild', 'termin-bild-btn') + '</div>';
        k.querySelector('[data-art="teilen"]').onclick = () => window.shareContent(t.title, 'Sieh dir diesen Termin auf unserer Website an!', window.buildShareUrl('event', t.id));
        k.querySelector('[data-art="speichern"]').onclick = () => window.generateICSFromEvents([t], (window.bildDateiname ? window.bildDateiname(t.title, 'jugendtermin') : 'jugendtermin') + '.ics');
        k.querySelector('[data-art="bild"]').onclick = () => window.teileTerminAlsBild(t.id);
        auf('event-modal');
    }

    /* ── Start ───────────────────────────────────────────────────────── */
    async function start() {
        const feld = $('youth-container');
        const jahr = $('current-year');
        if (jahr) jahr.textContent = new Date().getFullYear();
        // Faellt eine Quelle aus, erscheinen die anderen trotzdem.
        const [fest, t, n] = await Promise.all([blatt('data/youth.csv').catch(e => { console.error(e); return null; }), blatt('data/events.csv').catch(() => []), blatt('data/news.csv').catch(() => [])]);
        termine = t.filter(istJugend); news = n.filter(istJugend);
        const karten = (fest || []).filter(z => z.title).map(karte), block = aktuell();
        feld.innerHTML = '';
        karten.forEach(k => feld.appendChild(k));
        if (!karten.length) feld.innerHTML = '<p>' + (fest ? 'Keine Jugend-Informationen verfügbar.' : 'Fehler beim Laden der Jugend-Informationen.') + '</p>';
        if (block) feld.insertBefore(block, feld.children[1] || null);
        if (typeof initScrollAnimations === 'function') initScrollAnimations();
        feld.addEventListener('click', e => {
            const a = e.target.closest('[data-news]'), b = e.target.closest('[data-termin]');
            if (a) newsAuf(a.dataset.news); else if (b) terminAuf(b.dataset.termin);
        });
        const p = new URLSearchParams(location.search);
        if (p.get('newsId')) newsAuf(p.get('newsId')); else if (p.get('eventId')) terminAuf(p.get('eventId'));
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
