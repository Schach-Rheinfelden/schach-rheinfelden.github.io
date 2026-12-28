
(function() {
// parseDate is now defined globally in shared.js (with flexible date support)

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
                if (i + 1 < text.length && text[i+1] === '"') { current += '"'; i++; }
                else { inQuotes = false; }
            } else { current += char; }
        } else {
            if (char === '"') { inQuotes = true; }
            else if (char === ';') { row.push(current); current = ''; }
            else if (char === '\n') {
                row.push(current);
                if (row.length > 0 && !(row.length === 1 && row[0].trim() === '')) result.push(row);
                row = []; current = '';
            } else if (char === '\r') {}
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
                val = window.parseGalleryString ? window.parseGalleryString(val) : val.split(',').map(s => s.trim()).filter(s => s);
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

let globalEventsData = [];
let currentCategory = 'Alle';
let currentView = 'grid'; // 'grid' or 'timeline'
let searchTerm = '';
let dateFrom = '';
let dateTo = '';
let currentUpcomingLimit = 12;
let savedUpcomingLimit = 12;
let currentPastLimit = 12;
let savedPastLimit = 12;
let pastEventsExpanded = false;
const EVENTS_PAGE_STEP = 12;

window.loadMoreUpcomingEvents = function() {
    currentUpcomingLimit += EVENTS_PAGE_STEP;
    // Nur ausserhalb einer Suche merken. Sonst wuerde tiefes Blaettern in den
    // Treffern den Stand fuer den Gesamtbestand ueberschreiben - man kaeme
    // nach dem Leeren der Suche an einer Stelle heraus, an der man nie war.
    if (!searchTerm) savedUpcomingLimit = currentUpcomingLimit;
    renderEvents();
};

window.toggleView = function(view) {
    if (view === currentView) return;
    currentView = view;
    
    const gridBtn = document.getElementById('view-grid-btn');
    const timeBtn = document.getElementById('view-timeline-btn');
    
    if (view === 'grid') {
        if(gridBtn) {
            gridBtn.classList.remove('btn-secondary');
            gridBtn.classList.add('btn-primary');
        }
        if(timeBtn) {
            timeBtn.classList.remove('btn-primary');
            timeBtn.classList.add('btn-secondary');
        }
    } else {
        if(timeBtn) {
            timeBtn.classList.remove('btn-secondary');
            timeBtn.classList.add('btn-primary');
        }
        if(gridBtn) {
            gridBtn.classList.remove('btn-primary');
            gridBtn.classList.add('btn-secondary');
        }
    }
    
    renderEvents();
};

window.loadMorePastEvents = function() {
    currentPastLimit += EVENTS_PAGE_STEP;
    if (!searchTerm) savedPastLimit = currentPastLimit;
    renderEvents();
};

/* window.shareContent und window.buildShareUrl stehen jetzt in js/shared.js -
   einmal fuer alle Seiten. */

// Global click listener to close timeline labels when clicking outside
document.addEventListener('click', function(e) {
    if (!e.target.closest('.timeline-event-range')) {
        document.querySelectorAll('.timeline-event-range.show-label').forEach(node => {
            node.classList.remove('show-label');
        });
    }
});

// Die Balken sind divs mit onclick und waeren ohne das hier per Tastatur nicht
// erreichbar. Zusammen mit tabindex/role/aria-label aus renderTimeline() sind
// sie damit anfokussierbar und mit Enter oder Leertaste ausloesbar.
document.addEventListener('keydown', function(e) {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
    const node = e.target && e.target.closest ? e.target.closest('.timeline-event-range') : null;
    if (!node) return;
    e.preventDefault(); // verhindert das Scrollen bei der Leertaste
    node.click();
});

// Escape schliesst ein offenes Label, ohne dass man daneben klicken muss.
document.addEventListener('keydown', function(e) {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.timeline-event-range.show-label').forEach(node => {
        node.classList.remove('show-label');
    });
});

window.toggleNodeLabel = function(nodeElementId, eventId, event) {
    event.stopPropagation();
    const node = document.getElementById(nodeElementId);
    if (!node) return;
    
    // Auf dem PC (Maus) öffnet ein Klick direkt das Modal, da das Label schon beim Hover erscheint.
    if (window.matchMedia('(hover: hover)').matches) {
        openEventModal(eventId);
        return;
    }
    
    // Auf Mobilgeräten (Touch): Erstes Klicken zeigt Label, zweites Klicken öffnet Modal
    if (node.classList.contains('show-label')) {
        openEventModal(eventId);
    } else {
        document.querySelectorAll('.timeline-event-range.show-label').forEach(n => {
            n.classList.remove('show-label');
        });
        node.classList.add('show-label');
    }
};

document.addEventListener('DOMContentLoaded', async () => {
    // Theme initialisieren
    const savedTheme = localStorage.getItem('theme');
    const themeToggle = document.getElementById('theme-toggle');

    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        if(themeToggle) themeToggle.checked = true;
    }
    
    if (themeToggle) {
        themeToggle.addEventListener('change', (e) => {
            if(e.target.checked) {
                document.body.classList.add('light-theme');
                localStorage.setItem('theme', 'light');
            } else {
                document.body.classList.remove('light-theme');
                localStorage.setItem('theme', 'dark');
            }
        });
    }

    document.getElementById('current-year').textContent = new Date().getFullYear();

    // Search Input Listener
    const searchInput = document.getElementById('events-search');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const neuerBegriff = e.target.value.toLowerCase().trim();
            if (neuerBegriff === searchTerm) return;
            searchTerm = neuerBegriff;
            // Eine neue Suche beginnt oben - sonst staende man mitten in einer
            // frisch gefilterten Liste, weil der Nachladestand von vorher noch
            // gilt. Beim Leeren kehrt dieser Stand zurueck.
            if (searchTerm) {
                currentUpcomingLimit = EVENTS_PAGE_STEP;
                currentPastLimit = EVENTS_PAGE_STEP;
            } else {
                currentUpcomingLimit = savedUpcomingLimit;
                currentPastLimit = savedPastLimit;
            }
            renderEvents();
        });
    }

    const dateFromInput = document.getElementById('events-date-from');
    const dateToInput = document.getElementById('events-date-to');
    const dateResetBtn = document.getElementById('events-date-reset');

    if (dateFromInput) {
        dateFromInput.addEventListener('change', (e) => {
            dateFrom = e.target.value;
            renderEvents();
        });
    }

    if (dateToInput) {
        dateToInput.addEventListener('change', (e) => {
            dateTo = e.target.value;
            renderEvents();
        });
    }

    if (dateResetBtn) {
        dateResetBtn.addEventListener('click', () => {
            dateFromInput.value = '';
            dateToInput.value = '';
            dateFrom = '';
            dateTo = '';
            renderEvents();
        });
    }

    const archiveContainer = document.getElementById('events-archive-container');
    if (!archiveContainer) return;

    try {
        globalEventsData = await fetchDataCSV('./data/events.csv');
        
        // ?kategorie=Jugend waehlt den Filter vor (z. B. von der Jugendseite)
        const wunsch = (new URLSearchParams(window.location.search).get('kategorie') || '').trim().toLowerCase();
        const treffer = wunsch && globalEventsData.flatMap(e => String(e.category || '').split(',').map(t => t.trim())).find(t => t.toLowerCase() === wunsch);
        if (treffer) currentCategory = treffer;

        initEventsFilter();
        renderEvents();

        const urlParams = new URLSearchParams(window.location.search);
        const eventParam = urlParams.get('eventId');
        // Ohne parseInt: openEventModal vergleicht inzwischen typtolerant, und
        // parseInt haette bei einer nicht numerischen ID NaN geliefert.
        if (eventParam) setTimeout(() => window.openEventModal(eventParam), 500);

    } catch (error) {
        console.error('Fehler beim Laden der Termine:', error);
        if (archiveContainer) archiveContainer.innerHTML = '<p>Fehler beim Laden des Archivs.</p>';
    }
});

function initEventsFilter() {
    const filterContainer = document.getElementById('events-filter');
    if (!filterContainer) return;

    // Nach Aktualitaet statt alphabetisch: Die Kategorien der juengsten Termine
    // stehen vorn, danach sucht man am ehesten.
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
        `<button class="filter-btn ${cat === currentCategory ? 'active' : ''}" onclick="filterEvents('${cat}')">${cat}</button>`
    );

    if (window.renderFilterTags) window.renderFilterTags(filterContainer, knoepfe);
    else filterContainer.innerHTML = knoepfe.join('');
}

window.filterEvents = function(category) {
    currentCategory = category;
    initEventsFilter();
    renderEvents();
};

