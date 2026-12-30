// A tela de carregamento: uma só, do primeiro instante até o galpão desenhar liso. Ela cobre tudo (as placas LADO A, LADO B e XPT nunca aparecem por
// cima), a barra não para nem com a página ocupada montando o galpão, e ela sempre sai: com a chave ou sem, na planta, na carga comprida e quando o 4D
// não abre. Em todas, menos na comprida demais, a barra chega a 100% e fica cheia, à vista, antes de a tela sumir. A ordem é sempre esta: a carga, a barra cheia, a
// tela que se desfaz, o voo da abertura e, só com ele no fim, as barras do painel. Na passagem, nada pesado: nem conta comprida da página, nem peça que estreia na placa.
// O caminho da barra, sem navegador, está em barra.test.js.
//   node telas/carga.test.js [barra passagem outros]
'use strict';
const {montar, criarVigia, esperar, qrDe} = require('./comum');
const SO = process.argv.slice(2), faz = p => !SO.length || SO.includes(p);
let ok = 0, falhas = 0;
const chk = (nome, cond, got) => { if (cond) ok++; else { falhas++; console.log('FALHA', nome, (JSON.stringify(got) || '').slice(0, 600)); } };
const EM_3D = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], DO_SOFTWARE = /GPU stall|GL Driver Message/, TELA = {viewport: {width: 640, height: 360}};
/** Roda dentro da página, a cada quadro: o que está mesmo à vista em cinco pontos (o meio e onde ficam as quatro placas), se o galpão já abriu e onde a barra está. */
const VIGIAR = () => {
  if (window !== top) return; const L = window.LOG = {cobriu: 0, furos: [], placas: 0, voltou: 0, barra: [], saiu: 0, abriu: 0, barras: 0, cheia: 0, larga: 0, vistos: 0, longe: 0, numero: [], mergulha: null}, PONTOS = [[0.5, 0.5], [0.45, 0.4], [0.6, 0.4], [0.45, 0.65], [0.6, 0.65]];
  const um = () => {
    requestAnimationFrame(um); const b = document.querySelector('#boot'); if (!b || !document.querySelector('#bootp')) return; const f = document.querySelector('iframe'), w = f && f.contentWindow, V = w && w.V3, abriu = !!(V && V.fluidez && V.fluidez.abriu), fora = b.hidden || b.classList.contains('off');
    if (!L.barras && document.body.classList.contains('ready') && getComputedStyle(document.querySelector('.bar')).visibility === 'visible') L.barras = performance.now();
    if (abriu && !L.abriu) L.abriu = performance.now(); if (fora) { if (!L.saiu) { L.saiu = performance.now(); L.mergulha = b.getAnimations({subtree: true}).some(a => a.transitionProperty === 'transform'); } return; } if (L.saiu) L.voltou++;
    for (const [x, y] of PONTOS) { const e = document.elementFromPoint(x * innerWidth, y * innerHeight); if (e && e.closest('#boot')) L.cobriu++; else L.furos.push([Math.round(performance.now()), e ? e.id || e.tagName : 'nada']); }
    if (w && w.document.querySelector('.rotulos.inicio')) L.placas++; const i = document.querySelector('#bootp'), x = new DOMMatrix(getComputedStyle(i).transform).m41; L.barra.push(x); L.larga = i.getBoundingClientRect().width; if (x > -0.5 && !L.cheia) L.cheia = performance.now(); if (x <= -0.5) L.cheia = 0;
    if (L.barra.length % 5 === 0) {                                    // a foto que se revela, o feixe e o número estão no mesmo ponto da barra?
      const peca = q => document.querySelector(`#boot [data-carga=${q}]`), anda = e => new DOMMatrix(getComputedStyle(e).transform), p = 1 + x / L.larga, linha = q => { const e = peca(q); return e.children[Math.round(-anda(e).m42 / e.offsetHeight * e.children.length)].textContent; }, n = +(linha('c') + linha('d') + linha('u'));
      L.vistos++; L.longe = Math.max(L.longe, Math.abs(1 + anda(peca('mostra')).m41 / L.larga - p), Math.abs(1 - anda(peca('volta')).m41 / L.larga - p), Math.abs(anda(peca('ponta')).m41 / L.larga - p)); if (Math.abs(n - p * 100) > 1.01 || n > p * 100 + 0.01) L.numero.push([n, p * 100]);
    }
  }; um();
};
/** Ela sai junto com a abertura do galpão. Com a máquina ocupada a carga passa dos 12 s, e aí ela sai antes, de propósito: esse caminho tem a verificação dele. */
const junto = L => L.saiu > 11900 || (L.abriu > 0 && Math.abs(L.abriu - L.saiu) < 900);
const limpa = L => L.cobriu > 20 && !L.furos.length && !L.placas && !L.voltou, crescente = l => l.length > 5 && l.every((v, i) => !i || v >= l[i - 1] - 0.5) && l[l.length - 1] > l[0] + 20;
/** A barra chegou a 100% e ficou cheia, com a tela ainda inteira na frente. A conta é de quadros vistos: numa máquina ocupada, o instante pode aparecer mais curto; e depois dos 12 s ela sai sem esperar a barra (ver junto). */
const encheu = L => L.saiu > 11900 || (L.cheia > 0 && L.saiu - L.cheia > 90 && L.saiu - L.cheia < 1200);

