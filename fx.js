/* Slate · gerak baru: ringan, CSS-driven, tanpa GSAP. Keyframes ada di ui.css. */
(function () {
  var R = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var q = function (s) { return document.querySelector(s); };
  function run(el, cls, delay) {
    if (!el || R) return; delay = delay || 0;
    el.classList.remove(cls); el.style.animationDelay = delay + 'ms'; void el.offsetWidth; el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); el.style.animationDelay = ''; }, 1000 + delay);
  }
  function many(list, cls, step) { Array.prototype.forEach.call(list, function (e, i) { run(e, cls, i * step); }); }
  window.FX = {
    boot: function () { document.body.classList.add('fx-ready'); run(q('#nav'), 'fx-rise'); run(q('header'), 'fx-rise', 40); run(q('.bar'), 'fx-rise', 90); },
    empty: function () { run(q('.empty .logo'), 'fx-pop'); run(q('.empty .hi'), 'fx-rise', 120); many(document.querySelectorAll('#exs .chip'), 'fx-rise', 70); },
    bubble: function (el) { run(el, 'fx-bubble'); },
    dots: function (el) { if (R) return; Array.prototype.forEach.call(el.querySelectorAll('.dots span'), function (x, i) { x.style.animationDelay = i * 120 + 'ms'; x.classList.add('fx-dot'); }); },
    list: function (el) { many(Array.prototype.slice.call(el.querySelectorAll('.hit'), 0, 8), 'fx-rise', 25); },
    send: function () { run(q('.cbox'), 'fx-glow'); },
    pulse: function (el) { run(el, 'fx-glow'); }
  };
})();