function formatICSDatePart(dateStr) {
    if (!dateStr) return "20260101";
    if (dateStr.includes('.')) {
        const parts = dateStr.split('.');
        const day = parts[0].padStart(2, '0');
        const month = parts[1].padStart(2, '0');
        const year = parts[2];
        return `${year}${month}${day}`;
    } else if (dateStr.includes('-')) {
        const parts = dateStr.split('-');
        return `${parts[0]}${parts[1].padStart(2, '0')}${parts[2].padStart(2, '0')}`;
    }
    return dateStr.replace(/[^0-9]/g, '');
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

window.openEventModal = function(id) {
    // Typtoleranter Vergleich: fetchDataCSV wandelt rein numerische IDs in
    // Zahlen um, alle anderen bleiben Strings. Aufrufer liefern mal das eine,
    // mal das andere (Zeitleiste als String, Kacheln als Zahl, Deep-Link aus
    // der URL immer als String). Ein striktes === wuerde je nach Herkunft
    // fehlschlagen, obwohl dieselbe ID gemeint ist.
    const event = globalEventsData.find(e => String(e.id) === String(id));
    if (!event) return;

    // Fuer Funktionen ausserhalb dieser Datei hinterlegen - der gesamte Code
    // hier liegt in einer Funktionshuelle, globalEventsData ist von aussen
    // also nicht erreichbar.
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
    const metaStr = window.formatEventMetaHeader ? window.formatEventMetaHeader(event) : event.date;
    const authorHTML = event.author ? ` | 👤 ${event.author}` : '';
    const metaLine = metaStr + authorHTML;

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
            <button class="btn btn-secondary" onclick="downloadSingleEvent('${escapeJsAttr_(String(event.id))}')">
                <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                Termin speichern
            </button>
            <button id="termin-bild-btn" class="btn btn-secondary" onclick="window.teileTerminAlsBild('${escapeJsAttr_(String(event.id))}')">
                <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                Als Bild
            </button>
        </div>
    `;

    document.getElementById('event-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
};

window.closeEventModal = function() {
    document.getElementById('event-modal').classList.add('hidden');
    document.body.style.overflow = '';
    window.offenerTermin = null;
};

window.onclick = function(event) {
    if (event.target.classList.contains('modal') || event.target.classList.contains('close-modal')) {
        document.querySelectorAll('.modal').forEach(m => {
            if(m.classList.contains('hidden') === false) {
                m.classList.add('hidden');
            }
        });
        document.body.style.overflow = '';
    }
}

window.downloadAllEvents = function() {
    let eventsToExport = currentCategory === 'Alle' 
        ? globalEventsData 
        : globalEventsData.filter(item => {
            if (!item.category) return false;
            const tags = item.category.split(',').map(s => s.trim());
            return tags.includes(currentCategory);
        });
        
    if (searchTerm) {
        eventsToExport = eventsToExport.filter(item => {
            const searchString = `${item.title} ${item.location} ${item.date}`.toLowerCase();
            return searchString.includes(searchTerm);
        });
    }

    // Exclude past events by default unless user explicitly set a custom date filter
    if (!dateFrom && !dateTo) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        eventsToExport = eventsToExport.filter(item => {
            const itemDate = window.parseDateSortable(item.date);
            itemDate.setHours(0, 0, 0, 0);
            return itemDate >= today;
        });
    }

    if (eventsToExport.length === 0) return;
    
    const safeCat = currentCategory === 'Alle' ? 'alle' : currentCategory.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const filename = `schach_rheinfelden_termine_${safeCat}.ics`;
    generateICS(eventsToExport, filename);
};

function downloadSingleEvent(eventId) {
    // Typtolerant wie openEventModal: Die IDs kommen je nach Aufrufer als Zahl
    // (Kachel) oder als Zeichenkette (Zeitachse, Detailfenster).
    const event = globalEventsData.find(e => String(e.id) === String(eventId));
    if (!event) return;
    generateICS([event], event.title.replace(/\s+/g, '_') + '.ics');
}

window.downloadSingleEvent = downloadSingleEvent;

function renderEvents() {
    const container = document.getElementById('events-archive-container');
    
    let filteredEvents = currentCategory === 'Alle' 
        ? [...globalEventsData] 
        : globalEventsData.filter(item => {
            if (!item.category) return false;
            const tags = item.category.split(',').map(s => s.trim());
            return tags.includes(currentCategory);
        });

      if (searchTerm) {
          filteredEvents = filteredEvents.filter(item => {
              const searchString = `${item.title} ${item.location} ${item.date} ${item.author || ''}`.toLowerCase();
              return searchString.includes(searchTerm);
          });
      }

    if (dateFrom || dateTo) {
        // ══ ES ZAEHLT DIE UEBERSCHNEIDUNG, NICHT DER BEGINN ══
        // Ein Termin gehoert in den gewaehlten Zeitraum, sobald er ihn
        // BERUEHRT - nicht erst, wenn er darin anfaengt.
        //
        // Vorher wurde allein das Startdatum geprueft. Eine Sommerpause vom
        // 01.04. bis 30.09. verschwand damit, sobald man "Von" auf den 01.09.
        // setzte: Ihr Beginn lag vor dem Filter, obwohl sie an diesem Tag noch
        // lief. Wer wissen will, was im September ansteht, bekam ausgerechnet
        // den Termin nicht zu sehen, der den ganzen Monat belegt.
        //
        // Die Regel lautet jetzt: Ende >= Von UND Beginn <= Bis. Eintaegige
        // Termine verhalten sich dabei unveraendert, denn bei ihnen ist das
        // Ende gleich dem Beginn.
        filteredEvents = filteredEvents.filter(item => {
            const start = window.parseDateSortable(item.date);
            start.setHours(0, 0, 0, 0);

            const endeRoh = window.getEventEndDate ? window.getEventEndDate(item) : null;
            const ende = endeRoh ? new Date(endeRoh) : new Date(start);
            ende.setHours(0, 0, 0, 0);

            if (dateFrom) {
                const von = new Date(dateFrom);
                von.setHours(0, 0, 0, 0);
                if (ende < von) return false;
            }
            if (dateTo) {
                const bis = new Date(dateTo);
                bis.setHours(0, 0, 0, 0);
                if (start > bis) return false;
            }
            return true;
        });
    }

    const downloadBtn = document.getElementById('download-all-events-btn');
    if (downloadBtn) {
        const svgIcon = `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>`;
        if (currentCategory === 'Alle') {
            downloadBtn.innerHTML = `${svgIcon}<span>Alle Termine speichern</span>`;
        } else {
            downloadBtn.innerHTML = `${svgIcon}<span>Termine '${currentCategory}' speichern</span>`;
        }
    }

    const gridContainer = document.getElementById('events-archive-container');
    const timelineContainer = document.getElementById('events-timeline-container');
    
    const legendContainer = document.getElementById('events-timeline-legend');

    if (filteredEvents.length === 0) {
        if (gridContainer) gridContainer.innerHTML = '<p class="loading">Keine Termine gefunden.</p>';
        if (timelineContainer) timelineContainer.innerHTML = '';
        if (legendContainer) legendContainer.classList.add('hidden');
        versteckeAchsenLeiste_();
        return;
    }

    if (currentView === 'timeline') {
        if (gridContainer) gridContainer.classList.add('hidden');
        if (timelineContainer) timelineContainer.classList.remove('hidden');
        renderTimeline(filteredEvents);
        return;
    } else {
        if (gridContainer) gridContainer.classList.remove('hidden');
        if (timelineContainer) timelineContainer.classList.add('hidden');
        // Legende und Achsenhinweis gehoeren zur Zeitachse - in der
        // Kachelansicht haben sie nichts zu erklaeren.
        if (legendContainer) legendContainer.classList.add('hidden');
        versteckeAchsenLeiste_();
    }

    const today = new Date();
    today.setHours(0,0,0,0);

    // Split into upcoming and past
    const upcoming = filteredEvents.filter(e => {
        const parsed = window.parseFlexDate(e.date);
        if (parsed.type === 'tbd') return true; // TBD counts as upcoming
        const endD = window.getEventEndDate ? window.getEventEndDate(e) : parsed.date;
        return endD >= today;
    });
    const past = filteredEvents.filter(e => {
        const parsed = window.parseFlexDate(e.date);
        if (parsed.type === 'tbd') return false;
        const endD = window.getEventEndDate ? window.getEventEndDate(e) : parsed.date;
        return endD < today;
    });

    // Upcoming: ascending (nearest first), TBD at end
    upcoming.sort((a, b) => window.parseDateSortable(a.date) - window.parseDateSortable(b.date));
    // Past: descending (most recent first)
    past.sort((a, b) => window.parseDateSortable(b.date) - window.parseDateSortable(a.date));

    function renderEventCard(event, isPast) {
        const pastClass = isPast ? 'event-past' : '';

        const timeDisplay = window.formatEventTimeDisplay ? window.formatEventTimeDisplay(event) : (event.time ? `🕒 ${event.time} Uhr` : '');
        const authorHTML = event.author ? `<span style="margin-left: 1rem;">👤 ${event.author}</span>` : '';

        let imageHTML = '';
        if (event.image) {
            imageHTML = `<div class="event-img-thumbnail" style="background-image: url('${event.image}'); width: 100%; height: 140px; background-size: cover; background-position: center; border-radius: 8px 8px 0 0; margin: -1.5rem -1.5rem 1rem -1.5rem; width: calc(100% + 3rem);"></div>`;
        }

        const colorStyles = window.getEventCardColorStyles ? window.getEventCardColorStyles(event.color || event.akzentfarbe || event.accentColor) : { cardStyle: '', dateBoxStyle: '' };

        const dateBoxContent = window.formatEventDateBox ? window.formatEventDateBox(event) : '';

        const timeRowHTML = (timeDisplay || authorHTML) ? `<div>${timeDisplay}${authorHTML}</div>` : '';

        return `
        <div class="event-card ${pastClass}" style="cursor: pointer; display: flex; flex-direction: column; align-items: stretch; ${colorStyles.cardStyle}" onclick="openEventModal(${event.id})">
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
                        <div style="margin-top: 0.25rem;">📍 ${event.location}</div>
                    </div>
                    <div style="margin-top: 0.6rem; display: flex; flex-wrap: wrap; gap: 0.35rem;">
                        ${event.category ? event.category.split(',').map(tag => `<span class="tag-badge" role="button" tabindex="0">🏷️ ${tag.trim()}</span>`).join('') : ''}
                    </div>
                </div>
            </div>
        </div>
        `;
    }

    /* Kacheln nach Monaten gruppieren. Jeder Monat ist ein eigenes Raster: So kann beim
       Zusammenschieben (ordneKacheln_) nichts ueber die Monatsgrenze rutschen. */
    const monatVon = (event, isPast) => {
        const p = window.parseDateRange ? window.parseDateRange(event.date).start : window.parseFlexDate(event.date).date;
        if (!p || isNaN(p) || window.parseFlexDate(event.date).type === 'tbd') return 'Termin noch offen';
        if (window.parseFlexDate(event.date).type === 'year') return String(p.getFullYear());
        // Mehrtaegiges, das schon frueher begonnen hat, gehoert nicht unter einen vergangenen Monat.
        if (!isPast && p < new Date(today.getFullYear(), today.getMonth(), 1)) return 'Läuft bereits';
        return p.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
    };
    const nachMonaten = (liste, isPast) => {
        const gruppen = [];
        liste.forEach(e => {
            const name = monatVon(e, isPast), letzte = gruppen[gruppen.length - 1];
            if (letzte && letzte.name === name) letzte.html += renderEventCard(e, isPast);
            else gruppen.push({ name, html: renderEventCard(e, isPast) });
        });
        return gruppen.map(g => `<section class="termin-monat${isPast ? ' vorbei' : ''}"><h2>${g.name}</h2><div class="termin-kacheln">${g.html}</div></section>`).join('');
    };

    // Ein angefangener Monat erscheint immer ganz - sonst fehlten unter "Februar" Termine.
    const ganzeMonate = (liste, grenze, isPast) => {
        let n = Math.min(grenze, liste.length);
        while (n > 0 && n < liste.length && monatVon(liste[n], isPast) === monatVon(liste[n - 1], isPast)) n++;
        return liste.slice(0, n);
    };

    const isSearching = Boolean(searchTerm);
    let html = '';

    // Auch Suchtreffer werden seitenweise angezeigt. Gesucht wird weiterhin im
    // GESAMTEN Bestand - nur die Ausgabe ist begrenzt. Sonst wuerde ein
    // haeufiges Wort bei wachsendem Archiv hunderte Kacheln auf einmal bauen.
    const visibleUpcoming = ganzeMonate(upcoming, currentUpcomingLimit, false);

    if (visibleUpcoming.length > 0) {
        html += nachMonaten(visibleUpcoming, false);
        html += nachladeBlock_(
            visibleUpcoming.length, upcoming.length, 'loadMoreUpcomingEvents',
            'Weitere Termine', isSearching ? 'Treffern' : 'Terminen'
        );
    }

    if (past.length > 0) {
        const showPast = isSearching || pastEventsExpanded;
        const iconRot = showPast ? 'rotate(180deg)' : 'rotate(0deg)';
        const btnText = showPast ? 'Vergangene Termine ausblenden' : `Vergangene Termine anzeigen (${past.length})`;

        html += `
        <div style="grid-column: 1 / -1; display: flex; align-items: center; justify-content: center; margin: 3rem 0 1.5rem 0; position: relative;">
            <div style="position: absolute; left: 0; right: 0; height: 1px; background: linear-gradient(90deg, transparent, var(--glass-border), transparent); z-index: 1;"></div>
            <button class="past-toggle-btn" onclick="togglePastEvents()" id="past-toggle-btn" style="position: relative; z-index: 2; background: var(--bg-color); border: 1px solid var(--glass-border); color: var(--text-secondary); padding: 0.65rem 1.5rem; border-radius: 50px; font-size: 0.9rem; font-weight: 500; display: inline-flex; align-items: center; gap: 0.6rem; cursor: pointer; transition: all 0.3s ease; box-shadow: 0 4px 15px rgba(0,0,0,0.25);">
                <span>${btnText}</span>
                <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" style="transition: transform 0.3s ease; transform: ${iconRot};"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"></path></svg>
            </button>
        </div>`;

        if (showPast) {
            const visiblePast = ganzeMonate(past, currentPastLimit, true);
            html += nachMonaten(visiblePast, true);
            html += nachladeBlock_(
                visiblePast.length, past.length, 'loadMorePastEvents',
                'Weitere vergangene Termine',
                isSearching ? 'Treffern' : 'vergangenen Terminen'
            );
        }
    }

    if (upcoming.length === 0 && past.length === 0) {
        html = '<p class="loading" style="grid-column: 1 / -1;">Keine Termine gefunden.</p>';
    } else if (upcoming.length === 0) {
        html = '<p class="loading" style="grid-column: 1 / -1; margin-bottom: 1rem;">Aktuell keine kommenden Termine geplant.</p>' + html;
    }

    container.innerHTML = html;
    ordneKacheln_();
}

/**
 * Kacheln ohne Luecken zusammenschieben (Masonry), je Monat fuer sich.
 *
 * Jede Kachel kommt der Reihe nach in die Spalte, die gerade am weitesten oben
 * endet. Dadurch beginnt ein spaeterer Termin nie hoeher als ein frueherer -
 * wer von oben nach unten liest, bekommt die Termine in der richtigen Folge.
 * Im Dokument bleiben sie ohnehin nach Datum sortiert (Tastatur, Vorlesen).
 *
 * Technik: Raster mit 1px-Zeilen, jede Kachel belegt so viele Zeilen, wie sie
 * hoch ist. Bei einer Spalte (Handy) ist nichts zu tun.
 */
function ordneKacheln_() {
    document.querySelectorAll('#events-archive-container .termin-kacheln').forEach(raster => {
        const karten = Array.from(raster.children);
        raster.classList.remove('dicht');
        karten.forEach(k => { k.style.gridColumn = ''; k.style.gridRow = ''; });
        const stil = getComputedStyle(raster), spalten = stil.gridTemplateColumns.split(' ').filter(Boolean).length;
        if (spalten < 2 || karten.length < 2 || !raster.offsetWidth) return;
        const luecke = Math.round(parseFloat(stil.columnGap)) || 24;
        raster.classList.add('dicht');
        const hoehen = karten.map(k => Math.ceil(k.getBoundingClientRect().height)), ende = Array(spalten).fill(0);
        karten.forEach((k, i) => {
            const s = ende.indexOf(Math.min(...ende));
            k.style.gridColumn = String(s + 1);
            k.style.gridRow = (ende[s] + 1) + ' / span ' + hoehen[i];
            ende[s] += hoehen[i] + luecke;
        });
    });
}
// Neue Fensterbreite oder nachgeladene Schrift: andere Hoehen, also neu ordnen.
let ordnenWartet_ = null;
window.addEventListener('resize', () => { clearTimeout(ordnenWartet_); ordnenWartet_ = setTimeout(ordneKacheln_, 120); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ordneKacheln_());

/**
 * Nachladeknopf samt Zaehlzeile fuer die Kachelliste.
 *
 * Der Knopf allein laesst offen, wie viel noch kommt - "12 von 140 Terminen"
 * beantwortet das. Ist alles sichtbar, erscheint die Zeile nur dann, wenn
 * ueberhaupt einmal nachgeladen werden musste; bei acht Terminen waere sie
 * blosses Rauschen.
 */
function nachladeBlock_(sichtbar, gesamt, fnName, knopfText, wort) {
    const fehlend = gesamt - sichtbar;

    if (fehlend > 0) {
        return `
        <div style="grid-column: 1 / -1; text-align: center; margin: 1.5rem 0;">
            <button class="btn btn-secondary" onclick="${fnName}()">${knopfText}</button>
            <div class="archiv-zaehler">${sichtbar} von ${gesamt} ${wort}</div>
        </div>`;
    }
    if (gesamt > EVENTS_PAGE_STEP) {
        return `
        <div style="grid-column: 1 / -1; text-align: center; margin: 1.5rem 0;">
            <div class="archiv-zaehler">Alle ${gesamt} ${wort} werden angezeigt</div>
        </div>`;
    }
    return '';
}

window.togglePastEvents = function() {
    pastEventsExpanded = !pastEventsExpanded;
    renderEvents();
};

/**
 * Attributwerte absichern: Titel, IDs und Farben stammen aus der CSV und
 * koennen Anfuehrungszeichen enthalten, die sonst das umgebende Attribut
 * sprengen.
 *
 * Steht bewusst AUSSERHALB von renderTimeline: Die Legende ist eine eigene
 * Funktion und braucht dieselbe Absicherung. Als lokale Konstante waere sie
 * dort nicht sichtbar und der erste Klick liefe in einen ReferenceError.
 */
function escapeAttr(val) {
    return String(val == null ? '' : val)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function renderTimeline(events) {
    const container = document.getElementById('events-timeline-container');
    if (!container) return;
    
    // 1. Valid events that have a parseable date
    const validEvents = events.filter(e => {
        const parsed = window.parseFlexDate(e.date);
        return parsed.date && parsed.type !== 'tbd';
    });
    
    if (validEvents.length === 0) {
        // Die Hoehe stammt sonst noch vom vorherigen Rendering und die Meldung
        // stuende in einem mehrere hundert Pixel hohen leeren Kasten.
        container.style.minHeight = '';
        container.innerHTML = '<p class="loading" style="text-align: center;">Für die gewählten Termine kann keine Zeitleiste generiert werden (fehlende oder ungenaue Daten).</p>';
        return;
    }
    
    // Sort chronologically
    validEvents.sort((a, b) => window.parseDateSortable(a.date) - window.parseDateSortable(b.date));
    
    // Heute, auf Mitternacht normiert - Bezugspunkt fuer Rueckblick und
    // fuer die Frage, welche Termine als vergangen gelten.
    const heute = new Date();
    heute.setHours(0, 0, 0, 0);
    const heuteZeit = heute.getTime();

    // 2. Determine bounds (Start / End)
    //
    // ══ EINE HARTE GRENZE: HEUTE ══
    // Die Achse beginnt bei heute. Alles davor ist vergangen und kommt nur
    // dazu, wenn man den Schalter "Vergangene anzeigen" drueckt - denselben,
    // der auch im Raster die vergangenen Kacheln einblendet.
    //
    // Frueher lag hier ein weicher Rueckblick von einem Monat. Der sollte
    // verhindern, dass die Achse mit dem Archiv mitwaechst und der Blick nach
    // vorn immer schmaler wird. Das Problem loest der Schalter aber besser:
    // Zugeklappt reicht die Achse ueberhaupt nicht in die Vergangenheit,
    // aufgeklappt so weit, wie die Auswahl es hergibt - und beides hat man
    // selbst in der Hand.
    //
    // Der Monat war ausserdem eine dritte Antwort auf dieselbe Frage: Das
    // Raster verbarg Vergangenes vollstaendig, die Achse zeigte einen Monat
    // davon, und wer nach einer Kategorie ohne kuenftige Termine filterte,
    // sah eine Achse, die nur aus Vergangenem bestand. Jetzt gibt es eine
    // Grenze, und sie liegt zwischen heute und gestern.
    //
    // Setzt du "Von" und "Bis", zaehlt ausschliesslich dein Filter.

    // Spaetestes Ende ueber ALLE Termine der Auswahl, nicht nur der letzte
    // Startzeitpunkt: Ein frueh beginnender Mehrtagestermin kann laenger
    // laufen als ein spaeter beginnender kurzer.
    const letztesEnde = validEvents.reduce((max, e) => {
        const ende = window.getEventEndDate ? window.getEventEndDate(e) : window.parseDateSortable(e.date);
        const t = ende ? ende.getTime() : window.parseDateSortable(e.date).getTime();
        return t > max ? t : max;
    }, window.parseDateSortable(validEvents[validEvents.length - 1].date).getTime());

    const erstesStart = validEvents.reduce((min, e) => {
        const t = window.parseDateSortable(e.date).getTime();
        return t < min ? t : min;
    }, window.parseDateSortable(validEvents[0].date).getTime());

    // Vorbei ist ein Termin erst, wenn sein ENDE hinter uns liegt - ein
    // laufendes Mehrtagesturnier gehoert zum Kommenden.
    let vergangene = 0;
    validEvents.forEach(e => {
        const ende = window.getEventEndDate ? window.getEventEndDate(e) : window.parseDateSortable(e.date);
        const t = ende ? ende.getTime() : window.parseDateSortable(e.date).getTime();
        if (t < heuteZeit) vergangene++;
    });

    const hatDatumsfilter = !!(dateFrom || dateTo);

    let minDate, maxDate;

    if (hatDatumsfilter) {
        // ══ DER DATUMSFILTER BESTIMMT DEN RAHMEN ══
        // Ist er gesetzt, gilt ausschliesslich er - auch wenn dabei ein
        // Zeitraum weit in der Vergangenheit entsteht. Genau dafuer ist er da.
        //
        // Frueher verlangte diese Stelle BEIDE Felder. Wer nur "Von" setzte,
        // bekam den gewohnten Rueckblick zu sehen, waehrend die Kachelansicht
        // daneben korrekt filterte - die beiden Ansichten zeigten dann
        // Verschiedenes. Fehlt eine Seite, folgt sie jetzt den Daten.
        minDate = dateFrom ? new Date(dateFrom).setHours(0, 0, 0, 0) : erstesStart;
        maxDate = dateTo ? new Date(dateTo).setHours(0, 0, 0, 0) : letztesEnde;
    } else {
        // Ohne Datumsfilter: erst das Kommende, Vergangenes auf Wunsch.
        //
        // Aufgeklappt reicht die Achse bis zum ersten Termin der Auswahl -
        // nicht bis zu einem festen Datum. So bestimmt die Auswahl selbst, wie
        // weit zurueckgeschaut wird: Bei "SMM" sind das Wochen, bei "Alle"
        // eben das ganze Archiv.
        //
        // Math.min gegen heute, damit die Achse auch dann noch einen Zeitraum
        // umfasst, wenn saemtliche Termine der Auswahl in der Zukunft liegen -
        // sonst faengt sie erst beim ersten davon an und der Heute-Marker
        // faellt heraus.
        minDate = pastEventsExpanded ? Math.min(erstesStart, heuteZeit) : heuteZeit;

        // Bis mindestens heute, damit der Heute-Marker im Bild liegt.
        maxDate = Math.max(letztesEnde, heuteZeit);
    }

    // ══ SICHTGRENZE UND ZEICHENGRENZE SIND NICHT DASSELBE ══
    // Gleich bekommt die Achse links und rechts ein Polster, damit ein Balken
    // am Rand nicht abgeschnitten wirkt. Dieses Polster verschiebt aber auch
    // minDate - und danach wurde entschieden, welche Termine gezeigt werden.
    //
    // Bei zugeklapptem Schalter beginnt die Achse bei heute; 5% von einem
    // dreiviertel Jahr sind gut zwei Wochen. Damit rutschte die Grenze auf
    // Anfang September zurueck, und genau die vergangenen Termine tauchten
    // wieder auf, die der Schalter ausblenden sollte.
    //
    // Deshalb hier die Grenzen festhalten, BEVOR gepolstert wird. Das Polster
    // wirkt nur noch auf die Darstellung, nicht auf die Auswahl.
    const grenzeAnfang = minDate;
    const grenzeEnde = maxDate;

    // If only one event or range is 0, pad it
    if (maxDate <= minDate) {
        minDate -= 86400000 * 7; // -1 week
        maxDate += 86400000 * 7; // +1 week
    } else {
        // Add 5% padding on both sides
        const range = maxDate - minDate;
        minDate -= range * 0.05;
        maxDate += range * 0.05;
    }
    
    const totalDuration = maxDate - minDate;
    
    // 3. Collect all valid timeline items (points and ranges)
    const timelineItems = [];
    
    validEvents.forEach(evt => {
        const time = window.parseDateSortable(evt.date).getTime();
        
        const rangeInfo = window.parseDateRange ? window.parseDateRange(evt.date) : { isRange: false };
        let isRange = rangeInfo.isRange;
        let endTime = rangeInfo.end ? rangeInfo.end.getTime() : null;
        
        if (!isRange && evt.endDate && evt.endDate.trim() !== '') {
            const endParsed = window.parseFlexDate(evt.endDate);
            if (endParsed.date && endParsed.date.getTime() > time) {
                isRange = true;
                endTime = endParsed.date.getTime();
            }
        }
        
        // Ein als Zeitraum erkannter Termin ohne verwertbares Enddatum wird wie
        // ein Punkt behandelt. Ohne diese Korrektur waere endTime null, und
        // "null < minDate" ergaebe "0 < minDate" - der Termin verschwaende
        // kommentarlos aus der Zeitleiste.
        if (isRange && endTime === null) {
            isRange = false;
        }

        // Ausserhalb der Sichtgrenze? Dann nicht zeichnen.
        // Geprueft wird gegen die UNGEPOLSTERTEN Werte - siehe oben.
        if (time > grenzeEnde || (isRange && endTime < grenzeAnfang) || (!isRange && time < grenzeAnfang)) {
            return;
        }
        
        let startPercent = ((time - minDate) / totalDuration) * 100;
        let endPercent = startPercent;
        
        if (isRange && endTime) {
            // Add 1 day to endTime to make the range inclusive of the last day
            let adjustedEndTime = endTime + (86400000 * 0.99); // almost 1 day
            endPercent = ((adjustedEndTime - minDate) / totalDuration) * 100;
        }
        
        // ══ ABGESCHNITTENE BALKEN KENNZEICHNEN ══
        // Ein Termin kann aus der Achse herausragen - etwa eine Sommerpause
        // ueber ein halbes Jahr, von der nur noch die letzten Wochen
        // bevorstehen. Sein Balken wird dann auf den Rand geklemmt.
        //
        // Ohne Kennzeichen liest man ihn falsch: Er sieht aus wie ein kurzer
        // Termin, der am Achsenanfang beginnt. Gerade bei einem Balken, dessen
        // ganzer Sinn die DAUER ist, waere das die falsche Auskunft.
        //
        // Deshalb bekommt er eine Klasse und damit eine glatte, angeschnittene
        // Kante - dieselbe Geste wie in Balkenplaenen: Hier geht es weiter.
        const gekapptLinks = startPercent < 0;
        const gekapptRechts = endPercent > 100;

        if (startPercent < 0) startPercent = 0;
        if (endPercent > 100) endPercent = 100;

        let widthPercent = endPercent - startPercent;

        const isPoint = !isRange || widthPercent <= 0;

        // Zwei getrennte Breiten, weil sie zwei verschiedene Aufgaben haben:
        //
        // renderWidth  - die zeitlich korrekte Breite. Ein eintaegiger Termin
        //   belegt genau einen Tag, kein fester Prozentwert. Frueher bekamen
        //   Punkte pauschal 0.8%, was ihren Mittelpunkt je nach Zeitraum um
        //   einen Bruchteil eines Tages nach hinten verschob. Da renderTimeline
        //   ueber die Mitte positioniert, wanderte damit der ganze Punkt.
        //
        // collisionWidth - die Breite fuer die Spurverteilung. Hier ist ein
        //   Mindestwert noetig: Zwei Termine wenige Tage auseinander liegen in
        //   einem mehrjaehrigen Zeitraum rechnerisch kaum auseinander, wuerden
        //   dieselbe Spur bekommen und sich am Bildschirm trotzdem ueberdecken.
        const dayWidthPercent = ((86400000 * 0.99) / totalDuration) * 100;
        const renderWidth = isPoint ? dayWidthPercent : widthPercent;
        const collisionWidth = Math.max(renderWidth, 0.8);

        timelineItems.push({
            evt,
            isRange: !isPoint,
            startPercent,
            endPercent: startPercent + collisionWidth, // fuer die Spurverteilung
            widthPercent: renderWidth,                 // fuer die Darstellung
            // Vorbei ist ein Termin erst, wenn sein ENDE hinter uns liegt -
            // ein laufendes Mehrtagesturnier gehoert nicht ins Verblasste.
            vergangen: (isRange && endTime ? endTime : time) < heuteZeit,
            gekapptLinks: gekapptLinks,
            gekapptRechts: gekapptRechts
        });
    });
    
    // ══ NICHTS IM ZEITRAUM ══
    // Eine Achse ohne einen einzigen Balken sieht aus wie ein Fehler. Sie
    // entsteht, wenn eine Kategorie ausschliesslich Termine enthaelt, die vor
    // dem Rueckblick liegen - etwa eine Turnierserie, die im Fruehjahr endete.
    // Statt eines leeren Rasters eine Erklaerung samt Weg nach vorn.
    if (timelineItems.length === 0) {
        container.innerHTML = '';
        container.style.minHeight = '';
        zeigeAchsenLeiste_({
            vergangene: vergangene,
            hatDatumsfilter: hatDatumsfilter,
            text: hatDatumsfilter
                ? 'Im gewählten Zeitraum liegt kein Termin dieser Auswahl.'
                : (vergangene
                    ? 'Kein kommender Termin in dieser Auswahl — alles davon liegt hinter uns.'
                    : 'Kein Termin dieser Auswahl.')
        });
        renderTimelineLegende_([], {}, null);
        return;
    }

    // 4. Color Swimlanes & Pyramid Sorting
    
    // Determine color for each item
    timelineItems.forEach(item => {
        item.color = (window.parseEventColor && window.parseEventColor(item.evt.color || item.evt.akzentfarbe || item.evt.accentColor)) || '#64748b';
    });
    
    // Sort items for Pyramid packing:
    // 1. Duration (longest first)
    // 2. Start Date (earliest first)
    timelineItems.sort((a, b) => {
        const durA = a.endPercent - a.startPercent;
        const durB = b.endPercent - b.startPercent;
        if (Math.abs(durA - durB) > 0.01) return durB - durA; // Longest first
        return a.startPercent - b.startPercent;
    });
    
    // Nach Farbe gruppieren.
    //
    // Gruppiert wird ueber einen NORMIERTEN Schluessel, nicht ueber die
    // Schreibweise: "#22C55E" und "#22c55e" sind dieselbe Farbe, wuerden als
    // Text aber zwei Gruppen bilden - der Stapel bekaeme ohne erkennbaren
    // Grund eine zusaetzliche Spur. Gezeichnet wird weiterhin mit dem
    // Originalwert, nur die Zuordnung nutzt den Schluessel.
    const farbSchluessel = (c) => String(c || '').trim().toLowerCase().replace(/\s+/g, '');

    const colorGroups = {};
    const farbAnzeige = {};   // Schluessel -> Farbe, wie sie gezeichnet wird
    timelineItems.forEach(item => {
        const key = farbSchluessel(item.color);
        item.colorKey = key;
        if (!colorGroups[key]) { colorGroups[key] = []; farbAnzeige[key] = item.color; }
        colorGroups[key].push(item);
    });
    
    // Determine the maximum duration within each color group
    const colorMaxDurations = {};
    Object.keys(colorGroups).forEach(color => {
        let maxDur = 0;
        colorGroups[color].forEach(item => {
            const dur = item.endPercent - item.startPercent;
            if (dur > maxDur) maxDur = dur;
        });
        colorMaxDurations[color] = maxDur;
    });
    
    // Sort color swimlanes dynamically: 
    // The color with the absolute longest bar goes to the very bottom.
    const colorOrder = Object.keys(colorGroups).sort((a, b) => {
        const diff = colorMaxDurations[b] - colorMaxDurations[a];
        if (Math.abs(diff) > 0.01) return diff;
        return a.localeCompare(b);
    });
    
    let currentTrackOffset = 0;
    
    colorOrder.forEach(color => {
        const items = colorGroups[color];
        // Pro Spur die Liste der bereits belegten Intervalle statt nur des
        // letzten Endzeitpunkts. Das ist entscheidend, weil die Termine nach
        // Dauer sortiert verarbeitet werden und damit NICHT chronologisch
        // ankommen: Ein mehrtaegiger Balken belegt eine Spur als Erster und
        // setzte frueher deren Endmarke weit in die Zukunft. Jeder spaeter
        // gepruefte, aber frueher startende Termin fiel dann durch die
        // Bedingung "Spur-Ende <= Termin-Start" - obwohl die Spur zu seinem
        // Zeitpunkt frei war. Er landete unnoetig eine Stufe hoeher und riss
        // eine sichtbare Luecke in den Stapel.
        const tracks = [];

        items.forEach(item => {
            let assignedLocalTrack = -1;

            for (let i = 0; i < tracks.length; i++) {
                // Passt der Termin, wenn er sich mit keinem Intervall dieser
                // Spur ueberschneidet? Beruehrende Termine (Ende 14., Start
                // 15.) gelten bewusst als vertraeglich und teilen sich eine Spur.
                const fits = tracks[i].every(iv =>
                    item.endPercent <= iv.start || item.startPercent >= iv.end
                );
                if (fits) {
                    assignedLocalTrack = i;
                    break;
                }
            }

            if (assignedLocalTrack === -1) {
                assignedLocalTrack = tracks.length;
                tracks.push([]);
            }

            tracks[assignedLocalTrack].push({ start: item.startPercent, end: item.endPercent });
            item.track = currentTrackOffset + assignedLocalTrack;
        });
        
        // No extra gap between color swimlanes to keep it compact
        currentTrackOffset += tracks.length;
    });

    // 4. Render HTML

    // Geometrie der Zeitleiste. Muss vor dem Rendern stehen, da sowohl die
    // Balkenposition als auch die Containerhoehe darauf aufbauen.
    const TRACK_HEIGHT = 12;   // vertikaler Abstand zweier Spuren in px
    const LINE_POSITION = 0.75; // Lage der Zeitachse als Anteil der Containerhoehe

    let html = '<div class="timeline-line"></div>';
    
    // Zeitmarker erzeugen.
    //
    // Die Schrittweite darf NICHT allein aus der Zahl der Monate folgen. Was
    // zaehlt, ist der Platz PRO MARKER - und der haengt an der Breite des
    // Containers. Dieselben zwei Jahre sind auf einem 1400px breiten Monitor
    // bequem lesbar und auf 680px Handybreite ein unleserliches Band.
    //
    // Deshalb in zwei Stufen:
    //   1. Schrittweite so waehlen, dass ueberhaupt Platz bleibt
    //   2. Reicht es fuer waagrechte Schrift nicht, wird gekippt statt
    //      weiter auszuduennen - lieber schraege Beschriftung als gar keine
    const breite = Math.max(320, container.clientWidth || 1100);
    const totalMonths = Math.max(1, Math.round(totalDuration / (86400000 * 30.44)));

    // Geschaetzte Textbreite: "SEPT. 2026" bei 0.7rem in Grossbuchstaben mit
    // Sperrung sind rund 62px, eine reine Jahreszahl rund 38px.
    const LABEL_MONAT = 62, LABEL_JAHR = 38;
    const PLATZ_MIN = 34;    // darunter wird auch gekippte Schrift zum Band
    const MARKER_MIN = 4;    // weniger Marker geben keine Orientierung mehr

    // Nur uebliche Schrittweiten: Monat, Quartal, Halbjahr, Jahr, 2 / 5 / 10
    // Jahre. "Alle zwei Monate" waere rechnerisch passend, liest sich aber
    // willkuerlich - Jan, Mär, Mai ergibt kein vertrautes Raster.
    const kandidaten = [1, 3, 6, 12, 24, 60, 120];
    const markerFuer = (step) => Math.max(1, Math.floor(totalMonths / step));
    const labelFuer  = (step) => (step >= 12 ? LABEL_JAHR : LABEL_MONAT);

    let monthStep = 0;
    let labelDrehung = 0;

    // DURCHGANG 1 - waagrecht hat Vorrang.
    // Der feinste Schritt, bei dem die Beschriftung waagrecht passt UND noch
    // genug Marker uebrig bleiben. Ohne die Bedingung MARKER_MIN wuerde ein
    // schmaler Container so lange vergroebern, bis nur noch zwei Jahreszahlen
    // dastehen - technisch lesbar, als Orientierung wertlos.
    for (let i = 0; i < kandidaten.length; i++) {
        const step = kandidaten[i];
        const anzahl = markerFuer(step);
        if (anzahl < MARKER_MIN) continue;
        if (breite / anzahl >= labelFuer(step) + 8) { monthStep = step; break; }
    }

    // DURCHGANG 2 - kippen statt weiter ausduennen.
    // Kein Schritt schafft waagrechte Schrift mit genug Markern. Statt die
    // Zeitachse auszuduennen, bis kaum noch Marker uebrig sind, wird der
    // feinste noch vertretbare Schritt genommen und die Schrift gekippt.
    if (!monthStep) {
        for (let i = 0; i < kandidaten.length; i++) {
            if (breite / markerFuer(kandidaten[i]) >= PLATZ_MIN) { monthStep = kandidaten[i]; break; }
        }
        if (!monthStep) monthStep = kandidaten[kandidaten.length - 1];

        const platz = breite / markerFuer(monthStep);
        const lb = labelFuer(monthStep);
        // Bei 45 Grad braucht ein Label nur noch cos(45°) ≈ 0.71 seiner Breite,
        // senkrecht nur noch seine Zeilenhoehe.
        labelDrehung = (platz >= lb * 0.71 + 6) ? 45 : 90;
    }

    const labelBreite = labelFuer(monthStep);

    container.classList.remove('labels-rot45', 'labels-rot90');
    if (labelDrehung === 45) container.classList.add('labels-rot45');
    if (labelDrehung === 90) container.classList.add('labels-rot90');

    const startDate = new Date(minDate);
    let currentMonth = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    if (currentMonth.getTime() < minDate) {
        currentMonth.setMonth(currentMonth.getMonth() + 1);
    }

    // Auf ein glattes Raster einrasten, damit die Marker auf Jan/Apr/Jul/Okt
    // bzw. auf den Jahreswechsel fallen statt auf einen zufaelligen Startmonat.
    if (monthStep > 1) {
        const monatsRaster = Math.min(monthStep, 12);
        while (currentMonth.getMonth() % monatsRaster !== 0) {
            currentMonth.setMonth(currentMonth.getMonth() + 1);
        }
        // Bei Mehrjahresschritten zusaetzlich auf ein glattes Jahr einrasten:
        // 2020, 2025, 2030 liest sich als Raster, 2023, 2028, 2033 nicht.
        if (monthStep >= 24) {
            const jahresRaster = monthStep / 12;
            while (currentMonth.getFullYear() % jahresRaster !== 0) {
                currentMonth.setFullYear(currentMonth.getFullYear() + 1);
            }
        }
    }

    while (currentMonth.getTime() <= maxDate) {
        const time = currentMonth.getTime();
        const percent = ((time - minDate) / totalDuration) * 100;
        // Bei Jahresschritten reicht die Jahreszahl allein.
        const monthName = monthStep >= 12
            ? String(currentMonth.getFullYear())
            : currentMonth.toLocaleString('de-CH', { month: 'short', year: 'numeric' });

        html += `
            <div class="timeline-month-marker" style="left: ${percent}%;">
                <div class="timeline-month-tick"></div>
                <div class="timeline-month-label">${monthName}</div>
            </div>
        `;

        currentMonth.setMonth(currentMonth.getMonth() + monthStep);
    }

    // "Heute"-Marker. Wichtigster Orientierungspunkt einer Zeitleiste, die
    // Vergangenes und Kommendes zeigt - man sucht als Erstes danach.
    // Wird nur gezeichnet, wenn der heutige Tag im dargestellten Zeitraum liegt.
    const todayDate = new Date();
    todayDate.setHours(0, 0, 0, 0);
    const todayTime = todayDate.getTime();

    if (todayTime >= minDate && todayTime <= maxDate) {
        const todayPercent = ((todayTime - minDate) / totalDuration) * 100;
        // Nahe am Rand wuerde die zentrierte Beschriftung aus dem Container
        // ragen, deshalb dort auf die Innenseite ausrichten.
        let todayCls = '';
        if (todayPercent < 5) todayCls = 'align-right';
        else if (todayPercent > 95) todayCls = 'align-left';

        html += `
            <div class="timeline-today-marker ${todayCls}" style="left: ${todayPercent}%;">
                <div class="timeline-today-label">Heute</div>
                <div class="timeline-today-line"></div>
            </div>
        `;
    }
    
    // Render timeline items (points and ranges as bars)
    // Fuer Werte, die in einem onclick-Attribut als JS-String landen, reicht
    // escapeAttr NICHT: Der Browser dekodiert &#39; zurueck zu einem echten
    // Apostroph, und genau das ist der Begrenzer des JS-Strings. Eine ID wie
    // "O'Brien Cup" wuerde den String aufbrechen. Deshalb erst fuer JavaScript
    // maskieren (Backslash), danach fuer HTML - in dieser Reihenfolge bleibt
    // aus dem Apostroph ein \' und der String haelt.
    const escapeJsInAttr = (val) => escapeAttr(
        String(val == null ? '' : val)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
    );

    timelineItems.forEach((item, index) => {
        const evt = item.evt;
        const dateStr = window.formatEventDateBox ? window.formatEventDateBox(evt).replace(/<[^>]+>/g, ' ') : evt.date;
        // Farbe wurde bereits fuer die Swimlane-Gruppierung ermittelt.
        const parsedColor = item.color;
        const nodeId = `timeline-item-${index}`;
        // Die ID gehoert in Anfuehrungszeichen: Ohne sie wuerde eine nicht
        // numerische ID wie "sommerfest" als Variablenname interpretiert und
        // beim Klick einen ReferenceError ausloesen.
        const onClickFn = `window.toggleNodeLabel(&#39;${nodeId}&#39;, &#39;${escapeJsInAttr(evt.id)}&#39;, event)`;

        // Calculate vertical offset based on track
        // All events stack UPWARDS.
        // Timeline line is 4px (2px half). Gap = 4px. Bar = 8px (4px half).
        // Center of track 0 is 10px above center of line.
        let offsetPx = -10 - (item.track * TRACK_HEIGHT);

        // Label-Ausrichtung in drei Zonen statt der bisherigen Haelften-Logik.
        // Nur Balken nahe am Rand werden verankert, alles dazwischen bleibt
        // zentriert - sonst kippt schon ein Termin bei 45% unnoetig zur Seite.
        const centerPercent = item.startPercent + item.widthPercent / 2;
        let positionCls = '';
        if (centerPercent < 15) positionCls = 'align-right';
        else if (centerPercent > 85) positionCls = 'align-left';

        // Der Zusatz steht NICHT im aria-label: Das wird auch fuer die Liste
        // unter der Achse ausgelesen, und dort waere "reicht ueber den Rand
        // hinaus" sinnlos - die Liste hat keinen Rand. Er gehoert an den
        // Balken selbst, als Titel beim Ueberfahren.
        const ariaLabel = escapeAttr(`${evt.title}, ${String(dateStr).trim()}`);
        const kappHinweis = (item.gekapptLinks || item.gekapptRechts)
            ? ' title="' + escapeAttr(String(dateStr).trim() +
                ' — reicht über den dargestellten Zeitraum hinaus') + '"'
            : '';

        // Mehrtaegige Termine bekommen eine eigene Klasse und darueber eine
        // groessere Mindestbreite. Ohne sie schrumpft ein dreitaegiger Termin
        // auf schmalen Displays unter die gemeinsame Mindestbreite von 8px und
        // ist von einem eintaegigen Punkt nicht mehr zu unterscheiden.
        const shapeCls = (item.isRange ? 'is-range' : 'is-point')
            + (item.vergangen ? ' ist-vergangen' : '')
            + (item.gekapptLinks ? ' gekappt-links' : '')
            + (item.gekapptRechts ? ' gekappt-rechts' : '');

        // Positioniert wird ueber die MITTE des Zeitraums, nicht ueber die
        // linke Kante (das CSS zieht das Element mit translateX(-50%) zurueck).
        // Grund: Beide Mindestbreiten - 8px fuer Punkte, 12px fuer Balken -
        // wachsen nur nach rechts. Bei linker Verankerung erscheint ein Termin
        // dadurch spaeter und laenger, als er ist. Ein Punkt am 12. reichte so
        // fast bis ans Ende eines Balkens vom 11. bis 13. Um die Mitte gezeichnet
        // verteilt sich die Aufweitung gleichmaessig auf beide Seiten, der
        // Mittelpunkt bleibt zeitlich korrekt und die Reihenfolge stimmt.
        html += `
            <div class="timeline-event-range ${shapeCls} ${positionCls}" id="${nodeId}" data-farbe="${escapeAttr(item.colorKey)}" data-event-id="${escapeAttr(evt.id)}" data-ort="${escapeAttr(evt.location || '')}" data-ort-url="${escapeAttr(ortAdresse_(evt))}" style="left: ${centerPercent}%; width: ${item.widthPercent}%; top: calc(75% + ${offsetPx}px); background-color: ${parsedColor};" onclick="${onClickFn}" tabindex="0" role="button" aria-label="${ariaLabel}"${kappHinweis}>
                <div class="timeline-label">
                    <div class="timeline-date">${dateStr}</div>
                    <div class="timeline-title">${evt.title}</div>
                    <div class="timeline-tooltip-hint">Klick für Details</div>
                </div>
            </div>
        `;
    });
    
    // Hoehe aus dem tatsaechlichen Platzbedarf ableiten statt aus einer festen
    // Formel. Die Balken stapeln nach oben ab der Linie bei 75% der Hoehe -
    // pro Spur waechst der verfuegbare Platz also nur um 75% des Zuwachses.
    // Die fruehere Formel (150 + 12 * Spuren) gab pro Spur 9px Platz bei 12px
    // Bedarf und lief ab etwa 37 Spuren oben aus dem Container heraus.
    // Oberkante des obersten Balkens: Grundabstand 10px + Stapel + halbe Balkenhoehe.
    const stackHeight = 10 + (currentTrackOffset * TRACK_HEIGHT) + 6;

    // Gekippte Beschriftungen ragen weiter nach unten als waagrechte und
    // wuerden sonst unten abgeschnitten. Bei 45 Grad braucht ein 62px breites
    // Label rund 44px Hoehe, senkrecht seine volle Breite.
    const labelPlatz = labelDrehung === 90 ? labelBreite + 14
                     : labelDrehung === 45 ? Math.round(labelBreite * 0.71) + 14
                     : 0;

    const requiredHeight = Math.max(250, Math.ceil(stackHeight / LINE_POSITION) + 40 + labelPlatz);
    container.style.minHeight = requiredHeight + 'px';

    container.innerHTML = html;

    zeigeAchsenLeiste_({
        vergangene: vergangene,
        hatDatumsfilter: hatDatumsfilter,
        text: ''
    });

    renderTimelineLegende_(colorOrder, colorGroups, farbAnzeige);
}

