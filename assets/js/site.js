/** Interações gerais: cabeçalho, menu mobile, navegação ativa e status de horário.
 *  Animações de rolagem: motor sites-incriveis.js (atributos data-fx-*) e pagina.js. */
(function () {
    /** HORÁRIO DO NEGÓCIO — minutos desde 00:00 por dia (0 = domingo; dia ausente = fechado).
     *  Ex.: 9h–18h = [540, 1080]. Manter igual ao index.html e ao JSON-LD. */
    var HOURS = {}; // atendimento domiciliar com hora marcada: sem horário fixo publicado
    var DAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

    function formatTime(minutes) {
        var m = minutes % 60;
        return Math.floor(minutes / 60) + 'h' + (m ? ('0' + m).slice(-2) : '');
    }

    /** Dia e minuto atuais no fuso de Curitiba, independente do fuso do visitante. */
    function nowInCuritiba() {
        var parts = {};
        new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Sao_Paulo', weekday: 'short',
            hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        }).formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
        return {
            day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday),
            minutes: Number(parts.hour) * 60 + Number(parts.minute)
        };
    }

    function statusText(day, minutes) {
        var today = HOURS[day];
        if (today && minutes >= today[0] && minutes < today[1]) {
            return { open: true, text: 'Aberto agora · até ' + formatTime(today[1]) };
        }
        if (today && minutes < today[0]) {
            return { open: false, text: 'Fechado · abre hoje às ' + formatTime(today[0]) };
        }
        for (var i = 1; i <= 7; i++) {
            var next = (day + i) % 7;
            if (HOURS[next]) {
                var when = i === 1 ? 'amanhã' : DAY_NAMES[next];
                return { open: false, text: 'Fechado · abre ' + when + ' às ' + formatTime(HOURS[next][0]) };
            }
        }
    }

    function initOpenStatus() {
        var now = nowInCuritiba();
        var status = statusText(now.day, now.minutes);
        document.querySelectorAll('[data-open-status]').forEach(function (el) {
            el.querySelector('[data-open-text]').textContent = status.text;
            el.classList.add(status.open ? 'is-open' : 'is-closed');
        });
        document.querySelectorAll('[data-days]').forEach(function (row) {
            if (row.getAttribute('data-days').split(',').indexOf(String(now.day)) !== -1) {
                row.classList.add('is-today');
            }
        });
    }

    function initHeader() {
        var header = document.getElementById('header');
        function update() { header.classList.toggle('scrolled', window.scrollY > 12); }
        window.addEventListener('scroll', update, { passive: true });
        update();
    }

    /** Menu lateral: abre pela direita ao clicar no hambúrguer; fecha no X, no fundo, num link ou com Esc. */
    function initMenu() {
        var button = document.getElementById('menuBtn');
        var gaveta = document.getElementById('menuLateral');
        var painel = gaveta.querySelector('.gaveta__painel');
        var aberto = false;
        function setOpen(open) {
            aberto = open;
            gaveta.inert = !open;
            document.body.classList.toggle('menu-aberto', open);
            button.setAttribute('aria-expanded', String(open));
            if (open) {
                setTimeout(function () { painel.querySelector('.gaveta__fechar').focus(); }, 50);
            } else {
                button.focus({ preventScroll: true });
            }
        }
        button.addEventListener('click', function () { setOpen(!aberto); });
        gaveta.addEventListener('click', function (e) {
            if (e.target.closest('[data-fechar-menu]') || e.target.closest('a')) setOpen(false);
        });
        document.addEventListener('keydown', function (e) {
            if (!aberto) return;
            if (e.key === 'Escape') { setOpen(false); return; }
            if (e.key !== 'Tab') return;
            // mantém o foco dentro do painel enquanto aberto
            var focaveis = painel.querySelectorAll('a[href], button');
            var primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
            if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
            else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
        });
    }

    function initScrollSpy() {
        if (!('IntersectionObserver' in window)) return;
        var links = document.querySelectorAll('[data-nav]');
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                links.forEach(function (link) {
                    var active = link.getAttribute('href') === '#' + entry.target.id;
                    link.classList.toggle('nav-link-active', active);
                });
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        document.querySelectorAll('main section[id]').forEach(function (s) { observer.observe(s); });
    }

    document.addEventListener('DOMContentLoaded', function () {
        initHeader();
        initMenu();
        initScrollSpy();
        initOpenStatus();
        document.getElementById('year').textContent = new Date().getFullYear();
    });
})();
