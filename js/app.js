// parseDate wird zentral in shared.js definiert (flexibles Datums-Parsing).

/**
 * Schach Rheinfelden - No-Database-CMS Logic
 * Alle Daten werden asynchron aus dem /data Ordner geladen.
 */

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

let globalNewsData = [];
let globalEventsData = [];
let globalTournamentsData = [];
let globalMembersData = [];
// Wie viele News die Startseite zeigt. Desktop: 2 Reihen à 3, Tablet: 3 Reihen à 2,
// Handy: eine Reihe zum Wischen (siehe #news-container in style.css).
const NEWS_AUF_STARTSEITE = 6;
let currentNewsLimit = NEWS_AUF_STARTSEITE;
let currentCategory = 'Alle';
let currentEventCategory = 'Alle';
let currentMemberCountry = 'Alle';
let showingPastEvents = false;

// Premium Schach-Bilder als Fallback
const fallbackImages = [
    'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1580541832626-2a7131ee809f?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1560174038-da43ac74f01b?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1610682136054-ff477dcb2d60?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1586165368502-1bad197a6461?auto=format&fit=crop&w=600&q=80'
];

// Theme Initialisierung

// Haupt-Initialisierung
async function initApp() {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const pageParam = urlParams.get('page');

        // Daten parallel laden
        const [infoData, newsData, eventsData, membersData, pagesData] = await Promise.all([
            fetchInfoCSV('./data/info.csv'),
            fetchDataCSV('./data/news.csv'),
            fetchDataCSV('./data/events.csv'),
            fetchCSV('./data/members.csv'),
            fetchDataCSV('./data/pages.csv').catch(() => [])
        ]);

        // Dynamisches Menü aufbauen wird zentral für alle Seiten durch shared.js (initDynamicMenu) erledigt!


        if (pageParam) {
            // Navigation Links so anpassen, dass sie auf die index.html zurückführen
            document.querySelectorAll('.nav-links a').forEach(link => {
                const href = link.getAttribute('href');
                if (href && href.startsWith('#')) {
                    link.setAttribute('href', 'index.html' + href);
                }
            });

            document.getElementById('home-content').style.display = 'none';
            const dynamicContainer = document.getElementById('dynamic-page');
            dynamicContainer.style.display = 'block';

            const pageInfo = pagesData.find(p => p.id === pageParam);
            const contentDiv = document.getElementById('dynamic-page-content');

            if (pageInfo) {
                const isCustomLayout = /<[a-z][\s\S]*>/i.test(pageInfo.content) || pageInfo.content.includes('tournament-hero-banner');
                if (isCustomLayout) {
                    contentDiv.innerHTML = `
                        <div class="fade-in-up visible" style="padding: 1rem 0 3rem 0;">
                            <h1 class="section-title" style="margin-bottom: 2rem;">${pageInfo.title}</h1>
                            ${pageInfo.content}
                            <div style="text-align: center; margin-top: 3.5rem; margin-bottom: 2rem;">
                                <a href="index.html" class="btn btn-secondary">Zurück zur Startseite</a>
                            </div>
                        </div>
                    `;
                } else {
                    contentDiv.innerHTML = `
                        <div class="glass-card fade-in-up" style="padding: 4rem 2rem;">
                            <h1 class="section-title" style="margin-bottom: 2rem;">${pageInfo.title}</h1>
                            <div class="news-text" style="font-size: 1.1rem;">${window.formatTextContent(pageInfo.content)}</div>
                            <a href="index.html" class="btn btn-secondary" style="margin-top: 3rem;">Zurück zur Startseite</a>
                        </div>
                    `;
                }
                Array.from(contentDiv.querySelectorAll('script')).forEach(oldScript => {
                    const newScript = document.createElement('script');
                    Array.from(oldScript.attributes).forEach(attr => newScript.setAttribute(attr.name, attr.value));
                    newScript.appendChild(document.createTextNode(oldScript.innerHTML));
                    oldScript.parentNode.replaceChild(newScript, oldScript);
                });
            } else {
                contentDiv.innerHTML = `
                    <div class="glass-card fade-in-up" style="text-align: center; padding: 4rem 2rem;">
                        <h1>Seite nicht gefunden</h1>
                        <p class="news-text">Die angeforderte Seite existiert nicht.</p>
                        <a href="index.html" class="btn btn-secondary" style="margin-top: 2rem;">Zurück zur Startseite</a>
                    </div>
                `;
            }
            renderInfo(infoData);
            const cyEl = document.getElementById('current-year');
            if (cyEl) cyEl.textContent = new Date().getFullYear();
            initScrollAnimations();
            // Turnier-Fenster auch ueber einer Unterseite: ?page=...&tournament=4
            const turnierAufSeite = urlParams.get('tournament');
            if (turnierAufSeite) window.openTournamentModal(/^\d+$/.test(turnierAufSeite.trim()) ? parseInt(turnierAufSeite, 10) : turnierAufSeite.trim());
            return;
        }


        // Rendering-Funktionen aufrufen
        globalNewsData = newsData;
        globalEventsData = eventsData;
        renderInfo(infoData);
        initNewsFilter();
        renderNews();
        renderGallery();
        renderTeams();
        renderTournaments();
        initGuestbook();
        initEventsFilter();
        renderEvents();
        platziereRaetsel();
        renderMembers(membersData);

        loadQuote();

        // Footer-Jahr setzen (sofern vorhanden)
        const currentYearEl = document.getElementById('current-year');
        if (currentYearEl) currentYearEl.textContent = new Date().getFullYear();

        // Animationen initialisieren
        initScrollAnimations();

        const newsParam = urlParams.get('news') || urlParams.get('newsId');
        const eventParam = urlParams.get('event') || urlParams.get('eventId');
        const tournamentParam = urlParams.get('tournament');
        if (newsParam) setTimeout(() => window.openNewsModal(parseInt(newsParam)), 100);
        if (eventParam) setTimeout(() => window.openEventModal(parseInt(eventParam)), 100);
        if (tournamentParam) openTournamentFromUrl(tournamentParam);

        // Anker-Ziel nach dem dynamischen Nachladen erneut ansteuern.
        // (Mobile: Inhalte werden async injiziert, die Seite wächst -> der erste Sprung verrutscht.)
        if (window.location.hash && window.location.hash.length > 1) {
            const targetId = decodeURIComponent(window.location.hash.substring(1));
            const scrollToTarget = (smooth) => {
                const el = document.getElementById(targetId);
                if (el) el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
            };
            [300, 800, 1500].forEach((delay, i) => setTimeout(() => scrollToTarget(i > 0), delay));
        }

    } catch (error) {
        console.error('Fehler beim Laden der Daten:', error);
        alert('Die Inhalte konnten nicht geladen werden (' + (error && error.message ? error.message : error) + '). Bitte stelle sicher, dass du die Seite über einen lokalen Server startest (z.B. VSCode Live Server).');
    }
}

// Oeffnet ein Turnier-Modal anhand der URL (?tournament=<id>).
// Wartet dabei kurz, bis tournaments.csv geladen ist - sonst wuerde ein
// direkter Aufruf ins Leere laufen (Daten noch nicht da).
function openTournamentFromUrl(rawId) {
    const id = /^\d+$/.test(String(rawId).trim()) ? parseInt(rawId, 10) : String(rawId).trim();
    let versuche = 0;
    const versuchen = () => {
        versuche++;
        const geladen = Array.isArray(globalTournamentsData) && globalTournamentsData.length > 0;
        if (geladen && typeof window.openTournamentModal === 'function') {
            window.openTournamentModal(id);
            return;
        }
        if (versuche < 40) setTimeout(versuchen, 150); // max. ca. 6 Sekunden
        else if (typeof window.openTournamentModal === 'function') window.openTournamentModal(id); // laedt selbst nach
    };
    setTimeout(versuchen, 100);
}

// Entfernt Modal-Parameter aus der Adresszeile, sobald ein Modal geschlossen
// wird. Sonst bliebe z. B. ?tournament=1 stehen, obwohl nichts mehr offen ist -
// beim Kopieren des Links oder Neuladen wuerde sich das Modal erneut oeffnen.
function clearModalUrlParams() {
    try {
        const url = new URL(window.location.href);
        let veraendert = false;
        ['tournament', 'news', 'newsId', 'event', 'eventId'].forEach(p => {
            if (url.searchParams.has(p)) {
                url.searchParams.delete(p);
                veraendert = true;
            }
        });
        if (veraendert) {
            const neu = url.pathname + (url.searchParams.toString() ? '?' + url.searchParams.toString() : '') + url.hash;
            history.replaceState(null, '', neu);
        }
    } catch (e) { /* Adresszeile aufraeumen ist optional */ }
}

// Hilfsfunktion für Initialien
window.getInitials = function (name) {
    if (!name) return '';
    return name.split(' ').filter(n => n.length > 0).map(n => n[0] + '.').join(' ');
};

/* window.shareContent und window.buildShareUrl stehen jetzt in js/shared.js.
   shared.js laedt auf jeder Seite vor app.js, also sind beide hier bereits
   vorhanden - und jede Seite (auch die Bestenliste) nutzt dieselbe Fassung. */


function parseCSV(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.substring(1);
    const result = [];
    let row = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (inQuotes) {
            if (char === '"') {
                if (i + 1 < text.length && text[i + 1] === '"') { current += '"'; i++; }
                else { inQuotes = false; }
            } else { current += char; }
        } else {
            if (char === '"') { inQuotes = true; }
            else if (char === ';') { row.push(current); current = ''; }
            else if (char === '\n') {
                row.push(current);
                if (row.length > 0 && !(row.length === 1 && row[0].trim() === '')) result.push(row);
                row = []; current = '';
            } else if (char === '\r') { }
            else { current += char; }
        }
    }
    if (current || row.length > 0) { row.push(current); result.push(row); }
    return result;
}

async function fetchDataCSV(url) {
    const response = await (window.fetchCSVSource ? window.fetchCSVSource(url) : fetch(url));
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status} fetching ${url}`);

    const text = await window.fetchTextWithEncoding(response);
    const rows = parseCSV(text);
    if (rows.length < 2) return [];

    const headers = rows[0].map(h => (h || '').trim().replace(/^"|"$/g, ''));
    const data = [];

    for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (row.length === 0 || (row.length === 1 && !row[0])) continue;
        const obj = {};
        headers.forEach((header, index) => {
            let val = row[index] !== undefined ? row[index].trim().replace(/^"|"$/g, '') : '';
            if (header === 'gallery' && val) {
                val = window.parseGalleryString ? window.parseGalleryString(val) : [val];
            }
            if (header === 'id' && !isNaN(parseInt(val)) && String(parseInt(val)) === val) {
                val = parseInt(val);
            }
            obj[header] = val;
        });
        data.push(obj);
    }
    return data;
}

async function fetchInfoCSV(url) {
    const response = await (window.fetchCSVSource ? window.fetchCSVSource(url) : fetch(url));
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status} fetching ${url}`);

    const text = await window.fetchTextWithEncoding(response);
    const rows = parseCSV(text);

    const info = {};
    for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (row.length >= 2) {
            const keyPath = (row[0] || '').trim().replace(/^"|"$/g, '');
            const val = (row[1] || '').trim().replace(/^"|"$/g, '');
            if (!keyPath) continue;

            const parts = keyPath.split('.');
            let current = info;
            for (let j = 0; j < parts.length - 1; j++) {
                const part = parts[j];
                const partLower = part.toLowerCase();
                if (!current[part]) current[part] = {};
                if (!current[partLower]) current[partLower] = current[part];
                current = current[part];
            }
            const lastPart = parts[parts.length - 1];
            current[lastPart] = val;
            current[lastPart.toLowerCase()] = val;
        }
    }

    function convertToArray(obj) {
        if (typeof obj === 'object' && obj !== null) {
            const keys = Object.keys(obj);
            if (keys.length > 0 && keys.every(k => !isNaN(parseInt(k)))) {
                const arr = [];
                for (let k in obj) {
                    arr[parseInt(k) - 1] = convertToArray(obj[k]);
                }
                return arr.filter(x => x !== undefined); // Remove holes
            }
            for (let k in obj) {
                obj[k] = convertToArray(obj[k]);
            }
        }
        return obj;
    }

    return convertToArray(info);
}

// Hilfsfunktion für Fetch
async function fetchJSON(url) {
    const separator = url.includes('?') ? '&' : '?';
    const response = await fetch(url + separator + 't=' + new Date().getTime(), { cache: 'no-store' });
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status} fetching ${url}`);
    }
    return await response.json();
}

async function fetchCSV(url) {
    const response = await (window.fetchCSVSource ? window.fetchCSVSource(url) : fetch(url));
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status} fetching ${url}`);
    }
    const text = await window.fetchTextWithEncoding(response);
    const rows = parseCSV(text);
    if (rows.length < 2) return [];

    const data = [];
    let rawHeaders = rows[0].map(h => (h || '').trim().replace(/^"|"$/g, ''));
    let headers = [];
    let startIndex = 1;
    let globalSettings = {};

    const hasCombinedSettings = rawHeaders.some(h => /\s+(ja|nein)$/i.test(h));
    if (hasCombinedSettings) {
        headers = rawHeaders.map(h => {
            const match = h.match(/\s+(ja|nein)$/i);
            const cleaned = h.replace(/\s+(ja|nein)$/i, '').trim();
            let key = cleaned.toLowerCase();
            if (cleaned === 'Team') key = 'Team';
            if (cleaned === 'ELO') key = 'elo';
            if (cleaned === 'DWZ') key = 'dwz';
            if (match) {
                globalSettings[key] = match[1].toLowerCase() === 'ja';
            }
            return cleaned;
        });
        startIndex = 1;
    } else {
        headers = rawHeaders;
        if (rows.length > 1) {
            const row2 = rows[1].map(v => (v || '').trim().replace(/^"|"$/g, '').toLowerCase());
            const isSettings = row2.some(v => v === 'ja' || v === 'nein');
            if (isSettings) {
                startIndex = 2;
                headers.forEach((header, index) => {
                    let key = header.toLowerCase();
                    if (header === 'Team') key = 'Team';
                    if (header === 'ELO') key = 'elo';
                    if (header === 'DWZ') key = 'dwz';
                    globalSettings[key] = row2[index] !== 'nein';
                });
            }
        }
    }

    for (let i = startIndex; i < rows.length; i++) {
        const values = rows[i].map(v => (v || '').trim().replace(/^"|"$/g, ''));
        if (values.length === 0 || (values.length === 1 && !values[0])) continue;
        const obj = {};
        headers.forEach((header, index) => {
            let val = values[index] !== undefined ? values[index] : '';
            if (header === 'id' && !isNaN(parseInt(val)) && String(parseInt(val)) === val) {
                val = parseInt(val);
            }
            obj[header] = val;
            obj[header.toLowerCase()] = val;
            if (header.toLowerCase() === 'enddate') obj.endDate = val;
            if (header.toLowerCase() === 'endtime') obj.endTime = val;
            if (header.toLowerCase() === 'locationurl') obj.locationUrl = val;
            if (header === 'Team') obj.Team = val;
            if (header === 'ELO') obj.elo = val;
            if (header === 'DWZ') obj.dwz = val;
        });
        data.push(obj);
    }

    data.globalSettings = globalSettings;
    data.headers = headers;
    return data;
}

// 0. Hamburger & Mobile Menu


// 0.5 Zitat laden
async function loadQuote() {
    try {
        const quotes = await fetchDataCSV('./data/quotes.csv');
        if (quotes && quotes.length > 0) {
            const r = quotes[Math.floor(Math.random() * quotes.length)];
            const textEl = document.getElementById('quote-text');
            const authorEl = document.getElementById('quote-author');
            if (textEl && authorEl) {
                textEl.innerHTML = `"${window.formatTextContent(r.text)}"`;
                const roleStr = r.role ? ` · ${r.role}` : '';
                authorEl.textContent = `— ${r.author}${roleStr}`;
            }
        }
    } catch (e) {
        document.getElementById('quote-container').style.display = 'none';
    }
}

