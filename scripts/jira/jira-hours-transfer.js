
// ==/UserScript==
// @name         Colruyt - Jira Hours Transfer
// @namespace    https://colruyt.be/
// @version      1.5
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

    function showMessage(message, type = 'info') {
        const output = document.getElementById('cjh-output');
        if (!output) return;

        output.textContent = message;
        output.style.color =
            type === 'error' ? '#b42318' :
            type === 'success' ? '#067647' : '#344054';
    }

    function showHtmlMessage(html) {
        const output = document.getElementById('cjh-output');
        if (output) output.innerHTML = html;
    }

    function getStoredData() {
        return GM_getValue(STORAGE_KEY, null);
    }

    function setStoredData(data) {
        GM_setValue(STORAGE_KEY, data);
    }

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
    // CREATE PANEL
    // --------------------------------------------------

    function createPanel() {
        if (document.getElementById(PANEL_ID)) return;

        const panel = document.createElement('div');
        panel.id = PANEL_ID;

        Object.assign(panel.style, {
            position: 'fixed',
            right: '20px',
            bottom: '20px',
            width: '340px',
            zIndex: '999999',
            background: '#ffffff',
            color: '#1d2939',
            border: '1px solid #d0d5dd',
            borderRadius: '12px',
            boxShadow: '0 8px 30px rgba(0,0,0,.18)',
            padding: '16px',
            fontFamily: 'Arial, sans-serif',
            fontSize: '13px'
        });

        panel.innerHTML = `
            <div style="
                font-size:15px;
                font-weight:700;
                margin-bottom:12px;
            ">
                Jira Hours Transfer
            </div>

            <div style="
                display:flex;
                gap:8px;
                flex-wrap:wrap;
            ">
                <button id="cjh-read">Read Jira hours</button>
                <button id="cjh-preview">Preview changes</button>
                <button id="cjh-apply">Apply changes</button>
            </div>

            <div id="cjh-output" style="
                margin-top:12px;
                line-height:1.5;
            ">
                Ready.
            </div>
        `;

        document.body.appendChild(panel);

        panel.querySelectorAll('button').forEach(button => {
            Object.assign(button.style, {
                border: '0',
                borderRadius: '6px',
                padding: '8px 10px',
                background: '#f2f4f7',
                color: '#344054',
                cursor: 'pointer',
                fontWeight: '600'
            });
        });

        // --------------------------------------------------
        // READ JIRA HOURS
        // --------------------------------------------------

        panel.querySelector('#cjh-read')
            .addEventListener('click', () => {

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

                    showMessage(
                        'Successfully read ' +
                        data.entries.length +
                        ' daily workorder entries from Jira.',
                        'success'
                    );

                } catch (error) {
                    showMessage(
                        'ERROR: ' + error.message,
                        'error'
                    );
                }
            });

        // --------------------------------------------------
        // PREVIEW CHANGES
        // --------------------------------------------------

        panel.querySelector('#cjh-preview')
            .addEventListener('click', () => {

                if (!isTimesheet) {
                    showMessage(
                        'Please open the Colruyt timesheet to preview changes.',
                        'error'
                    );
                    return;
                }

                try {
                    const data = getStoredData();

                    if (!data) {
                        throw new Error(
                            'No Jira data stored yet. Read Jira hours first.'
                        );
                    }

                    const result = buildChanges(data);

                    let message =
                        '<strong>Preview:</strong><br>' +
                        result.changes.length +
                        ' fields will be updated.';

                    if (result.warnings.length) {
                        message +=
                            '<br><br><strong>Warnings:</strong><br>' +
                            result.warnings
                                .map(escapeHtml)
                                .join('<br>');
                    }

                    if (result.changes.length) {
                        message += '<br><br>' +
                            result.changes.slice(0, 10).map(change =>
                                escapeHtml(
                                    change.id +
                                    (
                                        change.description
                                            ? ' - ' + change.description
                                            : ''
                                    ) +
                                    ': ' +
                                    (change.oldValue || '(empty)') +
                                    ' → ' +
                                    change.newValue
                                )
                            ).join('<br>');

                        if (result.changes.length > 10) {
                            message +=
                                '<br>...and ' +
                                (result.changes.length - 10) +
                                ' more.';
                        }
                    }

                    showHtmlMessage(message);

                } catch (error) {
                    showMessage(
                        'ERROR: ' + error.message,
                        'error'
                    );
                }
            });

        // --------------------------------------------------
        // APPLY CHANGES
        // --------------------------------------------------

        panel.querySelector('#cjh-apply')
            .addEventListener('click', () => {

                if (!isTimesheet) {
                    showMessage(
                        'Please open the Colruyt timesheet to apply changes.',
                        'error'
                    );
                    return;
                }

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
                        'You are about to update ' +
                        result.changes.length +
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

                    showMessage(
                        'Updated ' +
                        result.changes.length +
                        ' fields. Please review and save the timesheet manually.',
                        'success'
                    );

                } catch (error) {
                    showMessage(
                        'ERROR: ' + error.message,
                        'error'
                    );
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
    }

})();
