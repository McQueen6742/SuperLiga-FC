/* Smoke test da interface em Chromium headless.
 * O Supabase é simulado: nenhum dado real é lido ou alterado.
 * Executar com: node tests/browser-smoke.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const SL = require('../js/logic.js');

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
    const networkErrors = [];

    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('requestfailed', request => networkErrors.push(request.url() + ' · ' + (request.failure()?.errorText || 'falha de rede')));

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

    assert.equal(
      await page.locator('meta[name="application-version"]').getAttribute('content'),
      '1.9.0',
      'A versão publicada no HTML deve ser 1.9.0'
    );
    assert.ok(
      (await page.locator('footer').innerText()).includes('Versão 1.9.0 FINAL'),
      'O rodapé deve identificar a edição final'
    );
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

    // Tentar ativar o modo administrativo pelo objeto global não pode dar privilégio.
    await page.evaluate(() => window.__SL_APP__.setAccessMode('admin'));
    assert.equal(
      (await page.locator('.nav-account').innerText()).trim(),
      'VISITANTE',
      'A chamada pública não pode transformar um visitante em administrador'
    );
    assert.equal(await page.locator('.nav a[href="#admin"]').count(), 0);

    await page.evaluate(() => { location.hash = '#admin'; });
    await page.waitForFunction(() => location.hash !== '#admin');
    assert.equal(await page.locator('.nav a[href="#admin"]').count(), 0,
      'A rota administrativa deve continuar bloqueada para visitante');
    await page.evaluate(() => window.__SL_APP__.setAccessMode('visitor'));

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
    
    // Simula uma conta administradora para testar a sincronização sem tocar no Supabase real.
    // O localStorage do estado é bloqueado de propósito, como em um aparelho sem espaço.
    const adminPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const adminPageErrors = [];
    adminPage.on('pageerror', error => adminPageErrors.push(error.message));
    await adminPage.addInitScript(() => {
      const originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'superliga-fc-2026-v1') {
          throw new DOMException('Armazenamento local cheio (teste)', 'QuotaExceededError');
        }
        return originalSetItem.call(this, key, value);
      };
    });

    let cloudWrites = 0;
    let simulateExternalChange = false;
    let resolveCloudWrite;
    const cloudWritePromise = new Promise(resolve => { resolveCloudWrite = resolve; });
    const remoteRow = {
      id: 'temporada-2026',
      payload: SL.createInitialState(),
      updated_at: '2026-12-21T00:00:00.000Z'
    };
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'apikey, authorization, content-type, prefer'
    };

    await adminPage.route('https://myujsclnwkkkiodttyun.supabase.co/**', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const json = (status, body) => route.fulfill({
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (request.method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: corsHeaders, body: '' });
      } else if (url.pathname === '/auth/v1/health') {
        await json(200, { status: 'ok' });
      } else if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
        await json(200, {
          access_token: 'mock-admin-access-token',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          refresh_token: 'mock-admin-refresh-token',
          user: {
            id: 'mock-admin-user',
            email: 'admin@example.test',
            user_metadata: { username: 'Admin de Teste' }
          }
        });
      } else if (url.pathname === '/rest/v1/rpc/is_superliga_admin') {
        await json(200, true);
      } else if (url.pathname === '/rest/v1/superliga_state' && request.method() === 'GET') {
        if (simulateExternalChange) {
          simulateExternalChange = false;
          remoteRow.updated_at = new Date(Date.now() + 15000).toISOString();
        }
        await json(200, [remoteRow]);
      } else if (url.pathname === '/rest/v1/superliga_state' && request.method() === 'POST') {
        const body = request.postDataJSON();
        remoteRow.payload = body.payload;
        remoteRow.updated_at = new Date(Date.now() + cloudWrites + 1000).toISOString();
        cloudWrites += 1;
        resolveCloudWrite(cloudWrites);
        await json(200, [{ id: remoteRow.id, updated_at: remoteRow.updated_at }]);
      } else if (url.pathname === '/auth/v1/logout') {
        await json(200, {});
      } else {
        await json(404, { message: 'Endpoint não previsto no mock de teste' });
      }
    });

    await adminPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await adminPage.locator('#auth-email').fill('admin@example.test');
    await adminPage.locator('#auth-password').fill('senha-de-teste');
    await adminPage.locator('[data-act="auth-signin"]').click();
    await adminPage.waitForFunction(() => {
      const account = document.querySelector('.nav-account');
      return account && account.textContent.includes('ADMIN');
    }, null, { timeout: 12000 });

    assert.equal(await adminPage.locator('#banner').isVisible(), true,
      'A falha do localStorage deve ser informada sem impedir o login');
    assert.equal(await adminPage.locator('.nav a[href="#admin"]').count(), 1,
      'A conta simulada de administradora deve receber o painel');

    // Um backup remoto inválido não pode substituir o estado atual.
    const originalDraft = await adminPage.evaluate(() => window.__SL_APP__.getState().matches[1].d1);
    const invalidRemoteApplied = await adminPage.evaluate(() =>
      window.__SL_APP__.applyRemoteState({ matches: {} })
    );
    assert.equal(invalidRemoteApplied, false, 'Dados remotos inválidos devem ser rejeitados');
    assert.equal(
      await adminPage.evaluate(() => window.__SL_APP__.getState().matches[1].d1),
      originalDraft,
      'Dados remotos inválidos não podem substituir o estado atual'
    );

    await adminPage.locator('.nav a[href="#admin"]').click();
    await adminPage.locator('#f-s1').fill('2');
    await adminPage.locator('[data-act="save-draft"]').click();

    assert.equal(await adminPage.evaluate(() =>
      window.__SL_APP__.getState().matches[1].d1
    ), 2, 'A alteração deve permanecer disponível em memória');
    assert.equal(await adminPage.locator('#banner').isVisible(), true,
      'O aviso de armazenamento bloqueado deve permanecer visível');

    await Promise.race([
      cloudWritePromise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('A alteração não foi enviada à nuvem simulada.')), 10000))
    ]);
    assert.ok(cloudWrites >= 1, 'A alteração deve ser enviada mesmo sem localStorage');
    assert.equal(remoteRow.payload.matches[1].d1, 2, 'A nuvem simulada deve receber o rascunho atualizado');

    // Simula uma edição em outro aparelho entre a leitura remota e o envio local.
    simulateExternalChange = true;
    await adminPage.locator('#f-s1').fill('3');
    await adminPage.locator('[data-act="save-draft"]').click();
    await adminPage.locator('#sync-conflict').waitFor({ state: 'visible', timeout: 8000 });

    assert.equal(await adminPage.locator('#sync-conflict').isVisible(), true,
      'O painel deve mostrar claramente que existe um conflito');
    assert.match(await adminPage.locator('#sync-conflict').innerText(), /Baixar dados da nuvem/);
    assert.match(await adminPage.locator('#sync-conflict').innerText(), /Enviar dados deste aparelho/);
    assert.equal(cloudWrites, 1, 'O envio automático deve parar quando detectar conflito');
    assert.equal(remoteRow.payload.matches[1].d1, 2,
      'O conteúdo remoto não pode ser substituído automaticamente durante o conflito');
    assert.equal(
      await adminPage.evaluate(() => window.__SL_APP__.getState().matches[1].d1),
      3,
      'A cópia local deve permanecer disponível até o administrador decidir'
    );
    assert.deepEqual(adminPageErrors, [], 'A interface administrativa gerou erros JavaScript');

    console.log('Smoke test de recuperação aprovado: armazenamento local bloqueado, envio à nuvem simulada e conflito entre aparelhos sinalizado sem sobrescrita automática.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