// 1. Allgemeine Infos (Name, Training, Kontakt) rendern
function renderInfo(info) {
    // Header & Hero
    document.getElementById('nav-club-name').textContent = info.clubName;
    if (window.initTodayStatusBadge) window.initTodayStatusBadge(info, globalEventsData || []);

    // Check for custom hero media
    const heroSection = document.querySelector('.hero');
    if (heroSection && info.heroMedia && info.heroMedia.trim() !== '') {
        const mediaUrl = info.heroMedia.trim();
        const isYouTube = mediaUrl.includes('youtube.com') || mediaUrl.includes('youtu.be');
        const isVimeo = mediaUrl.includes('vimeo.com');
        const isVideoFile = /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(mediaUrl);

        if (isYouTube) {
            let videoId = '';
            if (mediaUrl.includes('v=')) {
                videoId = mediaUrl.split('v=')[1].split('&')[0];
            } else if (mediaUrl.includes('youtu.be/')) {
                videoId = mediaUrl.split('youtu.be/')[1].split('?')[0];
            }
            if (videoId) {
                const iframeHTML = `<iframe class="hero-bg-iframe" 
                    src="https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&controls=0&showinfo=0&modestbranding=1&cc_load_policy=3&iv_load_policy=3&rel=0" 
                    frameborder="0" allow="autoplay; fullscreen; compute-pressure"></iframe>`;
                heroSection.insertAdjacentHTML('afterbegin', iframeHTML);
                heroSection.style.background = 'linear-gradient(to right, var(--hero-overlay-1), var(--hero-overlay-2))';
            }
        } else if (isVimeo) {
            const vimeoId = mediaUrl.split('vimeo.com/')[1]?.split('?')[0];
            if (vimeoId) {
                const iframeHTML = `<iframe class="hero-bg-iframe" 
                    src="https://player.vimeo.com/video/${vimeoId}?background=1&autoplay=1&loop=1&byline=0&title=0" 
                    frameborder="0" allow="autoplay; fullscreen"></iframe>`;
                heroSection.insertAdjacentHTML('afterbegin', iframeHTML);
                heroSection.style.background = 'linear-gradient(to right, var(--hero-overlay-1), var(--hero-overlay-2))';
            }
        } else if (isVideoFile) {
            const extMatch = mediaUrl.match(/\.(mp4|webm|mov|m4v|ogg)/i);
            const ext = extMatch ? extMatch[1].toLowerCase() : 'mp4';
            const typeStr = ext === 'webm' ? 'video/webm' : (ext === 'ogg' ? 'video/ogg' : 'video/mp4');
            const videoHTML = `<video id="hero-bg-video" class="hero-bg-video" autoplay loop muted playsinline><source src="${mediaUrl}" type="${typeStr}"></video>`;
            heroSection.insertAdjacentHTML('afterbegin', videoHTML);
            heroSection.style.background = 'linear-gradient(to right, var(--hero-overlay-1), var(--hero-overlay-2))';
            const vid = document.getElementById('hero-bg-video');
            if (vid) {
                vid.muted = true;
                vid.play().catch(e => console.log("Autoplay prevented:", e));
            }
        } else {
            // Check if multiple image URLs are provided for a Slideshow
            let imageUrls = [];
            if (mediaUrl.includes('||')) {
                imageUrls = mediaUrl.split('||').map(item => item.split('|')[0].trim()).filter(u => u);
            } else if (mediaUrl.includes(',')) {
                imageUrls = mediaUrl.split(',').map(item => item.split('|')[0].trim()).filter(u => u);
            } else if (mediaUrl.includes(';')) {
                imageUrls = mediaUrl.split(';').map(item => item.split('|')[0].trim()).filter(u => u);
            } else {
                imageUrls = [mediaUrl];
            }

            if (imageUrls.length > 1) {
                const slideshowHTML = `
                    <div class="hero-slideshow">
                        ${imageUrls.map((url, idx) => `<div class="hero-slide ${idx === 0 ? 'active' : ''}" style="background: linear-gradient(to right, var(--hero-overlay-1), var(--hero-overlay-2)), url('${url}') no-repeat center center/cover;"></div>`).join('')}
                    </div>
                `;
                heroSection.insertAdjacentHTML('afterbegin', slideshowHTML);
                heroSection.style.background = 'transparent';

                // Rotate slides every 5 seconds
                const slides = heroSection.querySelectorAll('.hero-slide');
                let currentSlide = 0;
                setInterval(() => {
                    if (!slides.length) return;
                    slides[currentSlide].classList.remove('active');
                    currentSlide = (currentSlide + 1) % slides.length;
                    slides[currentSlide].classList.add('active');
                }, 5000);
            } else {
                heroSection.style.background = `linear-gradient(to right, var(--hero-overlay-1), var(--hero-overlay-2)), url('${imageUrls[0]}') no-repeat center center/cover`;
            }
        }
    }

    const heroTitleEl = document.getElementById('hero-title');
    if (heroTitleEl) heroTitleEl.innerHTML = `Willkommen beim <br><span class="accent">${info.clubName}</span>`;
    const heroSloganEl = document.getElementById('hero-slogan');
    if (heroSloganEl) heroSloganEl.innerHTML = window.formatTextContent(info.slogan);
    const footerClubNameEl = document.getElementById('footer-club-name');
    if (footerClubNameEl) footerClubNameEl.textContent = info.clubName;

    // Training
    const trainingContainer = document.getElementById('training-container');
    if (trainingContainer && Array.isArray(info.training)) {
        trainingContainer.innerHTML = info.training.map(t => `
            <div class="training-item">
                <div class="training-group">${t.group || ''}</div>
                <div class="training-time">${window.formatTextContent(t.time || '')}</div>
            </div>
        `).join('');
    }

    // Location mit runder Google Maps Vorschau
    const locationContainer = document.getElementById('location-container');
    if (locationContainer && info.location) {
        const rawName = info.location.name || '';
        const rawAddress = info.location.address || '';

        const cleanAddressStr = (str) => {
            if (!str) return '';
            let s = str.replace(/<br\s*[\/]?>/gi, ', ')
                .replace(/<\/?p>/gi, ', ')
                .replace(/(\r\n|\n|\r)/gm, ' ');
            s = window.stripHtml ? window.stripHtml(s) : s.replace(/<[^>]*>?/gm, ' ');
            return s.replace(/\s*,\s*,+/g, ', ').replace(/\s+/g, ' ').replace(/^,\s*|\s*,\s*$/g, '').trim();
        };

        const cleanName = cleanAddressStr(rawName);
        const cleanAddr = cleanAddressStr(rawAddress);
        // Suche in Google Maps AUSSCHLIESSLICH mit der Adresse (ohne location.name)
        const queryStr = cleanAddr || cleanName;
        const encodedQuery = encodeURIComponent(queryStr);
        const escapedSubtitle = cleanAddr.replace(/'/g, "\\'").replace(/"/g, '&quot;');

        locationContainer.innerHTML = `
            <div class="location-preview-wrapper">
                <div class="maps-circle-preview" title="Klick für große Google Maps Karte" onclick="openMapsModal('${encodedQuery}', '${escapedSubtitle}')">
                    <iframe 
                        src="https://maps.google.com/maps?q=${encodedQuery}&t=&z=14&ie=UTF8&iwloc=&output=embed" 
                        class="maps-preview-iframe"
                        title="Google Maps Vorschau Spielort"
                        aria-hidden="true"
                        tabindex="-1">
                    </iframe>
                </div>
                <div class="location-text">
                    <p style="margin: 0 0 0.35rem 0;"><strong style="color: var(--accent-color); font-size: 1.15rem;">📍 Spielort:</strong></p>
                    <p style="margin: 0; line-height: 1.6; color: var(--text-primary);">
                        ${rawName ? `<span style="color: var(--text-primary); font-weight: 600;">${rawName}</span><br>` : ''}
                        <span>${rawAddress}</span>
                    </p>
                </div>
            </div>
        `;
    }

    // Social Links
    const socialContainer = document.getElementById('social-links-container');
    if (socialContainer && info.socialLinks) {
        let socialHTML = '';
        if (info.socialLinks.lichess) {
            socialHTML += `<a href="${info.socialLinks.lichess}" target="_blank" class="social-btn">♟️ Lichess Team</a>`;
        }
        if (info.socialLinks.chesscom) {
            socialHTML += `<a href="${info.socialLinks.chesscom}" target="_blank" class="social-btn">♟️ Chess.com Team</a>`;
        }
        socialContainer.innerHTML = socialHTML;
    }

    // Gästebuch-Hauptschalter: guestbook.show = nein entfernt Sektion + Nav-Link komplett
    const gbCfg = info.guestbook || info.Guestbook || {};
    const gbShowRaw = String(gbCfg.show !== undefined && String(gbCfg.show).trim() !== '' ? gbCfg.show : 'ja').trim().toLowerCase();
    window.guestbookEnabled = !(gbShowRaw === 'nein' || gbShowRaw === 'false' || gbShowRaw === 'no' || gbShowRaw === '0');
    if (!window.guestbookEnabled) {
        const gbSection = document.getElementById('guestbook');
        if (gbSection) gbSection.remove();
        document.querySelectorAll('.nav-links a[href$="#guestbook"]').forEach(a => {
            const li = a.closest('li');
            if (li) li.remove(); else a.remove();
        });
    }

    // Kontakt Footer & Copyright (Global via shared helper)
    window.globalInfoData = info;
    if (window.renderGlobalFooter) {
        window.renderGlobalFooter(info);
    }
}

// 2. News rendern
function initNewsFilter() {
    const filterContainer = document.getElementById('news-filter');
    if (!filterContainer) return;

    // Nach Aktualitaet statt alphabetisch - siehe shared.js.
    const uniqueTags = window.sortiereTagsNachAktualitaet
        ? window.sortiereTagsNachAktualitaet(
            globalNewsData,
            i => String(i.category || '').split(',').map(s => s.trim()),
            i => window.parseDate(i.date))
        : [];

    const categories = ['Alle', ...uniqueTags];
    if (categories.length <= 1) return;

    const knoepfe = categories.map(cat =>
        `<button class="filter-btn ${cat === currentCategory ? 'active' : ''}" onclick="filterNews('${cat}')">${cat}</button>`
    );

    if (window.renderFilterTags) window.renderFilterTags(filterContainer, knoepfe);
    else filterContainer.innerHTML = knoepfe.join('');
}

function filterNews(category) {
    currentCategory = category;
    currentNewsLimit = NEWS_AUF_STARTSEITE;
    initNewsFilter();
    renderNews();
}

function renderNews() {
    const container = document.getElementById('news-container');
    const news = globalNewsData;

    if (!news || news.length === 0) {
        container.innerHTML = '<p class="loading">Keine aktuellen News vorhanden.</p>';
        return;
    }

    const filteredNews = currentCategory === 'Alle'
        ? [...news]
        : news.filter(item => {
            if (!item.category) return false;
            const tags = item.category.split(',').map(s => s.trim());
            return tags.includes(currentCategory);
        });

    // Sortiere nach Datum (neueste zuerst)
    filteredNews.sort((a, b) => window.parseDate(b.date) - window.parseDate(a.date));

    const visibleNews = filteredNews.slice(0, currentNewsLimit);

    container.innerHTML = visibleNews.map(item => {
        const dateObj = window.parseDate(item.date);
        const dateString = dateObj.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const authorHTML = item.author ? ` 👤 ${item.author}` : '';

        const colorStyles = window.getCardColorStyles ? window.getCardColorStyles(item.color || item.akzentfarbe || item.accentColor) : { cardStyle: '' };

        let imgHTML = '';
        let articleStyle = `cursor: pointer; height: 100%; min-height: 100%; align-self: stretch; display: flex; flex-direction: column; ${colorStyles.cardStyle}`;

        const hasImage = item.image && item.image.trim() !== "";
        const isBackground = String(item.bildAlsHintergrund || '').trim().toLowerCase();
        // Der Schalter greift nur, wenn es auch ein Bild GIBT.
        //
        // Ohne diese Bedingung bekam eine Kachel mit gesetztem Schalter, aber
        // leerer Spalte "image", beide Klassen gleichzeitig: image-bg-card UND
        // no-image-card. Die erste legt einen 200px hohen Platzhalter fuer das
        // Bild an (::before), die zweite laesst den Text 14 statt 3 Zeilen
        // fuellen, um denselben Raum einzunehmen. Beides zusammen ergibt eine
        // Kachel, die 200px Luft fuer ein Bild reserviert, das nie kommt -
        // dazu weisse Schrift und keinen Rahmen, beides nur ueber einem Foto
        // sinnvoll.
        const asBg = hasImage && (isBackground === 'ja' || isBackground === 'true' || isBackground === '1' || isBackground === 'yes');

        if (hasImage) {
            if (asBg) {
                // Abdunklung: Der obere Kachelbereich ist reine Bildflaeche (kein Text),
                // dort reicht ein Hauch Abdunklung. Erst ab ~40% Hoehe, wo der Text
                // beginnt, laeuft der Verlauf auf einen Wert hoch, der weissen Text
                // auch ueber hellen Fotos sicher lesbar haelt (>= 4.5:1).
                const overlayTop = colorStyles.color ? `color-mix(in srgb, ${colorStyles.color} 40%, rgba(11, 18, 32, 0.45))` : `rgba(11, 18, 32, 0.15)`;
                const overlayMid = colorStyles.color ? `color-mix(in srgb, ${colorStyles.color} 30%, rgba(11, 18, 32, 0.6))` : `rgba(11, 18, 32, 0.35)`;
                const overlayBottom = colorStyles.color ? `color-mix(in srgb, ${colorStyles.color} 20%, rgba(11, 18, 32, 0.88))` : `rgba(11, 18, 32, 0.85)`;

                articleStyle += ` background-color: transparent !important; background-image: linear-gradient(to bottom, ${overlayTop} 0%, ${overlayMid} 40%, ${overlayBottom} 100%), url('${item.image}') !important; background-position: center !important; background-size: cover !important; background-repeat: no-repeat !important;`;
            } else {
                imgHTML = `<div class="news-img" style="background-image: url('${item.image}')"></div>`;
            }
        }

        const galleryItems = window.parseGalleryString ? window.parseGalleryString(item.gallery) : [];
        const textContent = window.getPreviewText
            ? window.getPreviewText(item.content, { hasGallery: galleryItems.length > 0 })
            : (window.stripHtml ? window.stripHtml(window.formatTextContent(item.content)) : "");

        const tagsHTML = item.category
            ? `<div style="margin-top: 1rem; padding-top: 0; display: flex; flex-wrap: wrap; gap: 0.35rem;">${item.category.split(',').map(tag => `<span class="tag-badge" role="button" tabindex="0" ${asBg ? 'style="text-shadow: none !important;"' : ''}>🏷️ ${tag.trim()}</span>`).join('')}</div>`
            : '';

        return `
        <article class="glass-card news-card fade-in-up ${asBg ? 'image-bg-card' : ''} ${!hasImage ? 'no-image-card' : ''}" onclick="openNewsModal(${item.id})" style="${articleStyle}">
            ${imgHTML}
            <div class="news-content" style="display: flex; flex-direction: column; ${asBg ? 'color: #ffffff !important;' : ''}">
                <div class="news-content-top" style="display: flex; flex-direction: column;">
                    <span class="news-date" ${colorStyles.color ? `style="color: ${colorStyles.color}; font-weight: 600;"` : (asBg ? 'style="color: rgba(255,255,255,0.8);"' : '')}>${dateString}${authorHTML}</span>
                    <h3 class="news-title" ${asBg ? 'style="color: #ffffff !important;"' : ''}>${item.title}</h3>
                    <div class="news-text text-truncate" ${asBg ? 'style="color: rgba(255,255,255,0.9) !important;"' : ''}>${textContent}</div>
                </div>
                ${tagsHTML}
            </div>
        </article>
        `;
    }).join('');



    // Animiere die neu gerenderten News-Karten
    initScrollAnimations();
}



// 2.5 Galerie rendern (aus News)
function renderGallery() {
    const container = document.getElementById('gallery-container');
    if (!container) return;

    let allImages = [];
    globalNewsData.forEach(news => {
        if (news.gallery) {
            const parsed = window.parseGalleryString ? window.parseGalleryString(news.gallery) : (Array.isArray(news.gallery) ? news.gallery : []);
            parsed.forEach(item => {
                const url = typeof item === 'object' ? item.url : item;
                if (url) allImages.push(url);
            });
        }
        if (news.image && news.image.trim() !== "") {
            allImages.push(news.image);
        }
    });

    allImages = [...new Set(allImages)];

    if (allImages.length === 0) {
        document.getElementById('gallery').style.display = 'none';
        return;
    }

    // data-betrachter am Behaelter, data-bild am einzelnen Feld: Die Kacheln
    // tragen das Bild als Hintergrund, es gibt also kein <img>, aus dem sich
    // die Adresse ablesen liesse.
    container.setAttribute('data-betrachter', '');
    container.innerHTML = allImages.slice(0, 8).map(img => `
        <div class="gallery-item fade-in-up" data-bild="${img}" tabindex="0" role="button" aria-label="Bild ansehen">
            <div style="background-image: url('${img}')"></div>
        </div>
    `).join('');

    initScrollAnimations();
}

