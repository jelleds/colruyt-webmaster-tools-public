// ==UserScript==
// @name         Colruyt - Jira Hours Transfer
// @namespace    https://colruyt.be/
// @version      1.8
// @description  Transfer working hours from Jira Work Calendar to Colruyt Timesheet
// @match        https://cg-marcom-services.atlassian.net/plugins/servlet/ac/com.jiraworkcalendar.work-calendar/workcalendar*
// @match        https://wtc.brizoit.com/wtc/plugins/servlet/workcalendar*
// @match        http://timesheet.colruyt.int/timesheet/*
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    // --------------------------------------------------
    // FRAME DETECTION
    // --------------------------------------------------

    const isTopFrame = window.self === window.top;
    const isJiraFrame = location.hostname === 'wtc.brizoit.com';
    const isTimesheet = location.hostname === 'timesheet.colruyt.int';
    const isAtlassianHost =
        location.hostname === 'cg-marcom-services.atlassian.net';

    const STORAGE_KEY = 'colruyt_jira_hours_transfer_v1';
    const PANEL_ID = 'colruyt-jira-hours-transfer-panel';
    const OLD_PANEL_ID = 'jht-panel';

    // Panel position is stored per page (Jira frame and timesheet differ).
    const POSITION_KEY =
        'colruyt_jira_hours_transfer_position_v1_' + location.hostname;
    const COLLAPSED_KEY = 'colruyt_jira_hours_transfer_collapsed_v1';

    // --------------------------------------------------
    // REMOVE OLD PANELS FROM OUTER ATLASSIAN PAGE
    // --------------------------------------------------

    function removeOldPanels() {
        document.getElementById(PANEL_ID)?.remove();
        document.getElementById(OLD_PANEL_ID)?.remove();
    }

    if (isAtlassianHost && isTopFrame) {
        removeOldPanels();

        // Keep removing old panels if an older script creates them.
        const cleanupObserver = new MutationObserver(removeOldPanels);

        cleanupObserver.observe(document.documentElement, {
            childList: true,
            subtree: true
        });

        return;
    }

    // Only run inside the Jira iframe or on the timesheet.
    if (!isJiraFrame && !isTimesheet) return;

    // --------------------------------------------------
    // GENERAL HELPERS
    // --------------------------------------------------

    // Keeps a moved panel fully on screen (no-op while the panel
    // still sits at its default bottom-right position).
    function clampToViewport() {
        const panel = document.getElementById(PANEL_ID);
        if (!panel || !panel.style.left) return;

        const rect = panel.getBoundingClientRect();

        const left = Math.min(
            Math.max(0, rect.left),
            Math.max(0, window.innerWidth - rect.width)
        );
        const top = Math.min(
            Math.max(0, rect.top),
            Math.max(0, window.innerHeight - rect.height)
        );

        panel.style.left = left + 'px';
        panel.style.top = top + 'px';
        panel.style.right = 'auto';
        panel.style.bottom = 'auto';
    }

    function showMessage(message, type = 'info') {
        const output = document.getElementById('cjh-output');
        if (!output) return;

        output.textContent = message;
        output.dataset.type = type;
        clampToViewport();
    }

    function showHtmlMessage(html, type = 'info') {
        const output = document.getElementById('cjh-output');
        if (!output) return;

        output.innerHTML = html;
        output.dataset.type = type;
        clampToViewport();
    }

    function getStoredData() {
        return GM_getValue(STORAGE_KEY, null);
    }

    function setStoredData(data) {
        GM_setValue(STORAGE_KEY, data);
        // New Jira data makes an older preview outdated.
        clearStoredPreview();
    }

    // The last preview is saved so it survives a reload of the page
    // (or a re-render of the timesheet) and stays visible.
    const PREVIEW_KEY = 'colruyt_jira_hours_transfer_preview_v1';

    function getStoredPreview() {
        return GM_getValue(PREVIEW_KEY, null);
    }

    function setStoredPreview(html) {
        GM_setValue(PREVIEW_KEY, {
            html,
            savedAt: new Date().toISOString()
        });
    }

    function clearStoredPreview() {
        GM_setValue(PREVIEW_KEY, null);
    }

    function restorePreview() {
        const saved = getStoredPreview();
        if (!saved || !saved.html) return;

        const time = new Date(saved.savedAt).toLocaleTimeString('nl-BE', {
            hour: '2-digit',
            minute: '2-digit'
        });

        showHtmlMessage(
            '<em>Saved preview from ' + time +
            '. Press "Preview changes" to refresh.</em><br><br>' +
            saved.html
        );
    }

    // Remembers whether the panel was minimized, also after a re-render
    // and after a page reload.
    let panelCollapsed = GM_getValue(COLLAPSED_KEY, false);

    // --------------------------------------------------
    // JIRA DATA PARSING
    // --------------------------------------------------

    function parseDuration(value) {
        const text = String(value || '').trim().toLowerCase();

        if (!text) return null;

        const match = text.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/);

        if (!match || (!match[1] && !match[2])) return null;

        const hours = Number(match[1] || 0);
        const minutes = Number(match[2] || 0);

        return String(hours).padStart(2, '0') +
            String(minutes).padStart(2, '0');
    }

    function parseJiraWorkorder(value) {
        const text = String(value || '').trim();
        const match = text.match(/^(\d+)(?:\s*[_-]\s*(.*))?$/);

        if (!match) return null;

        return {
            id: match[1],
            description: (match[2] || '').trim().toLowerCase()
        };
    }

    function parseDate(value) {
        const match = String(value || '').trim().match(
            /^(\d{2})\/(\d{2})\/(\d{4})$/
        );

        if (!match) return null;

        const date = new Date(
            Number(match[3]),
            Number(match[2]) - 1,
            Number(match[1])
        );

        return Number.isNaN(date.getTime()) ? null : date;
    }

    function formatLocalDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    }

    function getReadyJiraTable() {
        const table = document.querySelector('table.reportTbl');

        if (table && table.rows.length > 1) {
            return table;
        }

        return null;
    }

    function readJiraTable(table) {
        const rows = [...table.rows];

        if (rows.length < 2) {
            throw new Error('The Jira table contains no workorder rows.');
        }

        const headerCells = [...rows[0].cells];
        const dates = [];

        for (let i = 1; i < headerCells.length - 1; i++) {
            const date = parseDate(headerCells[i].textContent);

            if (!date) {
                throw new Error(
                    'Could not understand Jira date: ' +
                    headerCells[i].textContent.trim()
                );
            }

            dates.push({
                column: i,
                date
            });
        }

        const entries = [];

        for (let r = 1; r < rows.length; r++) {
            const row = rows[r];

            if (row.classList.contains('totalLine')) continue;

            const cells = [...row.cells];

            if (cells.length < headerCells.length) continue;

            const workorder = parseJiraWorkorder(cells[0].textContent);

            if (!workorder) continue;

            dates.forEach(({ column, date }) => {
                const duration = parseDuration(cells[column].textContent);

                if (duration !== null) {
                    entries.push({
                        id: workorder.id,
                        description: workorder.description,
                        date: formatLocalDate(date),
                        weekday: date.getDay(),
                        duration
                    });
                }
            });
        }

        if (!entries.length) {
            throw new Error(
                'No working hours could be read from the Jira table.'
            );
        }

        return {
            readAt: new Date().toISOString(),
            entries
        };
    }

    // --------------------------------------------------
    // TIMESHEET DATA
    // --------------------------------------------------

    function getTimesheetWeekStart() {
        const input = document.querySelector(
            'input[name="viewStartDate"]'
        );

        if (!input) return null;

        const match = input.value.trim().match(
            /^(\d{2})(\d{2})(\d{2})$/
        );

        if (!match) return null;

        return new Date(
            2000 + Number(match[3]),
            Number(match[2]) - 1,
            Number(match[1])
        );
    }

    function findTimesheetRows() {
        return [...document.querySelectorAll('tr.trColruyt')]
            .map(row => {
                const cells = [...row.cells];

                const inputs = [
                    ...row.querySelectorAll('input.inputColruyt')
                ];

                if (cells.length < 3 || inputs.length < 7) {
                    return null;
                }

                const workorderMatch =
                    cells[0].textContent.match(/^(\d+)/);

                if (!workorderMatch) return null;

                return {
                    row,
                    id: workorderMatch[1],
                    category: cells[1].textContent.trim().toLowerCase(),
                    description: cells[2].textContent.trim().toLowerCase(),
                    inputs
                };
            })
            .filter(Boolean);
    }

    // --------------------------------------------------
    // COMPARE JIRA WITH TIMESHEET
    // --------------------------------------------------

    function buildChanges(jiraData) {
        const weekStart = getTimesheetWeekStart();

        if (!weekStart) {
            throw new Error(
                'Could not read the timesheet start date.'
            );
        }

        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 7);

        const outsideWeek = jiraData.entries.filter(entry => {
            const date = new Date(entry.date + 'T12:00:00');

            return date < weekStart || date >= weekEnd;
        });

        if (outsideWeek.length) {
            throw new Error(
                'Some Jira dates fall outside the selected timesheet week. ' +
                'Please check the start date.'
            );
        }

        const rows = findTimesheetRows();
        const changes = [];
        const warnings = [];
        const matched = new Set();

        const weekdayIndexes = {
            1: 0,
            2: 1,
            3: 2,
            4: 3,
            5: 4
        };

        jiraData.entries.forEach(entry => {
            const weekdayIndex = weekdayIndexes[entry.weekday];

            // Ignore Saturday and Sunday.
            if (weekdayIndex === undefined) return;

            const row = rows.find(candidate =>
                candidate.id === entry.id &&
                (
                    !entry.description ||
                    candidate.description === entry.description
                )
            );

            if (!row) {
                const warningKey =
                    entry.id + '_' + entry.description;

                if (!matched.has(warningKey)) {
                    warnings.push(
                        'No matching timesheet row: ' +
                        entry.id +
                        (
                            entry.description
                                ? ' - ' + entry.description
                                : ''
                        )
                    );

                    matched.add(warningKey);
                }

                return;
            }

            const input = row.inputs[weekdayIndex];

            const oldValue = input.value.trim();
            const newValue = entry.duration;

            if (oldValue !== newValue) {
                changes.push({
                    input,
                    oldValue,
                    newValue,
                    id: entry.id,
                    description: entry.description,
                    weekday: weekdayIndex
                });
            }
        });

        return {
            changes,
            warnings
        };
    }

    // --------------------------------------------------
    // HTML HELPERS
    // --------------------------------------------------

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, character => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[character]);
    }

    // --------------------------------------------------
    // UI
    // --------------------------------------------------

    function updateInfoLine() {
        const info = document.getElementById('cjh-info');
        if (!info) return;

        const data = getStoredData();

        if (!data) {
            info.textContent = 'No Jira data stored yet.';
            return;
        }

        const time = new Date(data.readAt).toLocaleString('nl-BE', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });

        info.textContent =
            'Stored: ' + data.entries.length +
            ' entries (read ' + time + ')';
    }

    function injectStyles() {
        if (document.getElementById(PANEL_ID + '-style')) return;

        const style = document.createElement('style');
        style.id = PANEL_ID + '-style';

        style.textContent = `
            #${PANEL_ID} {
                position: fixed;
                right: 20px;
                bottom: 20px;
                width: 320px;
                z-index: 999999;
                background: #ffffff;
                color: #1d2939;
                border: 1px solid #d0d5dd;
                border-radius: 12px;
                box-shadow: 0 8px 30px rgba(0,0,0,.18);
                font-family: system-ui, Arial, sans-serif;
                font-size: 13px;
                overflow: hidden;
                box-sizing: border-box;
            }
            #${PANEL_ID} * { box-sizing: border-box; }

            #${PANEL_ID}.cjh-collapsed {
                width: 190px;
            }

            #${PANEL_ID} .cjh-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 12px 16px;
                background: #f9fafb;
                border-bottom: 1px solid #eaecf0;
                cursor: move;
                user-select: none;
                touch-action: none;
            }
            #${PANEL_ID}.cjh-collapsed .cjh-header {
                border-bottom: 0;
                padding: 8px 12px;
            }
            #${PANEL_ID} .cjh-title {
                font-size: 14px;
                font-weight: 700;
            }
            #${PANEL_ID} .cjh-toggle {
                border: 0;
                background: transparent;
                font-size: 18px;
                line-height: 1;
                cursor: pointer;
                color: #667085;
                padding: 2px 6px;
                border-radius: 4px;
            }
            #${PANEL_ID} .cjh-toggle:hover { background: #eaecf0; }

            #${PANEL_ID} .cjh-body {
                display: flex;
                flex-direction: column;
                gap: 10px;
                padding: 16px;
            }
            #${PANEL_ID} .cjh-body.cjh-hidden { display: none; }

            #${PANEL_ID} .cjh-info {
                font-size: 12px;
                color: #667085;
            }

            #${PANEL_ID} .cjh-btn {
                width: 100%;
                padding: 10px 12px;
                border-radius: 8px;
                border: 1px solid #d0d5dd;
                background: #ffffff;
                color: #344054;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
                transition: background .15s, border-color .15s;
            }
            #${PANEL_ID} .cjh-btn:hover { background: #f2f4f7; }

            #${PANEL_ID} .cjh-btn.cjh-primary {
                background: #f47920;
                border-color: #f47920;
                color: #ffffff;
            }
            #${PANEL_ID} .cjh-btn.cjh-primary:hover { background: #d9650f; }

            #${PANEL_ID} .cjh-btn.cjh-apply {
                background: #f47920;
                border-color: #f47920;
                color: #ffffff;
            }
            #${PANEL_ID} .cjh-btn.cjh-apply:hover { background: #d9650f; }

            #${PANEL_ID} .cjh-btn.cjh-link {
                border: 0;
                background: transparent;
                color: #667085;
                font-weight: 500;
                padding: 4px;
                text-decoration: underline;
            }
            #${PANEL_ID} .cjh-btn.cjh-link:hover {
                background: transparent;
                color: #344054;
            }

            #${PANEL_ID} .cjh-output {
                padding: 10px 12px;
                background: #f9fafb;
                border-left: 4px solid #98a2b3;
                border-radius: 6px;
                line-height: 1.5;
                max-height: 40vh;
                overflow-y: auto;
                color: #344054;
            }
            #${PANEL_ID} .cjh-output[data-type="success"] {
                border-left-color: #067647;
                background: #ecfdf3;
                color: #067647;
            }
            #${PANEL_ID} .cjh-output[data-type="error"] {
                border-left-color: #b42318;
                background: #fef3f2;
                color: #b42318;
            }
        `;

        document.head.appendChild(style);
    }

    function createPanel() {
        if (document.getElementById(PANEL_ID)) return;

        injectStyles();

        const panel = document.createElement('div');
        panel.id = PANEL_ID;

        const buttonsHtml = isJiraFrame
            ? `<button class="cjh-btn cjh-primary" id="cjh-read">
                   1. Read Jira hours
               </button>`
            : `<button class="cjh-btn" id="cjh-preview">
                   Preview changes
               </button>
               <button class="cjh-btn cjh-apply" id="cjh-apply">
                   Apply changes
               </button>
               <button class="cjh-btn cjh-link" id="cjh-clear">
                   Clear results
               </button>`;

        panel.innerHTML = `
            <div class="cjh-header">
                <span class="cjh-title">Jira Hours Transfer</span>
                <button class="cjh-toggle" id="cjh-toggle"
                        title="Minimize">–</button>
            </div>
            <div class="cjh-body" id="cjh-body">
                <div class="cjh-info" id="cjh-info"></div>
                ${buttonsHtml}
                <div class="cjh-output" id="cjh-output" data-type="info">
                    Ready.
                </div>
            </div>
        `;

        document.body.appendChild(panel);
        updateInfoLine();

        // --------------------------------------------------
        // POSITION (DRAG + REMEMBER)
        // --------------------------------------------------

        function savePosition() {
            const rect = panel.getBoundingClientRect();
            GM_setValue(POSITION_KEY, { left: rect.left, top: rect.top });
        }

        const savedPosition = GM_getValue(POSITION_KEY, null);

        if (savedPosition) {
            panel.style.left = savedPosition.left + 'px';
            panel.style.top = savedPosition.top + 'px';
            panel.style.right = 'auto';
            panel.style.bottom = 'auto';
            clampToViewport();
        }

        window.addEventListener('resize', clampToViewport);

        const header = panel.querySelector('.cjh-header');
        let drag = null;

        header.addEventListener('pointerdown', event => {
            if (event.target.closest('.cjh-toggle')) return;

            const rect = panel.getBoundingClientRect();

            drag = {
                offsetX: event.clientX - rect.left,
                offsetY: event.clientY - rect.top
            };

            header.setPointerCapture(event.pointerId);
            event.preventDefault();
        });

        header.addEventListener('pointermove', event => {
            if (!drag) return;

            panel.style.left = (event.clientX - drag.offsetX) + 'px';
            panel.style.top = (event.clientY - drag.offsetY) + 'px';
            panel.style.right = 'auto';
            panel.style.bottom = 'auto';

            clampToViewport();
        });

        function endDrag(event) {
            if (!drag) return;

            drag = null;
            header.releasePointerCapture?.(event.pointerId);
            savePosition();
        }

        header.addEventListener('pointerup', endDrag);
        header.addEventListener('pointercancel', endDrag);

        // --------------------------------------------------
        // COLLAPSE / EXPAND
        // --------------------------------------------------

        const body = panel.querySelector('#cjh-body');
        const toggle = panel.querySelector('#cjh-toggle');

        function applyCollapsedState() {
            body.classList.toggle('cjh-hidden', panelCollapsed);
            panel.classList.toggle('cjh-collapsed', panelCollapsed);
            toggle.textContent = panelCollapsed ? '+' : '–';
            toggle.title = panelCollapsed ? 'Expand' : 'Minimize';

            // Size changed, so make sure the panel is still fully on screen.
            clampToViewport();
        }

        toggle.addEventListener('click', () => {
            // Remember where the bottom-right corner is before resizing.
            const before = panel.getBoundingClientRect();
            const wasMoved = Boolean(panel.style.left);

            panelCollapsed = !panelCollapsed;
            GM_setValue(COLLAPSED_KEY, panelCollapsed);
            applyCollapsedState();

            // Keep the bottom-right corner in place, so the panel
            // collapses downward and expands upward.
            if (wasMoved) {
                const after = panel.getBoundingClientRect();

                panel.style.left = (before.right - after.width) + 'px';
                panel.style.top = (before.bottom - after.height) + 'px';
                panel.style.right = 'auto';
                panel.style.bottom = 'auto';

                clampToViewport();
                savePosition();
            }
        });

        applyCollapsedState();

        // --------------------------------------------------
        // RESTORE LAST PREVIEW + CLEAR BUTTON
        // --------------------------------------------------

        if (isTimesheet) restorePreview();

        panel.querySelector('#cjh-clear')?.addEventListener('click', () => {
            clearStoredPreview();
            showMessage('Ready.');
        });

        // --------------------------------------------------
        // READ JIRA HOURS
        // --------------------------------------------------

        panel.querySelector('#cjh-read')?.addEventListener('click', () => {
            try {
                const table = getReadyJiraTable();

                if (!table) {
                    throw new Error(
                        'Jira calendar table is no longer available. ' +
                        'Generate the report again.'
                    );
                }

                const data = readJiraTable(table);

                setStoredData(data);
                updateInfoLine();

                showMessage(
                    'Successfully read ' + data.entries.length +
                    ' daily workorder entries from Jira.',
                    'success'
                );
            } catch (error) {
                showMessage('ERROR: ' + error.message, 'error');
            }
        });

        // --------------------------------------------------
        // PREVIEW CHANGES
        // --------------------------------------------------

        panel.querySelector('#cjh-preview')?.addEventListener('click', () => {
            try {
                const data = getStoredData();

                if (!data) {
                    throw new Error(
                        'No Jira data stored yet. Read Jira hours first.'
                    );
                }

                const result = buildChanges(data);

                let message =
                    '<strong>Preview:</strong> ' +
                    result.changes.length + ' fields will be updated.';

                if (result.warnings.length) {
                    message +=
                        '<br><br><strong>Warnings:</strong><br>' +
                        result.warnings.map(escapeHtml).join('<br>');
                }

                if (result.changes.length) {
                    message += '<br><br>' +
                        result.changes.map(change =>
                            escapeHtml(
                                change.id +
                                (change.description
                                    ? ' - ' + change.description
                                    : '') +
                                ': ' +
                                (change.oldValue || '(empty)') +
                                ' → ' +
                                change.newValue
                            )
                        ).join('<br>');
                }

                showHtmlMessage(message);
                setStoredPreview(message);
            } catch (error) {
                showMessage('ERROR: ' + error.message, 'error');
            }
        });

        // --------------------------------------------------
        // APPLY CHANGES
        // --------------------------------------------------

        panel.querySelector('#cjh-apply')?.addEventListener('click', () => {
            try {
                const data = getStoredData();

                if (!data) {
                    throw new Error(
                        'No Jira data stored yet. Read Jira hours first.'
                    );
                }

                const result = buildChanges(data);

                if (!result.changes.length) {
                    showMessage(
                        'No changes needed. The timesheet already matches Jira.'
                    );
                    return;
                }

                if (!confirm(
                    'You are about to update ' + result.changes.length +
                    ' timesheet fields using Jira as the source of truth.\n\n' +
                    'Continue?'
                )) {
                    return;
                }

                result.changes.forEach(change => {
                    change.input.value = change.newValue;

                    change.input.dispatchEvent(
                        new Event('input', { bubbles: true })
                    );
                    change.input.dispatchEvent(
                        new Event('change', { bubbles: true })
                    );
                    change.input.dispatchEvent(
                        new Event('blur', { bubbles: true })
                    );
                });

                clearStoredPreview();

                showMessage(
                    'Updated ' + result.changes.length +
                    ' fields. Please review and save the timesheet manually.',
                    'success'
                );
            } catch (error) {
                showMessage('ERROR: ' + error.message, 'error');
            }
        });
    }

    // --------------------------------------------------
    // WAIT FOR JIRA REPORT
    // --------------------------------------------------

    function watchForJiraReport() {
        if (getReadyJiraTable()) {
            createPanel();
            return;
        }

        const observer = new MutationObserver(() => {
            if (getReadyJiraTable()) {
                observer.disconnect();
                createPanel();
            }
        });

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });
    }

    // --------------------------------------------------
    // START
    // --------------------------------------------------

    if (isJiraFrame) {
        watchForJiraReport();
    } else if (isTimesheet) {
        createPanel();

        // If the timesheet re-renders and removes the panel,
        // put it back (the saved preview is restored with it).
        new MutationObserver(() => {
            if (document.body && !document.getElementById(PANEL_ID)) {
                createPanel();
            }
        }).observe(document.documentElement, {
            childList: true,
            subtree: true
        });
    }

})();
