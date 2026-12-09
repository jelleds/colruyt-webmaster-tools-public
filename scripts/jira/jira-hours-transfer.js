
// ==UserScript==
// @name         Colruyt Webmaster Tools - Main Loader
// @namespace    https://colruyt.be/
// @version      3.2.0
// @description  Centrally loads approved Colruyt Webmaster scripts and styles using a configurable host
// @match        *://*/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      raw.githubusercontent.com
// ==/UserScript==

(function () {
    'use strict';

    const HOST_CONFIG_URL =
        'https://raw.githubusercontent.com/jelleds/colruyt-webmaster-tools-public/main/hosting.json';

    const hostname = window.location.hostname;
    const isTopFrame = window.self === window.top;
    const isWtcFrame = hostname === 'wtc.brizoit.com' && !isTopFrame;

    // Run in the top frame everywhere, and also inside WTC frames.
    if (!isTopFrame && !isWtcFrame) {
        return;
    }

    const STORAGE_PREFIX = 'colruyt-webmaster-tools:script:';
    const loadedScripts = new Set();
    const loadedStyles = new Set();

    let siteConfig = null;
    let hostingConfig = null;

    function fetchRemote(url) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url,
                headers: {
                    'Cache-Control': 'no-cache'
                },
                onload(response) {
                    if (response.status >= 200 && response.status < 300) {
                        resolve(response.responseText);
                    } else {
                        reject(new Error(
                            `Request failed (${response.status}): ${url}`
                        ));
                    }
                },
                onerror() {
                    reject(new Error(`Network error: ${url}`));
                },
                ontimeout() {
                    reject(new Error(`Request timed out: ${url}`));
                }
            });
        });
    }

    function validateHttpsUrl(url, label) {
        if (typeof url !== 'string' || !url.trim()) {
            throw new Error(`Missing or invalid ${label}.`);
        }

        const parsed = new URL(url);

        if (parsed.protocol !== 'https:') {
            throw new Error(`${label} must use HTTPS.`);
        }

        return parsed.href;
    }

    function normalizeBaseUrl(url, label) {
        const validated = validateHttpsUrl(url, label);
        return validated.endsWith('/') ? validated : `${validated}/`;
    }

    function validateFilePath(file) {
        if (typeof file !== 'string' || !file.trim()) {
            throw new Error('Invalid file path in configuration.');
        }

        if (
            file.startsWith('/') ||
            file.includes('..') ||
            file.includes('\\') ||
            file.includes('?') ||
            file.includes('#')
        ) {
            throw new Error(`Unsafe file path: ${file}`);
        }

        return file;
    }

    async function loadHostingConfig() {
        const text = await fetchRemote(HOST_CONFIG_URL);
        const config = JSON.parse(text);

        return {
            configUrl: validateHttpsUrl(config.configUrl, 'configUrl'),
            scriptBaseUrl: normalizeBaseUrl(
                config.scriptBaseUrl,
                'scriptBaseUrl'
            ),
            styleBaseUrl: normalizeBaseUrl(
                config.styleBaseUrl,
                'styleBaseUrl'
            )
        };
    }

    async function loadSiteConfig() {
        const text = await fetchRemote(hostingConfig.configUrl);
        const config = JSON.parse(text);

        if (!Array.isArray(config.sites)) {
            throw new Error('Invalid website configuration: sites is missing.');
        }

        siteConfig = config.sites.find(
            site => site.hostname === hostname
        );

        return siteConfig;
    }

    function getPreference(file) {
        return GM_getValue(STORAGE_PREFIX + file, true);
    }

    function setPreference(file, enabled) {
        GM_setValue(STORAGE_PREFIX + file, enabled);
    }

    function createSettingsPanel(scripts) {
        if (!scripts.length || document.getElementById('cwt-settings-button')) {
            return;
        }

        const style = document.createElement('style');
        style.textContent = `
            #cwt-settings-button {
                position: fixed;
                right: 18px;
                bottom: 18px;
                z-index: 2147483646;
                border: 1px solid rgba(255,255,255,.25);
                border-radius: 9px;
                padding: 9px 13px;
                background: rgba(30, 35, 42, .88);
                color: #fff;
                font: 13px Arial, sans-serif;
                cursor: pointer;
                box-shadow: 0 4px 16px rgba(0,0,0,.2);
                backdrop-filter: blur(10px);
            }

            #cwt-settings-panel {
                position: fixed;
                right: 18px;
                bottom: 62px;
                z-index: 2147483647;
                width: 290px;
                max-height: 70vh;
                overflow-y: auto;
                box-sizing: border-box;
                padding: 16px;
                border: 1px solid rgba(255,255,255,.15);
                border-radius: 12px;
                background: rgba(30, 35, 42, .96);
                color: #fff;
                font: 13px Arial, sans-serif;
                box-shadow: 0 8px 30px rgba(0,0,0,.3);
                backdrop-filter: blur(14px);
                display: none;
            }

            #cwt-settings-panel h3 {
                margin: 0 0 12px;
                font-size: 15px;
                font-weight: 600;
            }

            .cwt-setting-row {
                display: flex;
                align-items: flex-start;
                gap: 9px;
                padding: 9px 0;
                border-top: 1px solid rgba(255,255,255,.1);
            }

            .cwt-setting-row input {
                margin-top: 2px;
                accent-color: #54a7ff;
            }

            .cwt-setting-name {
                overflow-wrap: anywhere;
                line-height: 1.4;
            }

            .cwt-setting-status {
                display: block;
                margin-top: 3px;
                color: #aeb8c4;
                font-size: 11px;
            }

            #cwt-settings-actions {
                display: flex;
                gap: 8px;
                margin-top: 14px;
            }

            #cwt-settings-actions button {
                flex: 1;
                border: 0;
                border-radius: 6px;
                padding: 8px;
                cursor: pointer;
                font-size: 12px;
            }

            #cwt-save {
                background: #287bd1;
                color: white;
            }

            #cwt-close {
                background: #515a65;
                color: white;
            }
        `;

        document.head.appendChild(style);

        const button = document.createElement('button');
        button.id = 'cwt-settings-button';
        button.type = 'button';
        button.textContent = 'Webmaster Tools';

        const panel = document.createElement('div');
        panel.id = 'cwt-settings-panel';

        const heading = document.createElement('h3');
        heading.textContent = 'Webmaster Tools';
        panel.appendChild(heading);

        const controls = [];

        scripts.forEach(script => {
            const row = document.createElement('label');
            row.className = 'cwt-setting-row';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = getPreference(script.file);
            checkbox.disabled = script.enabled === false;

            const nameContainer = document.createElement('span');
            nameContainer.className = 'cwt-setting-name';

            const name = document.createElement('span');
            name.textContent = script.name || script.file;
            nameContainer.appendChild(name);

            if (script.enabled === false) {
                const status = document.createElement('span');
                status.className = 'cwt-setting-status';
                status.textContent = 'Disabled by administrator';
                nameContainer.appendChild(status);
                checkbox.checked = false;
            }

            row.appendChild(checkbox);
            row.appendChild(nameContainer);
            panel.appendChild(row);

            controls.push({ script, checkbox });
        });

        const actions = document.createElement('div');
        actions.id = 'cwt-settings-actions';

        const saveButton = document.createElement('button');
        saveButton.id = 'cwt-save';
        saveButton.type = 'button';
        saveButton.textContent = 'Save & reload';

        const closeButton = document.createElement('button');
        closeButton.id = 'cwt-close';
        closeButton.type = 'button';
        closeButton.textContent = 'Close';

        actions.appendChild(saveButton);
        actions.appendChild(closeButton);
        panel.appendChild(actions);

        button.addEventListener('click', () => {
            panel.style.display =
                panel.style.display === 'block' ? 'none' : 'block';
        });

        closeButton.addEventListener('click', () => {
            panel.style.display = 'none';
        });

        saveButton.addEventListener('click', () => {
            controls.forEach(({ script, checkbox }) => {
                if (script.enabled !== false) {
                    setPreference(script.file, checkbox.checked);
                }
            });

            window.location.reload();
        });

        document.body.appendChild(button);
        document.body.appendChild(panel);
    }

    async function loadScript(script) {
        if (script.enabled === false) return;
        if (!getPreference(script.file)) return;
        if (loadedScripts.has(script.file)) return;

        const file = validateFilePath(script.file);
        const url = hostingConfig.scriptBaseUrl + file;

        try {
            const source = await fetchRemote(url);

            // Direct eval keeps the Tampermonkey userscript APIs in scope.
            eval(source + `\n//# sourceURL=${url}`);

            loadedScripts.add(script.file);
            console.info('[Colruyt Webmaster Tools] Loaded:', file);
        } catch (error) {
            console.error(
                '[Colruyt Webmaster Tools] Could not load:',
                file,
                error
            );
        }
    }

    async function loadStyle(styleConfig) {
        if (styleConfig.enabled === false) return;
        if (loadedStyles.has(styleConfig.file)) return;

        const file = validateFilePath(styleConfig.file);
        const url = hostingConfig.styleBaseUrl + file;

        try {
            const css = await fetchRemote(url);
            GM_addStyle(css);
            loadedStyles.add(styleConfig.file);

            console.info('[Colruyt Webmaster Tools] Loaded style:', file);
        } catch (error) {
            console.error(
                '[Colruyt Webmaster Tools] Could not load style:',
                file,
                error
            );
        }
    }

    async function initialize() {
        try {
            hostingConfig = await loadHostingConfig();
            await loadSiteConfig();

            if (!siteConfig) return;

            const scripts = Array.isArray(siteConfig.scripts)
                ? siteConfig.scripts
                : [];

            const styles = Array.isArray(siteConfig.styles)
                ? siteConfig.styles
                : [];

            createSettingsPanel(scripts);

            for (const style of styles) {
                await loadStyle(style);
            }

            for (const script of scripts) {
                await loadScript(script);
            }
        } catch (error) {
            console.error(
                '[Colruyt Webmaster Tools] Initialization failed:',
                error
            );
        }
    }

    initialize();
})();