/**
 * Leiste ueber der Zeitachse: Schalter fuer Vergangenes, dazu Hinweise.
 *
 * ══ WARUM DERSELBE SCHALTER WIE IM RASTER ══
 * Er schaltet pastEventsExpanded um - dieselbe Variable, an der auch die
 * Rasteransicht haengt. Damit koennen die beiden Ansichten gar nicht mehr
 * auseinanderlaufen: Wer im Raster Vergangenes einblendet und dann zur Achse
 * wechselt, findet es dort ebenfalls eingeblendet.
 *
 * Steht ueber der Achse und nicht darunter: Der Schalter bestimmt, was man
 * gleich sieht. Unterhalb gelesen waere die Ueberraschung schon passiert.
 *
 * @param {Object} o
 *   o.vergangene      Anzahl vergangener Termine der Auswahl
 *   o.hatDatumsfilter Dann gilt der Filter, der Schalter entfaellt
 *   o.text            Zusaetzliche Meldung, etwa bei leerer Achse
 */
function zeigeAchsenLeiste_(o) {
  const container = document.getElementById('events-timeline-container');
  if (!container) return;
  const bezug = container.closest('.events-timeline-scroll') || container;

  const zeigeSchalter = !o.hatDatumsfilter && (o.vergangene > 0 || pastEventsExpanded);

  const hinweise = [];
  if (o.text) hinweise.push(o.text);

  let leiste = document.getElementById('events-timeline-note');
  if (!leiste) {
    if (!zeigeSchalter && !hinweise.length) return;   // nichts zu zeigen
    leiste = document.createElement('div');
    leiste.id = 'events-timeline-note';
    leiste.className = 'timeline-note';
    bezug.parentNode.insertBefore(leiste, bezug);
  }

  let html = '';
  if (zeigeSchalter) {
    const beschriftung = pastEventsExpanded
      ? 'Vergangene ausblenden'
      : 'Vergangene anzeigen' + (o.vergangene ? ' (' + o.vergangene + ')' : '');
    html += '<button type="button" class="timeline-past-btn' + (pastEventsExpanded ? ' an' : '') + '" '
          + 'onclick="window.togglePastEvents()" aria-pressed="' + (pastEventsExpanded ? 'true' : 'false') + '">'
          + '<span aria-hidden="true">🕓</span> ' + beschriftung + '</button>';
  }
  if (hinweise.length) {
    html += '<span class="timeline-note-text">' + hinweise.join(' ') + '</span>';
  }

  leiste.innerHTML = html;
  leiste.classList.toggle('hidden', !html);
}

