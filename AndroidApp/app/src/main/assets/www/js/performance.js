/* CRF Performance Core — perfil adaptativo para aparelhos modestos */
(function (window, document) {
  'use strict';
  if (!window || !document || window.__CRF_PERFORMANCE_READY__) return;
  window.__CRF_PERFORMANCE_READY__ = true;
  var root = document.documentElement;
  var motionKey = 'superliga-fc-motion-v1';
  var cores = Number(window.navigator && window.navigator.hardwareConcurrency) || 0;
  var memory = Number(window.navigator && window.navigator.deviceMemory) || 0;
  var reducedMotion = false;
  try { reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (_) {}
  var lowEnd = (cores > 0 && cores <= 4) || (memory > 0 && memory <= 4);
  var performanceMode = lowEnd || reducedMotion;
  if (performanceMode && root && root.classList) root.classList.add('crf-performance-mode');
  try {
    var savedMotion = window.localStorage.getItem(motionKey);
    if (savedMotion === null && performanceMode) { window.localStorage.setItem(motionKey, '0'); savedMotion = '0'; }
    if (savedMotion === '0' && root && root.classList) root.classList.add('animations-off');
    if (savedMotion === '1' && root && root.classList) root.classList.remove('animations-off');
  } catch (_) {}
  var timers = Object.create(null);
  window.CRFPerformance = {
    lowEnd: lowEnd,
    reducedMotion: reducedMotion,
    mode: performanceMode ? 'light' : 'full',
    debounce: function (key, callback, delay) {
      var wait = Math.max(40, Number(delay) || 120);
      return function () {
        var args = arguments, context = this;
        if (timers[key] && window.clearTimeout) window.clearTimeout(timers[key]);
        timers[key] = window.setTimeout(function () {
          timers[key] = null;
          callback.apply(context, args);
        }, wait);
      };
    }
  };
})(window, document);
