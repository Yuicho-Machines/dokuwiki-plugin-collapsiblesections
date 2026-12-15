/* Collapsible Sections for DokuWiki. SPDX-License-Identifier: GPL-2.0-or-later */
(function () {
    'use strict';

    function init() {
        // Scope to the actual wiki page, not the sidebar, navigation, or TOC.
        var root = document.querySelector('#dokuwiki__content .page');
        if (!root || root.dataset.csInitialized) return;
        var children = Array.from(root.children);
        var sections = [];
        var stack = [];
        var owners = new Map();
        var editOwners = new Map();
        var serial = 0;
        var japanese = /^ja(?:-|$)/i.test(document.documentElement.lang);

        function addOwner(element, list) { owners.set(element, list.slice()); }
        function ensureId(element) {
            if (!element.id) {
                var id;
                do { id = 'cs-panel-' + (++serial); } while (document.getElementById(id));
                element.id = id;
            }
            return element.id;
        }

        // DokuWiki's XHTML renderer emits sibling hN + div.levelN pairs.
        // Do not reparent these nodes: section edit handlers and template CSS
        // can depend on their original relationship.
        children.forEach(function (heading, index) {
            if (!/^H[1-5]$/.test(heading.tagName) || !heading.id) return;
            var level = Number(heading.tagName.slice(1));
            var body = children[index + 1];
            if (!body || !body.matches('div.level' + level)) body = null;
            // Even an empty heading terminates the preceding section.
            while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
            // Ignore unrelated template headings without a matching section.
            if (!body) return;
            var marker = body.firstElementChild;
            var initiallyCollapsed = !!(marker && marker.classList.contains('cs-initially-collapsed'));
            var section = {
                heading: heading, body: body, level: level,
                parents: stack.slice(), collapsed: initiallyCollapsed,
                label: heading.textContent.trim(), button: null
            };
            sections.push(section);
            addOwner(heading, stack);
            stack.push(section);
            addOwner(body, stack);
            heading.classList.forEach(function (name) {
                var match = /^sectionedit(\d+)$/.exec(name);
                if (match) editOwners.set(match[1], section);
            });
        });
        if (!sections.length) return;
        root.dataset.csInitialized = 'true';

        // Standalone section edit forms can occur after the section content.
        children.forEach(function (element) {
            if (!element.matches('.secedit.editbutton_section')) return;
            element.classList.forEach(function (name) {
                var match = /^editbutton_(\d+)$/.exec(name);
                var section = match && editOwners.get(match[1]);
                if (section) addOwner(element, section.parents.concat(section));
            });
        });

        function refresh() {
            owners.forEach(function (list, element) {
                element.classList.toggle('cs-section-hidden', list.some(function (section) {
                    return section.collapsed;
                }));
            });
            sections.forEach(function (section) {
                section.button.setAttribute('aria-expanded', String(!section.collapsed));
            });
        }

        sections.forEach(function (section) {
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'cs-toggle';
            button.setAttribute('aria-label', (japanese ? 'セクションの開閉: ' : 'Toggle section: ') + section.label);
            var controlled = [];
            owners.forEach(function (list, element) {
                if (list.indexOf(section) !== -1) controlled.push(ensureId(element));
            });
            button.setAttribute('aria-controls', controlled.join(' '));
            var icon = document.createElement('span');
            icon.className = 'cs-chevron';
            icon.setAttribute('aria-hidden', 'true');
            button.appendChild(icon);
            section.button = button;
            section.heading.insertBefore(button, section.heading.firstChild);
            section.heading.classList.add('cs-heading');
            function toggle() {
                section.collapsed = !section.collapsed;
                refresh();
            }
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                toggle();
            });
            section.heading.addEventListener('click', function (event) {
                if (event.defaultPrevented || event.target.closest('a, button, input, select, textarea, [contenteditable]')) return;
                if (window.getSelection && !window.getSelection().isCollapsed) return;
                toggle();
            });
        });

        function reveal(hash) {
            if (!hash || hash === '#') return null;
            var id;
            try { id = decodeURIComponent(hash.slice(1)); } catch (error) { return null; }
            var target = document.getElementById(id);
            if (!target || !root.contains(target)) return null;
            var changed = false;
            sections.forEach(function (section) {
                if (!section.collapsed) return;
                var inside = section.heading.contains(target);
                owners.forEach(function (list, element) {
                    if (list.indexOf(section) !== -1 && element.contains(target)) inside = true;
                });
                if (inside) { section.collapsed = false; changed = true; }
            });
            if (changed) refresh();
            return target;
        }

        refresh();
        var target = reveal(location.hash);
        if (target) requestAnimationFrame(function () { target.scrollIntoView(); });
        window.addEventListener('hashchange', function () {
            var target = reveal(location.hash);
            if (target) requestAnimationFrame(function () { target.scrollIntoView(); });
        });
        // Expand before the browser or DokuWiki handles a same-page anchor.
        // Also works when clicking the current hash again (no hashchange).
        document.addEventListener('click', function (event) {
            if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
            var link = event.target.closest && event.target.closest('a[href]');
            if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
            var url;
            try { url = new URL(link.href, location.href); } catch (error) { return; }
            if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) {
                reveal(url.hash);
            }
        }, true);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
}());