/** Blendet die Leiste aus - etwa in der Rasteransicht. */
function versteckeAchsenLeiste_() {
  const leiste = document.getElementById('events-timeline-note');
  if (leiste) { leiste.innerHTML = ''; leiste.classList.add('hidden'); }
}

/* ===========================================================================
   Legende
   ===========================================================================
   Bewusst KEINE feste Zuordnung "Rot bedeutet X". Die Farben sind frei
   vergeben und aendern sich - eine feste Legende wuerde eine Bedeutung
   behaupten, die nach der naechsten Aenderung nicht mehr stimmt.

   Stattdessen wird sie aus den GERADE SICHTBAREN Terminen gebaut: Sie zeigt,
   welche Kategorien eine Farbe im Moment versammelt. Aendert jemand eine
   Farbe, aendert sich die Legende beim naechsten Laden von selbst mit.

   Ein Klick hebt alle Termine dieser Farbe hervor und listet sie auf - so
   sieht man eine Reihe auf einen Blick, ohne jeden Balken einzeln anzufahren.
   =========================================================================== */

/** Der Container fuer die Legende, bei Bedarf angelegt. */
function getLegendeContainer_() {
  let legende = document.getElementById('events-timeline-legend');
  if (legende) return legende;

  const container = document.getElementById('events-timeline-container');
  if (!container) return null;
  // Ausserhalb des seitlich scrollbaren Bereichs, damit die Legende auf dem
  // Handy stehen bleibt, waehrend man die Zeitachse verschiebt.
  const bezug = container.closest('.events-timeline-scroll') || container;

  legende = document.createElement('div');
  legende.id = 'events-timeline-legend';
  legende.className = 'timeline-legend';
  bezug.parentNode.insertBefore(legende, bezug.nextSibling);
  return legende;
}

