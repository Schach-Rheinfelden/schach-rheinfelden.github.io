/**
 * shared.js - Gemeinsame Logik für alle Seiten (Startseite & Archive)
 */

window.cleanMojibake = function (text) {
    if (!text || typeof text !== 'string') return text;
    text = text
        .replace(/^\uFEFF/, '')
        .replace(/ðŸ–¼ï¸ /g, '🖼️').replace(/ðŸ–¼/g, '🖼️')
        .replace(/Ã¤/g, 'ä').replace(/Ã„/g, 'Ä')
        .replace(/Ã¶/g, 'ö').replace(/Ã–/g, 'Ö')
        .replace(/Ã¼/g, 'ü').replace(/Ãœ/g, 'Ü')
        .replace(/ÃŸ/g, 'ß')
        .replace(/â€“/g, '–').replace(/â€”/g, '—')
        .replace(/â€œ/g, '"').replace(/â€\x9D/g, '"').replace(/â€\x9C/g, '"')
        .replace(/â€™/g, "'").replace(/â€˜/g, "'")
        .replace(/â‚¬/g, '€').replace(/Ã¢â€šÂ¬/g, '€')
        .replace(/Â·/g, '·').replace(/Â /g, ' ')
        .replace(/â€¢/g, '•')
        .replace(/â†’/g, '→').replace(/â†'/g, '→')
        .replace(/â€‚/g, ' ').replace(/â€ƒ/g, ' ')
        .replace(/â€¦/g, '…')
        .replace(/Â°/g, '°')
        .replace(/Ã©/g, 'é').replace(/Ã¨/g, 'è').replace(/Ã /g, 'à').replace(/Ã§/g, 'ç')
        .replace(/Ã¢/g, 'â').replace(/Ãª/g, 'ê').replace(/Ã®/g, 'î').replace(/Ã´/g, 'ô').replace(/Ã»/g, 'û');

    try {
        if (/[\u00C2-\u00F4][\u0080-\u00BF]/.test(text) || text.includes('Ã') || text.includes('ð')) {
            const bytes = new Uint8Array(text.length);
            let canConvert = true;
            for (let i = 0; i < text.length; i++) {
                const code = text.charCodeAt(i);
                if (code > 255) { canConvert = false; break; }
                bytes[i] = code;
            }
            if (canConvert) {
                const decoded = new TextDecoder('utf-8').decode(bytes);
                if (decoded && !decoded.includes('�')) {
                    text = decoded;
                }
            }
        }
    } catch (e) { }
    return text;
};

// --- Flexible & Dynamic Rating Helpers ---
window.parseCleanNumber = function (val) {
    if (val === null || val === undefined || val === '-' || val === '') return 0;
    const cleaned = val.toString().replace(/[="]/g, '').trim();
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
};

window.getPlayerRatingVal = function (player, col) {
    if (!player || !col) return 0;
    const key = col.key || '';
    const rawKey = col.rawKey || '';
    let val = player[rawKey];
    if (val === undefined) val = player[key];
    if (val === undefined && key) val = player[key.toUpperCase()];
    if (val === undefined && col.label) val = player[col.label];
    return window.parseCleanNumber(val);
};

window.getRatingColumns = function (players) {
    if (!players || !players.length) return [];
    const firstP = players[0] || {};
    const globalSettings = players.globalSettings || (firstP._globalSettings || {});

    const allKeys = players.headers || Object.keys(firstP);
    const excludeRegex = /^id$|^teamid$|^teamids$|^team$|^name$|^avatar$|^image$|^role$|^title$|^titel$|^email$|^mail$|^schweiz$|^deutschland$|^telefon$|^phone$|^mobil$|^mobile$|^plz$|^zip$|^ort$|^city$|^adresse$|^address$|^_globalsettings$|^x$|^y$|^vx$|^vy$|^radius$|^isdragging$|^isexpanded$|^ishidden$|^el$|^playerdata$|^enddate$|^endtime$|^locationurl$|jahr|year|geb|birth|alter|age|nr|nummer|number/i;

    const ratingCols = [];
    allKeys.forEach(rawKey => {
        if (!rawKey) return;
        const key = rawKey.toLowerCase();
        if (excludeRegex.test(rawKey) || excludeRegex.test(key)) return;
        if (globalSettings[key] === false || globalSettings[rawKey] === false || globalSettings[rawKey.toLowerCase()] === false) return;

        // Strictly only accept columns whose name explicitly indicates a rating or scoring system
        const isKnownName = /elo|dwz|fide|ssb|rating|wertung|blitz|rapid|classic|zahl|nwz|punkte|score/i.test(rawKey);
        if (!isKnownName) return;

        let numericCount = 0;
        let maxVal = 0;
        players.forEach(p => {
            const val = window.parseCleanNumber(p[rawKey] !== undefined ? p[rawKey] : (p[key] !== undefined ? p[key] : (p[key.toUpperCase()] !== undefined ? p[key.toUpperCase()] : 0)));
            if (val > 0) {
                numericCount++;
                if (val > maxVal) maxVal = val;
            }
        });

        if (numericCount > 0) {
            if (!ratingCols.some(c => c.key === key)) {
                let label = rawKey;
                if (key === 'elo') label = 'ELO';
                else if (key === 'dwz') label = 'DWZ';
                const roundedMax = Math.ceil(Math.max(maxVal, 2000) / 100) * 100;
                ratingCols.push({ key: key, rawKey: rawKey, label: label, max: roundedMax });
            }
        }
    });
    return ratingCols;
};

window.matchesPlayerFilter = function (player) {
    if (!player) return false;
    const anyConnected = Object.values(window.teamConnected || {}).some(v => v);
    const query = (window.teamsSearchQuery || '').trim().toLowerCase();

    // 1. Team Legend Check
    const matchesTeam = !anyConnected ||
        (player.teamIds && player.teamIds.some(tId => window.teamConnected[tId])) ||
        window.teamConnected[player.teamId];
    if (!matchesTeam) return false;

    // 2. Search Query Check
    const matchesSearch = !query ||
        (player.name && player.name.toLowerCase().includes(query)) ||
        (player.Team && player.Team.toLowerCase().includes(query)) ||
        (player.team && player.team.toLowerCase().includes(query));
    if (!matchesSearch) return false;

    // 3. Rating Range Slider Check (Single active rating dropdown + dual thumb slider)
    const filter = window.teamsRatingFilter;
    if (filter && filter.colKey && filter.colKey !== 'none') {
        const col = (window.playersRatingColumns || []).find(c => c.key === filter.colKey);
        if (col) {
            const val = window.getPlayerRatingVal(player, col);
            if (val === 0) {
                if (filter.min > 0) return false;
            } else {
                if (val < filter.min || val > filter.max) return false;
            }
        }
    }

    return true;
};

// --- Flexible Date Parsing ---
// Supports: DD.MM.YYYY, DD.MM.YY, MM.YYYY, MM.YY, YYYY, YYYY-MM-DD, YY-MM-DD, YYYYMMDD, YYMMDD, German month texts, ?, TBD, empty
window.parseFlexDate = function (dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return { date: null, type: 'tbd' };
    const s = dateStr.trim();
    if (s === '?' || s.toLowerCase() === 'tbd' || s.toLowerCase() === 'tba' || s.toLowerCase() === 'offen') {
        return { date: null, type: 'tbd' };
    }

    const toFullYear = (yStr) => {
        const y = parseInt(yStr, 10);
        return y < 100 ? (y < 50 ? 2000 + y : 1900 + y) : y;
    };

    const germanMonths = {
        'januar': 0, 'jan': 0,
        'februar': 1, 'feb': 1,
        'märz': 2, 'maerz': 2, 'mrz': 2, 'mar': 2,
        'april': 3, 'apr': 3,
        'mai': 4,
        'juni': 5, 'jun': 5,
        'juli': 6, 'jul': 6,
        'august': 7, 'aug': 7,
        'september': 8, 'sep': 8, 'sept': 8,
        'oktober': 9, 'okt': 9,
        'november': 10, 'nov': 10,
        'dezember': 11, 'dez': 11
    };

    // 1. Text match: e.g. "11. September 2026"
    const textFullMatch = s.match(/^(\d{1,2})\.\s*([a-zA-ZäöüÄÖÜ]+)\s+(\d{2,4})$/);
    if (textFullMatch) {
        const day = parseInt(textFullMatch[1], 10);
        const mKey = textFullMatch[2].toLowerCase();
        const year = toFullYear(textFullMatch[3]);
        if (germanMonths[mKey] !== undefined) {
            return { date: new Date(year, germanMonths[mKey], day, 0, 0, 0), type: 'full' };
        }
    }
    // Text match: e.g. "Juni 2026" or "Sep 26"
    const textMonthMatch = s.match(/^([a-zA-ZäöüÄÖÜ]+)\s+(\d{2,4})$/);
    if (textMonthMatch) {
        const mKey = textMonthMatch[1].toLowerCase();
        const year = toFullYear(textMonthMatch[2]);
        if (germanMonths[mKey] !== undefined) {
            return { date: new Date(year, germanMonths[mKey], 1, 0, 0, 0), type: 'month' };
        }
    }

    // 2. DD.MM.YYYY or DD.MM.YY (German dot format)
    if (s.includes('.')) {
        const parts = s.split('.');
        if (parts.length === 3 && parts[0].length <= 2 && parts[1].length <= 2 && (parts[2].length === 4 || parts[2].length === 2)) {
            const y = toFullYear(parts[2]);
            return { date: new Date(`${y}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}T00:00:00`), type: 'full' };
        }
        if (parts.length === 2 && parts[0].length <= 2 && (parts[1].length === 4 || parts[1].length === 2)) {
            const y = toFullYear(parts[1]);
            return { date: new Date(`${y}-${parts[0].padStart(2, '0')}-01T00:00:00`), type: 'month' };
        }
    }

    // 3. YYYYMMDD (compact 8 digits) -> e.g. 20260911
    if (/^\d{8}$/.test(s)) {
        return { date: new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T00:00:00`), type: 'full' };
    }

    // 4. YYMMDD (compact 6 digits) -> e.g. 260911
    if (/^\d{6}$/.test(s)) {
        const yy = toFullYear(s.slice(0, 2));
        const mm = s.slice(2, 4);
        const dd = s.slice(4, 6);
        return { date: new Date(`${yy}-${mm}-${dd}T00:00:00`), type: 'full' };
    }

    // 5. YYYY-MM-DD or YY-MM-DD (ISO)
    if (/^\d{2,4}-\d{2}-\d{2}$/.test(s)) {
        const parts = s.split('-');
        const y = toFullYear(parts[0]);
        return { date: new Date(`${y}-${parts[1]}-${parts[2]}T00:00:00`), type: 'full' };
    }

    // 6. YYYY-MM or YY-MM (ISO month)
    if (/^\d{2,4}-\d{2}$/.test(s)) {
        const parts = s.split('-');
        const y = toFullYear(parts[0]);
        return { date: new Date(`${y}-${parts[1]}-01T00:00:00`), type: 'month' };
    }

    // 7. YYYY (year only)
    if (/^\d{4}$/.test(s)) {
        return { date: new Date(`${s}-01-01T00:00:00`), type: 'year' };
    }

    // Fallback: try native parsing
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
        return { date: d, type: 'full' };
    }
    return { date: null, type: 'tbd' };
};

function getShortMonthDe(date) {
    if (!date || typeof date.getMonth !== 'function' || isNaN(date.getMonth())) return '';
    const months = ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];
    return months[date.getMonth()] || '';
}

function getShortMonthTextDe(date) {
    if (!date || typeof date.getMonth !== 'function' || isNaN(date.getMonth())) return '';
    const months = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
    return months[date.getMonth()] || '';
}

window.formatFlexDate = function (dateStr) {
    const parsed = window.parseFlexDate(dateStr);
    if (parsed.type === 'tbd') return { weekday: '', day: '?', month: 'TBD', full: 'Datum noch offen', type: 'tbd' };
    if (parsed.type === 'year') {
        const year = parsed.date.getFullYear();
        return { weekday: '', day: year, month: '', full: String(year), type: 'year' };
    }
    if (parsed.type === 'month') {
        const monthLong = parsed.date.toLocaleDateString('de-DE', { month: 'long' });
        const monthShort = getShortMonthDe(parsed.date);
        const year = parsed.date.getFullYear();
        return { weekday: '', day: monthShort, month: year, full: `${monthLong} ${year}`, type: 'month' };
    }
    // full date
    const d = parsed.date;
    return {
        weekday: d.toLocaleDateString('de-DE', { weekday: 'short' }).replace(/\.$/, '').toUpperCase(),
        day: d.getDate(),
        month: getShortMonthDe(d),
        full: d.toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' }),
        type: 'full'
    };
};

// Get a sortable date (for comparisons), with range start or TBD sorted properly
window.parseDateSortable = function (dateStr) {
    if (!dateStr) return new Date('2099-12-31T00:00:00');
    const range = window.parseDateRange(dateStr);
    if (range.start) return range.start;
    return new Date('2099-12-31T00:00:00');
};

// Returns { start: Date|null, end: Date|null, isRange: boolean }
window.parseDateRange = function (dateStr) {
    if (!dateStr) return { start: null, end: null, isRange: false };
    let s = String(dateStr).trim();
    
    // Check if it's an ISO date first to avoid splitting it
    if (/^\d{2,4}-\d{2}-\d{2}$/.test(s) || /^\d{2,4}-\d{2}$/.test(s)) {
        const parsed = window.parseFlexDate(s);
        return { start: parsed.date, end: null, isRange: false };
    }
    
    let parts = [];
    if (s.includes(' bis ')) {
        parts = s.split(/\s+bis\s+/i);
    } else if (s.includes('-') || s.includes('–')) {
        parts = s.split(/\s*[-–]\s*/);
    }
    
    if (parts.length >= 2) {
        let startStr = parts[0].trim();
        let endStr = parts[1].trim();
        
        const pEnd = window.parseFlexDate(endStr);
        
        let pStart;
        const dayMatch = startStr.match(/^(\d{1,2})\.?$/);
        if (dayMatch && pEnd.date) {
            const day = parseInt(dayMatch[1], 10);
            pStart = { date: new Date(pEnd.date.getFullYear(), pEnd.date.getMonth(), day, 0, 0, 0), type: 'full' };
        } else {
            const yearMatch = endStr.match(/\b(20\d{2})\b/);
            if (yearMatch && !/\b(20\d{2})\b/.test(startStr)) {
                // If it ends with dot (e.g. "11.08."), append without space
                if (startStr.endsWith('.')) {
                    startStr += yearMatch[1];
                } else {
                    startStr += ' ' + yearMatch[1];
                }
            }
            pStart = window.parseFlexDate(startStr);
        }
        
        if (pStart && pStart.date && pEnd && pEnd.date) {
            return { start: pStart.date, end: pEnd.date, isRange: true };
        }
    }
    const parsed = window.parseFlexDate(s);
    return { start: parsed.date, end: null, isRange: false };
};

// Helper to get exact end of a period (day, month, year, or TBD future)
function _resolveDateEnd(dateStr) {
    if (!dateStr) return new Date('2099-12-31T23:59:59');
    const parsed = window.parseFlexDate(dateStr);
    if (!parsed.date || parsed.type === 'tbd') {
        return new Date('2099-12-31T23:59:59');
    }
    const d = parsed.date;
    const year = d.getFullYear();
    const month = d.getMonth();
    if (parsed.type === 'year') {
        return new Date(year, 11, 31, 23, 59, 59);
    }
    if (parsed.type === 'month') {
        return new Date(year, month + 1, 0, 23, 59, 59);
    }
    return new Date(year, month, d.getDate(), 23, 59, 59);
}

// Get end date of range for past/upcoming check
window.getEventEndDate = function (event) {
    if (!event) return new Date('2099-12-31T23:59:59');
    const endRaw = (event.endDate || '').trim();
    const startRaw = (event.date || '').trim();
    let endStr = endRaw;
    if (!endStr && (startRaw.includes(' - ') || startRaw.includes('–') || startRaw.includes(' bis '))) {
        const parts = startRaw.split(/\s+[-–]\s+|\s+bis\s+/i);
        if (parts.length === 2) endStr = parts[1].trim();
    }
    if (endStr) {
        return _resolveDateEnd(endStr);
    }
    return _resolveDateEnd(startRaw);
};

window.formatEventDateBox = function (event) {
    if (!event) return '';
    const startRaw = (event.date || '').trim();
    const endRaw = (event.endDate || '').trim();

    let startStr = startRaw;
    let endStr = endRaw;
    if (!endStr && (startRaw.includes(' - ') || startRaw.includes('–') || startRaw.includes(' bis '))) {
        const parts = startRaw.split(/\s+[-–]\s+|\s+bis\s+/i);
        if (parts.length === 2) {
            startStr = parts[0].trim();
            endStr = parts[1].trim();
        }
    }

    if (endStr) {
        const parsedStart = window.parseFlexDate(startStr);
        const parsedEnd = window.parseFlexDate(endStr);

        if (parsedStart.date && parsedEnd.date) {
            const d1 = parsedStart.date;
            const d2 = parsedEnd.date;
            if (d1.getMonth() === d2.getMonth() && d1.getFullYear() === d2.getFullYear()) {
                const day1 = d1.getDate();
                const day2 = d2.getDate();
                const monthShort = getShortMonthDe(d1);
                return `<span class="event-day" style="font-size: 1.15rem; letter-spacing: -0.5px; white-space: nowrap;">${day1}.–${day2}.</span><span class="event-month">${monthShort}</span>`;
            } else if (d1.getFullYear() !== d2.getFullYear()) {
                const d1Day = d1.getDate();
                const d1Month = getShortMonthDe(d1);
                const y1 = String(d1.getFullYear()).slice(-2);
                const d2Day = d2.getDate();
                const d2Month = getShortMonthDe(d2);
                const y2 = String(d2.getFullYear()).slice(-2);
                return `<span class="event-day" style="font-size: 0.82rem; line-height: 1.2; white-space: nowrap;">${d1Day}. ${d1Month} '${y1}</span><span class="event-weekday" style="font-size: 0.65rem; opacity: 0.75; margin: 2px 0;">BIS</span><span class="event-day" style="font-size: 0.82rem; line-height: 1.2; white-space: nowrap;">${d2Day}. ${d2Month} '${y2}</span>`;
            } else {
                const d1Day = d1.getDate();
                const d1Month = getShortMonthDe(d1);
                const d2Day = d2.getDate();
                const d2Month = getShortMonthDe(d2);
                return `<span class="event-day" style="font-size: 0.88rem; line-height: 1.25; white-space: nowrap;">${d1Day}. ${d1Month}</span><span class="event-weekday" style="font-size: 0.65rem; opacity: 0.75; margin: 2px 0;">BIS</span><span class="event-day" style="font-size: 0.88rem; line-height: 1.25; white-space: nowrap;">${d2Day}. ${d2Month}</span>`;
            }
        } else {
            return `<span class="event-day" style="font-size: 0.8rem; line-height: 1.25;">${startStr}</span><span class="event-weekday" style="font-size: 0.65rem; opacity: 0.75; margin: 2px 0;">BIS</span><span class="event-day" style="font-size: 0.8rem; line-height: 1.25;">${endStr}</span>`;
        }
    }

    const fmt = window.formatFlexDate(startStr);
    if (fmt.type === 'tbd') {
        return `<span class="event-day" style="font-size: 1.8rem;">?</span><span class="event-month">TBD</span>`;
    } else if (fmt.type === 'year') {
        return `<span class="event-day" style="font-size: 1.2rem;">${fmt.day}</span>`;
    } else if (fmt.type === 'month') {
        return `<span class="event-day" style="font-size: 1.1rem;">${fmt.day}</span><span class="event-month">${fmt.month}</span>`;
    } else {
        return `<span class="event-weekday">${fmt.weekday}</span><span class="event-day">${fmt.day}</span><span class="event-month">${fmt.month}</span>`;
    }
};

window.formatEventTimeDisplay = function (event) {
    if (!event) return '';
    const t = (event.time || '').trim();
    const et = (event.endTime || '').trim();
    if (!t && !et) return '';

    const startRaw = (event.date || '').trim();
    const endRaw = (event.endDate || event.end_date || event.enddate || event.bis || '').trim();
    const isMultiDay = endRaw && endRaw !== startRaw;

    const cleanTime = (str) => str.replace(/\s*[Uu]hr\s*$/i, '').trim();

    if (isMultiDay) {
        const parsedStart = window.parseFlexDate(startRaw);
        const parsedEnd = window.parseFlexDate(endRaw);
        const crossesYear = parsedStart.date && parsedEnd.date && parsedStart.date.getFullYear() !== parsedEnd.date.getFullYear();

        const formatShortTag = (p, fallback) => {
            if (p && p.date) {
                const day = p.date.getDate().toString().padStart(2, '0');
                const monthShort = getShortMonthTextDe(p.date);
                const yearStr = crossesYear ? ` '${String(p.date.getFullYear()).slice(-2)}` : '';
                return `${day}. ${monthShort}${yearStr}`;
            }
            return fallback;
        };
        const sTag = formatShortTag(parsedStart, startRaw);
        const eTag = formatShortTag(parsedEnd, endRaw);

        if (t && et) {
            return `🕒 ${sTag} ab ${cleanTime(t)} Uhr – ${eTag} bis ${cleanTime(et)} Uhr`;
        }
        if (t) {
            return `🕒 ${sTag} ab ${cleanTime(t)} Uhr`;
        }
        if (et) {
            return `🕒 ${eTag} bis ${cleanTime(et)} Uhr`;
        }
    }

    if (t && et) {
        return `🕒 ${cleanTime(t)} - ${cleanTime(et)} Uhr`;
    }
    if (t) {
        const suffix = (t.toLowerCase().includes('uhr') || /^[a-zA-Z]/.test(t)) ? '' : ' Uhr';
        return `🕒 ${t}${suffix}`;
    }
    const suffix = (et.toLowerCase().includes('uhr') || /^[a-zA-Z]/.test(et)) ? '' : ' Uhr';
    return `🕒 bis ${et}${suffix}`;
};

window.formatEventModalDateHeader = function (event) {
    if (!event) return '';
    const startRaw = (event.date || '').trim();
    const endRaw = (event.endDate || event.end_date || event.enddate || event.bis || '').trim();

    let startStr = startRaw;
    let endStr = endRaw;
    if (!endStr && (startRaw.includes(' - ') || startRaw.includes('–') || startRaw.includes(' bis '))) {
        const parts = startRaw.split(/\s+[-–]\s+|\s+bis\s+/i);
        if (parts.length === 2) {
            startStr = parts[0].trim();
            endStr = parts[1].trim();
        }
    } else if (!endStr && /^\d{1,2}\.?(\d{1,2}\.?)?\s*[-–]\s*\d{1,2}\.?/.test(startRaw)) {
        const parts = startRaw.split(/\s*[-–]\s*/);
        if (parts.length === 2) {
            startStr = parts[0].trim();
            endStr = parts[1].trim();
        }
    }

    if (endStr) {
        const parsedStart = window.parseFlexDate(startStr);
        const parsedEnd = window.parseFlexDate(endStr);
        if (parsedStart.date && parsedEnd.date) {
            const d1 = parsedStart.date;
            const d2 = parsedEnd.date;
            const m1 = getShortMonthDe(d1);
            const m2 = getShortMonthDe(d2);
            if (d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth()) {
                return `${d1.getDate()}. – ${d2.getDate()}. ${m2} ${d2.getFullYear()}`;
            } else if (d1.getFullYear() === d2.getFullYear()) {
                return `${d1.getDate()}. ${m1} – ${d2.getDate()}. ${m2} ${d2.getFullYear()}`;
            } else {
                return `${d1.getDate()}. ${m1} ${d1.getFullYear()} – ${d2.getDate()}. ${m2} ${d2.getFullYear()}`;
            }
        }
        return `${startStr} – ${endStr}`;
    }

    const parsed = window.parseFlexDate(startStr);
    if (parsed.date) {
        const d = parsed.date;
        return `${d.getDate()}. ${getShortMonthDe(d)} ${d.getFullYear()}`;
    }
    return startRaw;
};

window.formatEventMetaHeader = function (event) {
    if (!event) return '';
    const startRaw = (event.date || '').trim();
    const endRaw = (event.endDate || event.end_date || event.enddate || event.bis || '').trim();
    const isMultiDay = endRaw && endRaw !== startRaw;
    const t = (event.time || '').trim();
    const et = (event.endTime || '').trim();

    const cleanTime = (str) => str.replace(/\s*[Uu]hr\s*$/i, '').trim();

    if (isMultiDay && (t || et)) {
        const parsedStart = window.parseFlexDate(startRaw);
        const parsedEnd = window.parseFlexDate(endRaw);
        const crossesYear = parsedStart.date && parsedEnd.date && parsedStart.date.getFullYear() !== parsedEnd.date.getFullYear();
        const formatShortTag = (p, fallback, incYear) => {
            if (p && p.date) {
                const day = p.date.getDate().toString().padStart(2, '0');
                const monthShort = getShortMonthDe(p.date);
                const yearStr = (incYear || crossesYear) ? ` ${p.date.getFullYear()}` : '';
                return `${day}. ${monthShort}${yearStr}`;
            }
            return fallback;
        };
        const sTag = formatShortTag(parsedStart, startRaw, false);
        const eTag = formatShortTag(parsedEnd, endRaw, true);

        if (t && et) {
            return `🕒 ${sTag} ab ${cleanTime(t)} Uhr – ${eTag} bis ${cleanTime(et)} Uhr`;
        }
        if (t) {
            return `🕒 ${sTag} ab ${cleanTime(t)} Uhr – ${eTag}`;
        }
        if (et) {
            return `🕒 ${sTag} – ${eTag} bis ${cleanTime(et)} Uhr`;
        }
    }

    const dateStr = window.formatEventModalDateHeader ? window.formatEventModalDateHeader(event) : startRaw;
    const timeStr = window.formatEventTimeDisplay ? window.formatEventTimeDisplay(event) : '';
    return [dateStr, timeStr].filter(Boolean).join(' | ');
};

// Backward-compatible parseDate (used everywhere)
window.parseDate = function (dateStr) {
    const parsed = window.parseFlexDate(dateStr);
    return parsed.date || new Date();
};

window.fetchTextWithEncoding = async function (response) {
    if (!response) return '';
    // If already decoded (e.g. from external source), return text directly
    if (response._alreadyDecoded) {
        return await response.text();
    }
    let text = '';
    try {
        const buffer = await response.arrayBuffer();
        try {
            const decoderUTF8 = new TextDecoder('utf-8', { fatal: true });
            text = decoderUTF8.decode(buffer);
        } catch (e) {
            const decoderANSI = new TextDecoder('windows-1252');
            text = decoderANSI.decode(buffer);
        }
    } catch (err) {
        text = await response.text();
    }
    return window.cleanMojibake(text);
};

window.sourcesConfigCache = null;

// parseCSVShared ist weiter unten einmalig definiert (Function Hoisting).

window.loadSourcesConfig = async function () {
    if (window.sourcesConfigCache) return window.sourcesConfigCache;
    window.sourcesConfigCache = {};
    try {
        const res = await fetch('data/sources.csv?t=' + new Date().getTime(), { cache: 'no-store' });
        if (!res.ok) return window.sourcesConfigCache;
        const text = await window.fetchTextWithEncoding(res);
        const rows = parseCSVShared(text);
        for (let i = 1; i < rows.length; i++) {
            const row = rows[i];
            if (row && row.length >= 1) {
                const fname = (row[0] || '').trim();
                const source = row.length >= 2 ? (row[1] || '').trim() : '';
                // Spalte 3 ist in sources.csv die Beschreibung – nur als gid übernehmen, wenn numerisch
                const col3 = row.length >= 3 ? (row[2] || '').trim() : '';
                const gid = /^\d+$/.test(col3) ? col3 : '0';
                if (fname) {
                    window.sourcesConfigCache[fname] = {
                        source: source,
                        gid: gid || '0'
                    };
                }
            }
        }
    } catch (e) {
        console.warn('Could not load sources.csv config:', e);
    }
    return window.sourcesConfigCache;
};

window.fetchCSVSource = async function (localUrl) {
    const cleanPath = localUrl.split('?')[0];
    const parts = cleanPath.split('/');
    const filename = parts[parts.length - 1];

    const sourcesMap = await window.loadSourcesConfig();
    const config = sourcesMap[filename];

    if (config && config.source && config.source.trim() !== '') {
        let remoteUrl = config.source.trim();
        try {
            const sep = remoteUrl.includes('?') ? '&' : '?';
            const fetchUrl = remoteUrl + sep + '_cb=' + Date.now();
            const res = await fetch(fetchUrl, { cache: 'no-store', redirect: 'follow', mode: 'cors' });
            if (res.ok) {
                let text = await res.text();
                text = window.cleanMojibake ? window.cleanMojibake(text) : text;
                if (text && !text.trim().toLowerCase().startsWith('<!doctype html') && !text.trim().toLowerCase().startsWith('<html')) {
                    // Convert comma CSV to semicolon if needed
                    if (text.includes(',') && !text.split('\n')[0].includes(';')) {
                        text = window._convertCommaCsvToSemicolon(text);
                    }
                    return {
                        ok: true,
                        status: 200,
                        _alreadyDecoded: true,
                        text: async () => text,
                        arrayBuffer: async () => new TextEncoder().encode(text).buffer
                    };
                }
            }
        } catch (e) {
            console.warn(`[fetchCSVSource] Error fetching remote source for ${filename}, falling back to local CSV:`, e);
        }
    }

    const separator = localUrl.includes('?') ? '&' : '?';
    const finalLocalUrl = localUrl + (localUrl.includes('t=') ? '' : separator + 't=' + new Date().getTime());
    const fallbackRes = await fetch(finalLocalUrl, { cache: 'no-store' });
    if (!fallbackRes.ok) return fallbackRes;

    // Check if the fallback response is actually an HTML error page
    const contentType = fallbackRes.headers.get('content-type');
    if (contentType && contentType.includes('text/html')) {
        console.error(`[fetchCSVSource] Expected CSV but received HTML for ${localUrl}`);
        throw new Error(`Expected CSV but received HTML for ${localUrl}`);
    }

    return fallbackRes;
};

// Convert comma-separated CSV to semicolon-separated (for external CSV sources)
window._convertCommaCsvToSemicolon = function (text) {
    const lines = text.split(/\r?\n/);
    const result = [];
    for (const line of lines) {
        if (!line.trim()) { result.push(''); continue; }
        // Parse comma-separated fields respecting quotes
        const fields = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (inQuotes) {
                if (ch === '"') {
                    if (i + 1 < line.length && line[i + 1] === '"') {
                        current += '"';
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    current += ch;
                }
            } else {
                if (ch === '"') {
                    inQuotes = true;
                } else if (ch === ',') {
                    fields.push(current);
                    current = '';
                } else {
                    current += ch;
                }
            }
        }
        fields.push(current);
        // Re-join with semicolons, quoting fields that contain semicolons
        result.push(fields.map(f => f.includes(';') ? '"' + f.replace(/"/g, '""') + '"' : f).join(';'));
    }
    return result.join('\n');
};

window.formatTextContent = function (text) {
    if (!text) return '';
    text = window.cleanMojibake(text);
    if (/<[a-z][\s\S]*>/i.test(text)) return text;
    let formattedText = text.replace(/((?:https?:\/\/|www\.)[^\s]+)/g, function (url) {
        let punctuation = '';
        if (url.match(/[.,;!?)]$/)) {
            punctuation = url.slice(-1);
            url = url.slice(0, -1);
        }
        let href = url;
        if (href.startsWith('www.')) {
            href = 'https://' + href;
        }
        return `<a href="${href}" target="_blank" style="color: var(--accent-color); text-decoration: underline;">${url}</a>${punctuation}`;
    });
    const paragraphs = formattedText.split(/\r?\n\r?\n/);
    if (paragraphs.length > 1) {
        return paragraphs.map(p => `<p style="margin-bottom: 1rem;">${p.replace(/\r?\n/g, '<br>')}</p>`).join('');
    }
    return formattedText.replace(/\r?\n/g, '<br>');
};

/**
 * HTML zu reinem Text.
 *
 * @param {string} html
 * @param {{absaetze?: boolean}} [optionen]
 *        absaetze: true  -> Blockelemente hinterlassen einen Zeilenumbruch,
 *                           die Gliederung des Textes bleibt also erhalten.
 *        absaetze: false -> alles wird zu einer Zeile (Voreinstellung, fuer
 *                           Kurzinfos, Meta-Beschreibungen und Aehnliches).
 *
 * \u2550\u2550 WARUM DIE UNTERSCHEIDUNG \u2550\u2550
 * Bisher wurde jedes Element - ob Absatz oder <strong> mitten im Satz - durch
 * ein Leerzeichen ersetzt. Fuer eine einzeilige Kurzinfo ist das richtig. In
 * der News-Kachel entstand daraus aber ein Fliesstext ohne Gliederung: Auf
 * "...um 14:00 Uhr statt." folgte unmittelbar "Wichtigste Eckdaten", darauf
 * ohne Absetzung die drei Aufzaehlungspunkte. Im Detailfenster stehen genau
 * diese Teile als eigene Absaetze und Listeneintraege - die Vorschau warf die
 * Struktur weg, die der Artikel hat.
 *
 * Die Elemente sind deshalb jetzt nach ihrer Art getrennt: Bloecke brechen um,
 * Inline-Elemente (strong, em, a, span ...) trennen nur mit Leerzeichen. Vorher
 * lagen em/i/small/label faelschlich in der Blockgruppe.
 */
window.stripHtml = function (html, optionen) {
    if (!html) return '';
    const absaetze = !!(optionen && optionen.absaetze);
    const umbruch = absaetze ? '\n' : ' ';
    const tmp = document.createElement("DIV");

    // Tabellenzellen trennen mit Mittelpunkt, sonst kleben Werte zusammen
    // ("18000 - 1188Az"). Zeilen brechen um wie andere Bloecke auch.
    tmp.innerHTML = html
        // Auch VOR einem oeffnenden Blockelement trennen.
        //
        // Sonst haengt alles zusammen, was nicht selbst in einem Block steht.
        // Eine Tabelle direkt zwischen zwei Absaetzen ist der typische Fall:
        // </p> brachte den Umbruch davor, <p> davor aber keinen dahinter - der
        // Tabellenhinweis klebte am folgenden Absatz.
        //
        // Der Umbruch wird VOR das Tag gesetzt, nicht anstelle: Wird das Tag
        // entfernt, verliert der Parser die Struktur, und Zellen ohne Tabelle
        // fallen aus dem Baum. table/tr stehen bewusst nicht in der Liste -
        // Text zwischen Tabellenzeilen wuerde der Parser nach vorn verschieben.
        .replace(/<(p|div|li|h[1-6]|ul|ol|blockquote|figure|section|article)\b/gi, umbruch + '<$1')
        .replace(/<\/(td|th)>/gi, ' \u00b7 ')
        .replace(/<\/(tr|thead|tbody|table|caption)>/gi, umbruch)
        .replace(/<\/(figure|figcaption|blockquote|dd|dt|section|article|header|footer|tfoot)>/gi, umbruch)
        .replace(/<br\s*[\/]?>|<\/(p|div|li|h[1-6])>/gi, umbruch)
        .replace(/<\/(em|i|small|label|span|strong|b|a)>/gi, ' ');

    let text = (tmp.textContent || tmp.innerText || "");

    if (absaetze) {
        // Leerraum glaetten, aber Zeilenumbrueche stehen lassen. \s wuerde sie
        // mitnehmen - deshalb "alles ausser Zeilenumbruch".
        text = text
            .replace(/[^\S\n]+/g, ' ')
            .replace(/[^\S\n]*\n[^\S\n]*/g, '\n')
            // Genau EIN Umbruch je Blockgrenze.
            //
            // Jeder Block liefert zwei: einen vor dem oeffnenden Tag, einen
            // nach dem schliessenden. Ein Absatz waere damit von einem
            // Listeneintrag nicht zu unterscheiden - beide kaemen auf zwei.
            // Statt eine Trennung vorzutaeuschen, die es nicht gibt, wird
            // einheitlich auf einen zusammengezogen.
            .replace(/\n{2,}/g, '\n')
            .replace(/[^\S\n]*\u00b7[^\S\n]*(\u00b7[^\S\n]*)+/g, ' \u00b7 ')
            // Trenner am Zeilenanfang oder -ende haengen in der Luft: Die
            // letzte Tabellenzelle einer Zeile hat keinen Nachbarn mehr.
            .replace(/[^\S\n]*\u00b7[^\S\n]*(?=\n)/g, '')
            .replace(/(^|\n)[^\S\n]*\u00b7[^\S\n]*/g, '$1');
    } else {
        text = text
            .replace(/\s+/g, ' ')
            .replace(/\s*\u00b7\s*(\u00b7\s*)+/g, ' \u00b7 ');
    }

    return text
        .replace(/^\s*\u00b7\s*|\s*\u00b7\s*$/g, '')
        // \u2500\u2500 Leerzeichen aus dem Entfernen der Elemente wieder einsammeln \u2500\u2500
        // Jedes schliessende Inline-Element hinterlaesst eines. Endet es
        // unmittelbar vor einem Satzzeichen, entsteht "vorverlegt ."; endet es
        // vor einem angehaengten Wortteil, entsteht "SMM -Wettkampf". Beides
        // stand schon vorher so in den Kacheln.
        // Der Gedankenstrich mit Leerzeichen ("Rhy 1 \u2013 Riehen 5") bleibt
        // unangetastet: Die Regel greift nur beim kurzen Bindestrich, der
        // direkt an einem Wort klebt.
        .replace(/[^\S\n]+([,.;:!?\u00bb)\]])/g, '$1')
        .replace(/([\u00ab(\[])[^\S\n]+/g, '$1')
        .replace(/[^\S\n]+-(?=[^\s\-])/g, '-')
        .trim();
};

/**
 * Liefert den Vorschautext einer News/eines Termins fuer die Kachel (als HTML).
 * Tabellen und Bilder werden NICHT als Text eingeblendet, weil sie in der
 * kleinen Kachel unleserlich bzw. gar nicht darstellbar sind. Stattdessen
 * erscheint an genau der Stelle, an der sie im Fliesstext stehen, ein
 * kursiver Platzhalter. Bildunterschriften bleiben als Text erhalten.
 * Das Original sieht man beim Klick im Modal.
 */
window.getPreviewText = function (content, options) {
    if (!content) return '';
    const opts = options || {};
    const formatted = window.formatTextContent ? window.formatTextContent(content) : content;

    const tmp = document.createElement('div');
    tmp.innerHTML = formatted;

    const HINT_TABLE = '<span class="preview-media-hint">\ud83d\udcca Tabelle \u2013 zum Ansehen klicken</span>';
    const HINT_IMAGE = '<span class="preview-media-hint">\ud83d\uddbc\ufe0f Bild \u2013 zum Ansehen klicken</span>';
    const HINT_IMAGES = '<span class="preview-media-hint">\ud83d\uddbc\ufe0f Bilder \u2013 zum Ansehen klicken</span>';
    const HINT_GALLERY = '<span class="preview-media-hint">\ud83d\uddbc\ufe0f Bildergalerie \u2013 zum Ansehen klicken</span>';
    const HINT_VIDEO = '<span class="preview-media-hint">\u25b6\ufe0f Video \u2013 zum Ansehen klicken</span>';

    // Marker aus sichtbaren Zeichen: stripHtml entfernt Steuerzeichen.
    const M_TABLE = '@@PLATZHALTERTABELLE@@';
    const M_IMAGE = '@@PLATZHALTERBILD@@';
    const M_VIDEO = '@@PLATZHALTERVIDEO@@';

    const replaceWithMarker = (el, marker) => {
        const placeholder = document.createElement('span');
        placeholder.textContent = ' ' + marker + ' ';
        el.parentNode.replaceChild(placeholder, el);
    };

    // Tabellen an ihrer Position markieren
    tmp.querySelectorAll('table').forEach(t => replaceWithMarker(t, M_TABLE));

    // Videos/Einbettungen separat kennzeichnen (nicht als "Bild")
    tmp.querySelectorAll('video, iframe, embed, object').forEach(el => replaceWithMarker(el, M_VIDEO));

    // Bilder an ihrer Position markieren. Bei <figure> nur das <img> ersetzen,
    // damit eine vorhandene Bildunterschrift als Text erhalten bleibt.
    tmp.querySelectorAll('img, picture, svg').forEach(el => replaceWithMarker(el, M_IMAGE));

    // Mit Gliederung: Absaetze, Ueberschriften und Aufzaehlungspunkte behalten
    // ihre Trennung. Sie wird am Ende zu <br> - die Kachel zeigt damit
    // dieselbe Struktur wie der Artikel, nur gekuerzt.
    const plain = window.stripHtml(tmp.innerHTML, { absaetze: true });

    // Fliesstext escapen, da das Ergebnis als HTML eingesetzt wird
    const esc = (s) => String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    let text = plain;

    // Mehrere gleiche Platzhalter direkt hintereinander zu einem zusammenfassen.
    // Bei Bildern zusaetzlich merken, ob es mehrere waren (-> "Bilder").
    // Die Muster verlangen ausdruecklich einen ZWEITEN Platzhalter, bevor sie
    // zugreifen. Vorher genuegte bei Tabelle und Video schon einer, und das
    // angehaengte \s* schluckte den Zeilenumbruch dahinter: Aus
    //     Die Ergebnisse: / [Tabelle] / Damit steht Rhy 1 auf Rang 3.
    // wurde "[Tabelle] Damit steht Rhy 1 auf Rang 3." in einer Zeile. Solange
    // die Vorschau einzeilig war, fiel das nicht auf.
    let multipleImages = false;
    text = text.replace(
        /@@PLATZHALTERBILD@@(?:[\s\u00b7]*@@PLATZHALTERBILD@@)+/g,
        () => { multipleImages = true; return M_IMAGE; }
    );
    text = text.replace(/@@PLATZHALTERTABELLE@@(?:[\s\u00b7]*@@PLATZHALTERTABELLE@@)+/g, M_TABLE);
    text = text.replace(/@@PLATZHALTERVIDEO@@(?:[\s\u00b7]*@@PLATZHALTERVIDEO@@)+/g, M_VIDEO);

    // Leerraum glaetten, bevor die Hinweise eingesetzt werden - Umbrueche
    // ueberleben, sie sind ab hier bedeutungstragend.
    text = text
        .replace(/[^\S\n]+/g, ' ')
        .replace(/[^\S\n]*\n[^\S\n]*/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    // Platzhalter sauber vom umgebenden Text abtrennen. Steht einer am
    // Zeilenanfang, bleibt er dort - deshalb kein \s, das den Umbruch fraesse.
    [M_TABLE, M_IMAGE, M_VIDEO].forEach(m => {
        text = text.replace(new RegExp('[^\\S\\n]*' + m + '[^\\S\\n]*', 'g'), ' ' + m + ' ');
    });
    text = text.replace(/[^\S\n]*\n[^\S\n]*/g, '\n').trim();

    // Bild-Hinweis passend zur Anzahl waehlen. Steht ohnehin eine
    // Galerie-Spalte am Beitrag, wird von "Bildergalerie" gesprochen.
    const imageHint = opts.hasGallery
        ? HINT_GALLERY
        : (multipleImages ? HINT_IMAGES : HINT_IMAGE);

    let html = esc(text)
        .split(M_TABLE).join(HINT_TABLE)
        .split(M_VIDEO).join(HINT_VIDEO)
        .split(M_IMAGE).join(imageHint);

    // Galerie aus der CSV-Spalte: Hinweis anhaengen, falls im Text selbst
    // kein Bild vorkam (sonst steht der Hinweis bereits an richtiger Stelle).
    if (opts.hasGallery && html.indexOf(HINT_GALLERY) === -1) {
        html = html ? `${html} ${HINT_GALLERY}` : HINT_GALLERY;
    }

    // Umbrueche zuletzt zu <br> - jede Grenze bekommt genau einen.
    //
    // Absatzgrenzen bewusst NICHT staerker abgesetzt: Die Kachel zeigt je nach
    // Ansicht 3 bis 14 Zeilen. Eine davon als Leerzeile zu opfern, kostet mehr
    // Inhalt als die feinere Gliederung wert ist. Ein zusaetzliches Element mit
    // halber Zeilenhoehe waere die Alternative gewesen - es sitzt hier aber in
    // einem -webkit-box mit Zeilenbegrenzung, und dort verhalten sich fremde
    // Blockelemente unzuverlaessig.
    return html.trim().replace(/\n+/g, '<br>');
};

window.formatImageUrl = function (imgUrl) {
    if (!imgUrl || typeof imgUrl !== 'string') return '';
    let url = imgUrl.trim().replace(/\\/g, '/');

    if (url.startsWith('/assets/')) {
        url = '.' + url;
    } else if (url.startsWith('assets/')) {
        url = './' + url;
    }

    // Vermeide Doppel-Encoding von bereits encodierten URLs (Cloudinary etc.)
    if (url.startsWith('http') || url.includes('%')) {
        return url;
    }

    return encodeURI(url);
};

function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    const themeToggle = document.getElementById('theme-toggle');

    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        if (themeToggle) themeToggle.checked = true;
    }

    if (themeToggle) {
        themeToggle.addEventListener('change', (e) => {
            if (e.target.checked) {
                document.body.classList.add('light-theme');
                localStorage.setItem('theme', 'light');
            } else {
                document.body.classList.remove('light-theme');
                localStorage.setItem('theme', 'dark');
            }
        });
    }
}

function initHamburger() {
    const hamburger = document.getElementById('hamburger');
    const navLinks = document.getElementById('nav-links');
    if (hamburger && navLinks) {
        hamburger.addEventListener('click', (e) => {
            hamburger.classList.toggle('active');
            navLinks.classList.toggle('active');
            if (navLinks.classList.contains('active')) {
                document.body.style.overflow = 'hidden';
            } else {
                document.body.style.overflow = '';
            }
        });
        navLinks.addEventListener('click', (e) => {
            const anchor = e.target.closest('a');
            if (anchor && !anchor.classList.contains('dropdown-toggle')) {
                hamburger.classList.remove('active');
                navLinks.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
        // Menü schließen, wenn außerhalb geklickt wird
        document.addEventListener('click', (e) => {
            if (navLinks.classList.contains('active') && !navLinks.contains(e.target) && !hamburger.contains(e.target)) {
                hamburger.classList.remove('active');
                navLinks.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }
}

window.globalInfoData = null;

function parseCSVShared(text) {
    if (!text) return [];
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
            else if (char === '\n' || char === '\r') {
                if (char === '\r' && i + 1 < text.length && text[i + 1] === '\n') i++;
                row.push(current);
                if (row.some(field => field.trim() !== '')) result.push(row);
                row = [];
                current = '';
            } else { current += char; }
        }
    }
    if (current || row.length > 0) {
        row.push(current);
        if (row.some(field => field.trim() !== '')) result.push(row);
    }
    return result;
}

// Liest die Bankverbindungs-Daten aus info.csv (einfache Textzellen bank.ch / bank.de,
// oder – rückwärtskompatibel – das alte HTML-Feld legal.bankverbindung).
window.getBankInfo = function (info) {
    const bank = (info && (info.bank || info.Bank)) || {};
    const legal = (info && (info.legal || info.Legal)) || {};
    return {
        ch: String(bank.ch || bank.CH || '').trim(),
        de: String(bank.de || bank.DE || '').trim(),
        legacy: String(legal.bankverbindung || legal.Bankverbindung || (info && (info.bankverbindung || info.Bankverbindung)) || '').trim()
    };
};

window.renderGlobalFooter = function (info) {
    if (!info) return;

    // Bankverbindungs-Link im Footer nur zeigen, wenn in info.csv Inhalt hinterlegt ist
    const bankInfo = window.getBankInfo(info);
    const hasBank = bankInfo.ch !== '' || bankInfo.de !== '' || bankInfo.legacy !== '';
    const bankSep = document.getElementById('footer-bank-sep');
    if (bankSep) bankSep.style.display = hasBank ? 'inline' : 'none';

    const contactContainer = document.getElementById('footer-contact-container');
    if (contactContainer && info.contact) {
        let emails = info.contact.email ? info.contact.email.split(';').map(e => `<a href="mailto:${e.trim()}">${e.trim()}</a>`).join('<br>') : '';
        let phones = info.contact.phone || '';
        contactContainer.innerHTML = `
            ${emails ? `<p>${emails}</p>` : ''}
            ${phones ? `<p>${phones}</p>` : ''}
            ${emails ? `<p><button type="button" class="btn btn-secondary kontakt-footer-btn" onclick="openKontaktModal()">✉️ Nachricht schreiben</button></p>` : ''}
        `;

        // ?kontakt in der Adresse oeffnet das Formular direkt - praktisch fuer
        // einen Link in einer Mail oder auf einem Flyer. Nur einmal: Auf der
        // Startseite wird der Footer zweimal gezeichnet.
        if (!window.kontaktAusAdresseGeprueft) {
            window.kontaktAusAdresseGeprueft = true;
            if (new URLSearchParams(location.search).has('kontakt')) {
                setTimeout(function () { window.openKontaktModal(); }, 0);
            }
        }
    }

    const copyrightLine = document.getElementById('footer-copyright-line');
    const copyrightText = info?.footer?.copyright || info?.Footer?.copyright || info?.Footer?.Copyright || info?.footer?.Copyright || info?.copyright || info?.Copyright;
    if (copyrightLine && copyrightText && copyrightText.trim() !== '') {
        copyrightLine.innerHTML = copyrightText;
    } else {
        const yearEl = document.getElementById('current-year');
        const nameEl = document.getElementById('footer-club-name');
        if (yearEl) yearEl.textContent = new Date().getFullYear();
        if (nameEl && info.clubName) nameEl.textContent = info.clubName;
    }
};

window.getOrFetchEventsForBadge = async function () {
    if (window.cachedEventsDataForBadge) return window.cachedEventsDataForBadge;
    if (typeof globalEventsData !== 'undefined' && Array.isArray(globalEventsData) && globalEventsData.length > 0) {
        window.cachedEventsDataForBadge = globalEventsData;
        return window.cachedEventsDataForBadge;
    }
    let eventsData = [], geladen = false;
    try {
        const evResp = await window.fetchCSVSource('data/events.csv');
        if (evResp.ok) {
            geladen = true;
            const evText = await window.fetchTextWithEncoding(evResp);
            const evRows = parseCSVShared(evText);
            if (evRows.length > 1) {
                for (let i = 1; i < evRows.length; i++) {
                    const obj = {};
                    evRows[0].forEach((h, idx) => {
                        const header = (h || '').trim();
                        if (header) {
                            const val = (evRows[i][idx] || '').trim();
                            obj[header] = val;
                            obj[header.toLowerCase()] = val;
                        }
                    });
                    eventsData.push(obj);
                }
            }
        }
    } catch (e) { geladen = false; }
    // Fehlgeschlagen: nicht merken und null melden - sonst hiesse es "18-20 Uhr", obwohl abgesagt sein kann.
    if (!geladen) return null;
    window.cachedEventsDataForBadge = eventsData;
    return eventsData;
};

window.loadGlobalInfoAndFooter = async function () {
    try {
        const response = await window.fetchCSVSource('data/info.csv');
        if (!response.ok) return;
        const text = await window.fetchTextWithEncoding(response);
        const rows = parseCSVShared(text);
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
        window.globalInfoData = info;
        window.renderGlobalFooter(info);

        const eventsData = await window.getOrFetchEventsForBadge();
        window.initTodayStatusBadge(info, eventsData);
    } catch (e) {
        console.warn('Could not load global info for footer:', e);
    }
};

window.formatCompactTodayTime = function (text) {
    if (!text) return '';
    let t = String(text).trim();

    // 1. Zeiträume mit - oder – oder bis formatieren und ungerade/gerade Minuten beachten
    // Nur "Uhr" anhängen, wenn vorher in dem Match auch tatsächlich "Uhr" stand!
    t = t.replace(/(\b\d{1,2}(?::\d{2})?\b)\s*(?:[-–]|bis)\s*(\b\d{1,2}(?::\d{2})?\b)(?:\s*Uhr)?/gi, (full, start, end) => {
        const s = start.replace(/:00$/, '');
        const e = end.replace(/:00$/, '');
        const hasUhr = /uhr/i.test(full);
        return `${s}-${e}${hasUhr ? ' Uhr' : ''}`;
    });

    // 2. Einzelzeiten wie "ab 18:00 Uhr" oder "18:00 Uhr" kappen falls :00
    t = t.replace(/\b(\d{1,2}):00\b(?:\s*Uhr)?/gi, (full, hour) => {
        if (/uhr/i.test(full)) return `${hour} Uhr`;
        return `${hour}`;
    });

    // 3. Doppelte "Uhr & ... Uhr" zusammenfassen zu "17-19 & 20-22 Uhr"
    t = t.replace(/(Uhr\s*&\s*\d{1,2}(?::\d{2})?[-–]\d{1,2}(?::\d{2})?)\s*Uhr/gi, '$1 Uhr');

    return t.trim();
};

// Kanonische Version (einheitlich auf allen Seiten): leer/fehlend = false.
window.isYes = function (val) {
    if (val === undefined || val === null || String(val).trim() === '') return false;
    const str = String(val).trim().toLowerCase();
    return str === 'ja' || str === 'j' || str === 'yes' || str === 'y' || str === '1' || str === 'true' || str === 'x' || str === 'ch' || str === 'de';
};

window.resolveStatusOrColor = function (statusRaw, textRaw) {
    const s = String(statusRaw || '').trim();
    const sLower = s.toLowerCase();
    const tLower = String(textRaw || '').trim().toLowerCase();

    if (sLower === 'rot' || sLower === 'red' || sLower === 'closed' || sLower === 'nein' || sLower === 'geschlossen' || sLower === 'ausfall') {
        return { isClosed: true, customColor: null };
    }
    if (sLower === 'grün' || sLower === 'green' || sLower === 'open' || sLower === 'ja' || sLower === 'geöffnet') {
        return { isClosed: false, customColor: null };
    }

    if (s !== '') {
        const parsedColor = window.parseEventColor ? window.parseEventColor(s) : s;
        if (parsedColor) {
            const isRedColor = /^(#f00|#ff0000|#ef4444|#dc2626|#b91c1c|#f43f5e|#e11d48|#e11|#c00|#900|crimson|darkred|firebrick|tomato|rgb\(\s*25[0-5]\s*,\s*\d+\s*,\s*\d+\s*\))$/i.test(parsedColor) ||
                (sLower.includes('red') && !sLower.includes('green'));

            const isGreenColor = /^(#0f0|#00ff00|#10b981|#059669|#22c55e|#16a34a|#15803d|rgb\(\s*\d+\s*,\s*(?:1[0-9]{2}|2[0-5][0-9]|[5-9][0-9])\s*,\s*\d+\s*\)|lime|forestgreen)$/i.test(parsedColor) ||
                (sLower.includes('green') && !sLower.includes('red'));

            let isClosed = isRedColor;
            if (!isRedColor && !isGreenColor) {
                isClosed = /geschlossen|fällt aus|kein\s*\S*schach|sommerpause|ferien|abgesagt/i.test(tLower);
            }

            return {
                isClosed: isClosed,
                customColor: parsedColor
            };
        }
    }

    const isClosedText = /geschlossen|fällt aus|kein\s*\S*schach|sommerpause|ferien|abgesagt/i.test(tLower);
    return { isClosed: isClosedText, customColor: null };
};

// Hilfsfunktion: Prüft ob ein "kein Schach"-Event aus events.csv heute eine Trainingsgruppe betrifft
window.findClosingEvent = function (training, eventsData) {
    if (!eventsData || !Array.isArray(eventsData) || eventsData.length === 0) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const trainingCountry = (training.country || '').trim().toUpperCase();

    for (const event of eventsData) {
        const color = (event.color || '').trim().toLowerCase();
        const title = (event.title || '').toLowerCase();

        // 1. Ist es ein Ausfall-Event?
        //    Primär: rote Farbe (red, rot, oder roter Hex-Code)
        const isRed = color === 'red' || color === 'rot' ||
            /^#(f00|ff0000|ef4444|dc2626|b91c1c|f43f5e|e11d48|e11|c00|900)$/i.test(event.color || '');
        //    Fallback (nur ohne Color): Titel enthält "kein" UND "schach"
        const isTextClosed = !color && title.includes('kein') && title.includes('schach');

        if (!isRed && !isTextClosed) continue;

        // 2. Betrifft es heute? (date <= heute <= endDate)
        const startStr = (event.date || '').trim();
        if (!startStr) continue;
        const start = window.parseDate(startStr);
        start.setHours(0, 0, 0, 0);
        const endStr = (event.endDate || event.enddate || '').trim();
        const end = endStr ? window.parseDate(endStr) : new Date(start);
        end.setHours(0, 0, 0, 0);
        if (today < start || today > end) continue;

        // 3. Land-Matching: Event-Category vs. Training-Country
        const categories = (event.category || '').split(',').map(c => c.trim().toUpperCase());
        const eventCountry = categories.find(c => c === 'DE' || c === 'CH') || '';

        // Kein Land im Event → betrifft ALLE Gruppen
        // Land im Event → nur Gruppen mit gleichem Land
        if (eventCountry && trainingCountry && eventCountry !== trainingCountry) continue;

        return event; // Treffer!
    }
    return null;
};

/* Bleibt die Seite ueber Mitternacht offen, stimmt "Heute" nicht mehr: beim Zurueckkehren neu bestimmen. */
document.addEventListener('visibilitychange', function () {
    if (document.hidden || !window.heuteAnzeigeTag || window.heuteAnzeigeTag === new Date().toDateString() || !window.globalInfoData) return;
    window.cachedEventsDataForBadge = null;
    window.initTodayStatusBadge(window.globalInfoData, []);
});

window.initTodayStatusBadge = function (info, eventsData) {
    const badge = document.getElementById('nav-today-badge');
    if (!badge || !info) return;

    /* Ohne Termine laesst sich nicht sagen, ob heute gespielt wird: Ein Ausfall steht nur dort.
       app.js ruft auf Unterseiten (?page=...) mit einer leeren Liste auf, weil es die Termine
       noch nicht gesetzt hat. Kam dieser Aufruf zuletzt (langsame Verbindung), stand am 24.12.2026
       "18-20 Uhr" statt "kein Freizeitschach". Leer heisst darum: selbst nachsehen. */
    const global = typeof globalEventsData !== 'undefined' ? globalEventsData : null;
    const eventsList = [eventsData, window.cachedEventsDataForBadge, global].find(l => l && l.length) || window.cachedEventsDataForBadge;
    window.heuteAnzeigeTag = new Date().toDateString();
    if (eventsList) window.cachedEventsDataForBadge = eventsList;
    else if (!String(info.todayOverrideText || info.todayoverridetext || info.todayOverride || info.todayoverride || info.today_override || '').trim()) {   // von Hand gesetzter Text braucht keine Termine
        if (eventsData === null) { badge.classList.add('hidden'); return; }   // Laden gescheitert: lieber nichts behaupten
        window.getOrFetchEventsForBadge().then(l => window.initTodayStatusBadge(info, l));
        return;
    }

    let showFlag = info.showTodayStatus !== undefined ? info.showTodayStatus : (info.showtodaystatus !== undefined ? info.showtodaystatus : (info.show_today_status !== undefined ? info.show_today_status : 'ja'));
    if (showFlag === undefined || showFlag === null || String(showFlag).trim() === '') showFlag = 'ja'; // leer = Badge anzeigen (Default)
    if (!window.isYes(showFlag)) {
        badge.classList.add('hidden');
        return;
    }

    /* Text, wenn heute nichts stattfindet. Steht im Infoblatt unter
       "todayClosedText" - fehlt die Zeile oder ist sie leer, gilt die Vorgabe.
       Frueher stand hier fest "kein Schach"; das klang, als ruhe der ganze
       Verein, obwohl nur das Freizeitschach gemeint war. */
    const geschlossenText = String(
        info.todayClosedText !== undefined ? info.todayClosedText :
            (info.todayclosedtext !== undefined ? info.todayclosedtext : '')
    ).trim() || 'kein Freizeitschach';

    const overrideRaw = (
        info.todayOverrideText !== undefined ? info.todayOverrideText :
            (info.todayoverridetext !== undefined ? info.todayoverridetext :
                (info.todayOverride !== undefined ? info.todayOverride :
                    (info.todayoverride !== undefined ? info.todayoverride :
                        (info.today_override !== undefined ? info.today_override : ''))))
    ).trim();

    if (overrideRaw !== '') {
        let overrideText = window.formatTextContent ? window.stripHtml(window.formatTextContent(overrideRaw)) : overrideRaw;
        const statusRaw = (
            info.todayOverrideStatus !== undefined ? info.todayOverrideStatus :
                (info.todayoverridestatus !== undefined ? info.todayoverridestatus :
                    (info.todayOverrideColor !== undefined ? info.todayOverrideColor : ''))
        ).trim();

        const statusRes = window.resolveStatusOrColor(statusRaw, overrideText);
        const isClosed = statusRes.isClosed;
        const colorStyle = statusRes.customColor ? ` style="color: ${statusRes.customColor} !important;"` : '';

        badge.className = `nav-today-badge ${isClosed ? 'closed' : 'open'}`;
        if (overrideText.toLowerCase().startsWith('heute:')) {
            overrideText = overrideText.substring(6).trim();
        }
        const compactStatus = window.formatCompactTodayTime(overrideText);
        badge.innerHTML = `<span class="today-label">Heute:</span> <span class="today-time ${isClosed ? 'closed' : 'open'}"${colorStyle}>${compactStatus}</span>`;
        badge.classList.remove('hidden');
        return;
    }

    const trainings = [];
    if (info.training) {
        if (Array.isArray(info.training)) {
            trainings.push(...info.training);
        } else if (typeof info.training === 'object') {
            Object.values(info.training).forEach(t => {
                if (t && typeof t === 'object') trainings.push(t);
            });
        }
    }

    const daysMap = {
        0: /sonntag|sonntags|\bso\b/i,
        1: /montag|montags|\bmo\b/i,
        2: /dienstag|dienstags|\bdi\b/i,
        3: /mittwoch|mittwochs|\bmi\b/i,
        4: /donnerstag|donnerstags|\bdo\b/i,
        5: /freitag|freitags|\bfr\b/i,
        6: /samstag|samstags|\bsa\b/i
    };
    const todayDayNum = new Date().getDay();
    const todayRegex = daysMap[todayDayNum];

    const matchedTimes = [];
    let hasOverrideForToday = false;
    let isClosedOverride = false;
    let overrideCustomColor = null;

    trainings.forEach(t => {
        const str = `${t.group || ''} ${t.time || ''}`;
        if (todayRegex && todayRegex.test(str)) {
            const tOverride = (
                t.overridetext !== undefined ? t.overridetext :
                    (t.overrideText !== undefined ? t.overrideText :
                        (t.override !== undefined ? t.override : ''))
            ).trim();

            if (tOverride !== '') {
                hasOverrideForToday = true;
                const tStatusRaw = (
                    t.overridestatus !== undefined ? t.overridestatus :
                        (t.overrideStatus !== undefined ? t.overrideStatus :
                            (t.overridecolor !== undefined ? t.overridecolor :
                                (t.status !== undefined ? t.status : '')))
                ).trim();

                const cleanedOverride = window.stripHtml ? window.stripHtml(window.formatTextContent(tOverride)) : tOverride;
                const statusRes = window.resolveStatusOrColor(tStatusRaw, cleanedOverride);
                if (statusRes.isClosed) isClosedOverride = true;
                if (statusRes.customColor && !overrideCustomColor) overrideCustomColor = statusRes.customColor;

                let oText = cleanedOverride;
                if (oText.toLowerCase().startsWith('heute:')) {
                    oText = oText.substring(6).trim();
                }
                matchedTimes.push(oText);
            } else {
                // NEU: Prüfe ob ein Event aus events.csv diese Trainingsgruppe heute als geschlossen markiert
                const closingEvent = window.findClosingEvent(t, eventsList);
                if (closingEvent) {
                    hasOverrideForToday = true;
                    isClosedOverride = true;
                    matchedTimes.push(geschlossenText);
                } else {
                    const timeStr = t.time || '';
                    const cleanedTime = window.stripHtml ? window.stripHtml(window.formatTextContent(timeStr)) : timeStr;
                    const timeMatch = cleanedTime.match(/(\d{1,2}(?::\d{2})?\s*(?:[-–]|bis)\s*\d{1,2}(?::\d{2})?(?:\s*Uhr)?|ab\s*\d{1,2}(?::\d{2})?(?:\s*Uhr)?)/i);
                    if (timeMatch) {
                        matchedTimes.push(timeMatch[1].replace(/bis/i, '-').trim());
                    } else {
                        matchedTimes.push(cleanedTime.split('\n')[0].trim());
                    }
                }
            }
        }
    });

    if (matchedTimes.length > 0) {
        const colorStyle = overrideCustomColor ? ` style="color: ${overrideCustomColor} !important;"` : '';
        if (hasOverrideForToday && isClosedOverride) {
            badge.className = 'nav-today-badge closed';
            const compactStatus = window.formatCompactTodayTime(matchedTimes.join(' & '));
            badge.innerHTML = `<span class="today-label">Heute:</span> <span class="today-time closed"${colorStyle}>${compactStatus}</span>`;
        } else {
            badge.className = 'nav-today-badge open';
            const compactStatus = window.formatCompactTodayTime(matchedTimes.join(' & '));
            badge.innerHTML = `<span class="today-label">Heute:</span> <span class="today-time open"${colorStyle}>${compactStatus}</span>`;
        }
    } else {
        badge.className = 'nav-today-badge closed';
        badge.innerHTML = `<span class="today-label">Heute:</span> <span class="today-time closed">${geschlossenText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span>`;
    }
    badge.classList.remove('hidden');
};

// Baut die Bankverbindungs-Anzeige (2 Umschalt-Knöpfe CH/DE) aus einfachen Textzellen.
// Jede Zelle: 1. Zeile = Überschrift, weitere Zeilen = je eine Angabe (z. B. "IBAN: ...").
window.buildBankHtml = function (info) {
    const bankInfo = window.getBankInfo ? window.getBankInfo(info) : { ch: '', de: '', legacy: '' };
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const parseBlock = (raw) => {
        if (!raw) return null;
        const lines = String(raw).split(/\r?\n/).map(l => l.trim()).filter(l => l !== '');
        if (lines.length === 0) return null;
        const title = esc(lines[0]);
        const body = lines.slice(1).map(l => {
            const idx = l.indexOf(':');
            if (idx > 0) return `<strong>${esc(l.slice(0, idx + 1))}</strong> ${esc(l.slice(idx + 1).trim())}`;
            return esc(l);
        }).join('<br>');
        return { title, body };
    };

    // Rückwärtskompatibel: altes HTML-Feld legal.bankverbindung direkt ausgeben
    if (!bankInfo.ch && !bankInfo.de && bankInfo.legacy) {
        return window.formatTextContent ? window.formatTextContent(bankInfo.legacy) : bankInfo.legacy;
    }

    const ch = parseBlock(bankInfo.ch);
    const de = parseBlock(bankInfo.de);
    if (!ch && !de) return '<p style="color: var(--text-secondary);">Zurzeit keine Bankverbindung hinterlegt.</p>';

    const style = "<style>"
        + ".bankbox input.bk-radio{position:absolute;left:-9999px;opacity:0;}"
        + ".bankbox .bk-tabs{display:flex;gap:0.5rem;margin-bottom:1rem;flex-wrap:wrap;}"
        + ".bankbox .bk-tab{flex:1;min-width:120px;text-align:center;cursor:pointer;padding:0.6rem 0.9rem;border-radius:10px;border:1px solid var(--glass-border);background:rgba(255,255,255,0.03);color:var(--text-secondary);font-weight:600;font-size:0.95rem;transition:all 0.2s;}"
        + ".bankbox .bk-tab:hover{color:var(--text-primary);}"
        + ".bankbox .bk-panel{display:none;background:rgba(255,255,255,0.03);border:1px solid var(--glass-border);border-radius:12px;padding:1.1rem 1.25rem;}"
        + ".bankbox #bk-ch:checked ~ .bk-tabs label[for=bk-ch],.bankbox #bk-de:checked ~ .bk-tabs label[for=bk-de]{background:var(--accent-color);color:#0b1220;border-color:var(--accent-color);}"
        + ".bankbox #bk-ch:checked ~ .bk-panel.bk-ch,.bankbox #bk-de:checked ~ .bk-panel.bk-de{display:block;}"
        + ".bankbox .bk-single{display:block;background:rgba(255,255,255,0.03);border:1px solid var(--glass-border);border-radius:12px;padding:1.1rem 1.25rem;}"
        + ".bankbox h3{margin:0 0 0.6rem 0;color:var(--accent-color);font-size:1.1rem;}"
        + ".bankbox p{margin:0;line-height:1.75;font-size:0.98rem;color:var(--text-primary);}"
        + "</style>";

    // Nur ein Land hinterlegt -> kein Umschalter nötig
    if (ch && !de) return `<div class="bankbox">${style}<div class="bk-single"><h3>${ch.title}</h3><p>${ch.body}</p></div></div>`;
    if (de && !ch) return `<div class="bankbox">${style}<div class="bk-single"><h3>${de.title}</h3><p>${de.body}</p></div></div>`;

    // Beide Länder -> Umschalt-Knöpfe (CSS-only, Standard: Schweiz)
    return `<div class="bankbox">${style}`
        + `<input class="bk-radio" type="radio" name="bkland" id="bk-ch" checked>`
        + `<input class="bk-radio" type="radio" name="bkland" id="bk-de">`
        + `<div class="bk-tabs"><label class="bk-tab" for="bk-ch">🇨🇭 Schweiz</label><label class="bk-tab" for="bk-de">🇩🇪 Deutschland</label></div>`
        + `<div class="bk-panel bk-ch"><h3>${ch.title}</h3><p>${ch.body}</p></div>`
        + `<div class="bk-panel bk-de"><h3>${de.title}</h3><p>${de.body}</p></div>`
        + `</div>`;
};

window.openLegalModal = function (type) {
    const modal = document.getElementById('legal-modal');
    const title = document.getElementById('legal-modal-title');
    const body = document.getElementById('legal-modal-body');

    if (!modal || !title || !body) return;

    const info = window.globalInfoData || {};
    const legal = info.legal || {};

    if (type === 'impressum') {
        title.textContent = 'Impressum';
        if (legal.impressum && legal.impressum.trim() !== '') {
            body.innerHTML = window.formatTextContent ? window.formatTextContent(legal.impressum) : legal.impressum;
        } else {
            body.innerHTML = `
                <p><strong>Schach - Rheinfelden e.V.</strong></p>
                <p>"Gambrinus im Alten Rathaus"<br>
                Friedrichstr. 6<br>
                79618 Rheinfelden Baden<br>
                Deutschland</p>
                <p><strong>Kontakt:</strong><br>
                E-Mail: aktuell@schachclub-rhy.ch<br>
                Telefon: +49 1525 696 2772</p>
                <p><strong>Vertretungsberechtigter Vorstand:</strong><br>
                Jörg Hostettler (Präsident)</p>
            `;
        }
    } else if (type === 'datenschutz') {
        title.textContent = 'Datenschutzerklärung';
        if (legal.datenschutz && legal.datenschutz.trim() !== '') {
            body.innerHTML = window.formatTextContent ? window.formatTextContent(legal.datenschutz) : legal.datenschutz;
        } else {
            body.innerHTML = `
                <p>Wir nehmen den Schutz Ihrer persönlichen Daten sehr ernst. Wir behandeln Ihre personenbezogenen Daten vertraulich und entsprechend der gesetzlichen Datenschutzvorschriften sowie dieser Datenschutzerklärung.</p>
                <p>Die Nutzung unserer Website ist in der Regel ohne Angabe personenbezogener Daten möglich. Soweit auf unseren Seiten personenbezogene Daten erhoben werden, erfolgt dies stets auf freiwilliger Basis.</p>
                <p><strong>Veröffentlichung von Mannschaftsdaten & Fotos:</strong><br>
                Die Nennung von Namen, sportlichen Werten (wie ELO/DWZ) sowie die Veröffentlichung von Bildmaterial (Portrait- oder Mannschaftsfotos) der Vereins- und Mannschaftsmitglieder erfolgt im Rahmen der üblichen Vereinsberichterstattung und der Organisation des Spielbetriebs. Bei Portraitfotos setzen wir in der Regel die Einwilligung der abgebildeten Personen voraus. Sollten Sie als Mitglied die Entfernung Ihrer Daten oder Bilder wünschen, kontaktieren Sie uns bitte formlos. Diese werden dann umgehend gelöscht.</p>
                <p><strong>Cookies & Tracking:</strong><br>
                Diese Website nutzt keine Tracking-Tools. Lediglich Ihre Design-Einstellung (Hell-/Dunkel-Modus) wird lokal in Ihrem Browser (Local Storage) gespeichert.</p>
            `;
        }
    } else if (type === 'bankverbindung') {
        title.textContent = 'Bankverbindung';
        body.innerHTML = window.buildBankHtml ? window.buildBankHtml(info) : '';
    }
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
};

window.closeLegalModal = function () {
    const modal = document.getElementById('legal-modal');
    if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }
};

// Auto-Init UI functions when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initHamburger();
    initBanner();
    initDynamicMenu();
    initSharedInfo();
});

async function initSharedInfo() {
    try {
        const response = await window.fetchCSVSource('data/info.csv');
        if (!response.ok) return;
        const text = await window.fetchTextWithEncoding(response);
        const rows = parseCSVShared(text);
        if (rows.length < 2) return;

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
                    return arr.filter(x => x !== undefined);
                }
                for (let k in obj) {
                    obj[k] = convertToArray(obj[k]);
                }
            }
            return obj;
        }
        const cleanInfo = convertToArray(info);
        window.globalInfoData = cleanInfo;

        // Gästebuch-Hauptschalter auch auf Unterseiten beachten:
        // Steht guestbook.show auf nein, den "Stimmen"-Menülink überall entfernen.
        const gbCfg = cleanInfo.guestbook || cleanInfo.Guestbook || {};
        const gbShow = String(gbCfg.show !== undefined && String(gbCfg.show).trim() !== '' ? gbCfg.show : 'ja').trim().toLowerCase();
        if (gbShow === 'nein' || gbShow === 'false' || gbShow === 'no' || gbShow === '0') {
            document.querySelectorAll('.nav-links a[href$="#guestbook"]').forEach(a => {
                const li = a.closest('li');
                if (li) li.remove(); else a.remove();
            });
        }

        const clubEl = document.getElementById('nav-club-name');
        if (clubEl && cleanInfo.clubName && !clubEl.textContent.trim()) {
            clubEl.textContent = cleanInfo.clubName;
        }

        if (window.initTodayStatusBadge) {
            const evData = window.getOrFetchEventsForBadge ? await window.getOrFetchEventsForBadge() : [];
            window.initTodayStatusBadge(cleanInfo, evData);
        }
    } catch (e) { }
}

async function initDynamicMenu() {
    const navLinks = document.querySelector('.nav-links');
    if (!navLinks || navLinks.getAttribute('data-menu-loaded') === 'true') return;
    navLinks.setAttribute('data-menu-loaded', 'true');

    // Determine if we're on the index page or a subpage
    const path = window.location.pathname;
    const filename = path.split('/').pop();
    const isIndex = !filename || filename === '' || filename === 'index.html' || filename.indexOf('.html') === -1;
    const prefix = isIndex ? '' : 'index.html';

    // Clear any existing static menu items
    navLinks.innerHTML = '';

    // Define the complete menu structure with base items.
    // sortierung: kleinere Zahl = weiter vorne. Die Standardwerte lassen
    // bewusst Luecken, damit sich eigene Kategorien dazwischen schieben lassen.
    const menuStructure = [
        {
            category: 'Aktuelles',
            sortierung: 10,
            // News und Termine fuehren ins jeweilige Archiv, nicht auf den
            // Abschnitt der Startseite.
            //
            // Dort stehen nur die naechsten zwoelf Eintraege; wer ueber das
            // Menue "Termine" waehlt, sucht aber meist etwas Bestimmtes und
            // braucht Suche, Filter, Zeitraum und die Zeitachse. Der Umweg
            // ueber die Startseite kostete dann einen zusaetzlichen Klick auf
            // "Weitere Termine".
            //
            // Die beiden Knoepfe im Kopfbild bleiben bewusst bei #news und
            // #events: Wer gerade oben auf der Startseite steht, will nach
            // unten scrollen, nicht die Seite wechseln.
            //
            // Trainingszeiten haben keine eigene Seite und bleiben ein Sprung.
            items: [
                { title: 'News', href: 'news-archive.html', sortierung: 10 },
                { title: 'Termine', href: 'events-archive.html', sortierung: 20 },
                { title: 'Trainingszeiten', href: prefix + '#training', sortierung: 30 }
            ]
        },
        {
            category: 'Verein',
            sortierung: 20,
            items: [
                { title: 'Jugend', href: 'youth.html', sortierung: 10 },
                { title: 'Mannschaften', href: prefix + '#teams', sortierung: 20 },
                { title: 'Stimmen', href: prefix + '#guestbook', sortierung: 30 },
                { title: 'Vorstand', href: prefix + '#members', sortierung: 40 }
            ]
        },
        {
            category: 'Turniere',
            sortierung: 30,
            items: [
                // sortierung 1: bleibt zuverlaessig an erster Stelle, auch wenn
                // Seiten/Turniere aus den CSV-Dateien mit 10 beginnen.
                { title: 'Turnier-Übersicht', href: prefix + '#tournaments', sortierung: 1 }
            ]
        },
        {
            category: 'Mediathek',
            sortierung: 40,
            isSingle: true,
            href: 'mediathek.html'
        }
    ];

    // --- Sortier-Hilfen ---------------------------------------------------
    // Leere/ungueltige Werte landen ganz hinten (aber vor nichts anderem),
    // damit bestehende Eintraege ohne Zahl ihre bisherige Reihenfolge behalten.
    const SORT_ENDE = 100000;
    const parseSort = (val) => {
        if (val === undefined || val === null || String(val).trim() === '') return SORT_ENDE;
        const n = parseFloat(String(val).replace(',', '.').trim());
        return isNaN(n) ? SORT_ENDE : n;
    };
    // Stabil sortieren: bei gleicher Zahl bleibt die urspruengliche Reihenfolge
    const sortStable = (arr) => arr
        .map((v, i) => ({ v, i }))
        .sort((a, b) => (a.v._sort - b.v._sort) || (a.i - b.i))
        .map(x => x.v);

    // Sammelt alle Kategorien mit ihrer Sortierzahl (Standard + aus CSV)
    const kategorieSort = {};
    menuStructure.forEach(g => { kategorieSort[g.category] = g.sortierung; });

    // Alle dynamischen Eintraege werden zuerst gesammelt und erst am Ende
    // sortiert eingefuegt - sonst haengt sich alles in Ladereihenfolge an.
    const dynamischeEintraege = [];

    // Build the menu DOM
    menuStructure.forEach(group => {
        const li = document.createElement('li');

        if (group.isSingle) {
            // Single link, no dropdown
            li.innerHTML = `<a href="${group.href}">${group.category}</a>`;
        } else {
            // Dropdown
            li.className = 'dropdown';
            li.setAttribute('data-category', group.category);
            const itemsHTML = group.items.map(item =>
                `<li data-sort="${item.sortierung !== undefined ? item.sortierung : ''}"><a href="${item.href}">${item.title}</a></li>`
            ).join('');
            li.innerHTML = `
                <a href="javascript:void(0)" class="dropdown-toggle">${group.category} <span class="dropdown-arrow">▼</span></a>
                <ul class="dropdown-menu">${itemsHTML}</ul>
            `;
        }
        navLinks.appendChild(li);
    });

    // Attach click listeners for dropdown toggles (mobile support)
    const attachDropdownListener = (toggle) => {
        toggle.addEventListener('click', (e) => {
            e.preventDefault();
            const parent = toggle.parentElement;
            // Close other dropdowns
            navLinks.querySelectorAll('.dropdown.open').forEach(d => {
                if (d !== parent) d.classList.remove('open');
            });
            parent.classList.toggle('open');
        });
    };
    navLinks.querySelectorAll('.dropdown-toggle').forEach(attachDropdownListener);

    // Close dropdowns when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.dropdown')) {
            navLinks.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
        }
    });

    // Close mobile menu when a regular link (not a dropdown toggle) is clicked
    navLinks.querySelectorAll('a:not(.dropdown-toggle)').forEach(link => {
        link.addEventListener('click', () => {
            navLinks.classList.remove('active');
            const hamburger = document.getElementById('hamburger');
            if (hamburger) hamburger.classList.remove('active');
        });
    });

    // Load pages.csv to collect dynamic pages (Einfuegen erfolgt spaeter sortiert)
    try {
        const response = await window.fetchCSVSource('data/pages.csv');
        if (response && response.ok) {
            const text = await window.fetchTextWithEncoding(response);
            const rows = parseCSVShared(text);
            if (rows.length > 1) {
                const headers = rows[0].map(h => (h || '').trim().replace(/^"|"$/g, ''));

                for (let i = 1; i < rows.length; i++) {
                    const parts = rows[i];
                    const page = {};
                    headers.forEach((h, idx) => {
                        page[h] = parts[idx] !== undefined ? parts[idx].trim().replace(/^"|"$/g, '') : '';
                    });

                    if (!page.id || !page.title) continue;

                    const showInMenuClean = page.showInMenu ? page.showInMenu.replace(/["']/g, '').toLowerCase() : '';
                    if (showInMenuClean === 'nein' || showInMenuClean === 'false') continue;

                    let linkUrl = (page.url && page.url.trim() !== '') ? page.url.trim() : `index.html?page=${page.id}`;
                    // On subpages, prefix relative ?page= links
                    if (!isIndex && linkUrl.startsWith('?')) {
                        linkUrl = 'index.html' + linkUrl;
                    }

                    const kategorie = (page.kategorie || page.Kategorie || '').trim();
                    const sortWert = parseSort(page.sortierung || page.Sortierung || page.sort);
                    const katSortWert = parseSort(page.kategorieSortierung || page.kategoriesortierung);

                    // Kategorie-Reihenfolge: kleinster Wert einer Kategorie gewinnt
                    if (kategorie) {
                        if (katSortWert !== SORT_ENDE) {
                            if (kategorieSort[kategorie] === undefined || katSortWert < kategorieSort[kategorie]) {
                                kategorieSort[kategorie] = katSortWert;
                            }
                        } else if (kategorieSort[kategorie] === undefined) {
                            kategorieSort[kategorie] = SORT_ENDE;
                        }
                    } else if (katSortWert !== SORT_ENDE) {
                        // Einzellink ohne Kategorie: eigene Position auf oberster Ebene
                        kategorieSort[page.title] = katSortWert;
                    }

                    dynamischeEintraege.push({
                        titel: page.title,
                        linkUrl: linkUrl,
                        kategorie: kategorie,
                        _sort: sortWert,
                        typ: 'seite'
                    });
                }
            }
        }
    } catch (e) {
        console.error("Fehler beim Laden des dynamischen Menüs:", e);
    }

    // Turniere aus tournaments.csv sammeln (showInMenu = ja).
    // Turniere haben keine eigene Seite, sondern oeffnen ein Modal -> der Link
    // zeigt auf index.html?tournament=<id>, was das Modal automatisch oeffnet.
    try {
        const tRes = await window.fetchCSVSource('data/tournaments.csv');
        if (tRes && tRes.ok) {
            const tText = await window.fetchTextWithEncoding(tRes);
            const tRows = parseCSVShared(tText);
            if (tRows.length > 1) {
                const tHeaders = tRows[0].map(h => (h || '').trim().replace(/^"|"$/g, ''));

                for (let i = 1; i < tRows.length; i++) {
                    const parts = tRows[i];
                    const tour = {};
                    tHeaders.forEach((h, idx) => {
                        tour[h] = parts[idx] !== undefined ? parts[idx].trim().replace(/^"|"$/g, '') : '';
                    });

                    if (!tour.id || !tour.name) continue;

                    // Nur aufnehmen, wenn showInMenu ausdruecklich bejaht wird.
                    // (Leer = nicht im Menue, damit bestehende Turniere unveraendert bleiben.)
                    const showRaw = (tour.showInMenu || tour.showinmenu || '').replace(/["']/g, '').trim().toLowerCase();
                    const show = showRaw === 'ja' || showRaw === 'j' || showRaw === 'yes' || showRaw === 'y' || showRaw === '1' || showRaw === 'true';
                    if (!show) continue;

                    const linkUrl = (isIndex ? '' : 'index.html') + '?tournament=' + encodeURIComponent(tour.id);
                    const kategorie = (tour.kategorie || tour.Kategorie || '').trim();
                    const sortWert = parseSort(tour.sortierung || tour.Sortierung || tour.sort);
                    const katSortWert = parseSort(tour.kategorieSortierung || tour.kategoriesortierung);

                    if (kategorie) {
                        if (katSortWert !== SORT_ENDE) {
                            if (kategorieSort[kategorie] === undefined || katSortWert < kategorieSort[kategorie]) {
                                kategorieSort[kategorie] = katSortWert;
                            }
                        } else if (kategorieSort[kategorie] === undefined) {
                            kategorieSort[kategorie] = SORT_ENDE;
                        }
                    } else if (katSortWert !== SORT_ENDE) {
                        // Einzellink ohne Kategorie: eigene Position auf oberster Ebene
                        kategorieSort[tour.name] = katSortWert;
                    }

                    dynamischeEintraege.push({
                        titel: tour.name,
                        linkUrl: linkUrl,
                        kategorie: kategorie,
                        _sort: sortWert,
                        typ: 'turnier',
                        turnierId: tour.id
                    });
                }
            }
        }
    } catch (e) {
        console.error("Fehler beim Laden der Turniere fürs Menü:", e);
    }

    // --- Dynamische Eintraege sortiert einfuegen --------------------------
    sortStable(dynamischeEintraege).forEach(eintrag => {
        // Doppelte Eintraege vermeiden (gleicher Link oder gleicher Titel)
        let alreadyExists = false;
        navLinks.querySelectorAll('a').forEach(a => {
            const href = a.getAttribute('href');
            const linkText = a.textContent.trim().replace(/ ▼$/, '');
            if (href === eintrag.linkUrl || linkText === eintrag.titel) alreadyExists = true;
        });
        if (alreadyExists) return;

        const li = document.createElement('li');
        li.setAttribute('data-sort', String(eintrag._sort));
        li.innerHTML = `<a href="${eintrag.linkUrl}">${eintrag.titel}</a>`;
        li.querySelector('a').addEventListener('click', (ev) => {
            navLinks.classList.remove('active');
            const hamburger = document.getElementById('hamburger');
            if (hamburger) hamburger.classList.remove('active');

            // Turnier auf der Startseite: Modal direkt oeffnen statt neu laden
            if (eintrag.typ === 'turnier' && isIndex && typeof window.openTournamentModal === 'function') {
                ev.preventDefault();
                const numericId = /^\d+$/.test(eintrag.turnierId) ? parseInt(eintrag.turnierId, 10) : eintrag.turnierId;
                try {
                    const newUrl = new URL(window.location.href);
                    newUrl.searchParams.set('tournament', eintrag.turnierId);
                    newUrl.hash = '';
                    history.replaceState(null, '', newUrl.toString());
                } catch (err) { /* URL-Anpassung ist optional */ }
                window.openTournamentModal(numericId);
            }
        });

        if (eintrag.kategorie) {
            let dropdown = navLinks.querySelector(`.dropdown[data-category="${eintrag.kategorie}"]`);
            if (!dropdown) {
                dropdown = document.createElement('li');
                dropdown.className = 'dropdown';
                dropdown.setAttribute('data-category', eintrag.kategorie);
                dropdown.innerHTML = `
                    <a href="javascript:void(0)" class="dropdown-toggle">${eintrag.kategorie} <span class="dropdown-arrow">▼</span></a>
                    <ul class="dropdown-menu"></ul>
                `;
                navLinks.appendChild(dropdown);
                attachDropdownListener(dropdown.querySelector('.dropdown-toggle'));
            }
            const menu = dropdown.querySelector('.dropdown-menu');
            if (menu) menu.appendChild(li);
        } else {
            navLinks.appendChild(li);
        }
    });

    // --- Eintraege innerhalb jedes Untermenues sortieren ------------------
    // Die fest eingebauten Punkte tragen ihre Sortierzahl als data-sort,
    // CSV-Eintraege ebenso -> danach wird jede Liste einmal sortiert.
    navLinks.querySelectorAll('.dropdown-menu').forEach(menu => {
        const eintraege = Array.from(menu.children).map((el, i) => ({
            v: el,
            i: i,
            _sort: parseSort(el.getAttribute('data-sort'))
        }));
        eintraege
            .sort((a, b) => (a._sort - b._sort) || (a.i - b.i))
            .forEach(item => menu.appendChild(item.v));
    });

    // --- Kategorien (oberste Menuebene) nach Sortierzahl anordnen ---------
    const topLevel = Array.from(navLinks.children).map((el, idx) => {
        const kat = el.getAttribute('data-category');
        let sortWert;
        if (kat && kategorieSort[kat] !== undefined) {
            sortWert = kategorieSort[kat];
        } else {
            // Einzellink ohne Kategorie (z. B. Mediathek): ueber den Titel suchen
            const titelEl = el.querySelector('a');
            const titel = (titelEl ? titelEl.textContent : '').trim().replace(/ ▼$/, '');
            sortWert = kategorieSort[titel] !== undefined ? kategorieSort[titel] : SORT_ENDE;
        }
        return { el, _sort: sortWert, idx };
    });

    sortStable(topLevel).forEach(item => navLinks.appendChild(item.el));
}

async function initBanner() {
    try {
        const response = await window.fetchCSVSource('data/info.csv');
        const text = await window.fetchTextWithEncoding(response);
        const match = text.match(/announcement;(.*)/);
        if (match && match[1].trim()) {
            const banner = document.getElementById('top-banner');
            if (banner) {
                let rawVal = match[1].trim();
                if (rawVal.startsWith('"') && rawVal.endsWith('"')) {
                    rawVal = rawVal.slice(1, -1).replace(/""/g, '"');
                }

                // Prüfe, ob sich der Announcement-Text seit dem letzten Besuch geändert hat
                const lastSeenText = localStorage.getItem('last_seen_announcement');
                if (lastSeenText !== rawVal) {
                    // Text hat sich geändert -> Merkzustand zurücksetzen und neuen Text merken
                    localStorage.setItem('last_seen_announcement', rawVal);
                    localStorage.removeItem('is_banner_dismissed');
                } else if (localStorage.getItem('is_banner_dismissed') === 'true') {
                    // Text ist unverändert und wurde bereits geschlossen
                    banner.style.display = 'none';
                    return;
                }

                const formattedBanner = window.formatTextContent(rawVal);

                // Farbverlauf steuern
                const colorMatch = text.match(/announcement_color;(.*)/);
                let bannerBg = 'var(--gold-gradient)'; // Standard
                let textColor = '#333'; // Standard (dunkel für Gold)
                if (colorMatch && colorMatch[1].trim()) {
                    const cStr = colorMatch[1].trim().toLowerCase();
                    if (cStr === 'red' || cStr === 'rot') {
                        bannerBg = 'linear-gradient(to right, #dc2626, #991b1b)';
                        textColor = '#fff';
                    } else if (cStr === 'blue' || cStr === 'blau') {
                        bannerBg = 'linear-gradient(to right, #2563eb, #1e40af)';
                        textColor = '#fff';
                    } else if (cStr === 'green' || cStr === 'grün' || cStr === 'gruen') {
                        bannerBg = 'linear-gradient(to right, #16a34a, #166534)';
                        textColor = '#fff';
                    } else if (cStr === 'gold' || cStr === 'gelb') {
                        bannerBg = 'var(--gold-gradient)';
                        textColor = '#333';
                    } else if (cStr.includes('gradient')) {
                        bannerBg = colorMatch[1].trim();
                        textColor = '#fff';
                    } else {
                        // Jeder andere gültige Farbwert (z.B. Hex, 'purple', 'lightblue')
                        const customColor = colorMatch[1].trim();
                        bannerBg = `linear-gradient(to right, ${customColor}, color-mix(in srgb, ${customColor}, black 40%))`;
                        textColor = '#fff';
                    }
                }
                banner.style.background = bannerBg;

                banner.innerHTML = `
                    <div class="container" style="text-align: center; color: ${textColor}; font-weight: 500; font-family: var(--font-main); font-size: 1.05rem; position: relative;">
                        <span>${formattedBanner}</span>
                        <span class="close-banner" style="position: absolute; right: 15px; top: 50%; transform: translateY(-50%); cursor: pointer; font-size: 1.5rem; line-height: 1; color: ${textColor};" title="Schließen">&times;</span>
                    </div>`;
                banner.style.display = 'block';
                const navbar = document.getElementById('navbar');
                if (navbar) navbar.classList.add('has-banner');

                const updateNavbarTop = () => {
                    const nb = document.getElementById('navbar');
                    if (nb && banner.style.display !== 'none') {
                        nb.style.top = banner.offsetHeight + 'px';
                        document.body.style.paddingTop = banner.offsetHeight + 'px';
                    }
                };
                updateNavbarTop();
                window.addEventListener('resize', updateNavbarTop);

                banner.querySelector('.close-banner').addEventListener('click', () => {
                    banner.style.display = 'none';
                    localStorage.setItem('is_banner_dismissed', 'true');
                    const nb = document.getElementById('navbar');
                    if (nb) {
                        nb.classList.remove('has-banner');
                        nb.style.top = '';
                    }
                    document.body.style.paddingTop = '';
                });
            }
        }
    } catch (e) { }
}

window.parseGalleryString = function (val) {
    if (!val) return [];
    if (Array.isArray(val)) {
        return val.map(item => {
            if (typeof item === 'object' && item !== null) return item;
            const str = String(item).trim();
            if (!str) return null;
            const idx = str.indexOf('|');
            if (idx !== -1) {
                return { url: str.substring(0, idx).trim(), caption: str.substring(idx + 1).trim() };
            }
            return { url: str, caption: '' };
        }).filter(Boolean);
    }
    if (typeof val !== 'string') return [];

    let items = [];
    if (val.includes('||')) {
        items = val.split('||');
    } else {
        const rawChunks = val.split(',');
        for (let i = 0; i < rawChunks.length; i++) {
            let chunk = rawChunks[i].trim();
            if (!chunk) continue;
            if (/^(https?:\/\/|\.\/|\/|data:image|[a-zA-Z0-9_-]+\.(jpg|jpeg|png|gif|webp|svg))/i.test(chunk) || items.length === 0) {
                items.push(chunk);
            } else {
                items[items.length - 1] += ',' + rawChunks[i];
            }
        }
    }

    return items.map(item => {
        if (typeof item === 'object' && item !== null) return item;
        const str = String(item).trim();
        if (!str) return null;
        const idx = str.indexOf('|');
        if (idx !== -1) {
            return {
                url: str.substring(0, idx).trim(),
                caption: str.substring(idx + 1).trim()
            };
        }
        return { url: str, caption: '' };
    }).filter(Boolean);
};

window.renderGalleryHTML = function (gallery, title = '') {
    const items = window.parseGalleryString(gallery);
    if (!items || items.length === 0) return '';

    // data-betrachter kennzeichnet den Behaelter fuer den Bildbetrachter weiter
    // unten. Er sammelt beim Klick alle Bilder DARIN ein - dadurch kennt er die
    // Nachbarn, ohne dass die Galerie ihm eine Liste uebergeben muesste.
    return `
        <div class="news-gallery-container" style="margin-top: 1.5rem;">
            ${title ? `<h3 style="color: var(--accent-color); margin-bottom: 1rem; font-size: 1.2rem; display: flex; align-items: center; gap: 0.5rem;">🖼️ ${title}</h3>` : ''}
            <div class="news-gallery" data-betrachter>
                ${items.map(item => {
        const cleanUrl = window.formatImageUrl(item.url);
        return `
                    <div class="gallery-figure">
                        <img src="${cleanUrl}" class="gallery-img" alt="${item.caption || 'Galerie Bild'}" tabindex="0" role="button" loading="lazy" decoding="async">
                        ${item.caption ? `<div class="gallery-caption">${item.caption}</div>` : ''}
                    </div>
                `;
    }).join('')}
            </div>
        </div>
    `;
};

/* ===========================================================================
   Schlagwörter filtern
   ===========================================================================
   Ein Klick auf ein Schlagwort setzt den passenden Filter - auf der Kachel
   ebenso wie im geoeffneten Fenster. Bisher waren die Etiketten reine Zierde:
   Man las "SMM", wollte alles dazu sehen und musste den Knopf oben in der
   Filterleiste suchen.

   ══ EIN ZUHOERER FUER ALLE STELLEN ══
   Die Etiketten entstehen an neun Stellen in vier Dateien - Kacheln, Listen
   und Fenster von News, Terminen und Mediathek. Neun Klickbefehle einzeln
   einzutragen hiesse, neun Stellen gleich zu halten; beim naechsten neuen
   Abschnitt waere es die zehnte.

   Stattdessen haengt EIN Zuhoerer am Dokument. Welcher Filter gemeint ist,
   erkennt er am naechstgelegenen Behaelter: eine News-Kachel filtert News,
   das Terminfenster filtert Termine. Das Markup muss dafuer nichts wissen.
   =========================================================================== */

/** Ermittelt, zu welchem Bereich ein Schlagwort gehoert. */
function schlagwortBereich_(el) {
  if (!el || !el.closest) return '';
  if (el.closest('#news-modal, .news-card')) return 'news';
  if (el.closest('#event-modal, .event-card, .event-item')) return 'termine';
  if (el.closest('#video-modal, .media-card')) return 'mediathek';
  return '';
}

/**
 * Schliesst das Detailfenster, IN DEM das Schlagwort steht, damit man das
 * Ergebnis sieht.
 *
 * Massgeblich ist das Etikett selbst, nicht "irgendein offenes Fenster auf der
 * Seite": Ein Klick auf einer Kachel soll nichts schliessen.
 */
function schliesseFensterFuerFilter_(etikett, bereich) {
  const offen = etikett.closest ? etikett.closest('.modal') : null;
  if (!offen) return false;

  const schliesser = {
    news: window.closeNewsModal,
    termine: window.closeEventModal,
    mediathek: window.closeVideoModal
  }[bereich];

  if (typeof schliesser === 'function') {
    schliesser();
  } else {
    // Auffangweg, falls ein Bereich keine eigene Schliessfunktion hat.
    offen.classList.add('hidden');
    document.body.style.overflow = '';
  }
  return true;
}

/**
 * Setzt den Filter, zu dem ein angeklicktes Schlagwort gehoert.
 *
 * Gibt zurueck, ob etwas geschehen ist - der Aufrufer entscheidet dann, ob er
 * das urspruengliche Ereignis abfaengt.
 */
function schlagwortFiltern_(etikett) {
  const bereich = schlagwortBereich_(etikett);
  if (!bereich) return false;

  const filter = {
    news: window.filterNews,
    termine: window.filterEvents,
    mediathek: window.filterMedia
  }[bereich];
  if (typeof filter !== 'function') return false;

  // Die Nadel vorneweg gehoert nicht zum Schlagwort.
  const wort = etikett.textContent.replace(/^\s*🏷️\s*/, '').trim();
  if (!wort) return false;

  const warOffen = schliesseFensterFuerFilter_(etikett, bereich);
  filter(wort);

  // Nur nach dem Schliessen eines Fensters zum Abschnitt springen: Dann ist
  // die Stelle auf der Seite beliebig. Wer auf einer Kachel klickt, steht
  // ohnehin schon dort - ein Sprung waere unnoetige Bewegung.
  if (warOffen) {
    const ziel = document.getElementById(
      { news: 'news', termine: 'events', mediathek: 'media-container' }[bereich]
    );
    if (ziel && ziel.scrollIntoView) {
      ziel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  return true;
}

/* In der EINFANGPHASE - das dritte Argument true.
   Die Kachel traegt ihr onclick selbst; am Dokument in der Blasenphase kaeme
   dieser Zuhoerer erst danach an und stopPropagation waere wirkungslos: Das
   Fenster des Beitrags ginge trotzdem auf. Beim Einfangen laeuft das Dokument
   zuerst, und der Klick erreicht die Kachel gar nicht mehr.

   Tastatur braucht hier nichts: Die Etiketten tragen role="button", und weiter
   unten macht ein allgemeiner Zuhoerer daraus einen Klick. */
document.addEventListener('click', function (ev) {
  const etikett = ev.target.closest && ev.target.closest('.tag-badge');
  if (!etikett) return;
  if (!schlagwortFiltern_(etikett)) return;

  ev.preventDefault();
  ev.stopPropagation();
}, true);

/* ===========================================================================
   Bildbetrachter
   ===========================================================================
   Ein Klick auf ein Galeriebild oeffnete bisher die nackte Bildadresse in einem
   neuen Reiter. Dabei ging dreierlei verloren: die Bildunterschrift, der
   Zusammenhang zu den uebrigen Bildern - und der Weg zurueck, denn man landete
   ausserhalb der Seite.

   Der Betrachter zeigt stattdessen das Bild im Zusammenhang: mit Unterschrift,
   Zaehler und Schritten vorwaerts wie rueckwaerts.

   ══ WARUM ÜBER DELEGATION ══
   Der Zuhoerer haengt EINMAL am Dokument und fragt beim Klick, ob das Ziel in
   einem Behaelter mit data-betrachter liegt. Damit wirkt er auch auf Inhalte,
   die es beim Laden der Seite noch gar nicht gab - Galerien entstehen erst beim
   Oeffnen eines Fensters. Die Alternative waere gewesen, nach jedem Aufbau
   erneut Zuhoerer anzuhaengen; genau so entstehen doppelte Handler.
   =========================================================================== */

let bbBilder = [];
let bbIndex = 0;
let bbVorherFokus = null;
let bbVorherOverflow = '';

function bbElement_() {
    let el = document.getElementById('bild-betrachter');
    if (el) return el;

    el = document.createElement('div');
    el.id = 'bild-betrachter';
    el.className = 'bild-betrachter hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Bildansicht');
    el.innerHTML = `
        <button type="button" class="bb-knopf bb-schliessen" aria-label="Schliessen">&times;</button>
        <button type="button" class="bb-knopf bb-zurueck" aria-label="Vorheriges Bild">&#8249;</button>
        <div class="bb-buehne">
            <img class="bb-bild" alt="">
            <div class="bb-text"></div>
        </div>
        <button type="button" class="bb-knopf bb-vor" aria-label="Nächstes Bild">&#8250;</button>
        <div class="bb-zaehler"></div>
    `;
    document.body.appendChild(el);

    el.querySelector('.bb-schliessen').addEventListener('click', window.schliesseBildBetrachter);
    el.querySelector('.bb-zurueck').addEventListener('click', () => bbSpringe_(-1));
    el.querySelector('.bb-vor').addEventListener('click', () => bbSpringe_(1));

    // Klick auf den Hintergrund schliesst, Klick auf Bild oder Text nicht.
    el.addEventListener('click', function (ev) {
        if (ev.target === el || ev.target.classList.contains('bb-buehne')) {
            window.schliesseBildBetrachter();
        }
    });

    // Wischen auf dem Handy. Ausgewertet wird erst beim Loslassen und nur ab
    // 50px - darunter war es ein Tippen, und ein Tippen soll nicht blaettern.
    let startX = null;
    el.addEventListener('pointerdown', e => { startX = e.clientX; });
    el.addEventListener('pointerup', function (e) {
        if (startX === null) return;
        const weg = e.clientX - startX;
        startX = null;
        if (Math.abs(weg) > 50) bbSpringe_(weg < 0 ? 1 : -1);
    });

    return el;
}

function bbZeige_() {
    const el = bbElement_();
    const bild = bbBilder[bbIndex];
    if (!bild) return;

    const img = el.querySelector('.bb-bild');
    img.src = bild.url;
    img.alt = bild.caption || 'Bild';

    const text = el.querySelector('.bb-text');
    text.textContent = bild.caption || '';
    text.style.display = bild.caption ? '' : 'none';

    const mehrere = bbBilder.length > 1;
    el.querySelector('.bb-zurueck').style.display = mehrere ? '' : 'none';
    el.querySelector('.bb-vor').style.display = mehrere ? '' : 'none';

    const zaehler = el.querySelector('.bb-zaehler');
    zaehler.textContent = mehrere ? (bbIndex + 1) + ' / ' + bbBilder.length : '';
    zaehler.style.display = mehrere ? '' : 'none';

    // Nachbarn vorladen, damit das Blaettern nicht ruckelt.
    [bbIndex - 1, bbIndex + 1].forEach(function (i) {
        const nachbar = bbBilder[(i + bbBilder.length) % bbBilder.length];
        if (nachbar && nachbar.url !== bild.url) { const v = new Image(); v.src = nachbar.url; }
    });
}

function bbSpringe_(schritt) {
    if (bbBilder.length < 2) return;
    bbIndex = (bbIndex + schritt + bbBilder.length) % bbBilder.length;
    bbZeige_();
}

window.oeffneBildBetrachter = function (bilder, index) {
    if (!bilder || !bilder.length) return;
    bbBilder = bilder;
    bbIndex = Math.max(0, Math.min(index || 0, bilder.length - 1));

    const el = bbElement_();
    bbZeige_();
    el.classList.remove('hidden');

    // Den vorherigen Zustand merken statt ihn zu erraten: Galerien stehen meist
    // in einem Fenster, das die Seite bereits festgestellt hat. Wuerde beim
    // Schliessen pauschal '' gesetzt, koennte man hinter dem offenen Fenster
    // wieder scrollen.
    bbVorherFokus = document.activeElement;
    bbVorherOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.querySelector('.bb-schliessen').focus();
};

window.schliesseBildBetrachter = function () {
    const el = document.getElementById('bild-betrachter');
    if (!el || el.classList.contains('hidden')) return;
    el.classList.add('hidden');
    el.querySelector('.bb-bild').removeAttribute('src');
    document.body.style.overflow = bbVorherOverflow;
    if (bbVorherFokus && bbVorherFokus.focus) bbVorherFokus.focus();
    bbBilder = [];
};

/* Ein Zuhoerer fuer alle Galerien - auch fuer die, die es noch nicht gibt. */
document.addEventListener('click', function (ev) {
    const ziel = ev.target.closest && ev.target.closest('img, [data-bild]');
    if (!ziel) return;
    const behaelter = ziel.closest('[data-betrachter]');
    if (!behaelter) return;

    ev.preventDefault();
    // Verhindert, dass der Klick zusaetzlich die Kachel darunter oeffnet.
    ev.stopPropagation();

    const knoten = Array.prototype.slice.call(behaelter.querySelectorAll('img, [data-bild]'));

    // Beim Sammeln gleich mitzaehlen, welche Stelle das angeklickte Bild in der
    // FERTIGEN Liste einnimmt. Wuerde der Index erst hinterher ueber die
    // Ausgangsliste bestimmt, zeigte der Betrachter das falsche Bild, sobald ein
    // Knoten ohne Adresse aussortiert wurde.
    const bilder = [];
    let start = 0;
    knoten.forEach(function (k) {
        const figur = k.closest && k.closest('.gallery-figure');
        const unterschriftEl = figur && figur.querySelector('.gallery-caption');
        const unterschrift = k.getAttribute('data-text')
            || (unterschriftEl && unterschriftEl.textContent.trim())
            || k.getAttribute('alt')
            || '';
        const url = k.getAttribute('data-bild') || k.currentSrc || k.src;
        if (!url) return;
        if (k === ziel) start = bilder.length;
        bilder.push({
            url: url,
            // "Galerie Bild" ist der Platzhalter aus renderGalleryHTML und
            // keine echte Unterschrift - er soll nicht im Betrachter stehen.
            caption: unterschrift === 'Galerie Bild' ? '' : unterschrift
        });
    });

    if (bilder.length) window.oeffneBildBetrachter(bilder, start);
});

document.addEventListener('keydown', function (e) {
    const el = document.getElementById('bild-betrachter');
    if (!el || el.classList.contains('hidden')) return;
    if (e.key !== 'Escape' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;

    e.preventDefault();
    // Der Betrachter liegt ganz oben - solange er offen ist, gehoeren ihm diese
    // Tasten allein. stopImmediatePropagation, weil die uebrigen Zuhoerer
    // ebenfalls am Dokument haengen und ein blosses stopPropagation sie dort
    // nicht erreichen wuerde: Sonst schloesse Escape nebenbei das Kartenfenster.
    e.stopImmediatePropagation();

    if (e.key === 'Escape') window.schliesseBildBetrachter();
    else bbSpringe_(e.key === 'ArrowLeft' ? -1 : 1);
});

window.parseEventColor = function (colorRaw) {
    if (!colorRaw) return null;
    let c = String(colorRaw).trim();
    if (!c || c === '-' || c.toLowerCase() === 'none') return null;
    if (/^\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}$/.test(c)) {
        return `rgb(${c})`;
    }
    if (/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(c)) {
        return `#${c}`;
    }
    return c;
};

window.getEventCardColorStyles = function (colorRaw) {
    const color = window.parseEventColor(colorRaw);
    if (!color) return { cardStyle: '', dateBoxStyle: '', badgeStyle: '', color: null };
    return {
        cardStyle: `border-left: 5px solid ${color} !important; background: linear-gradient(135deg, color-mix(in srgb, ${color} 18%, var(--surface-color)), var(--surface-color)) !important; box-shadow: 0 4px 24px -4px color-mix(in srgb, ${color} 25%, transparent);`,
        dateBoxStyle: '',
        badgeStyle: `border-color: ${color} !important; color: ${color} !important;`,
        color: color
    };
};
window.getCardColorStyles = window.getEventCardColorStyles;

/* ===========================================================================
   Termin als Bild
   ===========================================================================
   Erzeugt aus einem Termin eine Bilddatei im Aussehen des Detailfensters -
   zum Weitergeben in WhatsApp oder zum Ausdrucken fuers Brett im Vereinslokal.

   ══ WARUM GEZEICHNET UND NICHT ABFOTOGRAFIERT ══
   Naheliegend waere, das geoeffnete Fenster mit einer Bibliothek wie
   html2canvas abzulichten. Dagegen sprechen drei Dinge:

   1. Das Fenster ist gescrollt und hoechstens bildschirmhoch. Ein langer
      Termintext waere abgeschnitten - genau der Teil, den man weitergeben will.
   2. backdrop-filter, color-mix und Verlaeufe geben solche Bibliotheken nur
      naeherungsweise wieder. Das Ergebnis saehe knapp daneben aus.
   3. Es waere eine Fremdbibliothek von einem fremden Server fuer eine Funktion,
      die ein paar hundert Zeilen Zeichenbefehle sind.

   Gezeichnet wird stattdessen direkt - dadurch bestimmt der INHALT die Hoehe,
   nicht der Bildschirm, und das Ergebnis ist bei jeder Geraetegroesse gleich.

   ══ BREITE 1080 ══
   Das ist die Breite, auf die WhatsApp und Telegram Bilder herunterrechnen.
   Wer mehr liefert, verschenkt die Schaerfe an deren Kompression.
--------------------------------------------------------------------------- */

const TERMINBILD = {
    breite: 1080,
    rand: 72,
    gold: '#d4af37',                     // --accent-color, in beiden Themen gleich

    dunkel: {
        grund: '#0b1220',                // --surface-color
        grundTief: '#050810',            // --bg-color
        text: '#f8fafc',                 // --text-primary
        textLeise: '#94a3b8',            // --text-secondary
        linie: 'rgba(255, 255, 255, 0.08)',
        // Schlagwoerter exakt wie .tag-badge im Stylesheet
        tagGrund: 'rgba(255, 255, 255, 0.12)',
        tagRand: 'rgba(255, 255, 255, 0.12)',
        tagText: '#d4af37'               // var(--accent-color)
    },
    hell: {
        grund: '#ffffff',                // --surface-color (hell)
        grundTief: '#fdfbf7',            // --bg-color (warmes Creme)
        text: '#0f172a',                 // --text-primary (hell)
        textLeise: '#475569',            // --text-secondary (hell)
        linie: 'rgba(0, 0, 0, 0.10)',
        // body.light-theme .tag-badge: gelber Chip mit braunem Text,
        // ausdruecklich NICHT die Akzentfarbe
        tagGrund: '#fef08a',
        tagRand: '#fef08a',
        tagText: '#854d0e'
    }
};

/**
 * Beliebige CSS-Farbangabe zu {r,g,b}.
 *
 * Umweg ueber die Zeichenflaeche, weil aus der CSV auch "tomato" oder
 * "hsl(...)" kommen kann - der Browser rechnet das selbst in eine
 * Hex-Schreibweise um, wenn man fillStyle setzt und wieder ausliest.
 */
function terminbildFarbe_(wert) {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillStyle = wert;
    const s = ctx.fillStyle;
    if (/^#[0-9a-f]{6}$/i.test(s)) {
        return { r: parseInt(s.substr(1, 2), 16), g: parseInt(s.substr(3, 2), 16), b: parseInt(s.substr(5, 2), 16) };
    }
    const m = /rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(s);
    return m ? { r: +m[1], g: +m[2], b: +m[3] } : { r: 212, g: 175, b: 55 };
}

/* Anmerkung zur Akzentfarbe im hellen Thema:
   Hier stand kurzzeitig eine Automatik, die das Gold auf hellem Grund
   abdunkelte, bis der Kontrast rechnerisch 4.5:1 erreichte. Rechnerisch
   richtig, gestalterisch falsch - aus dem Gold wurde ein stumpfes Ocker.
   Die Kachel und das Detailfenster verwenden auf Weiss ebenfalls das volle
   Gold; das Bild soll aussehen wie sie, nicht wie ein Kompromiss. */

/**
 * Bricht Text auf eine Hoechstbreite um und liefert die Zeilen.
 * Beruecksichtigt bereits vorhandene Zeilenumbrueche im Text.
 */
function terminbildZeilen_(ctx, text, maxBreite) {
    const zeilen = [];
    String(text).split('\n').forEach(absatz => {
        if (!absatz.trim()) { zeilen.push(''); return; }
        let aktuell = '';
        absatz.split(/\s+/).forEach(wort => {
            const versuch = aktuell ? aktuell + ' ' + wort : wort;
            if (ctx.measureText(versuch).width <= maxBreite || !aktuell) {
                aktuell = versuch;
            } else {
                zeilen.push(aktuell);
                aktuell = wort;
            }
        });
        if (aktuell) zeilen.push(aktuell);
    });
    return zeilen;
}

/**
 * Zerlegt den Termintext in Abschnitte mit Auszeichnung.
 *
 * ══ WARUM NICHT EINFACH stripHtml ══
 * Reiner Text wirft genau das weg, was den Text lesbar macht: Im Fenster stehen
 * "Turniermodus:", "Zeitplan:", "Preisfonds:" fett, der Verweis auf die
 * Ausschreibung in Gold, und zwischen den Abschnitten ist Luft. Im Bild stand
 * davon nichts mehr - ein grauer Block, in dem man die Gliederung suchen musste.
 *
 * Deshalb wird der Baum durchlaufen und in Abschnitte zerlegt, die jeweils aus
 * "Laeufen" bestehen: zusammenhaengende Stuecke mit gleicher Auszeichnung.
 * Fett, kursiv, Verweis und Ueberschrift bleiben damit erhalten.
 */
function terminbildBloecke_(html) {
    const wurzel = document.createElement('div');
    wurzel.innerHTML = html || '';

    const bloecke = [];
    let aktuell = null;

    function neuerBlock(typ, einzug) {
        aktuell = { typ: typ || 'absatz', einzug: einzug || 0, runs: [] };
        bloecke.push(aktuell);
    }
    function schreibe(t, stil) {
        if (!t) return;
        if (!aktuell) neuerBlock('absatz', 0);
        aktuell.runs.push({
            t: t,
            fett: !!stil.fett, kursiv: !!stil.kursiv,
            akzent: !!stil.akzent, leise: !!stil.leise
        });
    }

    const BLOCK = /^(p|div|h[1-6]|li|blockquote|figure|figcaption|section|article|tr)$/;
    const SAMMEL = /^(ul|ol|table|thead|tbody|tfoot)$/;

    function gehe(knoten, stil, einzug) {
        Array.prototype.forEach.call(knoten.childNodes, function (k) {
            if (k.nodeType === 3) {
                const t = k.nodeValue.replace(/\s+/g, ' ');
                if (t.trim() || (aktuell && aktuell.runs.length)) schreibe(t, stil);
                return;
            }
            if (k.nodeType !== 1) return;
            const tag = k.tagName.toLowerCase();

            if (tag === 'br') { neuerBlock(aktuell ? aktuell.typ : 'absatz', einzug); return; }

            // Bilder, Tabellenbilder und Videos lassen sich hier nicht abbilden -
            // an ihrer Stelle steht ein Hinweis, wie in der Kachelvorschau.
            if (/^(img|picture|svg|video|iframe|embed|object)$/.test(tag)) {
                neuerBlock('absatz', einzug);
                schreibe(/^(video|iframe|embed|object)$/.test(tag)
                    ? '▶️ Video – auf der Website'
                    : '🖼️ Bild – auf der Website', { leise: true, kursiv: true });
                aktuell = null;
                return;
            }

            const neuerStil = {
                fett: stil.fett || tag === 'strong' || tag === 'b' || tag === 'th' || /^h[1-6]$/.test(tag),
                kursiv: stil.kursiv || tag === 'em' || tag === 'i',
                akzent: stil.akzent || tag === 'a',
                leise: stil.leise || tag === 'small'
            };

            if (SAMMEL.test(tag)) { gehe(k, neuerStil, einzug); aktuell = null; return; }

            if (BLOCK.test(tag)) {
                const eigenerEinzug = tag === 'li' ? einzug + 34 : einzug;
                neuerBlock(/^h[1-6]$/.test(tag) ? 'ueberschrift'
                    : (tag === 'li' ? 'punkt' : 'absatz'), eigenerEinzug);
                // Listenpunkt in der Textfarbe: Das Fenster setzt fuer
                // ::marker keine eigene Farbe, dort ist er ebenfalls neutral.
                if (tag === 'li') schreibe('• ', {});
                gehe(k, neuerStil, eigenerEinzug);
                aktuell = null;
                return;
            }

            // Tabellenzellen durch Mittelpunkt trennen, sonst kleben die Werte.
            if (tag === 'td' || tag === 'th') {
                if (aktuell && aktuell.runs.length) schreibe(' · ', { leise: true });
                gehe(k, neuerStil, einzug);
                return;
            }

            gehe(k, neuerStil, einzug);
        });
    }

    gehe(wurzel, {}, 0);
    return bloecke.filter(b => b.runs.some(r => r.t.trim()));
}

/** Schriftangabe fuer einen Lauf. */
function terminbildSchrift_(run, groesse) {
    return (run.kursiv ? 'italic ' : '') + (run.fett ? '700' : '400')
        + ' ' + groesse + 'px Outfit, sans-serif';
}

/**
 * Bricht die Abschnitte auf die verfuegbare Breite um.
 *
 * Gemessen wird je Lauf mit dessen eigener Schrift - fetter Text ist breiter
 * als normaler, und mit einer Einheitsmessung liefe die letzte Zeile ueber.
 */
function terminbildSatz_(mess, bloecke, maxBreite) {
    return bloecke.map(function (block) {
        const groesse = block.typ === 'ueberschrift' ? 34 : 30;
        const zeilenHoehe = Math.round(groesse * 1.45);
        const breite = maxBreite - block.einzug;

        const zeilen = [];
        let zeile = [], x = 0;

        block.runs.forEach(function (run) {
            mess.font = terminbildSchrift_(run, groesse);
            // Leerraum mit abspalten, damit er beim Zeichnen erhalten bleibt.
            run.t.split(/(\s+)/).forEach(function (teil) {
                if (!teil) return;
                const b = mess.measureText(teil).width;
                if (teil.trim() && x + b > breite && zeile.length) {
                    zeilen.push(zeile); zeile = []; x = 0;
                }
                if (!zeile.length && !teil.trim()) return;  // fuehrender Leerraum
                zeile.push({ t: teil, run: run, b: b });
                x += b;
            });
        });
        if (zeile.length) zeilen.push(zeile);

        return {
            typ: block.typ, einzug: block.einzug,
            groesse: groesse, zeilenHoehe: zeilenHoehe, zeilen: zeilen,
            // Luft VOR dem Abschnitt: Ueberschriften brauchen am meisten,
            // Aufzaehlungspunkte am wenigsten - sie gehoeren zusammen.
            abstand: block.typ === 'ueberschrift' ? 26 : (block.typ === 'punkt' ? 4 : 16)
        };
    });
}

/** Rechteck mit runden Ecken - Path2D.roundRect gibt es nicht ueberall. */
function terminbildRundeck_(ctx, x, y, b, h, r) {
    const rad = Math.min(r, b / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + b, y, x + b, y + h, rad);
    ctx.arcTo(x + b, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + b, y, rad);
    ctx.closePath();
}

/**
 * Laedt das Kopfbild - oder liefert null.
 *
 * ══ WARUM UEBER fetch UND NICHT UEBER <img crossorigin> ══
 * Der naheliegende Weg - ein Image-Objekt mit crossOrigin='anonymous' - hat
 * eine Falle: Dieselbe Bildadresse wurde von der Seite bereits OHNE CORS
 * geladen (Kopfbild im Fenster, Hintergrund der Kachel). Mehrere Browser,
 * Safari voran, liefern aus dem Zwischenspeicher genau diese Fassung zurueck,
 * obwohl CORS angefordert war. Die Zeichenflaeche gilt dann als verunreinigt,
 * und toBlob scheitert mit einem Sicherheitsfehler - der Export brach also
 * ausgerechnet bei Terminen MIT Bild ab.
 *
 * Ueber fetch geholt und als blob:-Adresse eingesetzt, ist das Bild formal
 * gleicher Herkunft. Die Flaeche bleibt damit in jedem Fall sauber.
 *
 * Jeder Fehlschlag endet still bei null: Lieber ein Bild ohne Foto als keins.
 */
async function terminbildFoto_(url) {
    if (!url) return null;
    const quelle = window.formatImageUrl ? window.formatImageUrl(url) : url;

    try {
        const antwort = await Promise.race([
            fetch(quelle, { mode: 'cors', credentials: 'omit' }),
            // Ein haengender Bildserver darf den Export nicht aufhalten.
            new Promise((_, abbruch) => setTimeout(() => abbruch(new Error('Zeitueberschreitung')), 4000))
        ]);
        if (!antwort || !antwort.ok) return null;

        const objektUrl = URL.createObjectURL(await antwort.blob());
        try {
            return await new Promise((fertig, fehler) => {
                const bild = new Image();
                bild.onload = () => { bild._objektUrl = objektUrl; fertig(bild); };
                bild.onerror = fehler;
                bild.src = objektUrl;
            });
        } catch (e) {
            URL.revokeObjectURL(objektUrl);
            return null;
        }
    } catch (e) {
        return null;
    }
}

/**
 * Zeichnet den Termin und liefert die Zeichenflaeche.
 *
 * Der Ablauf ist zweistufig: Erst wird alles vermessen und die Gesamthoehe
 * bestimmt, dann gezeichnet. Andersherum muesste die Flaeche nachtraeglich
 * vergroessert werden - und das loescht ihren Inhalt.
 */
window.zeichneTerminBild = async function (event, optionen) {
    const opt = optionen || {};

    // Das Bild folgt dem eingestellten Thema. Wer hell liest, teilt sonst ein
    // tiefschwarzes Bild - und druckt es im Zweifel auch so aus.
    const hell = opt.hell !== undefined
        ? opt.hell
        : !!(document.body && document.body.classList.contains('light-theme'));

    const K = Object.assign({}, TERMINBILD, hell ? TERMINBILD.hell : TERMINBILD.dunkel);
    const inhaltsBreite = K.breite - K.rand * 2;

    // Auf die Schriften warten. Ohne das zeichnet die Flaeche in der
    // Ersatzschrift, weil sie - anders als das Seitenlayout - nicht neu
    // gezeichnet wird, sobald die echte eintrifft.
    // Mit Zeitgrenze: Bleibt die Schriftzusage aus, ist ein Bild in der
    // Ersatzschrift immer noch besser als keines.
    if (document.fonts && document.fonts.ready) {
        try {
            await Promise.race([
                document.fonts.ready,
                new Promise(f => setTimeout(f, 2500))
            ]);
        } catch (e) { /* dann eben ohne */ }
    }

    const mess = document.createElement('canvas').getContext('2d');

    // ══ WELCHE FARBE WO ══ (so, wie es das Detailfenster handhabt)
    //
    // akzent  - eigene Terminfarbe aus der CSV, sonst Gold. Faerbt die Kopfzeile
    //           und den Streifen oben. Entspricht accentCol im Fenster.
    // K.gold  - immer Gold, unabhaengig vom Termin. Faerbt Verweise im Text,
    //           weil formatTextContent dort fest var(--accent-color) setzt.
    // K.tag*  - eigene Farben je Thema fuer die Schlagwoerter, ebenfalls
    //           unabhaengig vom Termin: .tag-badge im Stylesheet kennt die
    //           Terminfarbe nicht.
    //
    // Fehlt die Spalte oder steht dort "-", liefert parseEventColor null und
    // alles faellt aufs Gold zurueck - genau wie im Fenster.
    const eigeneFarbe = (window.parseEventColor
        && window.parseEventColor(event.color || event.akzentfarbe || event.accentColor)) || null;
    const akzent = eigeneFarbe || K.gold;

    const kopfzeile = (window.formatEventMetaHeader ? window.formatEventMetaHeader(event) : event.date)
        + (event.author ? ' | ' + event.author : '');
    const titel = String(event.title || '');
    const tags = event.category ? String(event.category).split(',').map(s => s.trim()).filter(Boolean) : [];
    const ort = event.location ? String(event.location) : '';
    const bloecke = event.content
        ? terminbildBloecke_(window.formatTextContent(event.content))
        : [];

    const foto = opt.ohneFoto ? null : await terminbildFoto_(event.image);
    const fotoHoehe = foto ? Math.round(K.breite * 0.42) : 0;

    // ── Vermessen ───────────────────────────────────────────────────────────
    mess.font = '600 26px Outfit, sans-serif';
    const kopfZeilen = terminbildZeilen_(mess, kopfzeile.toUpperCase(), inhaltsBreite);

    mess.font = '700 60px "Playfair Display", serif';
    const titelZeilen = terminbildZeilen_(mess, titel, inhaltsBreite);

    mess.font = '400 30px Outfit, sans-serif';
    const ortZeilen = ort ? terminbildZeilen_(mess, '📍 ' + ort, inhaltsBreite) : [];

    let satz = terminbildSatz_(mess, bloecke, inhaltsBreite);

    // Obergrenze fuer sehr lange Termintexte.
    //
    // Ohne sie entstuende bei einer ausfuehrlichen Ausschreibung ein mehrere
    // tausend Pixel hohes Bild. WhatsApp und Telegram zeigen davon in der
    // Vorschau nur den obersten Streifen, und ausdrucken laesst es sich auch
    // nicht mehr. Wo gekuerzt wurde, steht es da - und die Adresse in der
    // Fusszeile fuehrt zum vollstaendigen Text.
    const MAX_ZEILEN = 40;
    let bisher = 0, gekuerzt = false;
    for (let i = 0; i < satz.length; i++) {
        if (bisher + satz[i].zeilen.length > MAX_ZEILEN) {
            satz[i].zeilen = satz[i].zeilen.slice(0, Math.max(1, MAX_ZEILEN - bisher));
            satz = satz.slice(0, i + 1);
            gekuerzt = true;
            break;
        }
        bisher += satz[i].zeilen.length;
    }
    if (gekuerzt) {
        satz.push({
            typ: 'absatz', einzug: 0, groesse: 30, zeilenHoehe: 44, abstand: 16,
            zeilen: [[{ t: '… weiter auf der Website', b: 0, run: { leise: true, kursiv: true } }]]
        });
    }

    // Schlagwoerter auf Reihen verteilen. Frueher wurde einreihig gezeichnet
    // und alles, was nicht mehr passte, verschwand stumm - bei einem Termin
    // mit fuenf Schlagwoertern fehlten also welche, ohne dass man es merkte.
    mess.font = '600 24px Outfit, sans-serif';
    const tagReihen = [];
    tags.forEach(rohTag => {
        // Mit Etikett davor, wie im Fenster: <span class="tag-badge">🏷️ …</span>
        const tag = '🏷️ ' + rohTag;
        const b = mess.measureText(tag).width + 42;
        const letzte = tagReihen[tagReihen.length - 1];
        if (letzte && letzte.breite + 12 + b <= inhaltsBreite) {
            letzte.eintraege.push({ tag: tag, b: b });
            letzte.breite += 12 + b;
        } else {
            tagReihen.push({ eintraege: [{ tag: tag, b: b }], breite: b });
        }
    });

    let hoehe = fotoHoehe + K.rand;
    hoehe += kopfZeilen.length * 36 + 18;
    hoehe += titelZeilen.length * 74 + 24;
    if (tagReihen.length) hoehe += tagReihen.length * 56 + 6;
    if (ortZeilen.length) hoehe += ortZeilen.length * 42 + 14;
    satz.forEach(a => { hoehe += a.abstand + a.zeilen.length * a.zeilenHoehe; });
    // Trennlinie (40) + Fusszeile (52) + unterer Rand. Der untere Rand ist
    // damit genauso gross wie der seitliche - sonst haengt das Bild unten
    // sichtbar durch.
    hoehe += 40 + 52 + K.rand;

    // ── Zeichnen ────────────────────────────────────────────────────────────
    const canvas = document.createElement('canvas');
    canvas.width = K.breite;
    canvas.height = Math.round(hoehe);
    const ctx = canvas.getContext('2d');

    const verlauf = ctx.createLinearGradient(0, 0, 0, canvas.height);
    verlauf.addColorStop(0, K.grund);
    verlauf.addColorStop(1, K.grundTief);
    ctx.fillStyle = verlauf;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    let y = 0;

    if (foto) {
        // Zuschneiden statt verzerren: der Ausschnitt kommt aus der Mitte.
        const seiteZiel = K.breite / fotoHoehe;
        const seiteBild = foto.naturalWidth / foto.naturalHeight;
        let sb = foto.naturalWidth, sh = foto.naturalHeight, sx = 0, sy = 0;
        if (seiteBild > seiteZiel) { sb = sh * seiteZiel; sx = (foto.naturalWidth - sb) / 2; }
        else { sh = sb / seiteZiel; sy = (foto.naturalHeight - sh) / 2; }
        ctx.drawImage(foto, sx, sy, sb, sh, 0, 0, K.breite, fotoHoehe);

        // Weicher Uebergang zum Grund, damit die Kante nicht schneidet.
        // Die durchsichtige Seite muss dieselbe Farbe haben wie die deckende,
        // sonst laeuft der Verlauf im hellen Thema durch ein schmutziges Grau -
        // Browser mischen in RGB, und Weiss nach durchsichtigem Schwarz ergibt
        // genau das.
        const g = terminbildFarbe_(K.grund);
        const schatten = ctx.createLinearGradient(0, fotoHoehe - 160, 0, fotoHoehe);
        schatten.addColorStop(0, 'rgba(' + g.r + ', ' + g.g + ', ' + g.b + ', 0)');
        schatten.addColorStop(1, K.grund);
        ctx.fillStyle = schatten;
        ctx.fillRect(0, fotoHoehe - 160, K.breite, 160);
        y = fotoHoehe;
    }

    // Farbstreifen oben - NUR bei eigener Terminfarbe.
    //
    // Er bildet den farbigen Rand des Detailfensters nach, und der entsteht
    // dort ebenfalls nur dann:
    //     modalContentEl.style.borderTop = parsedColor ? `4px solid …` : '';
    //
    // Vorher zeichnete das Bild den Streifen immer und griff ohne Terminfarbe
    // aufs Gold zurueck. Damit behauptete es eine Zuordnung, die es nicht gibt:
    // Der Streifen kennzeichnet die Art des Termins, und ein Termin ohne Farbe
    // ist eben keiner Art zugeordnet.
    if (eigeneFarbe) {
        ctx.fillStyle = eigeneFarbe;
        ctx.fillRect(0, y, K.breite, 6);
    }

    y += K.rand;

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = akzent;
    ctx.font = '600 26px Outfit, sans-serif';
    kopfZeilen.forEach(z => { y += 28; ctx.fillText(z, K.rand, y); y += 8; });
    y += 18;

    ctx.fillStyle = K.text;
    ctx.font = '700 60px "Playfair Display", serif';
    titelZeilen.forEach(z => { y += 62; ctx.fillText(z, K.rand, y); y += 12; });
    y += 24;

    if (tagReihen.length) {
        // Gefuellter Chip mit leichter Rundung - .tag-badge hat 6px Radius bei
        // 0.8rem Schrift; hier ist die Schrift knapp doppelt so gross, also 11.
        ctx.font = '600 24px Outfit, sans-serif';
        ctx.lineWidth = 2;
        tagReihen.forEach(reihe => {
            let x = K.rand;
            reihe.eintraege.forEach(e => {
                terminbildRundeck_(ctx, x, y, e.b, 44, 11);
                ctx.fillStyle = K.tagGrund;
                ctx.fill();
                ctx.strokeStyle = K.tagRand;
                ctx.stroke();
                ctx.fillStyle = K.tagText;
                ctx.fillText(e.tag, x + 21, y + 30);
                x += e.b + 14;
            });
            y += 56;
        });
        y += 6;
    }

    if (ortZeilen.length) {
        ctx.fillStyle = K.textLeise;
        ctx.font = '400 30px Outfit, sans-serif';
        ortZeilen.forEach(z => { y += 34; ctx.fillText(z, K.rand, y); y += 8; });
        y += 14;
    }

    // Fliesstext mit Auszeichnung: Jeder Lauf bekommt seine eigene Schrift und
    // Farbe, gezeichnet wird von links nach rechts mit fortlaufendem Versatz.
    satz.forEach(abschnitt => {
        y += abschnitt.abstand;
        abschnitt.zeilen.forEach(zeile => {
            y += abschnitt.zeilenHoehe;
            let x = K.rand + abschnitt.einzug;
            zeile.forEach(stueck => {
                const run = stueck.run || {};
                ctx.font = terminbildSchrift_(run, abschnitt.groesse);
                // Verweise immer in Gold, nicht in der Terminfarbe:
                // formatTextContent setzt dort fest var(--accent-color).
                ctx.fillStyle = run.akzent ? K.gold : (run.leise ? K.textLeise : K.text);
                ctx.fillText(stueck.t, x, y);
                x += stueck.b || ctx.measureText(stueck.t).width;
            });
        });
    });

    y += 40;
    ctx.strokeStyle = K.linie;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(K.rand, y);
    ctx.lineTo(K.breite - K.rand, y);
    ctx.stroke();

    // Fusszeile: Verein links, Herkunft rechts. Ein weitergereichtes Bild
    // verliert sonst jeden Hinweis darauf, woher es stammt.
    //
    // Beide Haelften in der gedaempften Textfarbe - sie gehoeren zusammen und
    // sind eine Signatur, kein Inhalt. Der Name bleibt fett und etwas groesser,
    // damit die Zeile trotz gleicher Farbe eine Richtung hat.
    const info = window.globalInfoData || {};
    y += 52;
    ctx.fillStyle = K.textLeise;
    ctx.font = '700 30px Outfit, sans-serif';
    ctx.fillText('♞ ' + (info.clubName || 'Schach Rheinfelden'), K.rand, y);

    ctx.fillStyle = K.textLeise;
    ctx.font = '400 24px Outfit, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(location.host || 'schach-rheinfelden.github.io', K.breite - K.rand, y);
    ctx.textAlign = 'left';

    // Die blob:-Adresse wird nicht mehr gebraucht - sonst bliebe das Bild bis
    // zum Seitenwechsel im Speicher.
    if (foto && foto._objektUrl) URL.revokeObjectURL(foto._objektUrl);

    return canvas;
};

/**
 * Termin als Bild weitergeben.
 *
 * Auf dem Handy oeffnet sich die Teilen-Auswahl mit dem Bild als Anhang, am
 * Rechner wird es heruntergeladen. Die Teilen-Auswahl wird nur versucht, wenn
 * das Geraet Dateien auch wirklich annimmt - canShare mit der fertigen Datei
 * ist die einzige verlaessliche Auskunft darueber.
 */
function terminbildHerunterladen_(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Erst freigeben, wenn der Browser den Download begonnen hat.
    setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Zeichenflaeche zu PNG. toBlob kann werfen, deshalb im Versuch. */
function terminbildBlob_(canvas) {
    return new Promise((fertig, fehler) => {
        try {
            canvas.toBlob(b => b ? fertig(b) : fehler(new Error('Leeres Bild')), 'image/png');
        } catch (e) {
            fehler(e);
        }
    });
}

/**
 * Ein fertiges Bild weitergeben: teilen, sonst herunterladen.
 *
 * ══ WARUM DER DOWNLOAD DER AUFFANGWEG IST ══
 * navigator.share verlangt eine frische Nutzerhandlung. Zwischen dem Tippen
 * und diesem Punkt liegen aber das Laden der Schriften und des Bildes - in
 * Safari ist die Handlung dann bereits "verbraucht", und share lehnt mit
 * NotAllowedError ab. Frueher endete das in einer Fehlermeldung, obwohl das
 * Bild fertig vorlag. Abgebrochen wird deshalb nur, was der Nutzer selbst
 * abgebrochen hat (AbortError).
 *
 * @param blob  Das Bild.
 * @param name  Dateiname samt Endung.
 * @param titel Ueberschrift fuer die Teilen-Auswahl.
 */
window.bildWeitergeben = async function (blob, name, titel) {
    let datei = null;
    try {
        datei = new File([blob], name, { type: 'image/png' });
    } catch (e) { /* File-Konstruktor fehlt in aelteren Browsern */ }

    if (datei && navigator.canShare && navigator.canShare({ files: [datei] })) {
        try {
            await navigator.share({ files: [datei], title: titel });
            return;
        } catch (e) {
            if (e && e.name === 'AbortError') return;
            console.warn('Teilen nicht moeglich, lade herunter:', e);
        }
    }
    terminbildHerunterladen_(blob, name);
};

/** Dateiname aus einem beliebigen Titel - ohne Zeichen, die Dateisysteme stoeren. */
window.bildDateiname = function (titel, ersatz) {
    return (String(titel || ersatz)
        .replace(/[^\wäöüÄÖÜß\- ]+/g, '')
        .trim()
        .replace(/\s+/g, '_') || ersatz) + '.png';
};

/* Die Bausteine der Terminkarte stehen auch anderen Seiten offen - die
   Bestenliste zeichnet damit ihre Spielerkarte. Sie hier zu oeffnen ist
   billiger, als das Zeichenwerkzeug ein zweites Mal zu schreiben. */
window.bildwerkzeug = {
    farben: TERMINBILD,
    rundeck: terminbildRundeck_,
    farbe: terminbildFarbe_,
    foto: terminbildFoto_,
    zeilen: terminbildZeilen_,
    blob: terminbildBlob_,

    /** Auf die Schriften warten - mit Zeitgrenze, sonst haengt der Knopf. */
    schriftenBereit: async function () {
        if (!document.fonts || !document.fonts.ready) return;
        try {
            await Promise.race([
                document.fonts.ready,
                new Promise(f => setTimeout(f, 2500))
            ]);
        } catch (e) { /* dann eben in der Ersatzschrift */ }
    },

    /** Farbtafel fuer das gerade eingestellte Thema. */
    tafel: function (hell) {
        const h = hell !== undefined
            ? hell
            : !!(document.body && document.body.classList.contains('light-theme'));
        return Object.assign({}, TERMINBILD, h ? TERMINBILD.hell : TERMINBILD.dunkel);
    }
};

window.teileTerminAlsBild = async function (id) {
    // ══ WOHER DER TERMIN KOMMT ══
    // Massgeblich ist der Termin, den das Fenster gerade anzeigt - er wird
    // beim Oeffnen unter window.offenerTermin abgelegt.
    //
    // Vorher wurde stattdessen die Terminliste durchsucht. Auf der Startseite
    // ging das gut, im Terminarchiv nie: Dort liegt der gesamte Code in einer
    // Funktionshuelle - "(function() { ... })()" -, und damit ist die Variable
    // globalEventsData von aussen unsichtbar. Die Suche lief ins Leere, und
    // der Knopf tat nichts. Der abgelegte Termin umgeht die Frage vollstaendig:
    // Es kann nur einen geben, naemlich den angezeigten.
    let event = window.offenerTermin;

    if (!event || (id !== undefined && String(event.id) !== String(id))) {
        const daten = window.globalEventsData
            || (typeof globalEventsData !== 'undefined' ? globalEventsData : []);
        event = (daten || []).find(e => String(e.id) === String(id)) || event;
    }

    if (!event) {
        console.warn('Termin nicht gefunden:', id);
        return;
    }

    const knopf = document.getElementById('termin-bild-btn');
    const vorher = knopf ? knopf.innerHTML : '';
    if (knopf) { knopf.disabled = true; knopf.textContent = 'Erstelle Bild …'; }

    try {
        let blob;
        try {
            blob = await terminbildBlob_(await window.zeichneTerminBild(event));
        } catch (e) {
            // Zweiter Versuch ohne Foto. Wenn ueberhaupt etwas scheitert, dann
            // das Bild - Schrift und Formen koennen die Flaeche nicht
            // verunreinigen. Ein Termin ohne Foto ist besser als eine
            // Fehlermeldung.
            console.warn('Bild ohne Foto, weil das Foto scheiterte:', e);
            blob = await terminbildBlob_(await window.zeichneTerminBild(event, { ohneFoto: true }));
        }

        await window.bildWeitergeben(
            blob, window.bildDateiname(event.title, 'Termin'), event.title);
    } catch (e) {
        console.error('Termin als Bild fehlgeschlagen', e);
        alert('Das Bild konnte nicht erstellt werden.');
    } finally {
        if (knopf) { knopf.disabled = false; knopf.innerHTML = vorher; }
    }
};

window.generateICSFromEvents = function (events, filename) {
    function formatYMD(d) {
        if (!d || isNaN(d.getTime())) return "20991231";
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}${m}${day}`;
    }

    function formatHHMMSS(timeStr) {
        if (!timeStr) return "000000";
        const parts = timeStr.split(':');
        const h = (parts[0] || "00").padStart(2, '0');
        const m = (parts[1] || "00").padStart(2, '0');
        return `${h}${m}00`;
    }

    function cleanICSDesc(content) {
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

    let icsContent = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Schach Rheinfelden//NONSGML v1.0//EN\r\n";

    events.forEach(event => {
        let startRaw = (event.date || '').trim();
        let endRaw = (event.endDate || event.enddate || '').trim();
        if (!endRaw && (startRaw.includes(' - ') || startRaw.includes('–') || startRaw.includes(' bis '))) {
            const parts = startRaw.split(/\s+[-–]\s+|\s+bis\s+/i);
            if (parts.length === 2) {
                startRaw = parts[0].trim();
                endRaw = parts[1].trim();
            }
        }

        const parsedStart = window.parseFlexDate(startRaw);
        const parsedEnd = endRaw ? window.parseFlexDate(endRaw) : parsedStart;

        let dtStartLine = '';
        let dtEndLine = '';

        // Case 4: TBD (?) -> Ganztägig am 31.12. des aktuellen Jahres
        if (parsedStart.type === 'tbd' || !parsedStart.date) {
            const y = new Date().getFullYear();
            dtStartLine = `DTSTART;VALUE=DATE:${y}1231`;
            dtEndLine = `DTEND;VALUE=DATE:${y + 1}0101`;
        }
        // Case 3: Jahr -> Ganztägiger Balken fürs gesamte Jahr
        else if (parsedStart.type === 'year') {
            const y = parsedStart.date.getFullYear();
            dtStartLine = `DTSTART;VALUE=DATE:${y}0101`;
            dtEndLine = `DTEND;VALUE=DATE:${y + 1}0101`;
        }
        // Case 3: Monat -> Ganztägiger Balken fürs gesamte Monat
        else if (parsedStart.type === 'month') {
            const y = parsedStart.date.getFullYear();
            const m = parsedStart.date.getMonth();
            const d1 = new Date(y, m, 1);
            const d2 = new Date(y, m + 1, 1);
            dtStartLine = `DTSTART;VALUE=DATE:${formatYMD(d1)}`;
            dtEndLine = `DTEND;VALUE=DATE:${formatYMD(d2)}`;
        }
        // Case 1 & 2: Konkrete Tage (Ein oder mehrere Tage)
        else {
            const hasTime = !!(event.time && event.time.trim());
            // Wenn KEINE Uhrzeit vorhanden ist -> Ganztägig (VALUE=DATE)
            if (!hasTime) {
                const d1 = parsedStart.date;
                const d2Base = (parsedEnd && parsedEnd.date) ? parsedEnd.date : d1;
                const d2 = new Date(d2Base.getTime() + 86400000); // +1 Tag exklusiv nach RFC 5545
                dtStartLine = `DTSTART;VALUE=DATE:${formatYMD(d1)}`;
                dtEndLine = `DTEND;VALUE=DATE:${formatYMD(d2)}`;
            }
            // Wenn Uhrzeit vorhanden ist -> Mit Uhrzeit (TZID=Europe/Berlin)
            else {
                const startYMD = formatYMD(parsedStart.date);
                const endYMD = (parsedEnd && parsedEnd.date) ? formatYMD(parsedEnd.date) : startYMD;
                const startTime = formatHHMMSS(event.time.trim());
                const endTimeRaw = (event.endTime || event.endtime || '').trim();

                dtStartLine = `DTSTART;TZID=Europe/Berlin:${startYMD}T${startTime}`;

                if (endTimeRaw) {
                    dtEndLine = `DTEND;TZID=Europe/Berlin:${endYMD}T${formatHHMMSS(endTimeRaw)}`;
                } else {
                    // Regel 1: wenn nur Startzeit angegeben, dann bis Mitternacht (235900) am Enddatum/Startdatum
                    dtEndLine = `DTEND;TZID=Europe/Berlin:${endYMD}T235900`;
                }
            }
        }

        const description = cleanICSDesc(event.content);

        icsContent += "BEGIN:VEVENT\r\n";
        icsContent += `${dtStartLine}\r\n`;
        icsContent += `${dtEndLine}\r\n`;
        icsContent += `SUMMARY:${event.title}\r\n`;
        icsContent += `LOCATION:${event.location || ''}\r\n`;
        if (description) {
            icsContent += `DESCRIPTION:${description}\r\n`;
        }
        icsContent += "END:VEVENT\r\n";
    });
    icsContent += "END:VCALENDAR";

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

window.renderModalHeaderImage = function (item, title) {
    if (!item || !item.image || String(item.image).trim() === '') return '';
    const val = String(item.bildImModal || item.showImageInModal || item.showModalImage || item.imageInModal || item.modalImage || '').trim().toLowerCase();
    // Spalte "bildImModal":
    //   ja                 -> Bild oben im Fenster, Ausschnitt aus der Mitte
    //   oben / unten       -> Ausschnitt vom oberen bzw. unteren Bildrand
    //   10%  (oder ja, 10%) -> Ausschnitt genau festlegen: 0 % = ganz oben, 100 % = ganz unten
    // Die Kachel bleibt davon unberuehrt - nur der Ausschnitt im Fenster verschiebt sich.
    // So sitzt bei einem Hochformat das Gesicht im Bild statt der Bauch.
    let hoehe = null;
    const prozent = val.match(/(\d{1,3}(?:[.,]\d+)?)\s*%/);
    if (prozent) hoehe = Math.min(100, parseFloat(prozent[1].replace(',', '.'))) + '%';
    else if (/\b(oben|top)\b/.test(val)) hoehe = '0%';
    else if (/\b(unten|bottom)\b/.test(val)) hoehe = '100%';
    else if (/\b(mitte|center)\b/.test(val)) hoehe = '50%';
    const an = hoehe !== null || /^(ja|true|1|yes)\b/.test(val);
    if (an) {
        const imgUrl = String(item.image).trim();
        const altText = (title || item.title || 'Vorschaubild').replace(/"/g, '&quot;');
        const lage = hoehe && hoehe !== '50%' ? ` style="object-position: 50% ${hoehe};"` : '';
        return `
            <div class="modal-hero-header" data-betrachter title="Bild vergrößern">
                <img src="${imgUrl}" alt="${altText}"${lage} tabindex="0" role="button" loading="lazy" decoding="async">
            </div>
        `;
    }
    return '';
};

document.addEventListener('DOMContentLoaded', () => {
    const heroTitle = document.getElementById('hero-title');
    if (heroTitle) {
        heroTitle.style.cursor = 'pointer';
        heroTitle.addEventListener('click', () => {
            window.location.href = 'index.html';
        });
    }
    window.loadGlobalInfoAndFooter();
});

/* ===========================================================================
   Filter-Knoepfe: nach Aktualitaet sortiert und auf wenige reduziert
   ===========================================================================
   Mit wachsendem Bestand wachsen auch die Kategorien. Zwanzig Knoepfe ueber
   drei Reihen sind keine Hilfe mehr, sondern eine Wand - besonders auf dem
   Handy, wo sie den halben Bildschirm belegen, bevor der erste Inhalt kommt.

   Deshalb zwei Regeln:
     1. Sortiert wird nach AKTUALITAET, nicht alphabetisch. Was zuletzt benutzt
        wurde, steht vorn - danach sucht man am ehesten.
     2. Gezeigt werden nur die ersten paar, der Rest kommt auf Knopfdruck.
   =========================================================================== */

/**
 * Sammelt alle Kategorien und sortiert sie zeitlich.
 *
 * ZWEI MODI, weil zwei verschiedene Fragen dahinterstehen:
 *
 *   'neueste' - fuer News und Mediathek.
 *       Was zuletzt VEROEFFENTLICHT wurde, steht vorn. Bei veroeffentlichten
 *       Inhalten ist das Neueste das Interessanteste.
 *
 *   'bevorstehend' - fuer Termine.
 *       Was als Naechstes STATTFINDET, steht vorn. Hier waere "neueste" sogar
 *       irrefuehrend: Es wuerde die Kategorie mit dem am weitesten entfernten
 *       Termin nach vorn holen. Wer die Terminseite oeffnet, sucht aber das
 *       Naechstliegende, nicht das Fernste.
 *       Kategorien mit ausschliesslich vergangenen Terminen wandern ans Ende.
 *
 * @param {Array}    items    die Datensaetze
 * @param {Function} getTags  liefert die Kategorien eines Datensatzes als Array
 * @param {Function} getDate  liefert das Datum eines Datensatzes (Date oder Zahl)
 * @param {Object}   [options] { modus: 'neueste' | 'bevorstehend' }
 * @return {string[]} Kategorien in sinnvoller Reihenfolge
 */
window.sortiereTagsNachAktualitaet = function (items, getTags, getDate, options) {
    const modus = (options && options.modus) || 'neueste';
    const heute = new Date();
    heute.setHours(0, 0, 0, 0);
    const heuteZeit = heute.getTime();

    const spaetestes = {};   // groesstes Datum je Kategorie
    const naechstes = {};    // naechstes Datum ab heute je Kategorie

    (items || []).forEach(function (it) {
        let t = null;
        if (getDate) {
            const d = getDate(it);
            if (d instanceof Date && !isNaN(d)) t = d.getTime();
            else if (typeof d === 'number' && isFinite(d)) t = d;
        }
        (getTags(it) || []).forEach(function (tag) {
            const s = String(tag || '').trim();
            if (!s) return;
            if (!(s in spaetestes)) spaetestes[s] = -Infinity;
            if (t === null) return;
            if (t > spaetestes[s]) spaetestes[s] = t;
            if (t >= heuteZeit && (!(s in naechstes) || t < naechstes[s])) naechstes[s] = t;
        });
    });

    return Object.keys(spaetestes).sort(function (a, b) {
        if (modus === 'bevorstehend') {
            const A = naechstes[a], B = naechstes[b];
            if (A !== undefined && B !== undefined && A !== B) return A - B;  // frueher zuerst
            if (A !== undefined && B === undefined) return -1;                // Kommendes vor Vergangenem
            if (A === undefined && B !== undefined) return 1;
        }
        if (spaetestes[b] !== spaetestes[a]) return spaetestes[b] - spaetestes[a];
        return a.localeCompare(b, 'de');   // gleichauf: alphabetisch
    });
};

/**
 * Schreibt Filterknoepfe in einen Container und versteckt ueberzaehlige.
 *
 * @param {Element}  container
 * @param {string[]} buttonsHtml  fertige Knopf-Elemente, der erste ist "Alle"
 * @param {Object}   [options]    { limit: 6 }
 */
window.renderFilterTags = function (container, buttonsHtml, options) {
    if (!container || !buttonsHtml || !buttonsHtml.length) return;
    const limit = (options && typeof options.limit === 'number') ? options.limit : 6;

    // Wenig genug, um alles zu zeigen - dann kein Aufklappen.
    if (buttonsHtml.length <= limit + 1) {
        container.innerHTML = buttonsHtml.join('');
        return;
    }

    const sichtbar = buttonsHtml.slice(0, limit + 1);
    const rest = buttonsHtml.slice(limit + 1);

    // Steht die AKTIVE Kategorie im versteckten Teil, wird gleich aufgeklappt.
    // Sonst saehe man einen Filter wirken, ohne zu erkennen, welcher.
    const aktivImRest = rest.some(function (h) { return /class="[^"]*\bactive\b/.test(h); });

    const gruppe = 'ft-' + (container.id || String(Math.random()).slice(2, 8));

    container.innerHTML =
        sichtbar.join('') +
        '<span class="filter-rest' + (aktivImRest ? '' : ' hidden') + '" data-gruppe="' + gruppe + '">' +
            rest.join('') +
        '</span>' +
        '<button type="button" class="filter-btn filter-more" data-gruppe="' + gruppe + '" ' +
        'aria-expanded="' + (aktivImRest ? 'true' : 'false') + '" ' +
        'onclick="window.toggleFilterTags(\'' + gruppe + '\', this)">' +
        (aktivImRest ? 'weniger anzeigen' : '+ ' + rest.length + ' weitere') +
        '</button>';
};

/**
 * Klappt die Filterleiste auf, falls ein bestimmter Knopf im verborgenen Teil
 * steckt.
 *
 * Wird gebraucht, wenn ein Filter von aussen gesetzt wird - etwa durch einen
 * Klick auf ein Schlagwort. Ohne das griffe der Filter zwar, die Leiste zeigte
 * aber weiterhin "Alle" an: Man saehe eine gefilterte Liste, ohne zu erkennen,
 * wonach gefiltert wird, und faende den Weg zurueck nicht.
 *
 * Fuer News und Termine geschieht das von selbst, weil deren Filterleiste nach
 * jedem Wechsel neu aufgebaut wird und renderFilterTags den aktiven Knopf
 * beruecksichtigt. Die Mediathek baut ihre Leiste nur einmal auf.
 */
window.zeigeFilterTag = function (container, knopf) {
    if (!container || !knopf) return;
    const rest = knopf.closest ? knopf.closest('.filter-rest') : null;
    if (!rest || !rest.classList.contains('hidden')) return;

    const gruppe = rest.getAttribute('data-gruppe');
    const mehrKnopf = container.querySelector('.filter-more[data-gruppe="' + gruppe + '"]');
    window.toggleFilterTags(gruppe, mehrKnopf);
};

/** Klappt die uebrigen Filterknoepfe auf oder zu. */
window.toggleFilterTags = function (gruppe, knopf) {
    const rest = document.querySelector('.filter-rest[data-gruppe="' + gruppe + '"]');
    if (!rest) return;
    const zu = rest.classList.toggle('hidden');
    if (knopf) {
        knopf.textContent = zu ? '+ ' + rest.children.length + ' weitere' : 'weniger anzeigen';
        knopf.setAttribute('aria-expanded', zu ? 'false' : 'true');
    }
};

/**
 * Ist ein Termin vorbei?
 *
 * Massgeblich ist das ENDE, nicht der Beginn: Ein laufendes Mehrtagesturnier
 * gehoert nicht ins Verblasste. Termine ohne festes Datum ("?" oder "TBD")
 * gelten nie als vergangen - sie stehen ja noch aus.
 *
 * Eine Stelle statt vier: Zuvor rechnete jede Datei das fuer sich aus, und das
 * Detailfenster gar nicht.
 */
window.istVergangenerTermin = function (event) {
    if (!event) return false;
    const parsed = window.parseFlexDate ? window.parseFlexDate(event.date) : null;
    if (parsed && parsed.type === 'tbd') return false;

    const heute = new Date();
    heute.setHours(0, 0, 0, 0);

    const ende = window.getEventEndDate ? window.getEventEndDate(event) : null;
    if (!ende || isNaN(ende)) return false;
    return ende < heute;
};

/* ===========================================================================
   Tastaturbedienung für anklickbare Elemente
   ===========================================================================
   Im Projekt tragen 14 div-, article- und li-Elemente ein onclick: News- und
   Terminkacheln, Spielerkarten, Turnier-Flipcards, Mediathek-Kacheln, die
   Begegnungen im Liga-Center. Mit der Maus funktionieren sie, per Tastatur
   waren sie nicht erreichbar - ein div bekommt von sich aus keinen Fokus.
   Wer mit der Tastatur navigiert oder einen Screenreader nutzt, kam an keine
   einzige Kachel.

   Statt in sechs Dateien 14 Stellen einzeln zu ergaenzen, laeuft es hier
   zentral: Ein Beobachter ruestet jedes neu gerenderte Element nach. Das
   erfasst auch alles, was spaeter dazukommt - Nachladen per "weitere
   anzeigen", Filterwechsel, neue Kacheln aus der CSV.
   =========================================================================== */

/** Elemente, die von sich aus fokussierbar sind - die bleiben unberuehrt. */
const NATIV_BEDIENBAR = ['a', 'button', 'input', 'select', 'textarea', 'summary'];

/**
 * Sucht einen sprechenden Namen fuer das Element.
 * Eine Ueberschrift ist besser als der ganze Kachelinhalt: "Willkommen auf
 * unserer neuen Vereins-Webseite" statt Datum, Titel, Vorschautext und
 * Schlagworten am Stueck.
 */
function findeBeschriftung_(el) {
    const ueberschrift = el.querySelector('h1, h2, h3, h4, .news-title, .event-title, .player-name, .media-title');
    const quelle = ueberschrift || el;
    return String(quelle.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 120);
}

/**
 * Macht anklickbare Elemente fokussierbar und benennt sie.
 * @param {Element} [wurzel] Bereich, der durchsucht wird (Vorgabe: ganze Seite)
 */
window.macheKlickbarErreichbar = function (wurzel) {
    const bereich = wurzel && wurzel.querySelectorAll ? wurzel : document;
    const kandidaten = [];

    if (bereich.matches && bereich.matches('[onclick]')) kandidaten.push(bereich);
    bereich.querySelectorAll('[onclick]').forEach(function (el) { kandidaten.push(el); });

    kandidaten.forEach(function (el) {
        if (NATIV_BEDIENBAR.indexOf(el.tagName.toLowerCase()) !== -1) return;
        if (el.hasAttribute('tabindex')) return;

        el.setAttribute('tabindex', '0');
        if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
        if (!el.hasAttribute('aria-label')) {
            const name = findeBeschriftung_(el);
            if (name) el.setAttribute('aria-label', name);
        }
    });
};

/* Enter und Leertaste loesen aus, was ein Klick ausloesen wuerde. */
document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;

    const el = e.target;
    if (!el || !el.getAttribute) return;
    if (el.getAttribute('role') !== 'button') return;
    if (NATIV_BEDIENBAR.indexOf(el.tagName.toLowerCase()) !== -1) return;

    // Innerhalb von Eingabefeldern haben beide Tasten eine eigene Bedeutung.
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    e.preventDefault();          // verhindert das Scrollen bei der Leertaste
    el.click();
});

/* ─────────────────────────────────────────────────────────────────────
   TEILEN

   Lag frueher dreimal fast gleich in app.js, news-archive.js und
   events-archive.js. Hier steht es einmal - shared.js laedt auf JEDER
   Seite vor den Seitenskripten, also steht es allen zur Verfuegung.

   Zwei Wege, je nach Geraet:
   - Handy/Tablet: das Teilen-Blatt des Systems (WhatsApp, Mail, ...).
   - Rechner ohne dieses Blatt: der Verweis wandert in die Zwischenablage.
   ───────────────────────────────────────────────────────────────────── */

window.shareContent = function (title, text, customUrl) {
    const url = customUrl || window.location.href;

    if (navigator.share) {
        navigator.share({ title: title, text: text, url: url }).catch(function (fehler) {
            // Wer das Teilen-Blatt wieder zumacht, loest ein "AbortError" aus.
            // Das ist kein Fehler, sondern eine Entscheidung - hier passiert
            // dann bewusst gar nichts.
            if (fehler && fehler.name === 'AbortError') return;
            inZwischenablage_(title, url);
        });
        return;
    }

    inZwischenablage_(title, url);
};

function inZwischenablage_(title, url) {
    // navigator.clipboard gibt es nur auf https (und localhost). Auf einer
    // unverschluesselten Seite ist es schlicht nicht da - dann bekommt der
    // Besucher den Verweis wenigstens zum Herauskopieren angezeigt.
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
        window.prompt('Verweis kopieren:', url);
        return;
    }
    navigator.clipboard.writeText(title + '\n' + url)
        .then(function () { alert('Link kopiert!'); })
        .catch(function () { window.prompt('Verweis kopieren:', url); });
}

window.buildShareUrl = function (type, id) {
    const url = new URL(window.location.href);
    url.searchParams.set(type + 'Id', id);
    return url.origin + url.pathname + url.search; // ohne #-Anker
};

/* ─────────────────────────────────────────────────────────────────────
   NAMEN VERGLEICHEN

   Die Bestenliste schreibt "Bonic, Adam", die Spielerliste "Adam Bonic",
   und irgendwo steht "Müller" einmal als "Mueller". Der Schluessel macht
   daraus dieselbe Zeichenfolge: ohne Akzente, klein, Woerter sortiert.
   Dieselbe Regel wie in js/bestenliste.js - sonst finden sich Personen
   auf der einen Seite und auf der anderen nicht.
   ───────────────────────────────────────────────────────────────────── */

window.namensSchluessel = function (name) {
    return String(name || '')
        .replace(/,/g, ' ')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/).filter(Boolean).sort().join(' ');
};

/**
 * Laufbahn-Summen aus der Bestenliste, je Person: Map Schluessel -> {punkte, partien}.
 * Wird nur einmal geladen, auch wenn zehn Spielerfenster danach fragen. Fehlt
 * die Datei, kommt eine leere Map zurueck - dann gibt es eben keinen Verweis.
 */
let bestenlisteBilanzenLaden_ = null;
window.bestenlisteBilanzen = function () {
    if (bestenlisteBilanzenLaden_) return bestenlisteBilanzenLaden_;
    bestenlisteBilanzenLaden_ = (async function () {
        const antwort = await window.fetchCSVSource('data/bestenliste.csv');
        if (!antwort || !antwort.ok) return new Map();
        const zeilen = parseCSVShared(await window.fetchTextWithEncoding(antwort));
        if (zeilen.length < 2) return new Map();

        const kopf = zeilen[0].map(function (h) { return String(h).trim().toLowerCase(); });
        const iName = kopf.indexOf('name');
        const iPunkte = kopf.indexOf('punkte');
        const iPartien = kopf.indexOf('partien');
        if (iName < 0 || iPunkte < 0 || iPartien < 0) return new Map();

        const summen = new Map();
        zeilen.slice(1).forEach(function (z) {
            const k = window.namensSchluessel(z[iName]);
            if (!k) return;
            const s = summen.get(k) || { punkte: 0, partien: 0 };
            s.punkte += parseFloat(String(z[iPunkte] || '0').replace(',', '.')) || 0;
            s.partien += parseInt(z[iPartien], 10) || 0;
            summen.set(k, s);
        });
        return summen;
    })().catch(function () { return new Map(); });
    return bestenlisteBilanzenLaden_;
};

/** 7.5 -> "7½" - so schreibt es die Bestenliste auch. */
window.punkteMitHalb = function (p) {
    const ganz = Math.floor(p);
    return (p - ganz >= 0.5) ? (ganz === 0 ? '½' : ganz + '½') : String(ganz);
};


/* ─────────────────────────────────────────────────────────────────────
   KONTAKTFORMULAR

   Knopf "Nachricht schreiben" im Footer jeder Seite; das Formular oeffnet
   als Fenster. Der Besucher waehlt eine der Adressen aus contact.email.

   Zwei Wege, je nach Infoblatt:
   - contact.formUrl gesetzt  -> Versand ueber das Apps-Script
                                 (apps-script/Kontakt.gs)
   - contact.formUrl leer     -> das E-Mail-Programm des Besuchers oeffnet
                                 sich mit fertig ausgefuelltem Text.
   Das Formular funktioniert also auch ohne Skript - nur weniger bequem.
   ───────────────────────────────────────────────────────────────────── */

function kontaktAdressen_() {
    const info = window.globalInfoData || {};
    const c = info.contact || info.Contact || {};
    return String(c.email || '').split(';')
        .map(function (a) { return a.trim(); })
        .filter(function (a) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a); });
}

function kontaktSendeUrl_() {
    const info = window.globalInfoData || {};
    const c = info.contact || info.Contact || {};
    return String(c.formurl || c.formUrl || '').trim();
}

function kontaktEntschaerfe_(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

let kontaktGeoeffnetUm_ = 0;
let kontaktHerkunft_ = null;

function kontaktFormularHTML_(adressen, vorwahl) {
    const wahl = adressen.length > 1
        ? '<label class="kontakt-feld"><span>An</span>'
            + '<select name="an" class="search-bar" required>'
            + adressen.map(function (a) {
                return '<option value="' + kontaktEntschaerfe_(a) + '"'
                    + (a === vorwahl ? ' selected' : '') + '>' + kontaktEntschaerfe_(a) + '</option>';
            }).join('')
            + '</select></label>'
        : '<input type="hidden" name="an" value="' + kontaktEntschaerfe_(adressen[0]) + '">'
            + '<p class="kontakt-an">An: <strong>' + kontaktEntschaerfe_(adressen[0]) + '</strong></p>';

    return '<form id="kontakt-form" class="kontakt-form" novalidate>'
        + wahl
        + '<div class="kontakt-reihe">'
        + '<label class="kontakt-feld"><span>Name</span>'
        + '<input type="text" name="name" class="search-bar" maxlength="100" required autocomplete="name"></label>'
        + '<label class="kontakt-feld"><span>E-Mail</span>'
        + '<input type="email" name="email" class="search-bar" maxlength="200" required autocomplete="email"></label>'
        + '</div>'
        + '<label class="kontakt-feld"><span>Betreff <small>(optional)</small></span>'
        + '<input type="text" name="betreff" class="search-bar" maxlength="150"></label>'
        + '<label class="kontakt-feld"><span>Nachricht</span>'
        + '<textarea name="nachricht" class="search-bar" rows="6" maxlength="3000" required></textarea></label>'
        // Honigtopf: fuer Menschen unsichtbar, Bots fuellen ihn aus.
        + '<input type="text" name="website" class="kontakt-honig" tabindex="-1" autocomplete="off" aria-hidden="true">'
        + '<p class="kontakt-hinweis">Deine Angaben verwenden wir nur, um dir zu antworten. Mehr dazu im '
        + '<a href="#" onclick="openLegalModal(\'datenschutz\'); return false;">Datenschutz</a>.</p>'
        + '<div class="kontakt-aktionen">'
        + '<button type="submit" class="btn btn-primary">Nachricht senden</button>'
        + '<span id="kontakt-status" class="kontakt-status" role="status" aria-live="polite"></span>'
        + '</div>'
        + '</form>';
}

function kontaktFensterHolen_() {
    let fenster = document.getElementById('kontakt-modal');
    if (fenster) return fenster;

    fenster = document.createElement('div');
    fenster.id = 'kontakt-modal';
    fenster.className = 'modal hidden';
    fenster.setAttribute('role', 'dialog');
    fenster.setAttribute('aria-modal', 'true');
    fenster.setAttribute('aria-labelledby', 'kontakt-titel');
    fenster.innerHTML =
        '<div class="modal-overlay" onclick="closeKontaktModal()"></div>'
        + '<div class="modal-content glass-card kontakt-fenster">'
        + '<button class="close-btn" onclick="closeKontaktModal()" aria-label="Kontaktformular schliessen">&times;</button>'
        + '<h2 id="kontakt-titel" class="kontakt-titel">✉️ Nachricht an uns</h2>'
        + '<div id="kontakt-inhalt"></div>'
        + '</div>';
    document.body.appendChild(fenster);

    // Escape schliesst, Tab bleibt im Fenster.
    fenster.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') { window.closeKontaktModal(); return; }
        if (ev.key !== 'Tab') return;
        const fokusierbar = Array.from(fenster.querySelectorAll(
            'button, a[href], input:not([type="hidden"]):not(.kontakt-honig), select, textarea'))
            .filter(function (el) { return !el.disabled && el.offsetParent !== null; });
        if (!fokusierbar.length) return;
        const erstes = fokusierbar[0];
        const letztes = fokusierbar[fokusierbar.length - 1];
        if (ev.shiftKey && document.activeElement === erstes) { ev.preventDefault(); letztes.focus(); }
        else if (!ev.shiftKey && document.activeElement === letztes) { ev.preventDefault(); erstes.focus(); }
    });

    fenster.addEventListener('submit', function (ev) {
        if (ev.target && ev.target.id === 'kontakt-form') {
            ev.preventDefault();
            kontaktSenden_(ev.target);
        }
    });
    return fenster;
}

/** @param vorwahl Optional eine der Adressen, die vorausgewaehlt sein soll. */
window.openKontaktModal = function (vorwahl) {
    const adressen = kontaktAdressen_();
    if (!adressen.length) return;

    const fenster = kontaktFensterHolen_();
    document.getElementById('kontakt-inhalt').innerHTML = kontaktFormularHTML_(adressen, vorwahl);

    kontaktHerkunft_ = document.activeElement;
    kontaktGeoeffnetUm_ = Date.now();
    fenster.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    const erstes = fenster.querySelector('[name="name"]');
    if (erstes) erstes.focus();
};

window.closeKontaktModal = function () {
    const fenster = document.getElementById('kontakt-modal');
    if (!fenster) return;
    fenster.classList.add('hidden');
    document.body.style.overflow = '';
    if (kontaktHerkunft_ && typeof kontaktHerkunft_.focus === 'function') kontaktHerkunft_.focus();
    kontaktHerkunft_ = null;
};

function kontaktDanke_(text) {
    document.getElementById('kontakt-inhalt').innerHTML =
        '<div class="kontakt-danke">'
        + '<div class="kontakt-danke-symbol" aria-hidden="true">♞</div>'
        + '<p>' + text + '</p>'
        + '<button type="button" class="btn btn-secondary" onclick="closeKontaktModal()">Schliessen</button>'
        + '</div>';
    const zu = document.querySelector('#kontakt-inhalt .btn');
    if (zu) zu.focus();
}

async function kontaktSenden_(form) {
    const status = document.getElementById('kontakt-status');
    const feld = function (n) {
        const el = form.querySelector('[name="' + n + '"]');
        return el ? String(el.value || '').trim() : '';
    };

    // Bot-Schutz: ausgefuellter Honigtopf oder Absenden in unter 3 Sekunden.
    // Bots bekommen ein "Danke" zu sehen - ein Fehler wuerde ihnen verraten,
    // woran sie gescheitert sind.
    if (feld('website') || Date.now() - kontaktGeoeffnetUm_ < 3000) {
        kontaktDanke_('Vielen Dank für deine Nachricht!');
        return;
    }

    if (!form.reportValidity()) return;

    const daten = {
        typ: 'kontakt',   // Erkennungszeichen, falls das Skript-Projekt mehrere Formulare annimmt
        an: feld('an'),
        name: feld('name'),
        email: feld('email'),
        betreff: feld('betreff'),
        nachricht: feld('nachricht'),
        website: '',
        seite: location.origin + location.pathname,
        dauer: Date.now() - kontaktGeoeffnetUm_
    };

    // Nur Adressen aus dem Infoblatt - auch wenn jemand das Auswahlfeld
    // im Browser umschreibt. Das Skript prueft dasselbe noch einmal.
    if (kontaktAdressen_().indexOf(daten.an) === -1) return;

    const url = kontaktSendeUrl_();

    // ── Ohne Skript: E-Mail-Programm oeffnen ─────────────────────────
    if (!url) {
        const betreff = daten.betreff || 'Nachricht über die Website';
        const text = daten.nachricht + '\n\n— ' + daten.name + ' (' + daten.email + ')';
        location.href = 'mailto:' + daten.an
            + '?subject=' + encodeURIComponent(betreff)
            + '&body=' + encodeURIComponent(text);
        kontaktDanke_('Dein E-Mail-Programm sollte sich jetzt mit der fertigen Nachricht geöffnet haben – '
            + 'du musst sie dort nur noch absenden.');
        return;
    }

    // ── Mit Skript ───────────────────────────────────────────────────
    const knopf = form.querySelector('button[type="submit"]');
    if (knopf) knopf.disabled = true;
    if (status) status.textContent = 'Wird gesendet …';

    try {
        // Ohne eigenen Content-Type geht der Text als text/plain hinaus. Das
        // ist eine "einfache" Anfrage ohne Vorabpruefung, die Apps Script
        // annimmt - und deren Antwort wir lesen duerfen.
        const antwort = await fetch(url, { method: 'POST', body: JSON.stringify(daten) });
        const ergebnis = await antwort.json();
        if (ergebnis && ergebnis.ok) {
            kontaktDanke_('Vielen Dank, ' + kontaktEntschaerfe_(daten.name.split(' ')[0])
                + '! Deine Nachricht ist angekommen. Wir antworten dir an <strong>'
                + kontaktEntschaerfe_(daten.email) + '</strong>.');
            return;
        }
        throw new Error((ergebnis && ergebnis.fehler) || 'Unbekannter Fehler');
    } catch (e) {
        if (status) {
            status.innerHTML = 'Senden hat nicht geklappt'
                + (e && e.message && e.message !== 'Failed to fetch' ? ' (' + kontaktEntschaerfe_(e.message) + ')' : '')
                + '. Schreib uns gern direkt an <a href="mailto:' + kontaktEntschaerfe_(daten.an) + '">'
                + kontaktEntschaerfe_(daten.an) + '</a>.';
        }
        if (knopf) knopf.disabled = false;
    }
}

/* Neu gerenderte Elemente automatisch nachruesten.
   Die Kacheln entstehen erst nach dem Laden der CSV-Dateien, teils spaeter
   durch Filter oder Nachladen - ein einmaliger Durchlauf beim Seitenstart
   wuerde sie verpassen. */
document.addEventListener('DOMContentLoaded', function () {
    window.macheKlickbarErreichbar();

    if (typeof MutationObserver === 'undefined') return;
    const beobachter = new MutationObserver(function (aenderungen) {
        aenderungen.forEach(function (a) {
            a.addedNodes.forEach(function (n) {
                if (n.nodeType === 1) window.macheKlickbarErreichbar(n);
            });
        });
    });
    beobachter.observe(document.body, { childList: true, subtree: true });
});
