
// ==UserScript==
// @name         Jira - Always Visible Collapsible Work Timer
// @namespace    https://tampermonkey.net/
// @version      7.0
// @description  Floating Jira timer with minimize button
// @match        https://cg-marcom-services.atlassian.net/browse/*
// @grant        none
// @noframes
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    // ==========================================
    // EDIT YOUR TIMER TITLE HERE
    // ==========================================
    const TIMER_TITLE = 'Work Timer';

    const PANEL_SELECTOR =
        '[data-testid^="issue-view-ecosystem.connect.content-panel.com.jiraworkcalendar"]';

    const HEADER_SELECTOR =
        '[data-component-selector="jira-issue-view-issue-base-ecosystem-left-aligned"]';

    const STYLE_ID = 'jira-sticky-work-timer-style';

    let isCollapsed = false;
    let currentPanel = null;
    let miniContainer = null;

    // ==========================================
    // STYLES
    // ==========================================

    function addStyles() {
        if (document.getElementById(STYLE_ID)) return;

        const style = document.createElement('style');
        style.id = STYLE_ID;

        style.textContent = `
            ${PANEL_SELECTOR} {
                position: fixed !important;
                top: 55px !important;
                right: 220px !important;
                width: 220px !important;
                max-width: calc(100vw - 40px) !important;
                z-index: 99999 !important;
                background: var(--ds-surface, white) !important;
                box-shadow: 0 4px 16px rgba(0,0,0,0.20) !important;
                border-radius: 8px !important;
                margin: 0 !important;
                padding-left: 10px !important;
            }

            ${PANEL_SELECTOR} iframe {
                width: 100% !important;
            }

            /* Disable Jira header interaction and hover tooltips. */
            ${PANEL_SELECTOR} ${HEADER_SELECTOR} {
                display: flex !important;
                align-items: center !important;
                width: 100% !important;
                pointer-events: none !important;
            }

            .jira-timer-plain-title,
            .jira-timer-mini-title {
                cursor: default !important;
                pointer-events: none !important;
                user-select: none !important;
                text-decoration: none !important;
            }

            .jira-timer-plain-title {
                display: inline-block !important;
            }

            /* Preserve the original Jira button's appearance. */
            .jira-timer-original-button-disabled {
                opacity: 1 !important;
                filter: none !important;
                cursor: default !important;
                pointer-events: none !important;
            }

            /* Custom minimize button. */
            ${PANEL_SELECTOR} .jira-timer-collapse-button {
                margin-left: auto !important;
                margin-right: 8px !important;
                flex-shrink: 0 !important;
                padding: 2px 8px;
                border: 1px solid #ccc;
                border-radius: 4px;
                cursor: pointer;
                background: rgba(255, 255, 255, 0.55) !important;
                color: #333;
                font-size: 16px;
                line-height: 20px;
                pointer-events: auto !important;
            }

            /* Collapsed timer. */
            .jira-timer-mini-container {
                position: fixed;
                top: 55px;
                right: 220px;
                z-index: 100000;
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 6px 10px;
                border: 1px solid #ccc;
                border-radius: 8px;
                background: rgba(255, 255, 255, 0.50) !important;
                color: #333;
                box-shadow: 0 4px 12px rgba(0,0,0,0.2);
                font-size: 13px;
                font-weight: 600;
                line-height: 20px;
            }

            .jira-timer-mini-title {
                white-space: nowrap;
            }

            .jira-timer-mini-expand {
                width: 24px;
                height: 24px;
                padding: 0;
                border: 1px solid #ccc;
                border-radius: 5px;
                background: rgba(255, 255, 255, 0.30) !important;
                color: #333;
                cursor: pointer;
                font-size: 20px;
                font-weight: 600;
                line-height: 20px;
                text-align: center;
            }

            .jira-timer-mini-expand:hover,
            .jira-timer-mini-expand:focus,
            .jira-timer-mini-expand:active {
                background: rgba(255, 255, 255, 0.30) !important;
                color: #333 !important;
            }

/* ==========================================
   GLASSMORPHISM DESIGN
   ========================================== */

/* Main timer panel */
${PANEL_SELECTOR} {
    background: rgba(255, 255, 255, 0.38) !important;
    backdrop-filter: blur(35px) saturate(200%) !important;
    -webkit-backdrop-filter: blur(35px) saturate(200%) !important;
    border: 1px solid rgba(255, 255, 255, 0.65) !important;
    box-shadow:
        0 8px 32px rgba(0, 0, 0, 0.14),
        inset 0 1px 0 rgba(255, 255, 255, 0.75),
        inset 0 -1px 0 rgba(255, 255, 255, 0.25) !important;
}

/* Collapse button */
${PANEL_SELECTOR} .jira-timer-collapse-button {
    background: rgba(255, 255, 255, 0.25) !important;
    backdrop-filter: blur(35px) saturate(180%) !important;
    -webkit-backdrop-filter: blur(35px) saturate(180%) !important;
    border: 1px solid rgba(255, 255, 255, 0.75) !important;
    border-radius: 6px !important;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06) !important;

    box-sizing: border-box !important;
    width: 20px !important;
    height: 20px !important;
    min-width: 20px !important;
    min-height: 20px !important;
    padding: 0 !important;
    font-size: 13px !important;
    line-height: 18px !important;
}

/* Collapsed timer bar */
.jira-timer-mini-container {
    background: rgba(255, 255, 255, 0.35) !important;
    backdrop-filter: blur(35px) saturate(200%) !important;
    -webkit-backdrop-filter: blur(35px) saturate(200%) !important;
    border: 1px solid rgba(255, 255, 255, 0.65) !important;
    border-radius: 12px !important;
    box-shadow:
        0 8px 32px rgba(0, 0, 0, 0.13),
        inset 0 1px 0 rgba(255, 255, 255, 0.75),
        inset 0 -1px 0 rgba(255, 255, 255, 0.25) !important;
}

/* Expand button */
.jira-timer-mini-expand {
    background: rgba(255, 255, 255, 0.25) !important;
    backdrop-filter: blur(20px) saturate(180%) !important;
    -webkit-backdrop-filter: blur(20px) saturate(180%) !important;
    border: 1px solid rgba(255, 255, 255, 0.75) !important;
    border-radius: 7px !important;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06) !important;

    box-sizing: border-box !important;
    width: 20px !important;
    height: 20px !important;
    min-width: 20px !important;
    min-height: 20px !important;
    padding: 0 !important;
    font-size: 16px !important;
    line-height: 18px !important;
}

.jira-timer-mini-expand:hover,
.jira-timer-mini-expand:focus,
.jira-timer-mini-expand:active {
    background: rgba(255, 255, 255, 0.45) !important;
    color: #333 !important;
}
        `;

        document.head.appendChild(style);
    }

    // ==========================================
    // TITLE AND ORIGINAL BUTTON
    // ==========================================

    function removeVerbergenTooltips(header, panel) {
        const attributes = [
            'title',
            'aria-label',
            'data-tooltip',
            'data-tooltip-content',
            'data-original-title'
        ];

        function clean(element) {
            attributes.forEach(attribute => {
                const value = element.getAttribute(attribute);

                if (value && /verbergen/i.test(value)) {
                    element.removeAttribute(attribute);
                }
            });
        }

        clean(header);
        header.querySelectorAll('*').forEach(clean);

        let parent = header.parentElement;

        while (parent && parent !== panel) {
            clean(parent);
            parent = parent.parentElement;
        }
    }

    function disableOriginalTitleButton(header) {
        const title = header.querySelector('.jira-timer-plain-title');
        if (!title || !title.parentElement) return;

        Array.from(title.parentElement.children).forEach(element => {
            if (
                element.tagName !== 'BUTTON' ||
                element.classList.contains('jira-timer-collapse-button') ||
                element.classList.contains('jira-timer-original-button-disabled')
            ) {
                return;
            }

            element.classList.add('jira-timer-original-button-disabled');
            element.disabled = true;
            element.setAttribute('aria-disabled', 'true');
            element.removeAttribute('title');
            element.removeAttribute('tabindex');
        });
    }

    function makeExpandedTitlePlain(header) {
        let title = header.querySelector('.jira-timer-plain-title');

        if (!title) {
            const originalTitle = header.querySelector(
                'h1, h2, h3, [role="heading"]'
            );

            if (!originalTitle) return;

            const clickableParent = originalTitle.closest(
                'button, a, [role="button"]'
            );

            const elementToReplace =
                clickableParent && header.contains(clickableParent)
                    ? clickableParent
                    : originalTitle;

            title = document.createElement('span');
            title.className = 'jira-timer-plain-title';

            elementToReplace.replaceWith(title);
        }

        if (title.textContent !== TIMER_TITLE) {
            title.textContent = TIMER_TITLE;
        }

        title.removeAttribute('title');
        title.removeAttribute('role');
        title.removeAttribute('tabindex');

        disableOriginalTitleButton(header);
    }

    // ==========================================
    // COLLAPSED TIMER
    // ==========================================

    function updateDisplay() {
        if (!currentPanel || !miniContainer) return;

        currentPanel.style.display = isCollapsed ? 'none' : '';
        miniContainer.style.display = isCollapsed ? 'flex' : 'none';
    }

    function createMiniContainer() {
        let container = document.querySelector(
            '.jira-timer-mini-container'
        );

        if (container) return container;

        container = document.createElement('div');
        container.className = 'jira-timer-mini-container';

        const title = document.createElement('span');
        title.className = 'jira-timer-mini-title';
        title.textContent = TIMER_TITLE;

        const expandButton = document.createElement('button');
        expandButton.className = 'jira-timer-mini-expand';
        expandButton.type = 'button';
        expandButton.textContent = '+';
        expandButton.title = 'Expand timer';

        expandButton.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();

            isCollapsed = false;
            updateDisplay();
        });

        container.append(title, expandButton);
        document.body.appendChild(container);

        return container;
    }

    function createCollapseButton(header) {
        let button = header.querySelector(
            '.jira-timer-collapse-button'
        );

        if (button) return;

        button = document.createElement('button');
        button.className = 'jira-timer-collapse-button';
        button.type = 'button';
        button.textContent = '−';
        button.title = 'Minimize timer';

        button.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();

            isCollapsed = true;
            updateDisplay();
        });

        header.appendChild(button);
    }

    // ==========================================
    // INITIALIZATION
    // ==========================================

    function initialize() {
        const panel = document.querySelector(PANEL_SELECTOR);
        if (!panel) return;

        const header = panel.querySelector(HEADER_SELECTOR);
        const content = panel.querySelector(
            '[data-testid="iframe-container"]'
        );

        if (!header || !content) return;

        addStyles();

        makeExpandedTitlePlain(header);
        removeVerbergenTooltips(header, panel);

        currentPanel = panel;
        miniContainer = createMiniContainer();

        createCollapseButton(header);
        updateDisplay();
    }

    // Watch for Jira dynamically creating or replacing the timer.
    const observer = new MutationObserver(initialize);

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    initialize();

})();