function renderTimelineLegende_(colorOrder, colorGroups, farbAnzeige) {
  const legende = getLegendeContainer_();
  if (!legende) return;

  const alleKnoten = anzahlBalken_();

  // Ohne Balken gibt es weder etwas zu erklaeren noch etwas aufzulisten.
  if (!alleKnoten) {
    legende.innerHTML = '';
    legende.classList.add('hidden');
    return;
  }
  legende.classList.remove('hidden');

  // Eine einzige Farbe erklaert nichts - dann entfallen die Farbknoepfe, die
  // Liste darunter bleibt aber. Sie ist der eigentliche Nutzen: eine Zeitachse
  // zeigt WANN etwas liegt, die Liste zeigt WAS es ist.
  const mitFarben = colorOrder && colorOrder.length >= 2;

  let html = '<div class="timeline-legend-hint">' +
    (mitFarben
      ? 'Alle ' + alleKnoten + ' Termine dieser Ansicht — über die Farben lässt sich die Liste eingrenzen'
      : 'Alle ' + alleKnoten + ' Termine dieser Ansicht') +
    '</div>';

  if (mitFarben) {
    html += '<div class="timeline-legend-items">';

    // "Alle" steht voran und ist die Ausgangslage. Ohne diesen Knopf käme man
    // nach dem Eingrenzen nur zurueck, indem man dieselbe Farbe ein zweites
    // Mal traefe - das muss man erst einmal wissen.
    html += '<button type="button" class="timeline-legend-item alle active" data-farbe="" ' +
            'aria-pressed="true" onclick="window.zeigeAlleTermine()">' +
              '<span class="timeline-legend-dot alle-dot"></span>' +
              '<span class="timeline-legend-text">Alle</span>' +
              '<span class="timeline-legend-count">' + alleKnoten + '</span>' +
            '</button>';
  }

  // Die Reihenfolge spiegelt die Spuren: unten im Stapel, unten in der Liste.
  const reihen = mitFarben ? colorOrder.slice().reverse() : [];

  reihen.forEach(function (key) {
    const items = colorGroups[key] || [];
    const color = (farbAnzeige && farbAnzeige[key]) || key;

    // Kategorien einsammeln, wie sie GERADE bei dieser Farbe vorkommen.
    const kats = [];
    items.forEach(function (it) {
      String((it.evt.category) || '').split(',').forEach(function (k) {
        const s = k.trim();
        if (s && kats.indexOf(s) === -1) kats.push(s);
      });
    });

    const beschriftung = kats.length ? kats.slice(0, 4).join(' · ') + (kats.length > 4 ? ' …' : '')
                                     : 'ohne Kategorie';

    html +=
      '<button type="button" class="timeline-legend-item" data-farbe="' + escapeAttr(key) + '" ' +
      'aria-pressed="false" onclick="window.toggleTimelineFarbe(this.getAttribute(\'data-farbe\'))">' +
        '<span class="timeline-legend-dot" style="background:' + color + '"></span>' +
        '<span class="timeline-legend-text">' + beschriftung + '</span>' +
        '<span class="timeline-legend-count">' + items.length + '</span>' +
      '</button>';
  });

  if (mitFarben) html += '</div>';
  html += '<div class="timeline-legend-list" id="timeline-legend-list"></div>';
  legende.innerHTML = html;

  // Ausgangslage: alles aufgelistet. Frueher blieb hier leer, bis jemand auf
  // eine Farbe klickte - und dass es diese Liste ueberhaupt gibt, erfuhr man
  // nur durch Zufall.
  zeichneLegendeListe_(null);
}