// 3. Termine rendern
function initEventsFilter() {
    const filterContainer = document.getElementById('events-filter');
    if (!filterContainer) return;

    const uniqueTags = window.sortiereTagsNachAktualitaet
        ? window.sortiereTagsNachAktualitaet(
            globalEventsData,
            e => String(e.category || '').split(',').map(s => s.trim()),
            e => window.parseDateSortable(e.date),
            { modus: 'bevorstehend' })
        : [];

    const categories = ['Alle', ...uniqueTags];
    if (categories.length <= 1) return;

    const knoepfe = categories.map(cat =>
        `<button class="filter-btn ${cat === currentEventCategory ? 'active' : ''}" style="padding: 0.3rem 1rem; font-size: 0.85rem;" onclick="filterEvents('${cat}')">${cat}</button>`
    );

    if (window.renderFilterTags) window.renderFilterTags(filterContainer, knoepfe);
    else filterContainer.innerHTML = knoepfe.join('');
}

function filterEvents(category) {
    currentEventCategory = category;
    initEventsFilter();
    renderEvents();
}

function renderEvents() {
    const container = document.getElementById('events-container');
    const events = globalEventsData;

    if (!events || events.length === 0) {
        container.innerHTML = '<p class="loading">Keine Termine geplant.</p>';
        return;
    }

    const filteredEvents = currentEventCategory === 'Alle'
        ? [...events]
        : events.filter(item => {
            if (!item.category) return false;
            const tags = item.category.split(',').map(s => s.trim());
            return tags.includes(currentEventCategory);
        });

    filteredEvents.sort((a, b) => (window.parseDateSortable ? window.parseDateSortable(a.date) : window.parseDate(a.date)) - (window.parseDateSortable ? window.parseDateSortable(b.date) : window.parseDate(b.date)));

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const upcomingEvents = filteredEvents.filter(e => (window.getEventEndDate ? window.getEventEndDate(e) : window.parseDate(e.date)) >= today);
    const pastEvents = filteredEvents.filter(e => (window.getEventEndDate ? window.getEventEndDate(e) : window.parseDate(e.date)) < today);

    let html = upcomingEvents.slice(0, currentEventsLimit).map(event => createEventHTML(event, false)).join('');

    if (upcomingEvents.length === 0) {
        html = '<p class="loading">Derzeit keine anstehenden Termine.</p>';
    }

    container.innerHTML = html;

    const loadMoreContainer = document.getElementById('events-load-more');
    if (loadMoreContainer) {
        if (currentEventsLimit < upcomingEvents.length) {
            loadMoreContainer.innerHTML = `<button class="btn btn-secondary" onclick="loadMoreEvents()">Alle Termine laden</button>`;
        } else {
            loadMoreContainer.innerHTML = '';
        }
    }



    const btn = document.getElementById('download-all-events-btn');
    if (btn) {
        const span = btn.querySelector('span');
        if (span) {
            span.textContent = currentEventCategory === 'Alle'
                ? 'Alle Termine speichern'
                : `Termine '${currentEventCategory}' speichern`;
        }
    }

    initScrollAnimations();
}

/**
 * Raetsel des Tages dorthin setzen, wo am wenigsten Leere bleibt.
 * Ist die Terminliste deutlich laenger als die Trainingszeiten, fuellt die Karte den
 * Platz darunter. Bei wenigen oder keinen Terminen sind beide Spalten etwa gleich hoch:
 * Dann waere sie rechts selbst der Grund fuer die Luecke und liegt quer unter beiden.
 * Grenze: die halbe Hoehe der Karte samt Titel (rund 880px) - ab da ist die Luecke rechts kleiner.
 */
function platziereRaetsel() {
    const karte = document.querySelector('.taktik-tag');
    const termine = document.getElementById('events'), training = document.getElementById('training');
    if (!karte || !termine || !training) return;
    const einspaltig = window.matchMedia('(max-width: 900px)');
    const setzen = () => {
        // offsetTop statt getBoundingClientRect: Die Einblendung verschiebt Kacheln um 30px.
        const ende = spalte => Math.max(0, ...[...spalte.children].filter(k => k !== karte).map(k => k.offsetTop + k.offsetHeight));
        const rechts = einspaltig.matches || ende(termine) - ende(training) >= 440;
        const ziel = rechts ? training : training.closest('section');
        if (karte.parentElement !== ziel) ziel.appendChild(karte);
    };
    setzen();
    if (einspaltig.addEventListener) einspaltig.addEventListener('change', setzen);
}

function createEventHTML(event, isPast) {
    const pastClass = isPast ? 'event-past' : '';

    const timeDisplay = window.formatEventTimeDisplay ? window.formatEventTimeDisplay(event) : (event.time ? `🕒 ${event.time} Uhr` : '');
    const authorHTML = event.author ? `<span style="margin-left: 1rem;">👤 ${event.author}</span>` : '';

    let imageHTML = '';
    if (event.image) {
        imageHTML = `<div class="event-img-thumbnail" style="background-image: url('${event.image}'); width: 100%; height: 160px; background-size: cover; background-position: center; border-radius: 8px 8px 0 0; margin: -1.5rem -1.5rem 1rem -1.5rem; width: calc(100% + 3rem);"></div>`;
    }

    const locationDisplay = event.locationUrl
        ? `<a href="${event.locationUrl}" target="_blank" onclick="event.stopPropagation()" style="color: inherit; text-decoration: underline;">${event.location}</a>`
        : event.location;

    const colorStyles = window.getEventCardColorStyles ? window.getEventCardColorStyles(event.color || event.akzentfarbe || event.accentColor) : { cardStyle: '', dateBoxStyle: '' };

    const dateBoxContent = window.formatEventDateBox ? window.formatEventDateBox(event) : '';

    const timeRowHTML = (timeDisplay || authorHTML) ? `<div>${timeDisplay}${authorHTML}</div>` : '';

    return `
    <li class="event-item fade-in-up ${pastClass}" style="cursor: pointer; display: flex; flex-direction: column; align-items: stretch; ${colorStyles.cardStyle}" onclick="openEventModal(${event.id})">
        ${imageHTML}
        <div style="display: flex; align-items: flex-start; gap: 1rem; width: 100%;">
            <div style="display: flex; flex-direction: column; align-items: center; flex-shrink: 0; gap: 0.4rem; width: 80px;">
                <div class="event-date-box" style="margin: 0; width: 100%; ${colorStyles.dateBoxStyle}">
                    ${dateBoxContent}
                </div>
                <button class="btn btn-secondary" style="padding: 0.35rem 0; width: 100%; display: flex; justify-content: center; align-items: center; border-radius: 6px; border-color: var(--glass-border); color: var(--accent-color);" title="In Kalender speichern (.ics)" onclick="event.stopPropagation(); downloadSingleEvent(${event.id})">
                    <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                </button>
            </div>
            <div style="flex: 1; min-width: 0;">
                <h3 style="font-size: 1.2rem; margin-bottom: 0.3rem; color: var(--accent-color);">${event.title}</h3>
                <div style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.5;">
                    ${timeRowHTML}
                    <div style="margin-top: 0.25rem;">📍 ${locationDisplay}</div>
                </div>
                <div style="margin-top: 0.6rem; display: flex; flex-wrap: wrap; gap: 0.35rem;">
                    ${event.category ? event.category.split(',').map(tag => `<span class="tag-badge" role="button" tabindex="0">🏷️ ${tag.trim()}</span>`).join('') : ''}
                </div>
            </div>
        </div>
    </li>
    `;
}

// --- Globale Variablen für Events ---
currentEventCategory = 'Alle';
showingPastEvents = false;
// Nebeneinander (Desktop) ein Termin mehr: gleicht die Spalte mit Training und Raetsel aus.
let currentEventsLimit = window.matchMedia && window.matchMedia('(min-width: 901px)').matches ? 6 : 5;

function loadMoreEvents() {
    currentEventsLimit += 5;
    renderEvents();
}



function downloadSingleEvent(id) {
    // Typtolerant: Aus dem Detailfenster kommt die ID als Zeichenkette.
    const event = globalEventsData.find(e => String(e.id) === String(id));
    if (event) {
        generateICS([event], event.title.replace(/\s+/g, '_') + '.ics');
    }
}

function downloadAllEvents() {
    let filteredEvents = currentEventCategory === 'Alle'
        ? globalEventsData
        : globalEventsData.filter(item => {
            if (!item.category) return false;
            const tags = item.category.split(',').map(s => s.trim());
            return tags.includes(currentEventCategory);
        });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    filteredEvents = filteredEvents.filter(item => {
        const itemDate = window.parseDateSortable(item.date);
        itemDate.setHours(0, 0, 0, 0);
        return itemDate >= today;
    });

    if (filteredEvents.length > 0) {
        const safeCat = currentEventCategory === 'Alle' ? 'alle' : currentEventCategory.toLowerCase().replace(/[^a-z0-9]/g, '_');
        generateICS(filteredEvents, `schach_rheinfelden_termine_${safeCat}.ics`);
    }
}

function formatICSDatePart(dateStr) {
    if (!dateStr) return "20260101";
    let s = String(dateStr).trim();
    if (s.includes(' - ') || s.includes('–') || s.includes(' bis ')) {
        s = s.split(/\s+[-–]\s+|\s+bis\s+/i)[0].trim();
    }
    if (s.includes('.')) {
        const parts = s.split('.');
        const day = parts[0].padStart(2, '0');
        const month = parts[1].padStart(2, '0');
        const year = parts[2];
        return `${year}${month}${day}`;
    } else if (s.includes('-')) {
        const parts = s.split('-');
        return `${parts[0]}${parts[1].padStart(2, '0')}${parts[2].padStart(2, '0')}`;
    }
    return s.replace(/[^0-9]/g, '');
}

