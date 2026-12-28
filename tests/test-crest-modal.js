const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('js/app.js', 'utf8');
const start = source.indexOf('  function crestDetails(src) {');
const end = source.indexOf("  document.addEventListener('keydown', function (e) {", start);
assert.ok(start >= 0 && end > start, 'Não foi possível localizar o componente do modal de escudos.');

const modalRoot = { innerHTML: '' };
const context = {
  document: { getElementById(id) { assert.equal(id, 'modal-root'); return modalRoot; } },
  esc(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
  }
};
vm.runInNewContext(source.slice(start, end) + '\nthis.showCrestModal = showCrestModal;', context);

const cases = [
  {
    src: 'images/escudo-crf.webp',
    title: 'Escudo da CRF',
    phrases: ['A CRF nasceu de uma ideia familiar: transformar as partidas entre primos em competições organizadas, com identidade, memória e registros próprios.', 'Durante uma conversa entre primos, um participante fez uma réplica de papel do troféu da Copa do Mundo e perguntou que nome teria se existisse uma copa entre os primos.', 'A sugestão de um participante foi “Copa Reinaldo”, em homenagem ao sobrenome da família.', 'Confederação Reinaldo de Futebol', 'A sugestão', 'resultados e histórias']
  },
  {
    src: 'images/escudo-superliga.webp',
    title: 'Escudo da SuperLiga',
    phrases: ['Presença e geração de partidas', 'Vitória vale 3 pontos', 'não existe votação pública de MVP']
  },
  {
    src: 'images/escudo-copa-reinaldo.webp',
    title: 'Escudo da Copa Reinaldo',
    phrases: ['Fase de grupos', 'semifinais cruzadas', '11 partidas']
  }
];

for (const testCase of cases) {
  context.showCrestModal({
    getAttribute(name) {
      if (name === 'src') return testCase.src;
      if (name === 'alt') return testCase.title;
      if (name === 'data-crest-title') return testCase.title;
      return null;
    }
  });
  assert.ok(modalRoot.innerHTML.includes(`<img src="${testCase.src}"`), `${testCase.title}: imagem ausente.`);
  assert.ok(modalRoot.innerHTML.includes(testCase.title), `${testCase.title}: título ausente.`);
  const imagePosition = modalRoot.innerHTML.indexOf(`<img src="${testCase.src}"`);
  const descriptionPosition = modalRoot.innerHTML.indexOf('class="crest-description');
  assert.ok(descriptionPosition > imagePosition, `${testCase.title}: descrição deve ficar abaixo da imagem.`);
  for (const phrase of testCase.phrases) assert.ok(modalRoot.innerHTML.includes(phrase), `${testCase.title}: descrição sem "${phrase}".`);
  if (testCase.src === 'images/escudo-crf.webp') assert.equal((modalRoot.innerHTML.match(/<strong>/g) || []).length, 3, 'Os três parágrafos da história da CRF devem estar em negrito.');
}

assert.match(source, /e\.preventDefault\(\);\s*e\.stopPropagation\(\);[\s\S]*?showCrestModal\(crest\)/,
  'O clique no escudo deve impedir a navegação do link pai.');
console.log('OK fichas dos três escudos: imagem, descrição abaixo, história/regras e clique sem navegar pelo cartão.');
