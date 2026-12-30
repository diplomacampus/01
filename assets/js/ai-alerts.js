// Diploma Campus - AI Smart Alerts & Latest Notifications Engine (assets/js/ai-alerts.js)
// Works 100% client-side with zero exposed API keys; optionally hooks into /api/ai-alerts if deployed.
(function () {
    const READ_KEY = 'dc_ai_alerts_read_ids';
    let lastKnownCount = 0;
    let activeCategory = 'all';

    function getReadIds() {
        try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]')); } catch (_) { return new Set(); }
    }

    function saveReadIds(set) {
        try { localStorage.setItem(READ_KEY, JSON.stringify([...set])); } catch (_) {}
    }

    function escapeHtml(str) {
        return String(str || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    // Pull & normalize live notifications from DC_DATA_MANAGER / DC_ANNOUNCEMENTS / DC_DATA.updates
    function gatherAlerts() {
        const list = [];
        let anns = [];
        if (window.DC_DATA_MANAGER && typeof window.DC_DATA_MANAGER.getAll === 'function') {
            anns = window.DC_DATA_MANAGER.getAll('announcements') || [];
        } else if (Array.isArray(window.DC_ANNOUNCEMENTS)) {
            anns = window.DC_ANNOUNCEMENTS;
        } else if (window.DC_DATA && Array.isArray(window.DC_DATA.announcements)) {
            anns = window.DC_DATA.announcements;
        }

        anns.forEach((a, i) => {
            if (a.active === false) return;
            const title = a.title || a.text || a.message || 'New announcement';
            const badge = a.badge || 'Notice';
            list.push({
                id: String(a.id || `ann-${i}`),
                title,
                badge,
                date: a.date || 'Live Notice',
                link: a.link || '#',
                source: 'announcement',
                rawType: a.type || ''
            });
        });

        const updates = (window.DC_DATA && Array.isArray(window.DC_DATA.updates)) ? window.DC_DATA.updates : [];
        updates.slice(0, 8).forEach((u, i) => {
            list.push({
                id: String(u.id || `upd-${i}`),
                title: u.title || u.text || 'Portal update',
                badge: u.category || 'Update',
                date: u.date || 'Recent',
                link: u.link || 'exam-preparation.html',
                source: 'update',
                rawType: u.category || ''
            });
        });

        return list.map(enrichWithAI).sort((a, b) => b.priorityScore - a.priorityScore);
    }

    // Rule-based AI classification, priority scoring & summary tagging
    function enrichWithAI(item) {
        const txt = `${item.badge} ${item.title} ${item.rawType}`.toLowerCase();
        let score = 40;
        let category = 'general';

        if (/pece|d2d|lateral|bit sindri/.test(txt)) { score += 25; category = /d2d|lateral|bit sindri/.test(txt) ? 'd2d' : 'exams'; }
        if (/exam|admit card|result|routine|timetable|counsel|seat|rank|cutoff/.test(txt)) { score += 25; if (category === 'general') category = 'exams'; }
        if (/urgent|last date|deadline|released|announced|form|apply|application|live now/.test(txt)) { score += 22; }
        if (/note|syllabus|pyq|question paper|mock test|pdf|study material/.test(txt)) { score += 10; if (category === 'general') category = 'notes'; }
        if (item.source === 'announcement') score += 15;
        if (item.rawType === 'urgent') score += 20;

        let priority = 'UPDATE';
        let priorityClass = 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300';
        if (score >= 85) {
            priority = 'URGENT';
            priorityClass = 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300';
        } else if (score >= 65) {
            priority = 'HIGH';
            priorityClass = 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300';
        }

        return { ...item, category, priority, priorityScore: score, priorityClass };
    }

    // Build AI Digest summary card text
    function buildAIDigest(alerts) {
        if (!alerts.length) return 'No active alerts right now. Check back soon for exam schedules and study updates.';
        const urgent = alerts.filter(a => a.priority === 'URGENT');
        const examCount = alerts.filter(a => a.category === 'exams').length;
        const d2dCount = alerts.filter(a => a.category === 'd2d').length;
        const notesCount = alerts.filter(a => a.category === 'notes').length;

        const top = urgent[0] || alerts[0];
        const parts = [];
        parts.push(`Tracking ${alerts.length} active alert${alerts.length === 1 ? '' : 's'} (${examCount} Exam, ${d2dCount} D2D, ${notesCount} Study).`);
        parts.push(`Top priority: "${top.title.length > 105 ? top.title.slice(0, 102) + '...' : top.title}"`);
        return parts.join(' ');
    }

    // Answer student questions about alerts locally (or via optional /api/ai-alerts backend)
    function answerAlertQuestion(question, alerts) {
        const q = (question || '').trim().toLowerCase();
        if (!q) return 'Ask something like "latest PECE update", "D2D alerts", "urgent notices", or "summarize all".';

        if (/summar|digest|all|overview|brief/.test(q)) {
            const top3 = alerts.slice(0, 3).map((a, i) => `${i + 1}. [${a.priority}] ${a.title}`).join('\n');
            return `${buildAIDigest(alerts)}\n\n${top3}`;
        }

        const tokens = q.match(/[a-z0-9]{2,}/g) || [];
        const stop = new Set(['what', 'when', 'where', 'is', 'are', 'the', 'any', 'for', 'give', 'tell', 'show', 'me', 'latest', 'new', 'alert', 'alerts', 'notification', 'notifications', 'about', 'ka', 'hai', 'kya', 'batao', 'update', 'updates']);
        const keywords = tokens.filter(t => !stop.has(t));

        const matches = alerts.map(a => {
            const hay = `${a.badge} ${a.title} ${a.date} ${a.category}`.toLowerCase();
            const hits = keywords.reduce((s, k) => s + (hay.includes(k) ? 1 : 0), 0);
            return { a, hits };
        }).filter(x => x.hits > 0).sort((x, y) => y.hits - x.hits || y.a.priorityScore - x.a.priorityScore);

        if (!matches.length) {
            const top = alerts[0];
            return top
                ? `I couldn't find an exact match for "${question}". Latest top alert instead:\n• [${top.priority}] ${top.title}`
                : 'No matching notifications found.';
        }

        return matches.slice(0, 3).map(m => `• [${m.a.priority}] ${m.a.title} (${m.a.date})`).join('\n');
    }

    // Admin helper: draft a structured announcement from rough notes
    window.DC_AI_ALERTS = {
        draftAnnouncement(rawInput) {
            const text = (rawInput || '').trim();
            if (!text) return null;
            const lower = text.toLowerCase();
            let badge = 'Campus Update';
            let badgeColor = 'text-sky-300';
            let link = 'index.html';

            if (/pece|polytechnic entrance/.test(lower)) { badge = 'PECE Alert'; badgeColor = 'text-rose-300'; link = 'exam-detail.html?id=jharkhand-polytechnic'; }
            else if (/d2d|lateral|bit sindri/.test(lower)) { badge = 'D2D Alert'; badgeColor = 'text-amber-300'; link = 'd2d.html'; }
            else if (/admit card|hall ticket/.test(lower)) { badge = 'Admit Card'; badgeColor = 'text-rose-300'; link = 'exam-preparation.html'; }
            else if (/result|merit list|rank/.test(lower)) { badge = 'Result Out'; badgeColor = 'text-emerald-300'; link = 'exam-preparation.html'; }
            else if (/routine|timetable|exam|sem/.test(lower)) { badge = 'Exam Notice'; badgeColor = 'text-amber-300'; link = 'exam-preparation.html'; }
            else if (/note|pyq|syllabus|pdf|mock test/.test(lower)) { badge = 'New Notes'; badgeColor = 'text-emerald-300'; link = 'resources.html'; }

            const clean = text.replace(/\s+/g, ' ').replace(/^[•\-*\s]+/, '');
            const formatted = clean.charAt(0).toUpperCase() + clean.slice(1) + (/[.!?]$/.test(clean) ? '' : '.');
            return { badge, badgeColor, text: formatted, link };
        },
        openPanel,
        refreshBadge
    };

    function ensurePanelDOM() {
        if (document.getElementById('dc-ai-alerts-backdrop')) return;
        const html = `
        <div id="dc-ai-alerts-backdrop" class="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[998] hidden"></div>
        <aside id="dc-ai-alerts-panel" class="fixed top-0 right-0 h-full w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl z-[999] transform translate-x-full transition-transform duration-300 ease-out flex flex-col">
            <div class="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-sky-50 to-indigo-50 dark:from-slate-900 dark:to-indigo-950/40 shrink-0">
                <div class="flex items-center gap-2.5">
                    <span class="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                        <i class="fa-solid fa-bell"></i>
                    </span>
                    <div>
                        <h3 class="font-heading font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                            Smart Alerts <span class="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">AI</span>
                        </h3>
                        <p class="text-[11px] text-slate-500 dark:text-slate-400">Prioritized notices &amp; instant Q&amp;A</p>
                    </div>
                </div>
                <button id="dc-alerts-close" type="button" class="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500 flex items-center justify-center transition"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <div class="flex-1 overflow-y-auto p-4 space-y-4 custom-scroll">
                <!-- AI Digest Box -->
                <div class="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-50 to-sky-50 dark:from-indigo-950/50 dark:to-sky-950/40 border border-indigo-200/80 dark:border-indigo-900/70 space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                            <i class="fa-solid fa-wand-magic-sparkles"></i> AI Latest Digest
                        </span>
                        <button id="dc-alerts-mark-read" type="button" class="text-[10px] font-bold text-sky-600 dark:text-sky-400 hover:underline">Mark all read</button>
                    </div>
                    <p id="dc-ai-digest-text" class="text-xs leading-relaxed text-slate-700 dark:text-slate-200"></p>
                </div>

                <!-- Ask AI Input -->
                <form id="dc-ai-alerts-form" class="space-y-2">
                    <div class="flex gap-2">
                        <input id="dc-ai-alerts-input" type="text" placeholder="Ask AI: e.g. latest PECE date, D2D alert..."
                            class="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500">
                        <button type="submit" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shrink-0">
                            <i class="fa-solid fa-paper-plane"></i>
                        </button>
                    </div>
                    <div id="dc-ai-alerts-answer" class="hidden p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed"></div>
                </form>

                <!-- Filter Pills -->
                <div id="dc-alerts-filters" class="flex flex-wrap gap-1.5">
                    ${['all', 'exams', 'd2d', 'notes'].map(c => `
                        <button type="button" data-alert-cat="${c}" class="px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${c === 'all' ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'}">
                            ${c === 'all' ? 'All' : c === 'exams' ? 'Exams' : c === 'd2d' ? 'D2D' : 'Study Notes'}
                        </button>
                    `).join('')}
                </div>

                <!-- Notifications List -->
                <div id="dc-alerts-list" class="space-y-2.5"></div>
            </div>

            <div class="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between gap-2 shrink-0">
                <button id="dc-enable-browser-alerts" type="button" class="flex-1 py-2 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-sky-500 transition">
                    <i class="fa-regular fa-bell mr-1 text-sky-500"></i> Enable Desktop Alerts
                </button>
            </div>
        </aside>`;
        document.body.insertAdjacentHTML('beforeend', html);

        document.getElementById('dc-alerts-close').onclick = closePanel;
        document.getElementById('dc-ai-alerts-backdrop').onclick = closePanel;
        document.getElementById('dc-alerts-mark-read').onclick = () => {
            const read = getReadIds();
            gatherAlerts().forEach(a => read.add(a.id));
            saveReadIds(read);
            renderPanel();
            refreshBadge();
        };

        document.getElementById('dc-alerts-filters').querySelectorAll('button').forEach(btn => {
            btn.onclick = () => {
                activeCategory = btn.dataset.alertCat;
                document.getElementById('dc-alerts-filters').querySelectorAll('button').forEach(b => {
                    const active = b.dataset.alertCat === activeCategory;
                    b.className = `px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${active ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'}`;
                });
                renderPanel();
            };
        });

        document.getElementById('dc-ai-alerts-form').onsubmit = (e) => {
            e.preventDefault();
            const q = document.getElementById('dc-ai-alerts-input').value;
            const ansEl = document.getElementById('dc-ai-alerts-answer');
            ansEl.textContent = answerAlertQuestion(q, gatherAlerts());
            ansEl.classList.remove('hidden');
        };

        document.getElementById('dc-enable-browser-alerts').onclick = async () => {
            if (!('Notification' in window)) {
                if (window.showToast) window.showToast('Desktop notifications are not supported in this browser.', 'error');
                return;
            }
            const perm = await Notification.requestPermission();
            if (perm === 'granted') {
                if (window.showToast) window.showToast('Live alert notifications enabled!', 'success');
            } else {
                if (window.showToast) window.showToast('Notification permission denied.', 'info');
            }
        };
    }

    function renderPanel() {
        const all = gatherAlerts();
        const read = getReadIds();
        const digestEl = document.getElementById('dc-ai-digest-text');
        const listEl = document.getElementById('dc-alerts-list');
        if (digestEl) digestEl.textContent = buildAIDigest(all);

        const filtered = activeCategory === 'all' ? all : all.filter(a => a.category === activeCategory);
        if (listEl) {
            listEl.innerHTML = filtered.length ? filtered.map(a => {
                const isUnread = !read.has(a.id);
                return `
                <a href="${escapeHtml(a.link)}" class="block p-3 rounded-2xl border transition ${isUnread ? 'bg-sky-50/60 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900' : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'} hover:border-sky-500">
                    <div class="flex items-center justify-between gap-2 mb-1">
                        <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${a.priorityClass}">${escapeHtml(a.priority)}</span>
                        <span class="text-[10px] text-slate-400 font-semibold">${escapeHtml(a.date)}</span>
                    </div>
                    <p class="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">${escapeHtml(a.title)}</p>
                    <div class="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                        <span>${escapeHtml(a.badge)}</span>
                        <span class="text-sky-600 dark:text-sky-400 font-bold">Open →</span>
                    </div>
                </a>`;
            }).join('') : '<p class="text-xs text-slate-400 text-center py-6">No alerts in this category yet.</p>';
        }
    }

    function openPanel() {
        ensurePanelDOM();
        renderPanel();
        document.getElementById('dc-ai-alerts-backdrop').classList.remove('hidden');
        requestAnimationFrame(() => {
            document.getElementById('dc-ai-alerts-panel').classList.remove('translate-x-full');
        });
    }

    function closePanel() {
        const panel = document.getElementById('dc-ai-alerts-panel');
        const bd = document.getElementById('dc-ai-alerts-backdrop');
        if (panel) panel.classList.add('translate-x-full');
        if (bd) bd.classList.add('hidden');
    }

    function refreshBadge() {
        const badge = document.getElementById('dc-nav-alerts-badge');
        if (!badge) return;
        const all = gatherAlerts();
        const read = getReadIds();
        const unread = all.filter(a => !read.has(a.id)).length;
        if (unread > 0) {
            badge.textContent = unread > 9 ? '9+' : String(unread);
            badge.classList.remove('hidden');
        } else {
            badge.classList.add('hidden');
        }
    }

    function bindNavButton() {
        const btn = document.getElementById('dc-nav-alerts-btn');
        if (btn && !btn.dataset.aiBound) {
            btn.dataset.aiBound = 'true';
            btn.addEventListener('click', openPanel);
        }
        refreshBadge();
        lastKnownCount = gatherAlerts().length;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindNavButton);
    } else {
        bindNavButton();
    }

    window.addEventListener('dc-data-updated', (e) => {
        if (!e.detail || e.detail.collection === 'announcements') {
            const current = gatherAlerts();
            refreshBadge();
            if (current.length > lastKnownCount && 'Notification' in window && Notification.permission === 'granted') {
                const newest = current[0];
                if (newest) new Notification(`Diploma Campus: ${newest.badge}`, { body: newest.title });
            }
            lastKnownCount = current.length;
        }
    });
})();