function cleanICSDescription(content) {
    if (!content) return "";
    let text = content
        .replace(/<br\s*[\/]?>/gi, '\n')
        .replace(/<\/p>/gi, '\n\n')
        .replace(/<\/li>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'");

    text = text.trim();
    return text
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n');
}

function generateICS(events, filename) {
    if (window.generateICSFromEvents) {
        window.generateICSFromEvents(events, filename);
    }
}

// isYes wird kanonisch in shared.js definiert (leer = false).

function initMembersFilter(members) {
    const filterContainer = document.getElementById('members-filter');
    if (!filterContainer || !members || members.length === 0) return;

    const settings = members.globalSettings || {};
    const showCH = settings.schweiz !== false && members.some(m => window.isYes(m.schweiz));
    const showDE = settings.deutschland !== false && members.some(m => window.isYes(m.deutschland));

    if (!showCH && !showDE) {
        filterContainer.innerHTML = '';
        return;
    }

    const categories = [{ id: 'Alle', label: 'Alle' }];
    if (showCH) categories.push({ id: 'Schweiz', label: '🇨🇭 Schweiz' });
    if (showDE) categories.push({ id: 'Deutschland', label: '🇩🇪 Deutschland' });

    filterContainer.innerHTML = categories.map(cat =>
        `<button class="filter-btn ${cat.id === currentMemberCountry ? 'active' : ''}" onclick="filterMembers('${cat.id}')">${cat.label}</button>`
    ).join('');
}

window.filterMembers = function (country) {
    currentMemberCountry = country;
    initMembersFilter(globalMembersData);
    renderMembers(globalMembersData);
};

// 4. Mitglieder rendern
function renderMembers(members) {
    const container = document.getElementById('members-container');

    if (!members || members.length === 0) {
        if (container) container.innerHTML = '<p class="loading">Keine Mitgliederdaten gefunden.</p>';
        return;
    }

    globalMembersData = members;
    initMembersFilter(members);

    const settings = members.globalSettings || {};

    const filteredMembers = currentMemberCountry === 'Alle'
        ? members
        : members.filter(m => {
            if (currentMemberCountry === 'Schweiz') return settings.schweiz !== false && window.isYes(m.schweiz);
            if (currentMemberCountry === 'Deutschland') return settings.deutschland !== false && window.isYes(m.deutschland);
            return true;
        });

    if (filteredMembers.length === 0) {
        container.innerHTML = '<p class="loading">Keine Vorstandsmitglieder in diesem Bereich gefunden.</p>';
        return;
    }

    const reservedCols = ['name', 'role', 'email', 'image', 'avatar', 'schweiz', 'deutschland'];

    container.innerHTML = filteredMembers.map((member, index) => {
        const isOffen = member.name && (member.name.trim().toLowerCase() === 'offen' || member.name.trim().toLowerCase() === 'vakant');
        const cleanImage = window.formatImageUrl ? window.formatImageUrl(member.image) : (member.image ? member.image.replace(/\\/g, '/') : '');
        // Avatar bestimmen
        const avatar = cleanImage && cleanImage !== ""
            ? cleanImage
            : (isOffen
                ? `https://ui-avatars.com/api/?name=%3F&background=334155&color=d4af37&size=200`
                : `https://ui-avatars.com/api/?name=${encodeURIComponent(member.name)}&background=fbbf24&color=000&size=200`);

        const useFullName = settings.name !== false;
        const displayName = useFullName ? member.name : window.getInitials(member.name);

        const showCH = settings.schweiz !== false && window.isYes(member.schweiz);
        const showDE = settings.deutschland !== false && window.isYes(member.deutschland);
        const badges = [];
        if (showCH) badges.push('<span class="country-badge badge-ch">🇨🇭 Schweiz</span>');
        if (showDE) badges.push('<span class="country-badge badge-de">🇩🇪 Deutschland</span>');
        const countryBadgesHtml = badges.length > 0
            ? `<div class="member-countries" style="display: flex; gap: 0.4rem; justify-content: center; flex-wrap: wrap; margin-bottom: 0.8rem;">${badges.join('')}</div>`
            : '';

        // Dynamische Rückseite: Alle benutzerdefinierten Spalten (sowie ELO etc.), die in Zeile 2 nicht "nein" sind
        const customHeaders = members.headers || Object.keys(member);
        let backDetailsHtml = '';
        customHeaders.forEach(headerName => {
            const key = headerName.toLowerCase();
            if (reservedCols.includes(key)) return;
            if (settings[key] === false) return;

            const val = member[key] !== undefined ? member[key] : member[headerName];
            if (val && String(val).trim() !== '') {
                backDetailsHtml += `<strong>${headerName}:</strong> <p>${String(val).trim()}</p>`;
            }
        });

        const emailFrontHtml = member.email ? `<a href="mailto:${member.email}" class="member-email">${member.email}</a>` : '';
        const contactBtnHtml = member.email ? `<a href="mailto:${member.email}" class="btn btn-secondary" style="margin-top: 1rem; padding: 0.5rem 1rem; font-size: 0.8rem;">Kontaktieren</a>` : '';

        return `
        <div class="member-card-wrapper fade-in-up visible">
            <div class="member-flip-inner">
                <div class="member-flip-front glass-card" style="width: 100%; height: 100%;">
                    <div class="member-avatar" style="background-image: url('${avatar}')"></div>
                    <h3 class="member-name">${displayName}</h3>
                    <div class="member-role">${member.role || ''}</div>
                    ${countryBadgesHtml}
                    ${emailFrontHtml}
                </div>
                <div class="member-flip-back">
                    <h3 class="member-name" style="margin-bottom: 0.5rem;">${displayName}</h3>
                    <div class="member-role" style="margin-bottom: 0.8rem;">${member.role || ''}</div>
                    ${countryBadgesHtml}
                    ${backDetailsHtml}
                    ${contactBtnHtml}
                </div>
            </div>
        </div>
        `;
    }).join('');

    if (typeof initScrollAnimations === 'function') {
        setTimeout(() => initScrollAnimations(), 50);
    }
}

// 4.5 Mannschaften rendern (Floating Field)
async function renderTeams() {
    const container = document.getElementById('floating-field');
    const legendContainer = document.getElementById('teams-legend');
    if (!container || !legendContainer) return;

    try {
        const [teams, playersRaw] = await Promise.all([
            fetchDataCSV('./data/teams.csv'),
            fetchCSV('./data/players.csv')
        ]);

        playersRaw.forEach((p, i) => {
            if (!p.id) p.id = 'player_' + i + '_' + Math.random().toString(36).substr(2, 6);
        });

        // Spieler den Teams zuordnen
        teams.forEach((team, idx) => {
            team.csvIndex = idx;
            team.players = playersRaw
                .filter(p => p.Team && p.Team.split(',').map(t => t.trim()).includes(team.name))
                .map(p => {
                    const newP = { ...p, teamId: team.id, _globalSettings: playersRaw.globalSettings || {} };
                    if (newP.elo !== undefined) { newP.ELO = newP.elo; delete newP.elo; }
                    if (newP.dwz !== undefined) { newP.DWZ = newP.dwz; delete newP.dwz; }
                    return newP;
                });
        });

        // Build legend toggles
        legendContainer.innerHTML = teams
            .filter(team => team.id !== 'ohne-team')
            .map(team => `
            <button class="btn btn-secondary toggle-team" data-team="${team.id}" style="font-size: 0.9rem; padding: 0.5rem 1rem;">
                ${team.name}
            </button>
        `).join('');

        // Listeners for legend (Toggle Team Connection)
        window.teamConnected = {};
        document.querySelectorAll('.toggle-team').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const target = e.target;
                target.classList.toggle('btn-secondary');
                target.classList.toggle('btn-primary');
                const teamId = target.dataset.team;
                const isConnected = target.classList.contains('btn-primary');
                window.teamConnected[teamId] = isConnected;
                if (window.updateTeamsListView) window.updateTeamsListView();
            });
            // Init default state
            window.teamConnected[btn.dataset.team] = btn.classList.contains('btn-primary');
        });

        // Collect unique players across teams for floating view (keine Doppelungen in der Raumansicht)
        const uniquePlayersMap = new Map();
        teams.forEach(team => {
            team.players.forEach(p => {
                const key = (p.name || '').trim().toLowerCase();
                if (!key) return;
                if (!uniquePlayersMap.has(key)) {
                    uniquePlayersMap.set(key, {
                        ...p,
                        id: p.id || ('player_' + Math.random().toString(36).substr(2, 9)),
                        teamId: team.id,
                        teamIds: [team.id]
                    });
                } else {
                    const existing = uniquePlayersMap.get(key);
                    if (!existing.teamIds.includes(team.id)) {
                        existing.teamIds.push(team.id);
                    }
                }
            });
        });
        let allPlayers = Array.from(uniquePlayersMap.values());
        allPlayers.headers = playersRaw.headers;
        allPlayers.globalSettings = playersRaw.globalSettings;

        window.allTeamsData = teams;
        window.allPlayersData = allPlayers;
        window.teamsSearchQuery = '';
        window.teamsViewMode = 'floating';

        window.showPlayerModal = function (p) {
            if (!p) return;
            const modal = document.getElementById('player-modal');
            const modalBody = document.getElementById('player-modal-body');
            if (!modal || !modalBody) return;

            const svgStr = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#e2e8f0" /><circle cx="50" cy="38" r="18" fill="#94a3b8" /><path d="M -20 120 C -20 60, 120 60, 120 120 Z" fill="#94a3b8" /></svg>';
            const mysteryAvatar = `data:image/svg+xml;utf8,${encodeURIComponent(svgStr)}`;
            const avatarUrl = p.avatar || mysteryAvatar;
            const settings = p._globalSettings || {};
            const useFullName = settings.name !== false;
            const displayName = useFullName ? p.name : window.getInitials(p.name);

            const teamStr = p.Team || p.team || '';
            const teamsList = teamStr.split(',').map(t => t.trim()).filter(Boolean);
            const teamPinsHTML = teamsList.length > 0 ? `
                <div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 0.6rem; margin: -0.5rem 0 1.5rem 0;">
                    ${teamsList.map(t => `
                        <span style="display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.4rem 1rem; border-radius: 999px; background: linear-gradient(135deg, rgba(212, 175, 55, 0.25), rgba(212, 175, 55, 0.08)); border: 1px solid var(--accent-color); color: var(--accent-color); font-weight: 700; font-size: 0.95rem; box-shadow: 0 4px 15px rgba(212, 175, 55, 0.25); letter-spacing: 0.5px;">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z"/></svg>
                            ${t}
                        </span>
                    `).join('')}
                </div>
            ` : '';

            const seenKeys = new Set();
            const gridItems = Object.entries(p).filter(([key, value]) => {
                const lowerKey = key.toLowerCase();
                if (['id', 'teamid', 'teamids', 'name', 'avatar', 'title', 'rolle', '_globalsettings', 'team', 'csvindex'].includes(lowerKey) || lowerKey.startsWith('_')) return false;
                if (settings[lowerKey] === false) return false;
                if (value === null || value === undefined || value.toString().trim() === '') return false;
                if (seenKeys.has(lowerKey)) return false;
                seenKeys.add(lowerKey);
                return true;
            });

            const gridHTML = gridItems.length > 0 ? `
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 1rem; margin-top: 1rem;">
                    ${gridItems.map(([key, value]) => `
                    <div style="background: linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.01)); border: 1px solid rgba(255,255,255,0.08); padding: 1.25rem 1rem; border-radius: 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; box-shadow: 0 4px 15px rgba(0,0,0,0.1); backdrop-filter: blur(10px); transition: transform 0.3s, box-shadow 0.3s;" onmouseover="this.style.transform='translateY(-3px)'; this.style.boxShadow='0 8px 25px rgba(0,0,0,0.15)';" onmouseout="this.style.transform='none'; this.style.boxShadow='0 4px 15px rgba(0,0,0,0.1)';">
                        <span style="font-size: 0.8rem; color: var(--text-secondary); font-weight: 600; letter-spacing: 1px; margin-bottom: 0.25rem;">${key}</span>
                        <strong style="font-size: 1.5rem; color: var(--text-primary); font-family: 'Playfair Display', serif;">${value}</strong>
                    </div>
                    `).join('')}
                </div>
            ` : '';

            modalBody.innerHTML = `
                <img src="${avatarUrl}" alt="${displayName}" style="width: 120px; height: 120px; border-radius: 50%; border: 3px solid var(--accent-color); object-fit: cover; margin-bottom: 1rem; box-shadow: 0 0 20px rgba(212, 175, 55, 0.4);" loading="lazy" decoding="async">
                <h3 style="font-size: 2rem; color: var(--accent-color); margin-bottom: 0.5rem;">${displayName}</h3>
                ${(p.rolle || p.title) ? `
                <div style="display: flex; justify-content: center; gap: 0.4rem; flex-wrap: wrap; margin-bottom: 1.5rem;">
                    ${(p.rolle || p.title).split(',').map(r => `<span class="role-badge">${r.trim()}</span>`).join('')}
                </div>
                ` : '<div style="margin-bottom: 1.5rem;"></div>'}
                ${teamPinsHTML}
                ${gridHTML}
            `;

            /* Verweis auf die Bestenliste - mit der Laufbahn-Summe als Vorschau.
               Erscheint nur, wenn die Person dort wirklich steht; ein Verweis
               ins Leere waere schlimmer als keiner.
               Und nur, wenn die Seite volle Namen zeigt: Steht der Name auf
               Initialen, gehoert er auch nicht in eine Adresse. */
            const schluessel = window.namensSchluessel ? window.namensSchluessel(p.name) : '';
            modalBody.dataset.spieler = schluessel;
            if (useFullName && schluessel && window.bestenlisteBilanzen) {
                window.bestenlisteBilanzen().then(summen => {
                    // Inzwischen jemand anderes geoeffnet? Dann nichts anfuegen.
                    if (modalBody.dataset.spieler !== schluessel) return;
                    const s = summen.get(schluessel);
                    if (!s || !s.partien) return;

                    /* Kam man von der Bestenliste genau zu dieser Person, fuehrt
                       der Verweis ZURUECK (history.back) statt vorwaerts. Nur so
                       steht die Bestenliste wieder so da, wie man sie verlassen
                       hat - Filter, Sortierung, Bildlauf. Ein neuer Aufruf wuerde
                       sie frisch aufbauen. href bleibt fuer "in neuem Tab". */
                    const zurueck = window.kamVonBestenliste === schluessel;
                    modalBody.insertAdjacentHTML('beforeend', `
                        <a class="spieler-bl-link" href="bestenliste.html?spieler=${encodeURIComponent(p.name)}&von=teams"
                           ${zurueck ? 'onclick="history.back(); return false;"' : ''}>
                            ${zurueck ? '<span aria-hidden="true">←</span>' : ''}
                            <span>${zurueck ? 'Zurück zur Bestenliste' : 'Bestenliste'}: <b>${window.punkteMitHalb(s.punkte)}</b> Punkte aus <b>${s.partien}</b> Partien</span>
                            ${zurueck ? '' : '<span aria-hidden="true">→</span>'}
                        </a>`);
                });
            }

            modal.classList.remove('hidden');
            if (!window.closePlayerModal) {
                window.closePlayerModal = () => {
                    document.getElementById('player-modal').classList.add('hidden');
                };
            }
        };

        window.openPlayerModalFromList = function (playerId) {
            let player = (window.allPlayersData || []).find(p => p.id === playerId || p.name === playerId);
            if (!player) {
                for (const t of (window.allTeamsData || [])) {
                    const found = (t.players || []).find(p => p.id === playerId || p.name === playerId);
                    if (found) { player = found; break; }
                }
            }
            if (player && window.showPlayerModal) {
                window.showPlayerModal(player);
            }
        };

        // 1. Dynamische Erkennung der echten Wertungszahlen (ELO, DWZ etc., abzüglich ausgeschlossener/ausgeblendeter Spalten)
        window.playersRatingColumns = window.getRatingColumns(allPlayers);
        window.teamsRatingFilter = { colKey: 'none', min: 0, max: 2400 };

        // 2. Sortier-Dropdown für Listenansicht aufbauen
        const sortContainer = document.getElementById('teams-sort-container');
        const sortSelect = document.getElementById('teams-list-sort');
        if (sortSelect) {
            let sortHTML = `
                <option value="name_asc">Alphabetisch (A - Z)</option>
                <option value="name_desc">Alphabetisch (Z - A)</option>
            `;
            window.playersRatingColumns.forEach(col => {
                sortHTML += `
                    <option value="desc_${col.key}">Nach ${col.label} (Höchste zuerst)</option>
                    <option value="asc_${col.key}">Nach ${col.label} (Niedrigste zuerst)</option>
                `;
            });
            sortSelect.innerHTML = sortHTML;
            sortSelect.addEventListener('change', (e) => {
                window.teamsListSort = e.target.value;
                if (window.updateTeamsListView) window.updateTeamsListView();
            });
        }

        // 3. Schieberegler-Filter: Ein Dropdown zur Wahl der Zahl + ein Bereichsschieber mit 2 Punkten auf der Linie
        const ratingFiltersDiv = document.getElementById('teams-rating-filters');
        if (ratingFiltersDiv) {
            if (window.playersRatingColumns.length === 0) {
                ratingFiltersDiv.innerHTML = '';
            } else {
                let optionsHTML = `<option value="none">Kein Filter</option>`;
                window.playersRatingColumns.forEach((col, idx) => {
                    optionsHTML += `<option value="${col.key}">${col.label} filtern</option>`;
                });

                const firstCol = window.playersRatingColumns[0];
                const defaultMax = firstCol ? firstCol.max : 2400;

                ratingFiltersDiv.innerHTML = `
                    <div class="glass-card" style="padding: 1rem 1.25rem; border-radius: 12px; background: rgba(255,255,255,0.03); border: 1px solid var(--glass-border); display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1.25rem;">
                        <!-- links: Dropdown -->
                        <div style="display: flex; align-items: center; gap: 0.75rem; min-width: 220px;">
                            <svg width="18" height="18" fill="none" stroke="var(--accent-color)" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"></path></svg>
                            <label for="teams-rating-col-select" style="font-size: 0.95rem; font-weight: 600; color: var(--text-primary); white-space: nowrap;">Wertung filtern:</label>
                            <select id="teams-rating-col-select" class="search-bar" style="margin-bottom: 0; width: auto; padding: 0.5rem 2.2rem 0.5rem 0.8rem; font-size: 0.9rem; cursor: pointer;">
                                ${optionsHTML}
                            </select>
                        </div>

                        <!-- rechts: 2-Punkt-Schieberegler auf einer Linie -->
                        <div id="double-slider-wrapper" style="display: none; align-items: center; gap: 1rem; flex: 1; min-width: 280px; justify-content: flex-end; flex-wrap: wrap;">
                            <span style="font-size: 0.85rem; color: var(--text-secondary); white-space: nowrap;">Min: <strong id="filter-val-min" style="color: var(--text-primary);">0</strong></span>
                            
                            <!-- Die Spur mit 2 übereinander liegenden Thumbs -->
                            <div style="position: relative; flex: 1; height: 28px; display: flex; align-items: center; max-width: 380px; min-width: 150px;">
                                <div style="position: absolute; width: 100%; height: 6px; background: rgba(255,255,255,0.15); border-radius: 3px; z-index: 1;"></div>
                                <div id="slider-track-highlight" style="position: absolute; height: 6px; background: var(--accent-color); border-radius: 3px; z-index: 2; left: 0%; width: 100%;"></div>
                                <input type="range" id="slider-thumb-min" min="0" max="${defaultMax}" step="10" value="0" style="position: absolute; width: 100%; height: 6px; background: none; pointer-events: none; -webkit-appearance: none; appearance: none; z-index: 3; margin: 0;">
                                <input type="range" id="slider-thumb-max" min="0" max="${defaultMax}" step="10" value="${defaultMax}" style="position: absolute; width: 100%; height: 6px; background: none; pointer-events: none; -webkit-appearance: none; appearance: none; z-index: 4; margin: 0;">
                            </div>

                            <span style="font-size: 0.85rem; color: var(--text-secondary); white-space: nowrap;">Max: <strong id="filter-val-max" style="color: var(--text-primary);">${defaultMax}</strong></span>
                            <span id="filter-range-badge" style="background: rgba(212, 175, 55, 0.18); color: var(--accent-color); padding: 0.2rem 0.65rem; border-radius: 999px; font-size: 0.8rem; font-weight: 700; white-space: nowrap;">0 - ${defaultMax}</span>
                        </div>
                    </div>
                `;

                const colSelect = document.getElementById('teams-rating-col-select');
                const sliderWrapper = document.getElementById('double-slider-wrapper');
                const thumbMin = document.getElementById('slider-thumb-min');
                const thumbMax = document.getElementById('slider-thumb-max');
                const trackHighlight = document.getElementById('slider-track-highlight');
                const valMinEl = document.getElementById('filter-val-min');
                const valMaxEl = document.getElementById('filter-val-max');
                const badgeEl = document.getElementById('filter-range-badge');

                const updateSliderVisuals = (minV, maxV, maxLimit) => {
                    if (valMinEl) valMinEl.textContent = minV;
                    if (valMaxEl) valMaxEl.textContent = maxV;
                    if (badgeEl) badgeEl.textContent = `${minV} - ${maxV}`;

                    const pctMin = maxLimit > 0 ? (minV / maxLimit) * 100 : 0;
                    const pctMax = maxLimit > 0 ? (maxV / maxLimit) * 100 : 100;
                    if (trackHighlight) {
                        trackHighlight.style.left = `${pctMin}%`;
                        trackHighlight.style.width = `${pctMax - pctMin}%`;
                    }
                };

                const onSliderInput = () => {
                    const activeCol = window.playersRatingColumns.find(c => c.key === window.teamsRatingFilter.colKey);
                    const maxLimit = activeCol ? activeCol.max : 2400;

                    let minV = parseInt(thumbMin.value, 10);
                    let maxV = parseInt(thumbMax.value, 10);

                    if (minV > maxV) {
                        if (document.activeElement === thumbMin) {
                            maxV = minV;
                            thumbMax.value = maxV;
                        } else {
                            minV = maxV;
                            thumbMin.value = minV;
                        }
                    }

                    window.teamsRatingFilter.min = minV;
                    window.teamsRatingFilter.max = maxV;
                    updateSliderVisuals(minV, maxV, maxLimit);

                    if (window.updateTeamsListView) window.updateTeamsListView();
                };

                thumbMin?.addEventListener('input', onSliderInput);
                thumbMax?.addEventListener('input', onSliderInput);

                colSelect?.addEventListener('change', (e) => {
                    const selectedColKey = e.target.value;
                    window.teamsRatingFilter.colKey = selectedColKey;

                    if (selectedColKey === 'none') {
                        if (sliderWrapper) sliderWrapper.style.display = 'none';
                        window.teamsRatingFilter.min = 0;
                        window.teamsRatingFilter.max = 2400;
                    } else {
                        const activeCol = window.playersRatingColumns.find(c => c.key === selectedColKey);
                        const maxLimit = activeCol ? activeCol.max : 2400;

                        if (sliderWrapper) sliderWrapper.style.display = 'flex';
                        if (thumbMin) { thumbMin.max = maxLimit; thumbMin.value = 0; }
                        if (thumbMax) { thumbMax.max = maxLimit; thumbMax.value = maxLimit; }

                        window.teamsRatingFilter.min = 0;
                        window.teamsRatingFilter.max = maxLimit;
                        updateSliderVisuals(0, maxLimit, maxLimit);
                    }

                    if (window.updateTeamsListView) window.updateTeamsListView();
                });
            }
        }

        const searchInput = document.getElementById('teams-search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                window.teamsSearchQuery = e.target.value.trim().toLowerCase();
                if (window.updateTeamsListView && window.teamsViewMode === 'list') {
                    window.updateTeamsListView();
                }
            });
        }

        const floatBtn = document.getElementById('view-floating-btn');
        const listBtn = document.getElementById('view-list-btn');
        const floatingContainer = document.getElementById('floating-field');
        const listContainer = document.getElementById('teams-list-view');

        const switchView = (mode) => {
            window.teamsViewMode = mode;
            const sortCont = document.getElementById('teams-sort-container');
            if (mode === 'floating') {
                floatBtn?.classList.replace('btn-secondary', 'btn-primary');
                listBtn?.classList.replace('btn-primary', 'btn-secondary');
                if (floatingContainer) floatingContainer.style.display = 'block';
                if (listContainer) listContainer.style.display = 'none';
                if (sortCont) sortCont.style.display = 'none';
            } else {
                listBtn?.classList.replace('btn-secondary', 'btn-primary');
                floatBtn?.classList.replace('btn-primary', 'btn-secondary');
                if (floatingContainer) floatingContainer.style.display = 'none';
                if (listContainer) listContainer.style.display = 'block';
                if (sortCont) sortCont.style.display = 'flex';
                if (window.updateTeamsListView) window.updateTeamsListView();
            }
        };

        floatBtn?.addEventListener('click', () => switchView('floating'));
        listBtn?.addEventListener('click', () => switchView('list'));

        window.updateTeamsListView = function () {
            const container = document.getElementById('teams-list-view');
            if (!container) return;

            const svgStr = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#e2e8f0" /><circle cx="50" cy="38" r="18" fill="#94a3b8" /><path d="M -20 120 C -20 60, 120 60, 120 120 Z" fill="#94a3b8" /></svg>';
            const mysteryAvatar = `data:image/svg+xml;utf8,${encodeURIComponent(svgStr)}`;

            let html = '';

            // Sortierung für die Spieler innerhalb der Teams
            const sortMode = window.teamsListSort || 'name_asc';
            let teamsToRender = [...window.allTeamsData];

            // Festgelegte Reihenfolge der Mannschaften exakt und dynamisch aus der Reihenfolge in teams.csv (z. B. Rhy 1, Rhy 2, Rhy 3, Rhf 1, ...)
            teamsToRender.sort((a, b) => {
                const idxA = a.csvIndex !== undefined ? a.csvIndex : window.allTeamsData.indexOf(a);
                const idxB = b.csvIndex !== undefined ? b.csvIndex : window.allTeamsData.indexOf(b);
                return idxA - idxB;
            });

            teamsToRender.forEach(team => {
                const matchingPlayers = (team.players || []).filter(p => window.matchesPlayerFilter(p));
                if (matchingPlayers.length === 0) return;

                // Sortierung der Spieler innerhalb des Teams
                if (sortMode === 'name_asc') {
                    matchingPlayers.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de'));
                } else if (sortMode === 'name_desc') {
                    matchingPlayers.sort((a, b) => (b.name || '').localeCompare(a.name || '', 'de'));
                } else if (sortMode.startsWith('asc_')) {
                    const key = sortMode.replace('asc_', '');
                    const col = (window.playersRatingColumns || []).find(c => c.key === key) || { key: key };
                    matchingPlayers.sort((a, b) => {
                        const vA = window.getPlayerRatingVal(a, col);
                        const vB = window.getPlayerRatingVal(b, col);
                        if (vA === 0 && vB !== 0) return 1;
                        if (vB === 0 && vA !== 0) return -1;
                        return vA - vB || (a.name || '').localeCompare(b.name || '', 'de');
                    });
                } else if (sortMode.startsWith('desc_')) {
                    const key = sortMode.replace('desc_', '');
                    const col = (window.playersRatingColumns || []).find(c => c.key === key) || { key: key };
                    matchingPlayers.sort((a, b) => {
                        const vA = window.getPlayerRatingVal(a, col);
                        const vB = window.getPlayerRatingVal(b, col);
                        if (vA === 0 && vB !== 0) return 1;
                        if (vB === 0 && vA !== 0) return -1;
                        return vB - vA || (a.name || '').localeCompare(b.name || '', 'de');
                    });
                }

                // Durchschnitt der echten Wertungszahlen berechnen
                const averages = [];
                (window.playersRatingColumns || []).forEach(col => {
                    const validPlayers = matchingPlayers.filter(p => window.getPlayerRatingVal(p, col) > 0);
                    if (validPlayers.length > 0) {
                        const sum = validPlayers.reduce((acc, p) => acc + window.getPlayerRatingVal(p, col), 0);
                        const avg = Math.round(sum / validPlayers.length);
                        averages.push(`<span style="background: rgba(212, 175, 55, 0.18); color: var(--accent-color); padding: 0.2rem 0.65rem; border-radius: 999px; font-size: 0.85rem; font-weight: 600; border: 1px solid rgba(212, 175, 55, 0.3);">Ø ${col.label}: ${avg}</span>`);
                    }
                });

                html += `
                    <div class="team-list-section" style="margin-bottom: 2.5rem; text-align: left;">
                        <h3 style="font-size: 1.45rem; font-weight: 600; color: var(--text-primary); margin-bottom: 1.25rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 0.6rem; display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
                            <span style="width: 4px; height: 22px; background: var(--accent-color); border-radius: 2px; display: inline-block;"></span>
                            <span style="color: var(--accent-color);">${team.name}</span>
                            <span style="font-size: 0.85rem; color: var(--text-secondary); font-weight: 400; margin-left: 0.2rem;">(${matchingPlayers.length} ${matchingPlayers.length === 1 ? 'Spieler' : 'Spieler'})</span>
                            ${averages.length > 0 ? `<div style="margin-left: auto; display: flex; gap: 0.5rem; flex-wrap: wrap;">${averages.join('')}</div>` : ''}
                        </h3>
                        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.25rem;">
                            ${matchingPlayers.map(player => {
                    const avatarUrl = player.avatar || mysteryAvatar;
                    const settings = player._globalSettings || {};
                    const useFullName = settings.name !== false;
                    const displayName = useFullName ? player.name : window.getInitials(player.name);

                    const ratingBadges = (window.playersRatingColumns || []).map(col => {
                        const v = window.getPlayerRatingVal(player, col);
                        if (v > 0) {
                            return `<span style="font-size: 0.75rem; background: rgba(212, 175, 55, 0.18); color: var(--accent-color); padding: 0.15rem 0.55rem; border-radius: 999px; font-weight: 600;">${col.label} ${v}</span>`;
                        }
                        return '';
                    }).filter(Boolean).join('');

                    return `
                                    <div class="glass-card player-list-card" style="display: flex; align-items: flex-start; gap: 1rem; padding: 1rem 1.25rem; cursor: pointer; transition: transform 0.2s, border-color 0.2s; border-radius: 12px; background: rgba(255,255,255,0.03);" onclick="openPlayerModalFromList('${player.id}')" onmouseover="this.style.transform='translateY(-3px)'; this.style.borderColor='var(--accent-color)';" onmouseout="this.style.transform='none'; this.style.borderColor='var(--glass-border)';">
                                        <img src="${avatarUrl}" alt="${displayName}" style="width: 62px; height: 62px; border-radius: 50%; border: 2px solid var(--accent-color); object-fit: cover; flex-shrink: 0; box-shadow: 0 0 10px rgba(212, 175, 55, 0.3);" loading="lazy" decoding="async">
                                        <div style="flex: 1; min-width: 0;">
                                            <div style="font-weight: 700; font-size: 1.15rem; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 0.15rem;">${displayName}</div>
                                            ${(player.rolle || player.title) ? `
                                            <div style="display: flex; gap: 0.3rem; flex-wrap: wrap; margin-bottom: 0.5rem;">
                                                ${(player.rolle || player.title).split(',').map(r => `<span class="role-badge role-badge-sm">${r.trim()}</span>`).join('')}
                                            </div>
                                            ` : '<div style="margin-bottom: 0.2rem;"></div>'}
                                            <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                                                ${ratingBadges}
                                            </div>
                                        </div>
                                    </div>
                                `;
                }).join('')}
                        </div>
                    </div>
                `;
            });

            if (!html) {
                html = '<div class="glass-card" style="padding: 3rem; text-align: center; color: var(--text-secondary);">Keine Spieler für diese Suche oder Filterung gefunden.</div>';
            }

            container.innerHTML = html;
        };



        window.openPlayerModalFromList = function (playerId) {
            let player = (window.allPlayersData || []).find(p => p.id === playerId || p.name === playerId);
            if (!player) {
                for (const t of (window.allTeamsData || [])) {
                    const found = (t.players || []).find(p => p.id === playerId || p.name === playerId);
                    if (found) { player = found; break; }
                }
            }
            if (player && window.showPlayerModal) {
                window.showPlayerModal(player);
            }
        };

        const canvas = document.getElementById('tether-canvas');
        if (canvas) {
            canvas.width = container.clientWidth;
            canvas.height = container.clientHeight;
        }

        const loading = container.querySelector('.loading');
        if (loading) loading.remove();

        const world = container.querySelector('#physics-world');

        const cardsData = [];

        // ══ Spielfeld statt Bildausschnitt ══════════════════════════════════
        //
        // Bisher lagen alle Avatare im sichtbaren Kasten - 600px hoch, auf dem
        // Handy aber nur rund 360px breit. Die Physik haelt je zwei Avatare
        // 80px auseinander; ein Avatar braucht damit rund 5500px² Flaeche.
        // Auf dem Handy stehen 216'000px² zur Verfuegung, also rechnerisch
        // Platz fuer knapp 40 Avatare bei LUECKENLOSER Packung. In der Praxis
        // war das Feld schon ab etwa der Haelfte voll: Die Avatare lagen
        // aneinander, und zog man einen heraus, schob ihn die weiche Grenze
        // sofort wieder in die Menge zurueck. Genau das war nicht mehr
        // aufloesbar - anders als am Desktop, wo dieselbe Zahl auf der
        // dreifachen Breite liegt.
        //
        // Jetzt bekommt das Feld eine eigene Groesse, die mit der Anzahl
        // waechst und vom Bildschirm unabhaengig ist. Der sichtbare Kasten ist
        // nur noch ein Fenster darauf - verschieben und zoomen gab es schon,
        // es hatte bloss nie etwas zu zeigen ausserhalb des Randes.
        const sichtBreite = container.clientWidth || 600;
        const sichtHoehe = container.clientHeight || 600;
        // 80px Mindestabstand ergeben 6400px²; der Faktor 1.7 ist die Luft, die
        // es braucht, damit sich die Avatare nicht dauernd gegenseitig
        // anstossen, sondern ruhig liegen bleiben.
        const platzProSpieler = 80 * 80 * 1.7;
        const flaeche = Math.max(sichtBreite * sichtHoehe, allPlayers.length * platzProSpieler);
        // Seitenverhaeltnis des Fensters beibehalten - so entsteht kein
        // schlauchfoermiges Feld, das man nur in eine Richtung durchsuchen kann.
        const weltBreite = Math.round(Math.sqrt(flaeche * (sichtBreite / sichtHoehe)));
        const weltHoehe = Math.round(flaeche / weltBreite);
        const welt = { breite: weltBreite, hoehe: weltHoehe };

        const svgStr = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#e2e8f0" /><circle cx="50" cy="38" r="18" fill="#94a3b8" /><path d="M -20 120 C -20 60, 120 60, 120 120 Z" fill="#94a3b8" /></svg>';
        const mysteryAvatar = `data:image/svg+xml;utf8,${encodeURIComponent(svgStr)}`;

        allPlayers.forEach(player => {
            const avatarUrl = player.avatar || mysteryAvatar;

            const settings = player._globalSettings || {};
            // Name is full if setting is not explicitly 'nein' (initials), and we reverse the logic if needed. 
            // Wait, default should be initials if we want stringency? No, setting says "ja" for full name, "nein" for initials.
            const useFullName = settings.name !== false;
            const displayName = useFullName ? player.name : window.getInitials(player.name);

            const el = document.createElement('div');
            el.className = 'floating-player-card';
            el.dataset.team = player.teamId;
            el.dataset.id = player.id;
            el.style.zIndex = '10';

            el.innerHTML = `
                <div class="player-avatar" style="background-image: url('${avatarUrl}');"></div>
                <div class="player-name">${displayName}</div>
            `;
            if (world) world.appendChild(el);

            cardsData.push({
                id: player.id,
                teamId: player.teamId,
                playerData: player, // save full player data for modal
                el: el,
                // Startplatz im ganzen Feld, nicht nur im sichtbaren Ausschnitt.
                // Der Rand von 90px haelt auch die breiteste Karte samt
                // Namenszug vollstaendig innerhalb der Flaeche.
                x: 90 + Math.random() * Math.max(1, weltBreite - 180),
                y: 60 + Math.random() * Math.max(1, weltHoehe - 120),
                vx: 0,
                vy: 0,
                radius: 35,
                isDragging: false,
                isExpanded: false
            });
        });

        initPhysicsEngine(cardsData, container, canvas, welt);

        teamsEinstieg_(allPlayers, switchView);

    } catch (e) {
        console.error("Could not load teams", e);
        container.innerHTML = '<p>Keine Teamdaten gefunden.</p>';
    }
}