/**
 * Adresse zum Ort eines Termins.
 *
 * Steht in der Spalte "locationUrl" etwas, gilt das - dort kann eine genaue
 * Karte, ein Raumplan oder die Seite des Veranstalters hinterlegt sein.
 * Sonst wird aus dem Ortstext eine Google-Maps-Suche gebaut. Dieselbe Form
 * verwendet auch das Kartenfenster der Startseite, damit ein Ort ueberall
 * denselben Weg nimmt.
 *
 * Ohne Ort gibt es nichts zu verlinken - dann bleibt die Adresse leer, und die
 * Liste zeigt statt eines Verweises reinen Text.
 */
function ortAdresse_(evt) {
  const eigene = String((evt && evt.locationUrl) || '').trim();
  if (eigene) return eigene;

  const ort = String((evt && evt.location) || '').trim();
  if (!ort) return '';
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(ort);
}

/** Zaehlt die Balken, die gerade in der Zeitachse stehen. */
function anzahlBalken_() {
  const container = document.getElementById('events-timeline-container');
  return container ? container.querySelectorAll('.timeline-event-range').length : 0;
}

/**
 * Fuellt die Liste unter der Zeitachse.
 *
 * @param {string|null} farbe null = alle Termine, sonst nur die dieser Farbe.
 *
 * Gelesen wird aus dem DOM, nicht aus den Termindaten: Die Balken stehen genau
 * fuer das, was die Achse gerade zeigt - nach Filter, Suche und Rueckblick.
 * Eine zweite Auswahl aus den Rohdaten koennte davon abweichen, und dann
 * stuenden in der Liste Termine, die oben gar nicht zu sehen sind.
 */
