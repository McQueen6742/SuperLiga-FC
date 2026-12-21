/* Smoke test da interface em Chromium headless.
 * O Supabase é simulado: nenhum dado real é lido ou alterado.
 * Executar com: node tests/browser-smoke.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

function startServer() {
  const server = http.createServer((req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    } catch {
      res.writeHead(400).end('Requisição inválida');
      return;
    }

    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const file = path.resolve(ROOT, relative);
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
      res.writeHead(403).end('Acesso negado');
      return;
    }

    fs.readFile(file, (error, data) => {
      if (error) {
        res.writeHead(404).end('Arquivo não encontrado');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function main() {
  const server = await startServer();
  let browser;

  try {
    const address = server.address();
    const baseUrl = 'http://127.0.0.1:' + address.port;

    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const pageErrors = [];

    page.on('pageerror', error => pageErrors.push(error.message));

    // A integração externa é isolada. Nenhuma chamada chega ao projeto Supabase real.
    await page.route('https://myujsclnwkkkiodttyun.supabase.co/**', async route => {
      const url = new URL(route.request().url());
      const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': '*'
      };

      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: corsHeaders, body: '' });
      } else if (url.pathname === '/auth/v1/health') {
        await route.fulfill({ status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'ok' }) });
      } else if (url.pathname.startsWith('/rest/v1/')) {
        await route.fulfill({ status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }, body: '[]' });
      } else {
        await route.fulfill({ status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Not found in test mock' }) });
      }
    });

    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.locator('[data-act="access-visitor"]').waitFor({ state: 'visible' });

    assert.match(await page.locator('#view').innerText(), /SUPERLIGA FC/);
    assert.equal(await page.locator('img.access-crest').evaluate(img => img.naturalWidth > 0), true);

    await page.locator('[data-act="access-visitor"]').click();
    try {
      await page.waitForFunction(() => {
        const account = document.querySelector('.nav-account');
        return account && account.textContent.includes('VISITANTE');
      }, null, { timeout: 12000 });
    } catch (error) {
      const diagnostic = await page.evaluate(() => ({
        nav: document.querySelector('#nav')?.innerText || '',
        view: document.querySelector('#view')?.innerText || '',
        accessStatus: document.querySelector('#access-status')?.innerText || ''
      }));
      console.error('Falha ao entrar como visitante:', JSON.stringify(diagnostic));
      console.error('Erros de rede:', JSON.stringify(networkErrors));
      console.error('Erros da página:', JSON.stringify(pageErrors));
      throw error;
    }

    assert.equal(await page.locator('.nav a[href="#admin"]').count(), 0, 'Visitante não deve ver Administração');

    const pages = [
      ['participantes', 'Participantes'],
      ['grupos', 'Grupos'],
      ['calendario', 'Calendário oficial'],
      ['resultados', 'Resultados'],
      ['confrontos', 'Histórico de confrontos'],
      ['estatisticas', 'Central de Estatísticas'],
      ['historia', 'História da SuperLiga']
    ];

    for (const [slug, heading] of pages) {
      await page.locator('.nav a[href="#' + slug + '"]').click();
      try {
        await page.waitForFunction(expected => {
          const title = document.querySelector('#view .page-title h2');
          return title && title.textContent.trim() === expected;
        }, heading, { timeout: 10000 });
      } catch (error) {
        const actual = await page.locator('#view').innerText();
        throw new Error('Falha na tela ' + slug + ': esperado "' + heading + '". Conteúdo atual: ' + actual.slice(0, 300));
      }
    }

    assert.deepEqual(pageErrors, [], 'A interface gerou erros JavaScript no navegador');
    console.log('Smoke test do Chromium aprovado: entrada de visitante e ' + (pages.length + 1) + ' telas navegadas.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