/**
 * Verschluckt das eine Klick-Ereignis, das dem Loslassen folgt.
 *
 * ══ WARUM DAS NOETIG IST ══
 * Das Spielerfenster wird beim pointerup geoeffnet. Unmittelbar danach sendet
 * der Browser an derselben Bildschirmstelle noch ein gewoehnliches click -
 * bei Beruehrung als Nachbildung einer Maus, mit der Maus ohnehin.
 *
 * Zu diesem Zeitpunkt liegt dort aber bereits das offene Fenster. In
 * index.html steht:
 *
 *     <div class="modal-overlay" onclick="closePlayerModal()"></div>
 *
 * Der Nachklick trifft diesen Hintergrund und schliesst das Fenster im selben
 * Moment wieder. Von aussen sieht es aus, als sei nichts geschehen.
 *
 * Ob es auffiel, hing allein von der Tippstelle ab: Der Fensterinhalt ist
 * mittig und hoechstens 500px breit. Wer einen Avatar in der Mitte antippte,
 * dessen Nachklick landete auf dem Inhalt - das Fenster blieb offen. Wer die
 * oberen oder unteren Reihen antippte, traf den Hintergrund.
 *
 * Der Zuhoerer haengt in der Erfassungsphase, faengt das Ereignis also ab,
 * bevor es den Hintergrund erreicht. Kommt kein Klick - etwa weil der Browser
 * keinen nachbildet - raeumt der Zeitgeber ihn nach 400ms wieder weg.
 */
function schluckeNachklick_() {
    const abfangen = function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        document.removeEventListener('click', abfangen, true);
    };
    document.addEventListener('click', abfangen, true);
    setTimeout(function () {
        document.removeEventListener('click', abfangen, true);
    }, 400);
}

/**
 * Mittelpunkt des AVATARS einer schwebenden Karte.
 *
 * card.x/y bezeichnet die linke obere Ecke der KARTE. Die Karte ist ein
 * Flex-Container mit zentriertem Avatar oben und Namen darunter - und sie ist
 * so breit wie der NAME. Bei "Matthias Zimmermann" sind das 159px, der Avatar
 * sitzt also bei x + 80.
 *
 * Der Code rechnete bisher pauschal mit x + 35. Bei kurzen Namen stimmte das
 * ungefaehr, bei langen lag der Bezugspunkt bis zu 45px zu weit links - die
 * Verbindungslinien endeten sichtbar neben dem Avatar statt dahinter.
 * Senkrecht sass er 5px zu tief: Der Avatar ist 60px hoch und beginnt oben,
 * seine Mitte liegt bei y + 30.
 *
 * Die Breite wird zwischengespeichert, weil offsetWidth den Browser zu einer
 * Layoutberechnung zwingt - 60 Mal pro Sekunde fuer jede Karte waere teuer.
 * Sie aendert sich ohnehin nur, wenn sich der Name aendert.
 */
function avatarMitte(card) {
    if (!card._halbeBreite) {
        const b = card.el ? card.el.offsetWidth : 0;
        // Vor dem ersten Layout ist offsetWidth 0 - dann der alte Naeherungswert,
        // beim naechsten Bild steht die echte Breite zur Verfuegung.
        card._halbeBreite = b ? b / 2 : 35;
    }
    return { x: card.x + card._halbeBreite, y: card.y + 30 };
}