(async () => {
  const {sujeira, aceitar, vigiar} = criarVigia(), d = await montar(vigiar, {atraso: 60, args: EM_3D});
  const abrir = async (nome, url, {antes, extra} = {}) => { const pg = await d.abrir(nome, 'computador', 'about:blank', {...TELA, ...extra}); aceitar.set(pg, DO_SOFTWARE); await pg.addInitScript(VIGIAR); if (antes) await antes(pg); await pg.goto(url, {waitUntil: 'commit'}); return pg; };
  const saiu = (pg, ms = 40000) => esperar(pg, () => window.LOG && LOG.saiu && document.querySelector('#boot').hidden, null, ms), log = pg => pg.evaluate(() => LOG);

  // ---------- com a imagem de verdade, que é a carga pesada; e a página presa de propósito no meio dela ----------
  if (faz('barra')) {
    const pg = await abrir('imagem cheia', d.PAINEL), c = await pg.context().newCDPSession(pg), quadros = []; c.on('Page.screencastFrame', e => { quadros.push(e.metadata.timestamp * 1000); c.send('Page.screencastFrameAck', {sessionId: e.sessionId}).catch(() => {}); });
    await esperar(pg, () => document.querySelector('iframe') && document.querySelector('iframe').contentWindow.V3, null, 20000); await c.send('Page.startScreencast', {format: 'jpeg', quality: 30, maxWidth: 320, maxHeight: 180, everyNthFrame: 1}); await pg.waitForTimeout(300);
    const [de, ate] = await pg.evaluate(() => { const t = performance.now(), de = performance.timeOrigin + t; while (performance.now() - t < 1500); return [de, performance.timeOrigin + performance.now()]; });
    await pg.waitForTimeout(200); const durante = quadros.filter(t => t > de + 60 && t < ate).length; await c.send('Page.stopScreencast');
    chk('a página presa por 1,5 s: a barra continua andando na tela', durante >= 15, durante);
    chk('a carga acaba e a tela dela sai', await saiu(pg), null); await esperar(pg, () => LOG.abriu, null, 40000); const L = await log(pg);
    chk('ela cobriu tudo até sair, sem nenhuma placa por cima', limpa(L), L); chk('a barra só anda para a frente', crescente(L.barra), L.barra.filter((v, i) => i && v < L.barra[i - 1]));
    chk('e só sai quando o galpão já desenha liso', junto(L), [L.saiu, L.abriu]); chk('a barra chega a 100% e fica cheia antes de a tela sumir', encheu(L), [L.cheia, L.saiu, L.barra.slice(-3)]);
    chk('a foto que se revela, o feixe e o número andam no mesmo ponto da barra', L.vistos > 5 && L.longe < 0.002 && !L.numero.length, [L.vistos, L.longe, L.numero.slice(0, 5)]); chk('as duas figuras vieram', await pg.evaluate(() => document.querySelectorAll('#boot img.veio').length) === 2, null);
    const v = await pg.evaluate(() => JSON.parse(localStorage.getItem('vol-carga'))); chk('o que cada etapa levou fica guardado, para a próxima barra', v && v.primeira && ['arquivos', 'montagem', 'programas', 'pecas', 'ensaio'].every(e => v.primeira[e] >= 40), v);
    chk('por trás dela não sobra outra', await esperar(pg, () => document.querySelector('iframe').contentDocument.querySelector('#carga').hidden && document.querySelector('#boot').hidden, null, 3000), null); await pg.context().close();
  }

  // ---------- os outros caminhos, dois de cada vez ----------
  const caminhos = [
    async () => { const pg = await abrir('sem a chave', d.s.SITE + '?rapido&semao'); chk('sem a chave: ela sai', await saiu(pg), null); const L = await log(pg); chk('sem a chave: uma só, e nada por cima', limpa(L), L); chk('sem a chave: a barra fica cheia antes de a tela sumir', encheu(L), [L.cheia, L.saiu]); await pg.context().close(); },
    async () => { const pg = await abrir('com o voo', d.PAINEL + '&rapido&semao&abertura'); chk('com o voo: ela sai', await saiu(pg), null); await esperar(pg, () => LOG.abriu, null, 40000); const L = await log(pg); chk('com o voo: uma só, e nada por cima', limpa(L), L); chk('com o voo: ele começa junto', junto(L), [L.saiu, L.abriu]); chk('com o voo: a barra fica cheia antes de a tela sumir', encheu(L), [L.cheia, L.saiu]); chk('com o voo: a figura mergulha no Flow, de onde ele sai', L.saiu > 11900 || L.mergulha === true, L.mergulha);
      const foi = await esperar(pg, () => LOG.barras, null, 20000), entrou = (await log(pg)).barras - L.abriu; chk('com o voo: as barras do painel só entram com ele no fim', foi && entrou > 2500 && entrou < 6500, entrou); await pg.context().close(); },
    async () => { const pg = await abrir('planta', d.PAINEL + '&mapa=2d&rapido'); chk('na planta: ela sai', await saiu(pg), null); const L = await log(pg); chk('na planta: uma só, e nada por cima', !L.furos.length && !L.voltou && await pg.evaluate(() => document.querySelector('.stage').offsetWidth > 0), L); chk('na planta: a barra fica cheia antes de a tela sumir', encheu(L), [L.cheia, L.saiu]); await pg.context().close(); },
    async () => { const pg = await abrir('o 4D não abre', d.PAINEL + '&rapido&semao', {antes: async pg => { aceitar.set(pg, /ERR_FAILED/); await pg.route('**/galpao/index.html*', r => r.abort()); }});
      chk('o 4D não abre: ela sai, com a planta no lugar', await saiu(pg) && await pg.evaluate(() => !document.body.classList.contains('m4d') && document.querySelector('.stage').offsetWidth > 0), null); const L = await log(pg); chk('o 4D não abre: a barra fica cheia antes de a tela sumir', encheu(L), [L.cheia, L.saiu]);
      const a = await pg.evaluate(() => { const q = s => getComputedStyle(document.querySelector(s)); return [+q('#boot').zIndex, +q('#toast').zIndex, document.querySelector('#toast').classList.contains('on'), +q('#toast').opacity]; }); chk('o 4D não abre: o aviso fica atrás dela, e se lê quando ela sai', a[0] > a[1] && a[2] && a[3] > 0.9, a); await pg.context().close(); },
    async () => { const pg = await abrir('animações desligadas', d.PAINEL + '&rapido&semao', {extra: {reducedMotion: 'reduce'}}); chk('animações do aparelho desligadas: ela sai', await saiu(pg), null); const L = await log(pg); chk('animações do aparelho desligadas: a barra enche do mesmo jeito', limpa(L) && crescente(L.barra) && encheu(L), [L.cheia, L.saiu, L.barra.slice(0, 12)]); chk('animações do aparelho desligadas: no fim ela só se dissolve', L.mergulha === false, L.mergulha); await pg.context().close(); },
    async () => { const pg = await abrir('galpão sozinho', d.s.SITE + 'galpao/?rapido&semao', {antes: pg => pg.addInitScript(() => { window.furou = 0; const um = () => { requestAnimationFrame(um); const c = document.querySelector('#carga'); if (!c || c.hidden || c.classList.contains('fora')) return; for (const [x, y] of [[0.5, 0.5], [0.45, 0.4], [0.6, 0.4]]) { const e = document.elementFromPoint(x * innerWidth, y * innerHeight); if (e && !e.closest('#carga')) window.furou++; } if (document.querySelector('.rotulos.inicio')) window.furou++; }; um(); })});
      chk('o galpão aberto sozinho: a dele sai, e nada por cima', await esperar(pg, () => { const c = document.querySelector('#carga'); return !!c && c.hidden; }, null, 40000) && !(await pg.evaluate(() => furou)), await pg.evaluate(() => furou)); await pg.context().close(); },
    async () => {                                                        // um arquivo que demora mais do que a paciência (12 s)
      const pg = await abrir('carga comprida', d.PAINEL + '&rapido&semao', {antes: pg => pg.route(/galpao\/js\/modelos\.js/, async r => { await new Promise(ok => setTimeout(ok, 14500)); await r.continue().catch(() => {}); })});
      chk('carga comprida: aos 12 s o painel fica livre', await saiu(pg, 16000), null); const L = await log(pg), r = await pg.evaluate(() => ({barras: getComputedStyle(document.querySelector('header, .top, #top') || document.body).visibility, galpao: !document.querySelector('iframe').contentDocument.querySelector('#carga').hidden, vivo: MAPA4D.vivo()}));
      chk('e no lugar do mapa continua a do galpão', L.saiu > 11500 && r.galpao && !r.vivo && !L.furos.length, [L.saiu, r]);
      chk('depois o mapa entra, sem ela voltar', await esperar(pg, () => { const w = document.querySelector('iframe').contentWindow; return w.V3 && w.V3.fluidez && w.V3.fluidez.abriu && w.document.querySelector('#carga').hidden; }, null, 30000) && !(await log(pg)).voltou, null); await pg.context().close();
    },
  ];
  if (faz('outros')) await Promise.all([0, 1].map(async () => { for (let f = caminhos.pop(); f; f = caminhos.pop()) await f(); }));

  // ---------- a passagem para o voo: um momento de cada vez, e nada pesado no meio ----------
  // Sem placa de vídeo, o próprio desenho leva mais que um quadro, e não haveria voo. Por isso aqui a placa só faz de conta que desenha: o que sobra é a conta da página, e é ela que não
  // pode passar de 50 ms. O que ainda não tinha ido para a placa se vê pelo que o three.js guarda dela: programas, pinturas e peças.
  if (faz('passagem')) {
    for (let n = 1; n < 60; n++) d.noStage(n, 'V' + 'BCFG'[n % 4] + n, qrDe('rua', n % 2 ? 'B' : 'A', 1 + n % 7));
    const pg = await abrir('passagem', d.PAINEL + '&semao&abertura', {antes: pg => pg.addInitScript(() => {
      for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'blitFramebuffer']) WebGL2RenderingContext.prototype[n] = () => {};
      const M = window.MED = {longas: [], quadros: []}; new PerformanceObserver(l => { for (const e of l.getEntries()) M.longas.push([performance.timeOrigin + e.startTime, e.duration]); }).observe({entryTypes: ['longtask']}); if (window !== top) return;
      const conta = V => { const i = V.ren.info; return [i.programs.length, i.memory.textures, i.memory.geometries]; }; let V = null, parou = false;
      const um = () => { requestAnimationFrame(um); const f = document.querySelector('iframe'), b = document.querySelector('#boot'); V = f && f.contentWindow && f.contentWindow.V3; if (!V || !V.cenas || !V.cam || !b) return; if (b.classList.contains('cheia') && !parou) parou = true; if (b.classList.contains('off') && !M.antes) { M.antes = conta(V); f.contentWindow.Math.random = () => 0.01; }      // o sorteio da rua fechada (1 bip em 12 ganha a cena) sai sempre: nem a cena rara pode estrear alguma coisa
        if (parou && !M.depois && !V.cenas.tocando('abertura') && M.voou) M.depois = conta(V); if (V.cenas.tocando('abertura')) M.voou = true;
        const c = V.cam.position; M.quadros.push([performance.timeOrigin + performance.now(), b.classList.contains('off') ? 1 : 0, V.cenas.tocando('abertura') ? 1 : 0, c.x, c.y, c.z, parou ? 1 : 0]); if (M.quadros.length > 1500) M.quadros.shift(); }; um();
    })});
    chk('a passagem: o voo começa', await esperar(pg, () => MED.quadros.length && MED.quadros[MED.quadros.length - 1][2], null, 60000), null); d.noStage(70, 'VS9', qrDe('rua', 'A', 4)); await esperar(pg, () => LOG.barras, null, 30000); await pg.waitForTimeout(1800);
    const r = await pg.evaluate(() => { const w = document.querySelector('iframe').contentWindow, l = MED.quadros, cheia = l.findIndex(q => q[6]), sai = l.findIndex(q => q[1]), voa = l.findIndex(q => q[2]), fim = l.length - 1 - l.slice().reverse().findIndex(q => q[2]), anda = l.findIndex((q, i) => i > voa && Math.hypot(q[3] - l[i - 1][3], q[4] - l[i - 1][4], q[5] - l[i - 1][5]) > 0.002);
      const de = l[cheia][0], ate = l[fim][0], longas = [...MED.longas, ...w.MED.longas].filter(q => q[0] + q[1] > de && q[0] < ate).map(q => [Math.round(q[0] - l[sai][0]), Math.round(q[1])]).sort((a, b) => a[0] - b[0]);
      return {cheiaAntes: l[sai][0] - de, voo: l[voa][0] - l[sai][0], anda: l[anda][0] - l[sai][0], dura: ate - l[voa][0], longas, antes: MED.antes, depois: MED.depois}; });
    chk('a barra cheia, depois a tela que se desfaz, e a câmera só anda com ela quase sumida', r.cheiaAntes > 90 && r.voo < 80 && r.anda > 150 && r.anda < 700 && r.dura > 4400 && r.dura < 5600, r); chk('nenhuma conta da página passa de 50 ms, da barra cheia ao fim do voo, nem com um bip no meio', !r.longas.length, r); chk('nada estreia na placa depois que a tela da carga sai', r.antes && r.depois && r.antes.join() === r.depois.join(), [r.antes, r.depois]); await pg.context().close();
  }

  chk('nenhum erro nem aviso no console', sujeira.length === 0, sujeira);
  await d.fechar();
  console.log(falhas ? `carga: FALHAS: ${falhas}` : 'carga: tudo certo', '· verificações ok:', ok); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error('carga: parou:', e); process.exit(1); });
