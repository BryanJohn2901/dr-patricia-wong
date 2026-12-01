(function () {
    // ícones em SVG embutido: o widget não depende de biblioteca externa
    var ICONS = {
        whatsapp: '<svg viewBox="0 0 448 512" aria-hidden="true" focusable="false"><path fill="currentColor" d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z"/></svg>',
        close: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>',
        send: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M2.5 20.5L22 12 2.5 3.5v6.6L15 12 2.5 13.9z"/></svg>'
    };

    function getConfig() {
        return window.SITE_CONFIG || {};
    }

    function getNumber() {
        return String(getConfig().whatsappNumber || '55DDDNUMERO').replace(/\D/g, '');
    }

    function getPageId() {
        var page = document.body && document.body.getAttribute('data-page');
        if (page) return page;
        var path = (window.location.pathname || '/').replace(/\/$/, '') || '/';
        if (path === '/' || path === '/index.html') return 'home';
        if (path.indexOf('/blog/') === 0) {
            var slug = path.replace('/blog/', '');
            return slug ? 'blog-' + slug : 'blog';
        }
        return path.replace(/^\//, '').replace(/\//g, '-') || 'home';
    }

    function getMessage(pageId, custom) {
        if (custom) return custom;
        var messages = getConfig().whatsappMessages || {};
        return messages[pageId] || messages.default || 'Olá! Vim pelo site e gostaria de agendar uma consulta.';
    }

    function buildUrl(message) {
        return 'https://wa.me/' + getNumber() + '?text=' + encodeURIComponent(message);
    }

    function initLinks() {
        var pageId = getPageId();
        document.querySelectorAll('.js-whatsapp, [data-whatsapp]').forEach(function (el) {
            if (el.id === 'whatsapp-float' || el.closest('#whatsapp-widget-root')) return;
            var custom = el.getAttribute('data-whatsapp-message');
            var pageKey = el.getAttribute('data-whatsapp-page') || el.getAttribute('data-whatsapp');
            var msg = custom || getMessage(pageKey || pageId);
            el.setAttribute('href', buildUrl(msg));
            el.setAttribute('target', '_blank');
            el.setAttribute('rel', 'noopener noreferrer');
        });
    }

    function createFloatingWidget() {
        if (document.getElementById('whatsapp-widget-root')) return;

        var pageId = getPageId();
        var cfg = getConfig();
        var defaultMsg = getMessage(pageId);
        var title = cfg.whatsappWidgetTitle || 'Nome do negócio';
        var greeting =
            cfg.whatsappWidgetGreeting ||
            'Olá! Envie sua mensagem para agendar uma consulta.';
        var logo = cfg.whatsappWidgetLogo || '/logo.jpeg';

        var root = document.createElement('div');
        root.id = 'whatsapp-widget-root';
        root.className = 'whatsapp-widget-root';

        root.innerHTML =
            '<div id="whatsapp-panel" class="whatsapp-panel" role="dialog" aria-labelledby="whatsapp-panel-title" aria-hidden="true" hidden>' +
            '  <div class="whatsapp-panel__header">' +
            '    <div class="whatsapp-panel__header-glow" aria-hidden="true"></div>' +
            '    <div class="whatsapp-panel__brand">' +
            '      <div class="whatsapp-panel__meta">' +
            '        <p id="whatsapp-panel-title" class="whatsapp-panel__title">' +
            escapeHtml(title) +
            '</p>' +
            '        <p class="whatsapp-panel__status"><span class="whatsapp-panel__status-dot"></span> Atendimento com hora marcada</p>' +
            '      </div>' +
            '    </div>' +
            '    <button type="button" class="whatsapp-panel__close" aria-label="Fechar">' +
            '      ' + ICONS.close + '' +
            '    </button>' +
            '  </div>' +
            '  <div class="whatsapp-panel__chat">' +
            '    <div class="whatsapp-bubble whatsapp-bubble--in">' +
            '      <span class="whatsapp-bubble__name">' +
            escapeHtml(title) +
            '</span>' +
            '      <p class="whatsapp-bubble__text">' +
            escapeHtml(greeting) +
            '</p>' +
            '      <span class="whatsapp-bubble__time">Agora</span>' +
            '    </div>' +
            '    <div class="whatsapp-panel__composer">' +
            '      <label class="whatsapp-panel__label" for="whatsapp-message-input">Sua mensagem</label>' +
            '      <div class="whatsapp-panel__field">' +
            '        <textarea id="whatsapp-message-input" class="whatsapp-panel__input" rows="3" placeholder="Escreva aqui…"></textarea>' +
            '      </div>' +
            '      <div class="whatsapp-panel__actions">' +
            '        <span class="whatsapp-panel__hint"><kbd>Ctrl</kbd> + <kbd>Enter</kbd> para enviar</span>' +
            '        <button type="button" id="whatsapp-send" class="whatsapp-panel__send">' +
            '          <span>Enviar</span>' + ICONS.send + '' +
            '        </button>' +
            '      </div>' +
            '    </div>' +
            '  </div>' +
            '</div>' +
            '<button type="button" id="whatsapp-float" class="whatsapp-float" aria-label="Abrir conversa no WhatsApp" aria-expanded="false" aria-controls="whatsapp-panel">' +
            '  <span class="whatsapp-float__ring" aria-hidden="true"></span>' +
            '  <span class="whatsapp-float__ring whatsapp-float__ring--delay" aria-hidden="true"></span>' +
            '  ' + ICONS.whatsapp + '' +
            '</button>';

        document.body.appendChild(root);

        var panel = document.getElementById('whatsapp-panel');
        var floatBtn = document.getElementById('whatsapp-float');
        var closeBtn = panel.querySelector('.whatsapp-panel__close');
        var input = document.getElementById('whatsapp-message-input');
        var sendBtn = document.getElementById('whatsapp-send');

        input.value = defaultMsg;

        function openPanel() {
            panel.hidden = false;
            panel.setAttribute('aria-hidden', 'false');
            panel.classList.add('whatsapp-panel--open');
            floatBtn.setAttribute('aria-expanded', 'true');
            root.classList.add('whatsapp-widget-root--open');
            var bubble = panel.querySelector('.whatsapp-bubble--in');
            if (bubble) {
                bubble.style.animation = 'none';
                void bubble.offsetWidth;
                bubble.style.animation = '';
            }
            setTimeout(function () {
                input.focus();
                input.setSelectionRange(input.value.length, input.value.length);
            }, 120);
        }

        function closePanel() {
            panel.classList.remove('whatsapp-panel--open');
            panel.setAttribute('aria-hidden', 'true');
            floatBtn.setAttribute('aria-expanded', 'false');
            root.classList.remove('whatsapp-widget-root--open');
            setTimeout(function () {
                panel.hidden = true;
            }, 320);
        }

        function togglePanel() {
            if (panel.hidden || !panel.classList.contains('whatsapp-panel--open')) {
                openPanel();
            } else {
                closePanel();
            }
        }

        function sendMessage() {
            var text = (input.value || '').trim();
            if (!text) {
                input.classList.add('whatsapp-panel__input--error');
                input.focus();
                return;
            }
            input.classList.remove('whatsapp-panel__input--error');
            window.open(buildUrl(text), '_blank', 'noopener,noreferrer');
            closePanel();
        }

        floatBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            togglePanel();
        });

        closeBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            closePanel();
        });

        sendBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            sendMessage();
        });

        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                sendMessage();
            }
        });

        input.addEventListener('input', function () {
            input.classList.remove('whatsapp-panel__input--error');
        });

        document.addEventListener('click', function (e) {
            if (!root.contains(e.target) && panel.classList.contains('whatsapp-panel--open')) {
                closePanel();
            }
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && panel.classList.contains('whatsapp-panel--open')) {
                closePanel();
            }
        });
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    window.SiteWhatsApp = {
        url: buildUrl,
        message: getMessage,
        pageId: getPageId
    };

    function openWhatsappWidget() {
        var floatBtn = document.getElementById('whatsapp-float');
        var panel = document.getElementById('whatsapp-panel');
        if (!floatBtn) return;
        if (panel && panel.hidden) {
            floatBtn.click();
            return;
        }
        if (panel && !panel.classList.contains('whatsapp-panel--open')) {
            floatBtn.click();
            return;
        }
        var input = document.getElementById('whatsapp-message-input');
        if (input) input.focus();
    }

    function initMenuCta() {
        document.querySelectorAll('.js-whatsapp-open').forEach(function (el) {
            el.addEventListener('click', function (e) {
                e.preventDefault();
                if (window.SiteMenu) window.SiteMenu.close();
                openWhatsappWidget();
            });
        });
    }

    document.addEventListener('DOMContentLoaded', function () {
        initLinks();
        createFloatingWidget();
        initMenuCta();
    });
})();