// Physik-Engine für fliegende Karten mit Zoom & Pan
/* ═══════════════════════════════════════════════════════════════════════
   HIN UND ZURUECK ZWISCHEN TEAMS UND BESTENLISTE

   Wer aus dem Spielerfenster kurz in die Bestenliste schaut und zurueckkommt,
   soll die Teams so vorfinden, wie er sie verlassen hat: Listenansicht,
   Suche, Sortierung, Wertungsfilter, verbundene Mannschaften, Bildlauf -
   und das Spielerfenster wieder offen.

   Beim Verlassen der Seite (pagehide) wird das in der Sitzung gemerkt.
   Angewendet wird es NUR bei einer Rueckkehr ueber Zurueck/Vor; wer die
   Startseite neu aufruft oder neu laedt, bekommt sie frisch.

   Oft hebt der Browser die Seite ohnehin ganz auf (Back-Forward-Cache) -
   dann laeuft dieser Code gar nicht, und alles ist schon da.
   ═══════════════════════════════════════════════════════════════════════ */

const TEAMS_ZUSTAND_SCHLUESSEL = 'teams-zustand';

function navigationsArt_() {
    try {
        const e = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
        return (e && e.type) || '';
    } catch (err) { return ''; }
}

function teamsZustandSichern_() {
    try {
        const modal = document.getElementById('player-modal');
        const body = document.getElementById('player-modal-body');
        const wert = id => { const el = document.getElementById(id); return el ? el.value : null; };
        sessionStorage.setItem(TEAMS_ZUSTAND_SCHLUESSEL, JSON.stringify({
            ansicht: window.teamsViewMode,
            suche: wert('teams-search-input'),
            sort: wert('teams-list-sort'),
            wertung: wert('teams-rating-col-select'),
            min: wert('slider-thumb-min'),
            max: wert('slider-thumb-max'),
            verbunden: Object.keys(window.teamConnected || {}).filter(k => window.teamConnected[k]),
            spieler: (modal && body && !modal.classList.contains('hidden')) ? (body.dataset.spieler || '') : '',
            scrollY: window.scrollY
        }));
    } catch (e) { /* privater Modus o. ae. - dann eben ohne */ }
}

function teamsZustandLesen_() {
    try { return JSON.parse(sessionStorage.getItem(TEAMS_ZUSTAND_SCHLUESSEL) || 'null'); }
    catch (e) { return null; }
}

/**
 * Bedient die vorhandenen Bedienelemente, statt ihren Zustand nachzubauen:
 * Wert setzen, Ereignis ausloesen - dann laeuft dieselbe Logik wie beim
 * Klicken, und nichts kann auseinanderlaufen.
 */
function teamsZustandAnwenden_(z, allPlayers, switchView) {
    const setze = (id, wert, ereignis) => {
        const el = document.getElementById(id);
        if (!el || wert === null || wert === undefined) return;
        // Eine Option, die es nicht mehr gibt (z. B. Spalte entfernt), nicht erzwingen.
        if (el.tagName === 'SELECT' && !Array.from(el.options).some(o => o.value === wert)) return;
        el.value = wert;
        el.dispatchEvent(new Event(ereignis, { bubbles: true }));
    };

    (z.verbunden || []).forEach(id => {
        const knopf = Array.from(document.querySelectorAll('.toggle-team')).find(b => b.dataset.team === id);
        if (knopf && !window.teamConnected[id]) knopf.click();
    });
    setze('teams-search-input', z.suche, 'input');
    setze('teams-list-sort', z.sort, 'change');
    setze('teams-rating-col-select', z.wertung, 'change');
    if (z.wertung && z.wertung !== 'none') {
        setze('slider-thumb-min', z.min, 'input');
        setze('slider-thumb-max', z.max, 'input');
    }
    if (z.ansicht === 'list') switchView('list');

    // Bildlauf: jetzt und noch einmal kurz danach - nachladende Bilder weiter
    // oben koennen die Seite noch verschieben. Das zweite Mal nur, wenn der
    // Besucher inzwischen nicht selbst gescrollt hat.
    const ziel = Number(z.scrollY) || 0;
    window.scrollTo(0, ziel);
    setTimeout(() => {
        if (Math.abs(window.scrollY - ziel) < 50) window.scrollTo(0, ziel);
    }, 400);

    if (z.spieler && window.namensSchluessel) {
        const p = allPlayers.find(x => window.namensSchluessel(x.name) === z.spieler);
        if (p) window.showPlayerModal(p);
    }
}

function teamsEinstieg_(allPlayers, switchView) {
    window.addEventListener('pagehide', teamsZustandSichern_);

    const params = new URLSearchParams(location.search);
    const spielerWunsch = params.get('spieler');

    /* Kam man aus der Bestenliste (Verweis "Spielerprofil ansehen")? Dann
       fuehrt der Bestenliste-Verweis im Fenster DIESER Person zurueck statt
       vorwaerts. Geprueft wird zusaetzlich die Herkunftsseite: Ein geteilter
       Link mit von=bestenliste darf niemanden mit "Zurueck" von der Seite
       werfen. */
    let herkunft = '';
    try { herkunft = new URL(document.referrer).origin === location.origin ? new URL(document.referrer).pathname : ''; }
    catch (e) { herkunft = ''; }
    window.kamVonBestenliste = (params.get('von') === 'bestenliste' && /bestenliste\.html$/.test(herkunft) && spielerWunsch && window.namensSchluessel)
        ? window.namensSchluessel(spielerWunsch) : '';

    // Rueckkehr ueber Zurueck/Vor: gemerkten Zustand wiederherstellen.
    if (navigationsArt_() === 'back_forward') {
        const z = teamsZustandLesen_();
        if (z) { teamsZustandAnwenden_(z, allPlayers, switchView); return; }
    }

    /* ?spieler=Vorname Nachname oeffnet das Spielerfenster direkt - so
       verweist die Bestenliste auf das Profil. Gesucht wird ueber den
       Namensschluessel, Schreibweise und Wortstellung sind also egal. */
    if (spielerWunsch && window.namensSchluessel) {
        const k = window.namensSchluessel(spielerWunsch);
        const treffer = allPlayers.find(pl => window.namensSchluessel(pl.name) === k);
        if (treffer) {
            const abschnitt = document.getElementById('teams');
            if (abschnitt) abschnitt.scrollIntoView();
            window.showPlayerModal(treffer);
        }
    }
}

function initPhysicsEngine(cardsData, container, canvas, welt) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let width = container.clientWidth;
    let height = container.clientHeight;
    const world = container.querySelector('#physics-world');

    // Ohne Angabe entspricht das Feld dem Fenster - so verhaelt sich die
    // Funktion wie frueher, falls sie irgendwo anders aufgerufen wird.
    const feld = welt || { breite: width, hoehe: height };

    window.addEventListener('resize', () => {
        width = container.clientWidth;
        height = container.clientHeight;
        canvas.width = width;
        canvas.height = height;
    });

    let draggedCard = null;
    let dragOffsetX = 0;
    let dragOffsetY = 0;
    let pointerDownTime = 0;
    let pointerDownX = 0;      // Beginn der Beruehrung in Bildschirmkoordinaten
    let pointerDownY = 0;
    let pointerMaxDist = 0;    // groesste Entfernung davon waehrend der Beruehrung

    // Zoom & Pan State
    let scale = 1;
    let panX = 0;
    let panY = 0;
    let isPanning = false;
    let startPanX = 0;
    let startPanY = 0;

    function applyTransform() {
        if (world) world.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
    }

    // ══ Anfangsansicht ══════════════════════════════════════════════════════
    // Das Feld ist jetzt oft groesser als das Fenster. Ohne diese Zeilen saehe
    // man beim Oeffnen nur die linke obere Ecke davon und hielte den Rest fuer
    // verschwunden. Deshalb wird beim Start so weit herausgezoomt, dass alles
    // hineinpasst - und mittig gestellt.
    //
    // Nach unten bei 0.7 gedeckelt: Das haelt den Avatar bei 42px und damit
    // gerade noch in der Groesse, die man mit dem Finger sicher trifft. Alles
    // hineinzuzwaengen waere die schlechtere Wahl - dann saehe man zwar jeden,
    // koennte aber keinen mehr antippen. Bleibt das Feld groesser als das
    // Fenster, schiebt man es; Ziehen am Hintergrund und die Zoomknoepfe gab
    // es schon, sie hatten bloss nie etwas zu zeigen.
    // Nach oben nie ueber 1, sonst wuerde am Desktop unnoetig vergroessert.
    /**
     * Ansicht auf alle sichtbaren Karten einpassen.
     *
     * Beim Start gibt es noch nichts zu messen - dann dient die berechnete
     * Feldgroesse als Bezug. Spaeter zaehlt, wo die Karten TATSAECHLICH liegen:
     * Weil es keine Grenze mehr gibt, darf man sie beliebig weit auseinander
     * ziehen, und genau dann soll der Knopf ⤢ auch dorthin zurueckfinden.
     *
     * mindest deckelt das Herauszoomen. Beim Start liegt es bei 0.7, damit die
     * Avatare mit rund 42px antippbar bleiben; beim Knopf tiefer, denn wer ihn
     * drueckt, will bewusst die Uebersicht und nicht die Trefferflaeche.
     */
    function passeAnsichtEin(mindest, nachInhalt) {
        // War der Kasten beim Aufbau noch ausgeblendet, sind Breite und Hoehe
        // null. Dann liesse sich nichts einpassen - lieber unveraendert lassen
        // als auf einen unsinnigen Wert stellen.
        if (!width || !height) return;

        let links = 0, oben = 0, rechts = feld.breite, unten = feld.hoehe;

        if (nachInhalt) {
            const sichtbare = cardsData.filter(c => !c.isHidden);
            if (sichtbare.length) {
                links = Infinity; oben = Infinity; rechts = -Infinity; unten = -Infinity;
                sichtbare.forEach(c => {
                    const m = avatarMitte(c);
                    // 60px Puffer: halbe Kartenbreite plus der Namenszug
                    // darunter, damit nichts am Rand angeschnitten wird.
                    if (m.x - 60 < links) links = m.x - 60;
                    if (m.y - 60 < oben) oben = m.y - 60;
                    if (m.x + 60 > rechts) rechts = m.x + 60;
                    if (m.y + 90 > unten) unten = m.y + 90;
                });
            }
        }

        const inhaltBreite = Math.max(1, rechts - links);
        const inhaltHoehe = Math.max(1, unten - oben);
        const passung = Math.min(width / inhaltBreite, height / inhaltHoehe);
        scale = Math.min(1, Math.max(mindest, passung));
        panX = (width - inhaltBreite * scale) / 2 - links * scale;
        panY = (height - inhaltHoehe * scale) / 2 - oben * scale;
        applyTransform();
    }
    passeAnsichtEin(0.7, false);

    function zoomAt(x, y, newScale) {
        newScale = Math.max(0.3, Math.min(newScale, 3));
        panX = x - (x - panX) * (newScale / scale);
        panY = y - (y - panY) * (newScale / scale);
        scale = newScale;
        applyTransform();
    }

    container.addEventListener('pointerdown', (e) => {
        if (e.target === container || e.target === world || e.target.classList.contains('loading')) {
            isPanning = true;
            startPanX = e.clientX - panX;
            startPanY = e.clientY - panY;
            container.style.cursor = 'grabbing';
            try { container.setPointerCapture(e.pointerId); } catch (err) { }
        }
    });

    cardsData.forEach(card => {
        card.el.addEventListener('pointerdown', (e) => {
            if (card.isHidden) return;
            e.preventDefault();
            draggedCard = card;
            card.isDragging = true;
            card.el.style.zIndex = '50';

            // Den Zeiger auf dem AVATAR festhalten, nicht auf der Karte.
            //
            // Die Karte traegt pointer-events: none - das war noetig, damit der
            // breite Namenszug keine Klicks der Nachbarn abfaengt. Ein Element,
            // das keine Zeiger annimmt, taugt aber auch nicht als Ziel einer
            // Zeigererfassung: Die folgenden Ereignisse werden dorthin
            // umgeleitet und dort verworfen. Das pointerup kam nie an, und ohne
            // pointerup laeuft releaseDrag nicht - also oeffnete sich kein
            // Fenster. Mit der Maus faellt es kaum auf, weil dort keine
            // stillschweigende Erfassung vorausgeht; auf Beruehrung schon.
            //
            // e.target ist der Avatar (oder sein Trefferring), der Zeiger
            // annimmt - er ist das richtige Ziel.
            card._erfassungsZiel = (e.target && e.target.setPointerCapture) ? e.target : card.el;
            try { card._erfassungsZiel.setPointerCapture(e.pointerId); } catch (err) { }

            const rect = card.el.getBoundingClientRect();
            // Adjust offset by scale!
            dragOffsetX = (e.clientX - rect.left) / scale;
            dragOffsetY = (e.clientY - rect.top) / scale;

            pointerDownTime = Date.now();
            pointerDownX = e.clientX;
            pointerDownY = e.clientY;
            pointerMaxDist = 0;
        });
    });

    container.addEventListener('pointermove', (e) => {
        if (isPanning) {
            panX = e.clientX - startPanX;
            panY = e.clientY - startPanY;
            applyTransform();
            return;
        }

        if (!draggedCard) return;

        // Groesste Entfernung vom Beginn der Beruehrung merken - daran wird
        // spaeter entschieden, ob getippt oder gezogen wurde.
        const wegX = e.clientX - pointerDownX;
        const wegY = e.clientY - pointerDownY;
        const weg = Math.sqrt(wegX * wegX + wegY * wegY);
        if (weg > pointerMaxDist) pointerMaxDist = weg;

        const containerRect = container.getBoundingClientRect();
        let logicalClientX = (e.clientX - containerRect.left - panX) / scale;
        let logicalClientY = (e.clientY - containerRect.top - panY) / scale;

        let newX = logicalClientX - dragOffsetX;
        let newY = logicalClientY - dragOffsetY;

        // Keine unsichtbare Grenze mehr!

        draggedCard.x = newX;
        draggedCard.y = newY;
        draggedCard.vx = 0;
        draggedCard.vy = 0;

        // Keine Collision-Tethers mehr beim Ziehen
    });

    const releaseDrag = (e) => {
        if (isPanning) {
            isPanning = false;
            container.style.cursor = 'default';
            if (e && e.pointerId) try { container.releasePointerCapture(e.pointerId); } catch (err) { }
        }
        if (draggedCard) {
            const ziel = draggedCard._erfassungsZiel || draggedCard.el;
            if (e && e.pointerId) try { ziel.releasePointerCapture(e.pointerId); } catch (err) { }
            draggedCard._erfassungsZiel = null;
            draggedCard.isDragging = false;
            draggedCard.el.style.zIndex = '10';

            // Tippen oder Ziehen? Entschieden wird nach der BEWEGUNG, nicht
            // nach der Dauer.
            //
            // Vorher galt allein "kuerzer als 200ms". Das ist fuer einen
            // bewussten Tipper zu knapp: Wer auf einen 60px kleinen Avatar
            // zielt, braucht regelmaessig 250 bis 400ms - und dann passierte
            // gar nichts. Es wirkte, als seien einzelne Avatare kaputt, dabei
            // hing es nur daran, wie lange man den Finger liegen liess.
            //
            // Jetzt zaehlt, ob der Zeiger sich bewegt hat. Unter 10px war es
            // ein Tippen, auch wenn er eine Sekunde lag. Die 10px fangen das
            // uebliche Zittern eines Fingers ab. Die Zeitgrenze bleibt nur als
            // Schutz gegen langes Gedrueckthalten.
            const gewandert = pointerMaxDist;
            const gedauert = Date.now() - pointerDownTime;

            if (gewandert < 10 && gedauert < 700) {
                if (window.showPlayerModal) {
                    window.showPlayerModal(draggedCard.playerData);
                    schluckeNachklick_();
                }
            }
            draggedCard = null;
        }
    };

    container.addEventListener('pointerup', releaseDrag);
    container.addEventListener('pointercancel', releaseDrag);

    // Zusaetzlich am Fenster - als Netz.
    // Wird der Zeiger unterwegs erfasst, umgeleitet oder verliert der Container
    // ihn (Finger ueber den Rand hinaus, Browser bricht die Geste ab), kommt
    // pointerup dort nicht mehr an. Dann bliebe draggedCard haengen: Die Karte
    // klebte am Finger und der naechste Tipp waere wirkungslos.
    // releaseDrag darf mehrfach laufen - es setzt draggedCard auf null und
    // prueft beim naechsten Mal darauf.
    window.addEventListener('pointerup', releaseDrag);
    window.addEventListener('pointercancel', releaseDrag);

    // Mouse Wheel Zoom
    container.addEventListener('wheel', (e) => {
        e.preventDefault();
        const zoomIntensity = 0.1;
        const wheel = e.deltaY < 0 ? 1 : -1;
        const zoom = Math.exp(wheel * zoomIntensity);

        const containerRect = container.getBoundingClientRect();
        const mouseX = e.clientX - containerRect.left;
        const mouseY = e.clientY - containerRect.top;

        zoomAt(mouseX, mouseY, scale * zoom);
    }, { passive: false });

    // Touch Pinch to Zoom
    let initialPinchDistance = null;
    let initialPinchScale = 1;
    container.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
            initialPinchDistance = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            initialPinchScale = scale;
        }
    });
    container.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2) {
            e.preventDefault();
            const dist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
            const centerY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            const containerRect = container.getBoundingClientRect();

            zoomAt(centerX - containerRect.left, centerY - containerRect.top, initialPinchScale * (dist / initialPinchDistance));
        }
    }, { passive: false });

    // Button Zoom Controls
    document.getElementById('zoom-in-btn')?.addEventListener('click', () => {
        zoomAt(container.clientWidth / 2, container.clientHeight / 2, scale * 1.2);
    });
    document.getElementById('zoom-out-btn')?.addEventListener('click', () => {
        zoomAt(container.clientWidth / 2, container.clientHeight / 2, scale / 1.2);
    });
    document.getElementById('zoom-fit-btn')?.addEventListener('click', () => {
        width = container.clientWidth;
        height = container.clientHeight;
        // 0.25 statt 0.7: Wer diesen Knopf drueckt, will alle sehen - notfalls
        // klein. Zum Antippen zoomt man danach wieder hinein.
        passeAnsichtEin(0.25, true);
    });

    // Listener wurde entfernt, window.teamConnected übernimmt das.

    function updatePhysics() {
        // Handle window resizes
        if (container.clientWidth !== canvas.width || container.clientHeight !== canvas.height) {
            width = container.clientWidth;
            height = container.clientHeight;
            canvas.width = width;
            canvas.height = height;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.translate(panX, panY);
        ctx.scale(scale, scale);

        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 1.5 / scale; // Keep lines crisp regardless of zoom
        ctx.beginPath();

        // Render Team Tethers as a SINGLE CHAIN across all activated teams
        const activePlayers = cardsData.filter(c => !c.isHidden && ((c.playerData.teamIds && c.playerData.teamIds.some(tId => window.teamConnected[tId])) || window.teamConnected[c.teamId]));

        for (let i = 0; i < activePlayers.length - 1; i++) {
            const card = activePlayers[i];
            const other = activePlayers[i + 1];

            const p1 = avatarMitte(card);
            const p2 = avatarMitte(other);
            const cx1 = p1.x, cy1 = p1.y, cx2 = p2.x, cy2 = p2.y;

            ctx.moveTo(cx1, cy1);
            ctx.lineTo(cx2, cy2);

            const dx = cx2 - cx1;
            const dy = cy2 - cy1;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const restLength = 100; // how close they cluster

            if (dist > restLength) {
                const force = (dist - restLength) * 0.005; // Gentle pull
                const fx = (dx / dist) * force;
                const fy = (dy / dist) * force;

                if (!card.isDragging) {
                    card.vx += fx;
                    card.vy += fy;
                }
                if (!other.isDragging) {
                    other.vx -= fx;
                    other.vy -= fy;
                }
            }
        }
        ctx.stroke();
        ctx.restore();

        for (let i = 0; i < cardsData.length; i++) {
            const card = cardsData[i];
            if (card.isHidden) continue;

            if (!card.isDragging) {
                card.x += card.vx;
                card.y += card.vy;

                // Lots of friction so they stop moving when not pulled
                card.vx *= 0.85;
                card.vy *= 0.85;

                // ── Keine Grenze mehr ──────────────────────────────────────
                // Hier zog eine weiche Grenze jede Karte in den sichtbaren
                // Kasten zurueck. Das war noetig, solange es nichts ausserhalb
                // gab: Der Container hat overflow: hidden, was hinausragte, war
                // weder zu sehen noch anzutippen.
                //
                // Mit Verschieben und Zoomen ist "ausserhalb" aber kein
                // Sackgassenzustand mehr, sondern nur ein anderer Ausschnitt.
                // Die Grenze verhinderte damit nichts Schlimmes, sondern nur,
                // dass eine bewusst zur Seite gelegte Karte dort liegen bleibt.
                //
                // Ohne sie laeuft nichts davon: Die einzigen Kraefte sind das
                // Zusammenziehen der verbundenen Mannschaften nach innen und das
                // Abstossen bei Ueberlappung nach aussen. Sobald sich niemand
                // mehr ueberlappt, wirkt keine Kraft, und die Reibung von 15%
                // je Bild bringt den Rest zum Stehen. Der Knopf ⤢ passt die
                // Ansicht auf alle Karten an - verlieren kann man also keine.
            }

            for (let j = i + 1; j < cardsData.length; j++) {
                const other = cardsData[j];
                if (other.isHidden) continue;

                const m1 = avatarMitte(card);
                const m2 = avatarMitte(other);
                const cx1 = m1.x, cy1 = m1.y, cx2 = m2.x, cy2 = m2.y;
                const dx = cx2 - cx1;
                const dy = cy2 - cy1;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const minRadius = card.radius + other.radius + 10; // Extra padding

                if (dist < minRadius && dist > 0) {
                    const overlap = minRadius - dist;
                    const nx = dx / dist;
                    const ny = dy / dist;

                    if (!card.isDragging) {
                        card.x -= nx * overlap * 0.5;
                        card.y -= ny * overlap * 0.5;
                        card.vx -= nx * 0.1;
                        card.vy -= ny * 0.1;
                    }
                    if (!other.isDragging) {
                        other.x += nx * overlap * 0.5;
                        other.y += ny * overlap * 0.5;
                        other.vx += nx * 0.1;
                        other.vy += ny * 0.1;
                    }
                }
            }
        }

        cardsData.forEach(card => {
            card.el.style.transform = `translate(${card.x}px, ${card.y}px)`;

            const matches = window.matchesPlayerFilter(card.playerData);

            // Aussehen und Klickverhalten ueber eine Klasse statt ueber
            // Inline-Styles.
            //
            // Zwei Gruende:
            //
            // 1. Ein Inline-Style schlaegt jede Regel im Stylesheet. Das frühere
            //    style.pointerEvents = 'auto' machte die GANZE Karte wieder
            //    anklickbar - also auch den bis zu 159px breiten Namen, der ueber
            //    dem Nachbarn liegt. Die Einschraenkung auf den Avatar im CSS war
            //    damit bei jedem Bild wieder aufgehoben.
            //
            // 2. pointer-events: none auf der Karte reicht nicht: Ein Kind darf
            //    Zeiger wieder annehmen, und genau das tut der Avatar. Eine
            //    ausgeblendete Karte fing so weiterhin Klicks ab - der Handler
            //    stieg wegen "if (card.isHidden) return" sofort aus, und der
            //    sichtbare Spieler darunter bekam nichts mit.
            card.el.classList.toggle('spieler-ausgeblendet', !matches);
            card.isHidden = !matches;

            // Ausgeblendete nach hinten, damit ein sichtbarer Spieler immer
            // OBEN liegt. Sichtbare Karten bleiben unangetastet, sonst wuerde
            // das Hervorholen beim Ziehen (z-index 50) jeden Frame ueberschrieben.
            if (!matches) {
                card.el.style.zIndex = '1';
            } else if (card.el.style.zIndex === '1') {
                card.el.style.zIndex = '10';
            }
        });

        requestAnimationFrame(updatePhysics);
    }

    updatePhysics();
}

