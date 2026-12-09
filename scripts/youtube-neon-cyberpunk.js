
// ==UserScript==
// @name         YouTube - Neon Cyberpunk 4.2
// @namespace    https://www.youtube.com/
// @version      4.2
// @description  Neon Cyberpunk theme with readable search bar and glowing preview text
// @match        https://www.youtube.com/*
// @run-at       document-start
// @grant        GM_addStyle
// ==/UserScript==

(function () {
    'use strict';

    GM_addStyle(`

        :root {
            color-scheme: dark !important;
            --bg: #090b13;
            --panel: #121727;
            --panel2: #191d32;
            --sidebar: #101629;
            --cyan: #00f5ff;
            --purple: #bd38ff;
            --pink: #ff2d95;
            --blue: #397bff;
            --text: #f5f7ff;
            --muted: #b7c3df;

            --yt-spec-base-background: #090b13 !important;
            --yt-spec-raised-background: #121727 !important;
            --yt-spec-menu-background: #191d32 !important;
            --yt-spec-text-primary: #f5f7ff !important;
            --yt-spec-text-secondary: #b7c3df !important;
            --yt-spec-call-to-action: #00f5ff !important;
        }

        /* MAIN BACKGROUND */

        html, body, ytd-app, #content,
        ytd-page-manager, ytd-browse,
        ytd-watch-flexy, ytd-search,
        ytd-rich-grid-renderer,
        ytd-rich-grid-row {
            background: var(--bg) !important;
            color: var(--text) !important;
        }

        /* GLOBAL TEXT */

        yt-formatted-string,
        yt-attributed-string,
        #text, #video-title,
        #channel-name, #owner-text,
        #content-text, #title,
        #author-text, #metadata-line,
        #subtitle, #published-time-text,
        p, h1, h2, h3, h4 {
            color: var(--text) !important;
        }

        #metadata-line,
        #subtitle,
        #published-time-text {
            color: var(--muted) !important;
        }

        /* =====================================
           SIDEBAR
        ===================================== */

        ytd-guide-renderer,
        ytd-guide-renderer #contentContainer,
        ytd-guide-renderer #guide-content,
        ytd-guide-renderer #sections,
        ytd-guide-renderer #items,
        ytd-guide-section-renderer,
        ytd-guide-collapsible-section-entry-renderer,
        ytd-mini-guide-renderer,
        ytd-mini-guide-entry-renderer {
            background-color: var(--sidebar) !important;
            color: var(--text) !important;
        }

        ytd-guide-entry-renderer,
        ytd-guide-entry-renderer #endpoint,
        ytd-guide-entry-renderer a,
        ytd-guide-entry-renderer yt-formatted-string,
        ytd-guide-entry-renderer #text,
        ytd-guide-entry-renderer yt-icon,
        ytd-mini-guide-entry-renderer,
        ytd-mini-guide-entry-renderer #endpoint,
        ytd-mini-guide-entry-renderer yt-formatted-string,
        ytd-mini-guide-entry-renderer yt-icon {
            background-color: transparent !important;
            color: var(--text) !important;
        }

        ytd-guide-renderer yt-formatted-string,
        ytd-guide-renderer #text,
        ytd-guide-renderer .title,
        ytd-guide-renderer span,
        ytd-mini-guide-renderer yt-formatted-string,
        ytd-mini-guide-renderer #text {
            color: #f5f7ff !important;
        }

        ytd-guide-renderer yt-icon,
        ytd-guide-renderer tp-yt-iron-icon,
        ytd-mini-guide-renderer yt-icon {
            color: var(--cyan) !important;
            fill: var(--cyan) !important;
        }

        ytd-guide-entry-renderer:hover,
        ytd-guide-entry-renderer:hover #endpoint,
        ytd-mini-guide-entry-renderer:hover {
            background: #202b43 !important;
            border-radius: 10px !important;
            box-shadow:
                inset 3px 0 var(--cyan),
                0 0 12px #00f5ff55 !important;
        }

        ytd-guide-entry-renderer:hover yt-formatted-string,
        ytd-guide-entry-renderer:hover #text {
            color: var(--cyan) !important;
            text-shadow: 0 0 8px var(--cyan) !important;
        }

        ytd-guide-entry-renderer[active],
        ytd-guide-entry-renderer[active] #endpoint {
            background: #17283b !important;
            border-radius: 10px !important;
            box-shadow:
                inset 3px 0 var(--cyan),
                0 0 10px #00f5ff44 !important;
        }

        ytd-guide-entry-renderer[active] yt-formatted-string,
        ytd-guide-entry-renderer[active] #text {
            color: var(--cyan) !important;
        }

        ytd-guide-section-renderer {
            border-bottom: 1px solid #bd38ff55 !important;
        }

        ytd-guide-renderer #guide-content {
            border-right: 1px solid #00f5ff44 !important;
        }

        ytd-guide-section-renderer #title,
        ytd-guide-section-renderer yt-formatted-string#title {
            color: var(--purple) !important;
            text-shadow: 0 0 8px #bd38ff66 !important;
        }

        /* =====================================
           HEADER
        ===================================== */

        ytd-masthead,
        #masthead-container {
            background: var(--bg) !important;
            border-bottom: 2px solid var(--cyan) !important;
            box-shadow: 0 2px 12px #00f5ff55 !important;
        }

        /* =====================================
           SEARCH BAR - DARK BACKGROUND
           WITH LIGHT TEXT
        ===================================== */

        #container.ytd-searchbox,
        #search-form,
        ytd-searchbox,
        ytd-searchbox #container {
            background: #101629 !important;
            border: 2px solid var(--cyan) !important;
            border-radius: 12px !important;
            box-shadow: 0 0 9px #00f5ff66 !important;
        }

        #container.ytd-searchbox:focus-within,
        #search-form:focus-within,
        ytd-searchbox:focus-within {
            background: #101629 !important;
            border-color: var(--purple) !important;
            box-shadow:
                0 0 10px var(--cyan),
                0 0 22px var(--purple) !important;
        }

        /* Search input itself */

        #search-input,
        input#search,
        ytd-searchbox input,
        #container.ytd-searchbox input,
        input.yt-searchbox-input {
            background: #101629 !important;
            color: #f5f7ff !important;
            -webkit-text-fill-color: #f5f7ff !important;
            caret-color: var(--cyan) !important;
            text-shadow: 0 0 5px #00f5ff66 !important;
            border: none !important;
            outline: none !important;
        }

        /* Search placeholder */

        #search-input::placeholder,
        input#search::placeholder,
        ytd-searchbox input::placeholder,
        #container.ytd-searchbox input::placeholder {
            color: #b7c3df !important;
            -webkit-text-fill-color: #b7c3df !important;
            opacity: 1 !important;
            text-shadow: 0 0 5px #00f5ff55 !important;
        }

        #search-icon-legacy {
            background: var(--panel2) !important;
            border: 1px solid var(--cyan) !important;
        }

        /* =====================================
           VIDEO CARDS - HOVER EFFECTS
        ===================================== */

        ytd-rich-item-renderer,
        ytd-video-renderer,
        ytd-grid-video-renderer {
            transition: all .25s ease !important;
        }

        ytd-rich-item-renderer:hover,
        ytd-video-renderer:hover,
        ytd-grid-video-renderer:hover {
            box-shadow:
                0 0 8px var(--cyan),
                0 0 18px #00f5ff66,
                0 0 28px #bd38ff44 !important;
            transform: translateY(-3px) !important;
        }

        /* =====================================
           VIDEO PREVIEW TEXT - LIGHT AND GLOWING
        ===================================== */

        /* Video titles */

        ytd-rich-item-renderer #video-title,
        ytd-video-renderer #video-title,
        ytd-grid-video-renderer #video-title,
        ytd-compact-video-renderer #video-title,
        ytd-rich-grid-media #video-title {
            color: #f5f7ff !important;
            -webkit-text-fill-color: #f5f7ff !important;
            text-shadow:
                0 0 4px #00f5ff66,
                0 0 9px #00f5ff33 !important;
            transition: all .25s ease !important;
        }

        /* Channel names */

        ytd-rich-item-renderer #channel-name,
        ytd-video-renderer #channel-name,
        ytd-grid-video-renderer #channel-name,
        ytd-compact-video-renderer #channel-name,
        ytd-rich-grid-media #channel-name {
            color: #d8faff !important;
            -webkit-text-fill-color: #d8faff !important;
            text-shadow:
                0 0 4px #00f5ff88,
                0 0 8px #00f5ff44 !important;
        }

        /* Views, upload dates and metadata */

        ytd-rich-item-renderer #metadata-line,
        ytd-video-renderer #metadata-line,
        ytd-grid-video-renderer #metadata-line,
        ytd-compact-video-renderer #metadata-line,
        ytd-rich-grid-media #metadata-line {
            color: #b7c3df !important;
            -webkit-text-fill-color: #b7c3df !important;
            text-shadow:
                0 0 4px #bd38ff66,
                0 0 8px #bd38ff33 !important;
        }

        /* Other text inside video preview cards */

        ytd-rich-item-renderer yt-formatted-string,
        ytd-video-renderer yt-formatted-string,
        ytd-grid-video-renderer yt-formatted-string,
        ytd-compact-video-renderer yt-formatted-string,
        ytd-rich-grid-media yt-formatted-string {
            color: #f5f7ff !important;
            -webkit-text-fill-color: #f5f7ff !important;
            text-shadow: 0 0 5px #00f5ff55 !important;
        }

        ytd-rich-item-renderer a,
        ytd-video-renderer a,
        ytd-grid-video-renderer a {
            color: #f5f7ff !important;
        }

        /* Stronger glow when hovering over a video */

        ytd-rich-item-renderer:hover #video-title,
        ytd-video-renderer:hover #video-title,
        ytd-grid-video-renderer:hover #video-title,
        ytd-compact-video-renderer:hover #video-title,
        ytd-rich-grid-media:hover #video-title {
            color: var(--cyan) !important;
            -webkit-text-fill-color: var(--cyan) !important;
            text-shadow:
                0 0 5px var(--cyan),
                0 0 12px #00f5ffbb,
                0 0 20px #00f5ff77 !important;
        }

        /* =====================================
           VIDEO PLAYER
        ===================================== */

        #player,
        #player-container,
        .html5-video-player {
            background: #000 !important;
        }

        .ytp-play-progress {
            background: var(--cyan) !important;
            box-shadow: 0 0 12px var(--cyan) !important;
        }

        .ytp-scrubber-button {
            background: var(--cyan) !important;
            box-shadow: 0 0 12px var(--cyan) !important;
        }

        /* =====================================
           BUTTONS
        ===================================== */

        yt-button-shape button,
        ytd-button-renderer button {
            color: var(--text) !important;
            border: 1px solid #00f5ff55 !important;
            border-radius: 8px !important;
            transition: all .2s ease !important;
        }

        yt-button-shape button:hover,
        ytd-button-renderer button:hover {
            border-color: var(--cyan) !important;
            box-shadow:
                0 0 8px var(--cyan),
                0 0 18px #00f5ff66 !important;
        }

        /* SUBSCRIBE BUTTON */

        #subscribe-button yt-button-shape button,
        ytd-subscribe-button-renderer button {
            background: linear-gradient(
                110deg, #ff2d95, #bd38ff
            ) !important;
            border: 1px solid #ff75c0 !important;
            color: #fff !important;
            box-shadow:
                0 0 10px var(--pink),
                0 0 20px #ff2d9577 !important;
        }

        /* =====================================
           ICONS
        ===================================== */

        yt-icon,
        tp-yt-iron-icon,
        yt-icon-button {
            color: var(--cyan) !important;
        }

        /* =====================================
           MENUS AND POPUPS
        ===================================== */

        ytd-popup-container,
        tp-yt-iron-dropdown,
        ytd-menu-popup-renderer,
        tp-yt-paper-listbox,
        ytd-multi-page-menu-renderer {
            background: var(--panel2) !important;
            color: var(--text) !important;
            border: 2px solid var(--purple) !important;
            box-shadow:
                0 0 10px var(--purple),
                0 0 24px #bd38ff66 !important;
            border-radius: 12px !important;
        }

        /* =====================================
           RECOMMENDATIONS AND COMMENTS
        ===================================== */

        #secondary,
        ytd-watch-next-secondary-results-renderer,
        ytd-compact-video-renderer,
        ytd-comment-thread-renderer {
            background: var(--bg) !important;
        }

        /* =====================================
           CATEGORY CHIPS
        ===================================== */

        yt-chip-cloud-chip-renderer {
            background: var(--panel2) !important;
            border: 1px solid var(--purple) !important;
            border-radius: 20px !important;
            box-shadow: 0 0 5px #bd38ff55 !important;
        }

        yt-chip-cloud-chip-renderer[selected] {
            background: linear-gradient(
                100deg, #007e91, #6331b9
            ) !important;
            border: 1px solid var(--cyan) !important;
            box-shadow: 0 0 12px #00f5ff88 !important;
        }

        /* =====================================
           SCROLLBAR
        ===================================== */

        ::-webkit-scrollbar {
            width: 10px;
        }

        ::-webkit-scrollbar-track {
            background: var(--bg);
        }

        ::-webkit-scrollbar-thumb {
            background: linear-gradient(
                180deg,
                var(--cyan),
                var(--blue),
                var(--purple),
                var(--pink)
            ) !important;
            border-radius: 10px;
        }

        ::selection {
            background: var(--purple) !important;
            color: white !important;
        }

        :focus-visible {
            outline: 2px solid var(--cyan) !important;
            outline-offset: 2px !important;
        }

    `);
})();
