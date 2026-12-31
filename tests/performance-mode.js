const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('js/performance.js', 'utf8');
const css = fs.readFileSync('css/performance.css', 'utf8');
function boot({ cores = 2, memory = 4, saved = null, reduced = false } = {}) {
  const classes = new Set(), storage = new Map();
  if (saved !== null) storage.set('superliga-fc-motion-v1', saved);
  const window = {
    navigator: { hardwareConcurrency: cores, deviceMemory: memory, userAgent: 'Test browser' },
    matchMedia: () => ({ matches: reduced }),
    localStorage: { getItem: k => storage.has(k) ? storage.get(k) : null, setItem: (k,v) => storage.set(k,String(v)) },
    setTimeout, clearTimeout
  };
  const document = { documentElement: { classList: { add: c => classes.add(c), remove: c => classes.delete(c) } } };
  vm.runInNewContext(source, { window, document, Number, Object, Math });
  return { window, classes, storage };
}
const low = boot();
assert.equal(low.window.CRFPerformance.mode, 'light');
assert.equal(low.storage.get('superliga-fc-motion-v1'), '0');
assert.ok(low.classes.has('crf-performance-mode'));
assert.ok(low.classes.has('animations-off'));
const fast = boot({ cores: 8, memory: 8 });
assert.equal(fast.window.CRFPerformance.mode, 'full');
assert.equal(fast.storage.has('superliga-fc-motion-v1'), false);
const preference = boot({ cores: 2, memory: 2, saved: '1' });
assert.equal(preference.storage.get('superliga-fc-motion-v1'), '1');
assert.ok(!preference.classes.has('animations-off'));
assert.ok(css.includes('html.crf-performance-mode.animations-off *'));
assert.ok(css.includes('html.crf-performance-mode.animations-off .motion-reveal'));
const generalModeRule = css.slice(css.indexOf('html.crf-performance-mode *,'), css.indexOf('/* O modo leve'));
assert.ok(!generalModeRule.includes('animation-duration'), 'A animação manual não pode ser bloqueada globalmente no perfil leve.');
const reduced = boot({ cores: 8, memory: 8, reduced: true });
assert.equal(reduced.window.CRFPerformance.mode, 'light');
let value = 0;
const debounce = fast.window.CRFPerformance.debounce('test', () => value++, 60);
debounce(); debounce();
setTimeout(() => { assert.equal(value, 1); console.log('OK modo de desempenho adaptativo, preferência manual de animações, movimento reduzido e debounce'); }, 100);
