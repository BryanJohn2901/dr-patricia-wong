/**
 * Rolagem suave (Lenis). Usa a rolagem nativa da página, então as cenas fixas e o motor
 * sites-incriveis.js continuam funcionando. No toque (celular) fica a rolagem do próprio aparelho.
 * Não liga para quem pede "reduzir movimento".
 */
(function () {
    document.addEventListener('DOMContentLoaded', function () {
        if (typeof Lenis === 'undefined') return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        var lenis = new Lenis({
            lerp: 0.085,           // menor = deslize mais longo
            wheelMultiplier: 1,
            autoRaf: true,
            anchors: true          // links #secao deslizam; respeita o scroll-padding-top do cabeçalho
        });
        document.documentElement.classList.add('lenis-ativo');

        // painéis com rolagem própria não são capturados
        ['.gaveta__painel', '#whatsapp-panel'].forEach(function (seletor) {
            var el = document.querySelector(seletor);
            if (el) el.setAttribute('data-lenis-prevent', '');
        });

        // com o menu lateral aberto, a página não rola; ao fechar, volta
        new MutationObserver(function () {
            if (document.body.classList.contains('menu-aberto')) lenis.stop();
            else lenis.start();
        }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    });
})();
