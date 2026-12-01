/**
 * Comportamentos exclusivos desta página (o motor sites-incriveis.js não é editado).
 *
 * 1. "A página esquenta" (movimento-assinatura): a temperatura da página sobe de fria
 *    (clínica) a quente (casa) conforme a rolagem. Fundo, tinta e fotos acompanham.
 * 2. Pico (#a-casa): a clínica fria vira a casa quente. O pet sai do medo para o alívio,
 *    a luz esquenta, a sala entra, a maleta da Dra. chega. Só ilustração em SVG, sem números.
 */
(function () {
    var reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var raiz = document.documentElement;
    function limitar(v, a, b) { return v < a ? a : v > b ? b : v; }
    function suave(t) { t = limitar(t, 0, 1); return t * t * (3 - 2 * t); }
    function hex(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
    function mistura(a, b, t) {
        var A = hex(a), B = hex(b);
        return 'rgb(' + A.map(function (v, i) { return Math.round(v + (B[i] - v) * t); }).join(',') + ')';
    }

    var pico = document.getElementById('a-casa');
    var $ = function (id) { return document.getElementById(id); };
    var el = {
        parede: $('svParede'), chao: $('svChao'), clinica: $('svClinica'), casa: $('svCasa'),
        janela: $('svJanela'), brilho: $('svBrilho'), tenso: $('svTenso'), calmo: $('svCalmo'),
        tremor: $('svTremor'), orelhaE: $('svOrelhaE'), orelhaD: $('svOrelhaD'),
        maleta: $('svMaleta'), frio: $('svFrio'), dra: $('picoDra')
    };
    var rabo = document.querySelector('.cao-rabo');
    var legendas = [].slice.call(document.querySelectorAll('#legendas .leg'));

    /* ---------- 1. A página esquenta ---------- */
    var tAtual = -1;
    function calcularTemperatura() {
        if (!pico) return 1;
        var y = window.scrollY, vh = window.innerHeight;
        var topo = pico.offsetTop;
        var t;
        if (y < topo) {
            t = 0.55 * suave(y / Math.max(topo, 1));
        } else {
            var p = (y - topo) / Math.max(pico.offsetHeight - vh, 1);
            t = 0.55 + 0.45 * suave((p - 0.3) / 0.45);
        }
        return limitar(t, 0, 1);
    }
    function atualizarTemperatura() {
        var t = calcularTemperatura();
        if (Math.abs(t - tAtual) < 0.003 && !(t >= 0.999 && tAtual < 0.999)) return;
        tAtual = t;
        raiz.style.setProperty('--tp', (t * 100).toFixed(1) + '%');
        raiz.style.setProperty('--tn', t.toFixed(3));
        raiz.classList.toggle('quente', t >= 0.995);
    }

    /* ---------- 2. Pico: a casa ---------- */
    var legAtiva = -1;
    function desenhar(p) {
        if (!el.parede) return;
        var w = suave((p - 0.36) / 0.34);                 // calor da cena
        el.parede.style.fill = mistura('#BED0DA', '#F6D49A', w);
        el.chao.style.fill = mistura('#9FB0B9', '#B9824B', w);
        el.janela.style.fill = mistura('#9FC3D6', '#FFD9A0', w);
        el.frio.style.opacity = (0.42 * (1 - w)).toFixed(3);
        el.brilho.style.opacity = (0.85 * suave((p - 0.55) / 0.25)).toFixed(3);

        var sc = suave((p - 0.3) / 0.22);                 // clínica sai
        el.clinica.style.opacity = (1 - sc).toFixed(3);
        el.clinica.style.transform = 'translateY(' + (70 * sc).toFixed(1) + 'px)';
        var sh = suave((p - 0.4) / 0.22);                 // casa entra
        el.casa.style.opacity = sh.toFixed(3);
        el.casa.style.transform = 'translateY(' + (50 * (1 - sh)).toFixed(1) + 'px)';

        var calmo = suave((p - 0.46) / 0.18);             // pet relaxa
        el.tenso.style.opacity = (1 - suave((p - 0.42) / 0.18)).toFixed(3);
        el.calmo.style.opacity = calmo.toFixed(3);
        el.tremor.style.animation = calmo > 0.3 ? 'none' : '';
        el.orelhaE.style.transform = 'rotate(' + (58 * (1 - calmo)).toFixed(1) + 'deg)';
        el.orelhaD.style.transform = 'rotate(' + (-58 * (1 - calmo)).toFixed(1) + 'deg)';
        if (rabo) {
            rabo.style.opacity = suave((p - 0.5) / 0.15).toFixed(3);
            rabo.style.animation = calmo > 0.7 ? '' : 'none';
        }

        var sm = suave((p - 0.62) / 0.14);                // maleta chega
        el.maleta.style.opacity = sm.toFixed(3);
        el.maleta.style.transform = 'translateX(' + (320 * (1 - sm)).toFixed(1) + 'px)';

        var idx = p < 0.2 ? 0 : p < 0.38 ? 1 : p < 0.56 ? 2 : p < 0.76 ? 3 : 4;
        if (idx !== legAtiva) {
            legendas.forEach(function (l, i) { l.classList.toggle('ativa', i === idx); });
            legAtiva = idx;
        }
        if (el.dra) el.dra.classList.toggle('ativa', p > 0.8);
    }
    function atualizarPico() {
        if (!pico) return;
        var p = parseFloat(getComputedStyle(pico).getPropertyValue('--progresso')) || 0;
        desenhar(limitar(p, 0, 1));
    }

    /* ---------- laço ---------- */
    if (reduzido) {
        desenhar(1);
        legendas.forEach(function (l) { l.classList.add('ativa'); });
        return;
    }

    raiz.classList.add('pagina-viva');
    var agendado = false;
    function aoRolar() {
        if (agendado) return;
        agendado = true;
        requestAnimationFrame(function () {
            agendado = false;
            atualizarTemperatura();
            atualizarPico();
        });
    }
    window.addEventListener('scroll', aoRolar, { passive: true });
    window.addEventListener('resize', aoRolar);
    atualizarTemperatura();
    requestAnimationFrame(aoRolar);
})();