function zeichneLegendeListe_(farbe) {
  const container = document.getElementById('events-timeline-container');
  const liste = document.getElementById('timeline-legend-list');
  if (!container || !liste) return;

  const knoten = Array.prototype.slice.call(
    container.querySelectorAll('.timeline-event-range')
  ).filter(function (n) {
    return farbe === null || n.getAttribute('data-farbe') === farbe;
  });

  const eintraege = knoten.map(function (n) {
    const label = n.getAttribute('aria-label') || '';
    const trenn = label.lastIndexOf(', ');
    return {
      titel: trenn > 0 ? label.slice(0, trenn) : label,
      datum: trenn > 0 ? label.slice(trenn + 2) : '',
      links: parseFloat(n.style.left) || 0,
      nodeId: n.id,
      eventId: n.getAttribute('data-event-id') || '',
      farbe: n.getAttribute('data-farbe') || '',
      // Der Ort steht am Balken, damit die Liste ihn nicht aus den Termindaten
      // nachschlagen muss. Sonst gaebe es zwei Quellen fuer dieselbe Zeile.
      ort: n.getAttribute('data-ort') || '',
      ortUrl: n.getAttribute('data-ort-url') || '',
      // Vom Balken abgelesen statt neu berechnet: Er traegt die Klasse
      // bereits, und so kann die Liste gar nicht anders urteilen als die
      // Zeitachse darueber. Eine zweite Datumsrechnung waere eine zweite
      // Wahrheit - und irgendwann wichen die beiden voneinander ab.
      vergangen: n.classList.contains('ist-vergangen')
    };
  }).sort(function (a, b) { return a.links - b.links; });

  // Klick oeffnet das Terminfenster - dieselbe Wirkung wie ein Klick auf den
  // Balken. Beim Ueberfahren pulsiert der zugehoerige Balken, damit man den
  // Zusammenhang zwischen Liste und Zeitachse sieht, ohne klicken zu muessen.
  // ══ WARUM DIE ZEILE KEIN EINZELNER KNOPF MEHR IST ══
  // Sie enthaelt jetzt ZWEI Ziele: Titel und Datum oeffnen den Termin, der Ort
  // fuehrt zur Karte. Ein <a> in einem <button> ist ungueltiges HTML - und der
  // Browser entscheidet dann selbst, was ein Klick bedeutet.
  //
  // Deshalb ist die Zeile nur noch ein Behaelter. Darin ein Knopf fuer den
  // Termin und ein Verweis fuer den Ort. Beide sind einzeln mit der Tastatur
  // erreichbar, und die Hervorhebung des Balkens haengt am Behaelter - egal,
  // ueber welchem Teil die Maus steht.
  liste.innerHTML = eintraege.map(function (e) {
    const ziel = escapeAttr(e.nodeId);

    // ══ FARBE AM LINKEN RAND STATT ALS PUNKT ══
    // Der Punkt brauchte eine eigene Spalte, und auf dem Handy musste er
    // freigestellt werden, weil er sonst allein in der ersten Zeile sass.
    // Der Rand ist ohnehin da - er traegt die Farbe, ohne Platz zu kosten,
    // und fasst die zwei Zeilen eines Eintrags sichtbar zusammen.
    const randFarbe = e.farbe
      ? ' style="border-left-color: ' + escapeAttr(e.farbe) + '"'
      : '';

    // Ort mit Nadel davor - dieselbe Kennzeichnung wie im Detailfenster.
    // Ohne Adresse bleibt es Text: ein Verweis, der nirgends hinfuehrt, ist
    // schlimmer als gar keiner.
    //
    // ══ ZWEI FASSUNGEN DES ORTES ══
    // "Gambrinus, Friedrichstrasse 6, 79618 Rheinfelden, Deutschland" ist auf
    // dem Handy laenger als der Titel des Termins - die Nebensache wuerde zur
    // Hauptsache. Der Teil vor dem ersten Komma ist praktisch immer der Name
    // des Ortes, und der genuegt zum Wiedererkennen; die volle Adresse steht
    // im Detailfenster und hinter dem Verweis.
    //
    // Beide Fassungen stehen im Markup, sichtbar wird je eine ueber die
    // Bildschirmbreite. Die Alternative - in JavaScript nach Fensterbreite
    // entscheiden - waere beim Drehen des Geraets sofort falsch.
    let ortHtml = '';
    if (e.ort) {
      const kurz = e.ort.split(',')[0].trim();
      const text = (kurz && kurz !== e.ort)
        ? '<span class="ort-text ort-voll">' + e.ort + '</span>' +
          '<span class="ort-text ort-kurz">' + kurz + '</span>'
        : '<span class="ort-text">' + e.ort + '</span>';
      const inhalt = '<span class="ort-nadel" aria-hidden="true">📍</span>' + text;

      ortHtml = e.ortUrl
        ? '<a class="timeline-legend-row-ort" href="' + escapeAttr(e.ortUrl) + '" ' +
          'target="_blank" rel="noopener noreferrer" ' +
          'title="' + escapeAttr(e.ort) + ' auf der Karte öffnen">' + inhalt + '</a>'
        : '<span class="timeline-legend-row-ort ohne-karte" ' +
          'title="' + escapeAttr(e.ort) + '">' + inhalt + '</span>';
    }

    return '<div class="timeline-legend-row' + (e.vergangen ? ' ist-vergangen' : '') + '"' +
           randFarbe + ' ' +
           'onmouseenter="window.zeigeBalken(\'' + ziel + '\', true)" ' +
           'onmouseleave="window.zeigeBalken(\'' + ziel + '\', false)">' +
           '<button type="button" class="timeline-legend-row-main" ' +
           'onclick="window.openEventModal(\'' + escapeJsAttr_(e.eventId) + '\')" ' +
           'onfocus="window.zeigeBalken(\'' + ziel + '\', true)" ' +
           'onblur="window.zeigeBalken(\'' + ziel + '\', false)">' +
             '<span class="timeline-legend-row-date">' + e.datum + '</span>' +
             '<span class="timeline-legend-row-title">' + e.titel + '</span>' +
           '</button>' +
           ortHtml +
           '</div>';
  }).join('');
}