// 4.6 Turniere (Ligen) rendern - mit Paginierung (jeweils 2 volle Reihen nachladen)
let currentTournamentsLimit = 0; // wird beim ersten Rendern aus dem Layout bestimmt
let tournamentsRenderedCount = 0;

// Liest die tatsaechliche Spaltenanzahl aus dem CSS-Grid aus, damit
// "2 Reihen" auf jeder Bildschirmbreite stimmt (4 / 3 / 2 / 1 Spalten).
function getTournamentColumns() {
    const container = document.getElementById('tournaments-container');
    if (!container) return 4;
    const cols = window.getComputedStyle(container).gridTemplateColumns;
    if (!cols || cols === 'none') return 4;
    const count = cols.split(' ').filter(Boolean).length;
    return count > 0 ? count : 4;
}

function getTournamentPageSize() {
    const cols = getTournamentColumns();
    // Auf schmalen Bildschirmen (1-2 Spalten) waeren 2 Reihen nur 1-2 Karten -
    // das wuerde zu vielen Klicks fuehren. Daher dort mehr Reihen pro Schritt.
    if (cols === 1) return 6;   // Handy: 6 Reihen
    if (cols === 2) return 8;   // Tablet hochkant: 4 Reihen
    return cols * 2;            // Desktop: 2 volle Reihen (8 bzw. 6 Karten)
}

function buildTournamentCardHTML(t, isNew) {
    let buttonHTML = '';
    if (t.link && t.link.trim() !== '') {
        const linkText = t.linkText || 'Tabelle ansehen';
        buttonHTML = `<a href="${t.link}" target="_blank" class="btn btn-secondary" style="font-size: 0.9rem;" onclick="event.stopPropagation()">${linkText}</a>`;
    }

    let frontStyle = `border: 1px solid var(--glass-border); border-radius: 12px; background: var(--surface-color); overflow: hidden; transform: translateZ(0);`;
    let textShadowStyle = `var(--card-title-shadow, 0 2px 10px rgba(0,0,0,0.8))`;
    let isBgClass = '';
    if (t.image && t.image.trim() !== '') {
        // Bild und Abdunklung liegen auf zwei Pseudo-Elementen hinter dem Inhalt
        // (siehe .flip-card-front.image-bg-card in css/style.css). Nur so laesst
        // sich das Bild weichzeichnen, ohne den Titel mitzuverwischen - ein
        // filter auf der Kachel selbst wuerde auch die Schrift erfassen.
        // --card-img: Bild fuer ::before, --card-overlay: Abdunklung fuer ::after.
        frontStyle = `--card-img: url('${t.image}'); --card-overlay: rgba(11, 18, 32, 0.15); border-radius: 12px; background: transparent !important; overflow: hidden; transform: translateZ(0);`;
        // Enge dunkle Kontur direkt an der Glyphe plus weicher Halo - traegt die
        // Lesbarkeit des goldenen Titels, da die Abdunklung selbst gering ist.
        textShadowStyle = `0 0 2px rgba(0,0,0,1), 0 1px 2px rgba(0,0,0,1), 0 2px 8px rgba(0,0,0,0.9), 0 4px 20px rgba(0,0,0,0.8)`;
        isBgClass = 'image-bg-card';
    }

    return `
    <div class="flip-card${isNew ? ' is-new' : ''}" style="cursor: pointer;" onclick="openTournamentModal(${t.id})">
        <div class="flip-card-inner">
            <!-- Vorderseite -->
            <div class="flip-card-front ${isBgClass}" style="${frontStyle}">
                <h3 style="color: var(--accent-color); font-size: 1.5rem; word-break: break-word; hyphens: auto; padding: 0 1rem; text-align: center; margin: 0; text-shadow: ${textShadowStyle};">${t.name}</h3>
            </div>
            <!-- Rückseite -->
            <div class="flip-card-back" style="background: var(--surface-color); border: 1px solid var(--accent-color); border-radius: 12px; padding: 1rem;">
                <p style="color: var(--text-primary); font-weight: 600; font-size: 1.1rem; margin-bottom: 1.5rem; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden;">${window.stripHtml(t.description)}</p>
                ${buttonHTML}
            </div>
        </div>
    </div>
    `;
}

// Zeichnet die Turnierkarten bis zum aktuellen Limit und aktualisiert den Button.
function renderTournamentCards(markNewFrom) {
    const container = document.getElementById('tournaments-container');
    if (!container) return;

    const all = globalTournamentsData || [];
    const visible = all.slice(0, currentTournamentsLimit);

    container.innerHTML = visible
        .map((t, idx) => buildTournamentCardHTML(t, markNewFrom !== undefined && idx >= markNewFrom))
        .join('');
    tournamentsRenderedCount = visible.length;

    const loadMore = document.getElementById('tournaments-load-more');
    if (loadMore) {
        const remaining = all.length - visible.length;
        if (remaining > 0) {
            // Eindeutige Beschriftung: der Knopf sagt, wie viele dazukommen,
            // die Zeile darunter, wie viele insgesamt schon sichtbar sind.
            const step = Math.min(getTournamentPageSize(), remaining);
            const stepLabel = step === 1 ? '1 weiteres Turnier anzeigen' : `${step} weitere Turniere anzeigen`;
            loadMore.innerHTML = `
                <button class="btn btn-secondary" onclick="loadMoreTournaments()">
                    ${stepLabel}
                </button>
                <div class="tournaments-count-hint">${visible.length} von ${all.length} Turnieren</div>`;
        } else if (all.length > getTournamentPageSize()) {
            // Alles sichtbar -> Moeglichkeit zum Einklappen anbieten
            loadMore.innerHTML = `
                <button class="btn btn-secondary" onclick="collapseTournaments()">
                    Weniger anzeigen
                </button>
                <div class="tournaments-count-hint">Alle ${all.length} Turniere werden angezeigt</div>`;
        } else {
            loadMore.innerHTML = '';
        }
    }

    setTimeout(() => initScrollAnimations(), 50);
}

window.loadMoreTournaments = function () {
    const previousCount = tournamentsRenderedCount;
    currentTournamentsLimit += getTournamentPageSize();
    renderTournamentCards(previousCount);
};

window.collapseTournaments = function () {
    currentTournamentsLimit = getTournamentPageSize();
    renderTournamentCards();
    const section = document.getElementById('tournaments');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

async function renderTournaments() {
    const container = document.getElementById('tournaments-container');
    if (!container) return;

    try {
        const tournaments = await fetchDataCSV('./data/tournaments.csv');
        globalTournamentsData = tournaments;

        currentTournamentsLimit = getTournamentPageSize();
        renderTournamentCards();

        // Bei Groessenaenderung des Fensters kann sich die Spaltenzahl aendern.
        // Dann das Limit auf volle Reihen aufrunden, damit keine halbe Reihe entsteht.
        if (!window._tournamentsResizeBound) {
            window._tournamentsResizeBound = true;
            let resizeTimer = null;
            window.addEventListener('resize', () => {
                clearTimeout(resizeTimer);
                resizeTimer = setTimeout(() => {
                    if (!globalTournamentsData || globalTournamentsData.length === 0) return;
                    const cols = getTournamentColumns();
                    const total = globalTournamentsData.length;
                    if (currentTournamentsLimit >= total) return; // alles sichtbar, nichts zu tun
                    const rounded = Math.ceil(currentTournamentsLimit / cols) * cols;
                    const newLimit = Math.max(getTournamentPageSize(), Math.min(rounded, total));
                    if (newLimit !== currentTournamentsLimit) {
                        currentTournamentsLimit = newLimit;
                        renderTournamentCards();
                    }
                }, 200);
            });
        }
    } catch (e) {
        console.error("Could not load tournaments", e);
        container.innerHTML = '<p>Keine Turnierdaten gefunden.</p>';
    }
}

// 4.7 Gästebuch (Testimonial-Carousel aus data/guestbook.csv)
function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

let guestbookStage = null;
let guestbookEntries = [];
let guestbookPool = [];
let guestbookLast = null;
let guestbookStarted = false;
let guestbookPaused = false;

async function initGuestbook() {
    if (window.guestbookEnabled === false) return; // Hauptschalter in info.csv steht auf nein
    guestbookStage = document.getElementById('guestbook-stage');
    if (!guestbookStage) return;

    initGuestbookForm();

    try {
        const entries = await fetchDataCSV('./data/guestbook.csv');
        guestbookEntries = (entries || []).filter(e =>
            (e.message || '').trim() !== '' &&
            String(e.show === undefined || e.show === '' ? 'ja' : e.show).trim().toLowerCase() !== 'nein'
        );
    } catch (e) {
        console.warn('Stimmen konnten nicht geladen werden:', e);
        guestbookEntries = [];
    }

    if (guestbookEntries.length === 0) {
        // Einladender Platzhalter im gleichen Look wie echte Stimmen
        guestbookStage.innerHTML = `
            <figure class="guestbook-card">
                <div class="guestbook-quote-icon">♟️</div>
                <blockquote class="guestbook-message">Hier ist noch Platz für deine Worte – sei die erste Stimme und hinterlasse uns einen Gruss!</blockquote>
                <figcaption class="guestbook-meta">
                    <span class="guestbook-author">Dein Schach Rheinfelden</span>
                </figcaption>
            </figure>`;
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const card = guestbookStage.querySelector('.guestbook-card');
            if (card) card.classList.add('visible');
        }));
        return;
    }
    startGuestbookCarousel();
}

