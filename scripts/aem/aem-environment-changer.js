// ==UserScript==
// @name         Colruyt Webmaster Quick Links
// @namespace    https://colruyt.be/
// @version      4.5
// @description  Switch between Live, Edit and Preview (BE/LU)
// @match        https://www.colruyt.be/*
// @match        https://www.colruyt.lu/*
// @match        https://author.colruytgroup.com/*
// @grant        none
// @noframes
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const AUTHOR = 'https://author.colruytgroup.com';

    const host = location.hostname;
    const path = location.pathname;

    let language;
    let aemPath;
    let contentRoot;
    let liveDomain;

    // Identify current environment and language
    if (host === 'www.colruyt.be') {

        const match = path.match(/^\/(nl|fr)(?:\/|$)/);
        if (!match) return;

        language = match[1];
        liveDomain = 'https://www.colruyt.be';
        contentRoot = '/content/clp/' + language;

        let pagePath = path.replace(/^\/(nl|fr)/, '');
        pagePath = pagePath.replace(/\/+$/, '');

        if (!pagePath) {
            aemPath = contentRoot + '.html';
        } else {
            if (!pagePath.endsWith('.html')) {
                pagePath += '.html';
            }
            aemPath = contentRoot + pagePath;
        }

    } else if (host === 'www.colruyt.lu') {

        const match = path.match(/^\/(fr-lu)(?:\/|$)/);
        if (!match) return;

        language = match[1];
        liveDomain = 'https://www.colruyt.lu';
        contentRoot = '/content/clp/' + language;

        let pagePath = path.replace(/^\/fr-lu/, '');
        pagePath = pagePath.replace(/\/+$/, '');

        if (!pagePath) {
            aemPath = contentRoot + '.html';
        } else {
            if (!pagePath.endsWith('.html')) {
                pagePath += '.html';
            }
            aemPath = contentRoot + pagePath;
        }

    } else if (host === 'author.colruytgroup.com') {

        if (path.startsWith('/editor.html')) {
            aemPath = path.replace(/^\/editor\.html/, '');
        } else {
            aemPath = path;
        }

        const match = aemPath.match(
            /^\/content\/clp\/(nl|fr|fr-lu)(?:\/|\.html$)/
        );

        if (!match) return;

        language = match[1];
        contentRoot = '/content/clp/' + language;

        liveDomain = language === 'fr-lu'
            ? 'https://www.colruyt.lu'
            : 'https://www.colruyt.be';

    } else {
        return;
    }

    // Build URLs
    const editUrl = AUTHOR + '/editor.html' + aemPath;
    const previewUrl = AUTHOR + aemPath + '?wcmmode=disabled';

    let livePath = aemPath.replace(contentRoot, '');
    livePath = livePath.replace(/\.html$/, '');

    const liveUrl = liveDomain + '/' + language + livePath;

    // Determine active environment
    let current;

    if (host === 'www.colruyt.be' || host === 'www.colruyt.lu') {
        current = 'live';
    } else if (path.startsWith('/editor.html')) {
        current = 'edit';
    } else {
        current = 'preview';
    }

    const isLuxembourg = language === 'fr-lu';

    // Prevent duplicate toolbar
    if (document.getElementById('colruyt-webmaster-tools')) return;

    // Create toolbar
    const toolbar = document.createElement('div');
    toolbar.id = 'colruyt-webmaster-tools';

    if (isLuxembourg) {
        toolbar.classList.add('luxembourg');
    }

    toolbar.innerHTML = `
        <div id="cwt-buttons">
            <button id="cwt-live">Live</button>
            <button id="cwt-edit">Edit</button>
            <button id="cwt-preview">Preview</button>
        </div>
        <button id="cwt-toggle" aria-label="Collapse toolbar"
                aria-expanded="true">hide</button>
    `;

    // Styling
    const style = document.createElement('style');

    style.textContent = `
        #colruyt-webmaster-tools {
            position: fixed;
            top: 12px;
            left: 240px;
            z-index: 2147483647;
            display: flex;
            align-items: center;
            gap: 8px;
            width: 270px;
            height: 43px; /* x0.75 scale = ~32px on screen, same as the AEM Start Workflow button */
            box-sizing: border-box;
            padding: 0 12px;
            background: #0000001a;
            border-radius: 8px;
            box-shadow: 0 3px 12px rgba(0,0,0,0.3);
            font-family: Arial, sans-serif;
            transform: scale(0.75);
            transform-origin: top left;
        }

        #cwt-buttons {
            display: flex;
            align-items: center;
            gap: 8px;
        }

        #colruyt-webmaster-tools button {
            border: none;
            border-radius: 5px;
            padding: 0 14px;
            height: 33px;
            font-size: 13px;
            font-weight: bold;
            cursor: pointer;
            color: white;
            opacity: 0.75;
        }

        #colruyt-webmaster-tools button:hover {
            opacity: 1;
            filter: brightness(1.15);
        }

        /* Belgian flag colours */
        #cwt-live {
            background: #000;
        }

        #cwt-edit {
            background: #fff100;
            color: #000 !important;
        }

        #cwt-preview {
            background: #f40505;
        }

        /* Luxembourg flag colours */
        #colruyt-webmaster-tools.luxembourg #cwt-live {
            background: #ed2939;
            color: white;
        }

        #colruyt-webmaster-tools.luxembourg #cwt-edit {
            background: #fff;
            color: #000 !important;
        }

        #colruyt-webmaster-tools.luxembourg #cwt-preview {
            background: #00a1de;
            color: #000 !important;
        }

        /* Active environment */
        #colruyt-webmaster-tools button.active {
            opacity: 1;
            outline: 2px solid white;
            outline-offset: 2px;
        }

        /* Subtle collapse toggle */
        #cwt-toggle {
            background: transparent !important;
            color: #000 !important;
            min-width: 24px;
            padding: 5px !important;
            font-size: 12px !important;
            opacity: 0.65;
            margin-left: auto;
            outline: none !important;
            box-shadow: none !important;
        }

        #cwt-toggle:hover {
            opacity: 1;
            filter: none !important;
            color: white !important;
        }

        /* Collapsed state */
        #colruyt-webmaster-tools.collapsed #cwt-buttons {
            display: none;
        }
    `;

    document.head.appendChild(style);
    document.body.appendChild(toolbar);

    // Highlight current environment
    document.getElementById('cwt-' + current)
        .classList.add('active');

    // Collapse / expand toolbar
    const toggleButton = document.getElementById('cwt-toggle');

    toggleButton.onclick = () => {
        const isCollapsed = toolbar.classList.toggle('collapsed');

        toggleButton.textContent = isCollapsed ? 'show' : 'hide';
        toggleButton.setAttribute('aria-expanded', String(!isCollapsed));
        toggleButton.setAttribute(
            'aria-label',
            isCollapsed ? 'Expand toolbar' : 'Collapse toolbar'
        );
    };

    // Navigation
    document.getElementById('cwt-live').onclick = () => {
        location.href = liveUrl;
    };

    document.getElementById('cwt-edit').onclick = () => {
        location.href = editUrl;
    };

    document.getElementById('cwt-preview').onclick = () => {
        location.href = previewUrl;
    };

    // Shift the toolbar to the right while the AEM side panel is collapsed
    if (host === 'author.colruytgroup.com' && current === 'edit') {

        const BASE_LEFT   = 240;  // position while the panel is open (px)
        const PANEL_SHIFT = 170;  // extra px to the right when the panel is collapsed

        toolbar.style.transition = 'left 0.25s ease';

        let wasOpen = null;

        const update = () => {
            const panel = document.getElementById('SidePanel');
            const open = !!panel && panel.classList.contains('sidepanel-opened');

            if (open === wasOpen) return;   // nothing changed
            wasOpen = open;

            toolbar.style.left = (open ? BASE_LEFT : BASE_LEFT + PANEL_SHIFT) + 'px';
        };

        setInterval(update, 200);
        update();
    }

})();