/** Zurueck zur Gesamtliste: Hervorhebung aufheben, alles auflisten. */
window.zeigeAlleTermine = function () {
  const container = document.getElementById('events-timeline-container');
  const legende = document.getElementById('events-timeline-legend');
  if (!container || !legende) return;

  legende.querySelectorAll('.timeline-legend-item').forEach(function (b) {
    const istAlle = b.classList.contains('alle');
    b.classList.toggle('active', istAlle);
    b.setAttribute('aria-pressed', istAlle ? 'true' : 'false');
  });
  container.querySelectorAll('.timeline-event-range').forEach(function (n) {
    n.classList.remove('dimmed', 'hervorgehoben');
  });
  container.classList.remove('has-focus');

  zeichneLegendeListe_(null);
};

/**
 * Eine Farbe hervorheben - oder die Hervorhebung wieder aufheben.
 * Die uebrigen Balken werden abgedunkelt statt ausgeblendet: Der zeitliche
 * Zusammenhang bleibt so sichtbar, man sieht die Reihe IM Kontext.
 */
window.toggleTimelineFarbe = function (farbe) {
  const container = document.getElementById('events-timeline-container');
  const legende = document.getElementById('events-timeline-legend');
  if (!container || !legende) return;

  const aktiv = legende.querySelector('.timeline-legend-item.active');
  const schonAktiv = aktiv && !aktiv.classList.contains('alle')
                   && aktiv.getAttribute('data-farbe') === farbe;

  // Dieselbe Farbe ein zweites Mal hebt die Eingrenzung auf. Das war schon
  // immer so und bleibt - nur endet es jetzt nicht mehr in einer leeren
  // Flaeche, sondern bei der Gesamtliste.
  if (schonAktiv) { window.zeigeAlleTermine(); return; }

  legende.querySelectorAll('.timeline-legend-item').forEach(function (b) {
    b.classList.remove('active');
    b.setAttribute('aria-pressed', 'false');
  });
  container.querySelectorAll('.timeline-event-range').forEach(function (n) {
    n.classList.remove('dimmed', 'hervorgehoben');
  });

  const knopf = legende.querySelector('.timeline-legend-item[data-farbe="' + CSS.escape(farbe) + '"]');
  if (knopf) { knopf.classList.add('active'); knopf.setAttribute('aria-pressed', 'true'); }
  container.classList.add('has-focus');

  container.querySelectorAll('.timeline-event-range').forEach(function (n) {
    n.classList.add(n.getAttribute('data-farbe') === farbe ? 'hervorgehoben' : 'dimmed');
  });

  zeichneLegendeListe_(farbe);
};

/**
 * Hebt den zu einer Listenzeile gehoerenden Balken hervor.
 * Bei langen Listen scrollt die Zeitachse seitlich mit, damit der Balken
 * ueberhaupt im Blick ist - aber nur seitlich, die Seite bleibt stehen.
 */
window.zeigeBalken = function (nodeId, an) {
  const node = document.getElementById(nodeId);
  if (!node) return;
  node.classList.toggle('blinkt', !!an);
  if (!an) return;

  const scroller = node.closest('.events-timeline-scroll');
  if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
  const mitte = node.offsetLeft - scroller.clientWidth / 2;
  scroller.scrollTo({ left: Math.max(0, mitte), behavior: 'smooth' });
};

/** Wie escapeAttr, aber zusaetzlich fuer den JS-String im onclick-Attribut. */
function escapeJsAttr_(val) {
  return escapeAttr(String(val == null ? '' : val)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'"));
}

})();