function guestbookNextEntry() {
    if (guestbookPool.length === 0) {
        guestbookPool = [...guestbookEntries];
        // Fisher-Yates-Shuffle für zufällige Reihenfolge
        for (let i = guestbookPool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [guestbookPool[i], guestbookPool[j]] = [guestbookPool[j], guestbookPool[i]];
        }
        // Direkte Wiederholung beim Rundenwechsel vermeiden
        if (guestbookPool.length > 1 && guestbookPool[guestbookPool.length - 1] === guestbookLast) {
            guestbookPool.unshift(guestbookPool.pop());
        }
    }
    guestbookLast = guestbookPool.pop();
    return guestbookLast;
}

function renderGuestbookCard(e) {
    if (!guestbookStage || !e) return;
    let dateStr = '';
    if ((e.date || '').trim()) {
        const d = window.parseDate(e.date);
        if (d && !isNaN(d.getTime())) {
            dateStr = d.toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' });
        }
    }
    const meta = [escapeHtml((e.name || '').trim() || 'Anonym'), escapeHtml((e.origin || '').trim())].filter(Boolean).join(' · ');
    guestbookStage.innerHTML = `
        <figure class="guestbook-card">
            <div class="guestbook-quote-icon">❝</div>
            <blockquote class="guestbook-message">${escapeHtml(e.message)}</blockquote>
            <figcaption class="guestbook-meta">
                <span class="guestbook-author">${meta}</span>
                ${dateStr ? `<span class="guestbook-date">${dateStr}</span>` : ''}
            </figcaption>
        </figure>`;
    // Doppeltes rAF, damit die CSS-Transition sicher greift
    requestAnimationFrame(() => requestAnimationFrame(() => {
        const card = guestbookStage.querySelector('.guestbook-card');
        if (card) card.classList.add('visible');
    }));
}

// Sanft zur nächsten (oder einer bestimmten) Stimme überblenden
function showNextGuestbookCard(entry) {
    if (!guestbookStage) return;
    const card = guestbookStage.querySelector('.guestbook-card');
    if (card) {
        card.classList.remove('visible');
        setTimeout(() => renderGuestbookCard(entry || guestbookNextEntry()), 650);
    } else {
        renderGuestbookCard(entry || guestbookNextEntry());
    }
}

function startGuestbookCarousel() {
    if (guestbookStarted || !guestbookStage) return;
    guestbookStarted = true;

    guestbookStage.addEventListener('mouseenter', () => { guestbookPaused = true; });
    guestbookStage.addEventListener('mouseleave', () => { guestbookPaused = false; });

    renderGuestbookCard(guestbookNextEntry());

    setInterval(() => {
        if (guestbookPaused || document.hidden || guestbookEntries.length < 2) return;
        showNextGuestbookCard();
    }, 8000);
}

function initGuestbookForm() {
    const form = document.getElementById('guestbook-form');
    if (!form) return;

    // Formular ein-/ausklappen
    let formOpenedAt = 0; // Zeitstempel fürs Bot-Timing (Menschen brauchen > 3 s zum Schreiben)
    const toggleBtn = document.getElementById('guestbook-toggle-btn');
    const wrapper = document.getElementById('guestbook-form-wrapper');
    if (toggleBtn && wrapper) {
        toggleBtn.addEventListener('click', () => {
            const isOpen = wrapper.style.display !== 'none';
            wrapper.style.display = isOpen ? 'none' : 'block';
            toggleBtn.textContent = isOpen ? '✍️ Nachricht schreiben' : 'Formular schliessen ✕';
            if (!isOpen) {
                formOpenedAt = Date.now();
                wrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                const msgField = form.querySelector('[name="gb-message"]');
                if (msgField) msgField.focus();
            }
        });
    }

    form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const status = document.getElementById('guestbook-form-status');

        // Bot-Schutz 1 (Honeypot): Bots füllen das unsichtbare Feld aus -> still verwerfen
        const honeypot = form.querySelector('[name="website"]');
        if (honeypot && honeypot.value.trim() !== '') { form.reset(); return; }
        // Bot-Schutz 2 (Timing): Absenden < 3 s nach dem Aufklappen schafft kein Mensch
        if (formOpenedAt && Date.now() - formOpenedAt < 3000) { form.reset(); return; }

        const name = form.querySelector('[name="gb-name"]').value.trim();
        const origin = form.querySelector('[name="gb-origin"]').value.trim();
        const message = form.querySelector('[name="gb-message"]').value.trim();
        if (!message) return;

        const info = window.globalInfoData || {};
        const cfg = info.guestbook || info.Guestbook || {};
        const formUrl = String(cfg.formurl || cfg.formUrl || '').trim();

        const btn = form.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;

        // 1. Sofort lokal anzeigen (optimistisches Feedback / Testmodus)
        const todayStr = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const newEntry = { date: todayStr, name: name || 'Anonym', origin: origin, message: message };
        guestbookEntries.push(newEntry);
        if (!guestbookStarted) {
            startGuestbookCarousel();
            showNextGuestbookCard(newEntry);
        } else {
            showNextGuestbookCard(newEntry);
        }

        // 2. Falls konfiguriert: An Google (Apps Script / Formular) senden -> "sicherer Tresor"
        if (formUrl) {
            const fd = new FormData();
            fd.append(String(cfg.fieldname || cfg.fieldName || 'name').trim(), name || 'Anonym');
            if (origin) fd.append(String(cfg.fieldorigin || cfg.fieldOrigin || 'origin').trim(), origin);
            fd.append(String(cfg.fieldmessage || cfg.fieldMessage || 'message').trim(), message);
            // Honeypot mitsenden (bei Menschen leer) -> Apps Script kann direkt POSTende Bots aussortieren
            fd.append('website', honeypot ? honeypot.value : '');
            try {
                // no-cors: Google Forms / Apps Script liefern keine CORS-Header, Versand klappt trotzdem
                await fetch(formUrl, { method: 'POST', mode: 'no-cors', body: fd });
                if (status) status.textContent = '💛 Vielen Dank! Deine Nachricht wurde übermittelt.';
            } catch (err) {
                if (status) status.textContent = 'Senden fehlgeschlagen – bitte versuche es später noch einmal.';
            }
        } else if (status) {
            status.textContent = 'ℹ️ Testmodus: Noch keine Sende-URL (guestbook.formUrl in info.csv) konfiguriert – deine Nachricht ist nur in dieser Sitzung sichtbar.';
        }

        form.reset();
        if (btn) btn.disabled = false;
    });
}

// 5. Scroll-Animationen
function initScrollAnimations() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    const elementsToAnimate = document.querySelectorAll('.fade-in-up, .glass-card, .section-title, .event-item, .hero-content, .member-card-wrapper, .gallery-item, .team-card, .flip-card');
    elementsToAnimate.forEach(el => {
        el.classList.add('fade-in-up');
        observer.observe(el);
    });
}

// 6. Modal Logik
function openNewsModal(id) {
    const article = globalNewsData.find(n => n.id === id);
    if (!article) return;

    const modalBody = document.getElementById('modal-body');
    const dateString = window.parseDate(article.date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const authorHTML = article.author ? ` 👤 ${article.author}` : '';

    const galleryHTML = window.renderGalleryHTML ? window.renderGalleryHTML(article.gallery, '') : '';

    let tagsHTML = '';
    if (article.category) {
        const tags = article.category.split(',').map(s => s.trim());
        tagsHTML = `<div style="margin-top: 1rem; margin-bottom: 1.5rem;">${tags.map(tag => `<span class="tag-badge" role="button" tabindex="0">🏷️ ${tag}</span>`).join('')}</div>`;
    }

    const headerImgHTML = window.renderModalHeaderImage ? window.renderModalHeaderImage(article) : '';

    modalBody.innerHTML = `
        ${headerImgHTML}
        <div class="modal-head">
            <div class="modal-head-text">
                <span class="news-date">${dateString}${authorHTML}</span>
                <h2 style="margin-bottom: 0.5rem; font-size: 2rem;">${article.title}</h2>
            </div>
            <button class="btn btn-secondary" style="padding: 0.4rem 0.8rem; display: flex; align-items: center; gap: 0.4rem; border-color: var(--accent-color); color: var(--accent-color);" onclick="window.shareContent('${article.title.replace(/'/g, "\\'")}', 'Lies diese News auf unserer Website!', window.buildShareUrl('news', ${article.id}))">
                <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"></path></svg>
                Teilen
            </button>
        </div>
        ${tagsHTML}
        <div class="news-text" style="font-size: 1.1rem;">${window.formatTextContent(article.content)}</div>
        ${galleryHTML}
    `;

    document.getElementById('news-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden'; // Scrollen des Hintergrunds verhindern
}

function closeNewsModal() {
    document.getElementById('news-modal').classList.add('hidden');
    document.body.style.overflow = '';
    clearModalUrlParams();
}

window.openEventModal = function (id) {
    // Typtolerant: Aus dem Fenster selbst kommt die ID als Zeichenkette.
    const event = globalEventsData.find(e => String(e.id) === String(id));
    if (!event) return;

    // Fuer Funktionen ausserhalb dieser Datei hinterlegen (siehe events-archive.js).
    window.offenerTermin = event;

    const modalBody = document.getElementById('event-modal-body');

    // Auch das Detailfenster zeigt an, dass der Termin vorbei ist. Ohne das
    // waere der Hinweis genau dort verschwunden, wo man am genauesten hinsieht:
    // Die Kachel verblasst, das geoeffnete Fenster sah aus wie ein aktueller.
    const modalBox = document.getElementById('event-modal');
    if (modalBox) {
        modalBox.classList.toggle('modal-vergangen',
            window.istVergangenerTermin ? window.istVergangenerTermin(event) : false);
    }

    const locationDisplay = event.locationUrl
        ? `<a href="${event.locationUrl}" target="_blank" style="color: inherit; text-decoration: underline;">${event.location}</a>`
        : event.location;

    let tagsHTML = '';
    if (event.category) {
        const tags = event.category.split(',').map(s => s.trim());
        tagsHTML = `<div style="margin-bottom: 1.5rem;">${tags.map(tag => `<span class="tag-badge" role="button" tabindex="0">🏷️ ${tag}</span>`).join('')}</div>`;
    }

    const galleryHTML = window.renderGalleryHTML ? window.renderGalleryHTML(event.gallery, '') : '';

    const parsedColor = window.parseEventColor ? window.parseEventColor(event.color || event.akzentfarbe || event.accentColor) : null;
    const accentCol = parsedColor || 'var(--accent-color)';
    const modalContentEl = modalBody.closest('.modal-content');
    if (modalContentEl) {
        modalContentEl.style.borderTop = parsedColor ? `4px solid ${parsedColor}` : '';
    }

    const metaStr = window.formatEventMetaHeader ? window.formatEventMetaHeader(event) : event.date;
    const authorHTML = event.author ? ` | 👤 ${event.author}` : '';
    const metaLine = metaStr + authorHTML;

    const headerImgHTML = window.renderModalHeaderImage ? window.renderModalHeaderImage(event) : '';

    modalBody.innerHTML = `
        ${headerImgHTML}
        <div class="modal-head">
            <div class="modal-head-text">
                <div style="font-size: 0.9rem; color: ${accentCol}; margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px; font-weight: 700;">
                    ${metaLine}
                </div>
                <h2 style="margin-bottom: 0.5rem; font-size: 2rem;">${event.title}</h2>
            </div>
            <button class="btn btn-secondary" style="padding: 0.4rem 0.8rem; display: flex; align-items: center; gap: 0.4rem; border-color: var(--accent-color); color: var(--accent-color);" onclick="window.shareContent('${event.title.replace(/'/g, "\\'")}', 'Sieh dir diesen Termin auf unserer Website an!', window.buildShareUrl('event', ${event.id}))">
                <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"></path></svg>
                Teilen
            </button>
        </div>
        ${tagsHTML}
        <div style="font-size: 1rem; color: var(--text-secondary); margin-bottom: 1.5rem;">
            📍 ${locationDisplay}
        </div>
        ${event.content ? `<div class="news-text" style="font-size: 1.1rem; line-height: 1.6;">${window.formatTextContent(event.content)}</div>` : ''}
        ${galleryHTML}
        
        <div class="modal-aktionen">
            <button class="btn btn-secondary" onclick="downloadSingleEvent('${String(event.id).replace(/'/g, "\\'")}')">
                <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                Termin speichern
            </button>
            <button id="termin-bild-btn" class="btn btn-secondary" onclick="window.teileTerminAlsBild('${String(event.id).replace(/'/g, "\\'")}')">
                <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                Als Bild
            </button>
        </div>
    `;

    document.getElementById('event-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
};

window.closeEventModal = function () {
    document.getElementById('event-modal').classList.add('hidden');
    document.body.style.overflow = '';
    window.offenerTermin = null;
    clearModalUrlParams();
};

window.openTournamentModal = function (id, nachgeladen) {
    const tournament = globalTournamentsData.find(t => t.id === id);
    if (!tournament) {
        // Auf einer ?page=-Seite (z. B. Open Rheinfelden) sind die Turniere nicht geladen -
        // dann einmal nachladen und erneut versuchen (Klick im Menue "Turniere" oder ?tournament= im Link).
        if (!nachgeladen) {
            fetchDataCSV('./data/tournaments.csv').then(daten => {
                if (Array.isArray(daten) && daten.length) {
                    if (!globalTournamentsData.length) globalTournamentsData = daten;
                    window.openTournamentModal(id, true);
                }
            }).catch(e => console.error('Turniere konnten nicht geladen werden:', e));
        }
        return;
    }

    const modalBody = document.getElementById('tournament-modal-body');

    let contentHTML = tournament.content && tournament.content.trim() !== '' ? window.formatTextContent(tournament.content) : '';

    let linkButtonHTML = '';
    if (tournament.link && tournament.link.trim() !== '') {
        const linkText = tournament.linkText || 'Zur offiziellen Tabelle / Webseite';
        linkButtonHTML = `
        <div style="margin-top: auto;">
            <a href="${tournament.link}" target="_blank" class="btn btn-secondary" style="display: block; text-align: center; width: 100%; border-color: var(--accent-color); color: var(--accent-color);">
                ${linkText}
            </a>
        </div>
        `;
    }

    const headerImgHTML = window.renderModalHeaderImage ? window.renderModalHeaderImage(tournament) : '';

    modalBody.innerHTML = `
        ${headerImgHTML}
        <div style="font-size: 0.9rem; color: var(--accent-color); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px;">
            Turnier
        </div>
        <h2 style="margin-bottom: 0.5rem; font-size: 2rem;">${tournament.name}</h2>
        <div style="font-size: 1.1rem; color: var(--text-secondary); margin-bottom: 1.5rem; font-weight: 600;">
            ${window.formatTextContent(tournament.description)}
        </div>
        <div class="news-text" style="font-size: 1.1rem; line-height: 1.6; margin-bottom: 2rem;">
            ${contentHTML}
        </div>
        
        ${linkButtonHTML}
    `;

    document.getElementById('tournament-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
};

window.closeTournamentModal = function () {
    document.getElementById('tournament-modal').classList.add('hidden');
    document.body.style.overflow = '';
    clearModalUrlParams();
};

// 7. Global Window Click Handler für alle Modals
window.onclick = function (event) {
    if (event.target.classList.contains('modal') || event.target.classList.contains('close-modal')) {
        document.querySelectorAll('.modal').forEach(m => {
            // Nur die hidden-Klasse togglen – KEIN Inline-display setzen,
            // sonst lassen sich Modals danach nicht mehr öffnen.
            if (m.id === 'team-modal') {
                m.style.display = 'none'; // team-modal nutzt Inline-Display statt hidden-Klasse
            } else if (!m.classList.contains('hidden')) {
                m.classList.add('hidden');
            }
        });
        document.body.style.overflow = '';
        clearModalUrlParams();
    }
}

// 8. Google Maps Modal Logik
window.openMapsModal = function (encodedQuery, locationName) {
    const modal = document.getElementById('maps-modal');
    if (!modal) return;

    const subtitleEl = document.getElementById('maps-modal-subtitle');
    const bodyEl = document.getElementById('maps-modal-body');
    const extLink = document.getElementById('maps-external-link');

    const queryStr = decodeURIComponent(encodedQuery || '');

    if (subtitleEl) {
        subtitleEl.textContent = locationName || queryStr;
    }

    if (bodyEl) {
        bodyEl.innerHTML = `
            <iframe 
                src="https://maps.google.com/maps?q=${encodedQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed" 
                class="maps-modal-iframe" 
                allowfullscreen 
                loading="lazy" 
                referrerpolicy="no-referrer-when-downgrade">
            </iframe>
        `;
    }

    if (extLink) {
        extLink.href = `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;
    }

    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
};

window.closeMapsModal = function () {
    const modal = document.getElementById('maps-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.style.display = 'none';
    document.body.style.overflow = '';
    const bodyEl = document.getElementById('maps-modal-body');
    if (bodyEl) bodyEl.innerHTML = '';
};

document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
        window.closeMapsModal();
    }
});
