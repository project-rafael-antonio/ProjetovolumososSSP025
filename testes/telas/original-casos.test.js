// O QR original no coletor, nos casos que só aparecem no uso:
//  - "Desfazer sombra" numa faixa do rodapé: em tela nenhuma ele cobre um botão do cartão, e some sem deixar o dedo cair no que está embaixo;
//  - a pergunta da sombra: a placa da mesma rua avisa, a da área de TVs não a derruba, e no modo Foto dá para fotografar a placa de outra rua;
//  - a sombra só parece pronta depois de gravada, também no som e nas etapas; e a etiqueta seguinte, igual, entra logo depois do Criar;
//  - Chegada: gatilho apertado duas vezes, e "Outra vaga" quando a planilha não deixa desfazer a primeira;
//  - a etiqueta rasgada: só a rota digitada, no Stage, na Saída e na Chegada;
//  - câmera com etiquetas iguais em sequência; rota comprida e "De onde saiu" em tela pequena; o "Faltam N" de rota que não é letra e número;
//  - a pergunta que chega depois (dois coletores com a primeira gaiola da rota), a resposta que se perde e o script trocado com o coletor aberto.
// Falha com qualquer erro ou aviso no console.
'use strict';
const {qrDe, EXPED, texto, esperar, conectado, criarVigia, montar, bipe, tocar, tela, naTela, filaVazia, semConsulta} = require('./comum');

const ET = a => JSON.stringify({container_id: 10203040, facility_id: 'SSP25', assignment: a + '_AM1'}), RUA1B = qrDe('rua', 'B', 1), RUA3B = qrDe('rua', 'B', 3), RUA5B = qrDe('rua', 'B', 5);
const TV = JSON.stringify({id: 778779, name: 'SR1-3-1-30'});
let ok = 0, falhas = 0;
const chk = (nome, cond, got) => { if (cond) ok++; else { falhas++; console.log('FALHA', nome, got === undefined ? '' : (typeof got === 'string' ? got : JSON.stringify(got)).slice(0, 700)); } };
const {sujeira, aceitar, vigiar} = criarVigia();
const barra = co => co.evaluate(() => (document.querySelector('#desf').hidden ? '' : document.querySelector('#desfB').textContent));
/** Os botões do cartão que estão debaixo da faixa, no todo ou em parte. */
const cobertos = co => co.evaluate(() => { const f = document.querySelector('#desf').getBoundingClientRect(); return [...document.querySelectorAll('#body button')].filter(b => { const r = b.getBoundingClientRect(); return r.bottom > f.top + 1 && r.top < f.bottom; }).map(b => b.textContent.trim()); });
/** O dedo no meio do botão, onde ele estiver na tela, sem rolar a página antes. */
const dedo = async (co, sel) => { await co.waitForTimeout(500); const [x, y] = await co.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); await co.touchscreen.tap(x, y); await co.waitForTimeout(80); };
const ouvir = co => co.evaluate(() => { window.soou = []; const b = beep; beep = k => { window.soou.push(k); b(k); }; });
const sons = co => co.evaluate(() => window.soou.splice(0).join());

async function parteRodape({abrir, COLETOR, da, outro}) {
  for (const rota of ['L4']) outro('stage', {gaiola: ET(rota), zona: RUA3B});
  for (const [w, h] of [[360, 640], [360, 560], [320, 480], [412, 690]]) {
    const co = await abrir(`coletor ${w}x${h}`, 'coletor', COLETOR, {viewport: {width: w, height: h}}), rota = `R${h}`; await conectado(co);
    await bipe(co, ET(rota)); await bipe(co, RUA1B); await naTela(co, 'ask', '', 1500); if ((await tela(co)).view === 'ask') await tocar(co, '[data-act=sim]');      // a letra R já tem rua: a pergunta de sempre
    await naTela(co, 'ok', rota); await co.waitForTimeout(750); await bipe(co, ET(rota)); await esperar(co, () => M.view === 'ask'); await tocar(co, '[data-act=sim]'); await naTela(co, 'ok', rota);
    chk(`${w}x${h}: o resultado da sombra fica inteiro acima da faixa`, await barra(co) === `Desfazer sombra da ${rota}` && !(await cobertos(co)).length, await cobertos(co));
    await dedo(co, '#body [data-act=prox]');
    chk(`${w}x${h}: tocar em "Próxima gaiola" não desfaz a sombra`, (await tela(co)).view === 'scan' && await filaVazia(co) && da(rota).length === 2, [await tela(co), da(rota).length]);
    chk(`${w}x${h}: de volta ao visor, a página volta para o começo, e nada fica debaixo da faixa`, await co.evaluate(() => pageYOffset) <= 30 && !(await cobertos(co)).length, [await co.evaluate(() => pageYOffset), await cobertos(co)]);
    await bipe(co, ET(rota)); await esperar(co, () => M.view === 'ask'); const naPergunta = await cobertos(co); await tocar(co, '[data-act=nao]'); await co.waitForTimeout(400);
    await bipe(co, ET('L4')); await esperar(co, () => M.view === 'ask'); await bipe(co, RUA1B); await esperar(co, () => M.view === 'ask' && !!document.querySelector('.ask .at'), null, 5000);
    const alerta = await co.evaluate(() => { const t = document.querySelector('.ask .at'); return !!t && t.getBoundingClientRect().top >= 0; });
    chk(`${w}x${h}: nem a pergunta da sombra, nem o aviso de outra rua, e o título do aviso continua à vista`, !naPergunta.length && alerta && (h < 500 || !(await cobertos(co)).length), [naPergunta, alerta, await cobertos(co)]);
    await co.context().close();
  }
}

async function partePergunta({s, abrir, COLETOR, da, outro, planilha}) {
  const co = await abrir('coletor', 'coletor', COLETOR); await conectado(co); await ouvir(co);
  outro('stage', {gaiola: ET('I2'), zona: RUA1B, confirmar: true}); await co.evaluate(() => atualizar());
  // ---------- a pergunta e as placas ----------
  await bipe(co, ET('I2')); await esperar(co, () => M.view === 'ask'); await sons(co); await bipe(co, RUA1B); await co.waitForTimeout(150);
  chk('a placa da mesma rua não cria sozinha: som de erro, aviso, e a pergunta continua', await sons(co) === 'bad' && (await tela(co)).toast === 'Toque em Criar ou em Cancelar primeiro.' && (await tela(co)).p === 'Criar sombra da I2' && da('I2').length === 1, [await tela(co), da('I2').length]);
  await co.waitForTimeout(800); await bipe(co, TV); await co.waitForTimeout(150);
  chk('a placa da área de TVs também não: a pergunta continua valendo', (await tela(co)).view === 'ask' && (await tela(co)).p === 'Criar sombra da I2', await tela(co));
  await tocar(co, '[data-act=sim]'); await naTela(co, 'ok', 'I2'); chk('e Criar ainda cria', await filaVazia(co) && da('I2').length === 2, da('I2').length);
  // ---------- pronto só depois de gravar ----------
  const etapa = () => co.evaluate(() => [...document.querySelectorAll('#steps li')].pop().className);
  await bipe(co, ET('I2')); await esperar(co, () => M.view === 'ask'); await co.waitForTimeout(500); await sons(co); s.estado.atraso = 1500; await co.click('[data-act=sim]'); await co.waitForTimeout(150);
  chk('salvando: o som é só o do toque, e a etapa Rua ainda não está pronta', await sons(co) === 'tap' && await etapa() === 'on', [await etapa(), await tela(co)]);
  await bipe(co, ET('I2')); chk('a etiqueta seguinte entra logo depois do Criar, sem esperar a planilha', await esperar(co, () => M.view === 'ask' && M.res.motivo === 'criar-sombra', null, 1200), await tela(co));
  await tocar(co, '[data-act=nao]'); await filaVazia(co); await co.waitForTimeout(1100); await bipe(co, ET('I2')); await esperar(co, () => M.view === 'ask'); await co.waitForTimeout(500); await sons(co); await co.click('[data-act=sim]');
  chk('gravou: agora o som de pronto e a etapa completa', await esperar(co, () => /ª sombra/.test((document.querySelector('#body .det') || {}).textContent), null, 4000) && await sons(co) === 'tap,ok' && await etapa() === 'ok', [await etapa(), await tela(co)]);
  await co.waitForTimeout(1000); chk('e fica tempo de ver', (await tela(co)).view === 'ok', await tela(co)); s.estado.atraso = 300; await filaVazia(co);
  // ---------- o botão que some ----------
  await bipe(co, ET('U7')); await co.waitForTimeout(4650);
  chk('5 segundos depois da próxima bipagem ele está saindo, e o toque ainda é dele', await co.evaluate(() => { const b = document.querySelector('#desfB'), r = b.getBoundingClientRect(); return document.querySelector('#desf').className === 'desf sai' && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b; }), await barra(co));
  await co.waitForTimeout(700); chk('depois some', !await barra(co), await barra(co)); await co.click('[data-act=trocar]');
  // ---------- modo Foto ----------
  await co.evaluate(() => { MODO = 'foto'; render(); aoBipar(JSON.stringify({container_id: 10203040, facility_id: 'SSP25', assignment: 'I2_AM1'}), 'foto'); });
  chk('no modo Foto, a pergunta deixa fotografar a placa de outra rua', await co.evaluate(() => { let abriu = 0; document.querySelector('#foto').click = () => { abriu++; }; M.telaT = 0; const b = document.querySelector('.somb [data-act=foto]'); if (b) b.click(); return abriu === 1 && M.view === 'ask'; }), await texto(co, '#body'));
  await co.evaluate(() => { MODO = 'leitor'; reset(); });
  // ---------- chegada: gatilho apertado duas vezes ----------
  for (let k = 0; k < 4; k++) outro('stage', {gaiola: ET('K3'), zona: RUA5B, confirmar: true, sombra: k > 0});
  const ids = () => da('K3').map(c => c.id), situacao = () => da('K3').map(c => c.st + (c.vg || '')).join();
  outro('saida', {gaiola: ET('K3'), id: ids()[0], expedicao: EXPED}); outro('chegada', {gaiola: ET('K3'), vaga: 7}); outro('saida', {gaiola: ET('K3'), id: ids()[1], expedicao: EXPED});
  await co.click('[data-mode=chegada]'); await co.evaluate(() => atualizar());
  await bipe(co, ET('K3')); await naTela(co, 'ok', 'K3'); await co.waitForTimeout(1350); await bipe(co, ET('K3')); await co.waitForTimeout(150);
  chk('gatilho duas vezes na última que estava a caminho: a que ainda está na rua não chega junto', (await tela(co)).toast === 'K3 já está na vaga 7. É outra gaiola? Bipe de novo.' && await filaVazia(co) && situacao() === 'ok7,ok7,arm,arm', [await tela(co), situacao()]);
  await co.waitForTimeout(1900); await bipe(co, ET('K3')); await naTela(co, 'ask');
  chk('bipou de novo com calma, e nenhuma está a caminho: pergunta antes de dar baixa na que está na rua', (await tela(co)).p === 'Sem o bip de saída' && (await texto(co, '#body .ask')).includes('Nenhuma K3 está a caminho. Ainda tem na Sombra da rua 5 · Lado B. Ela chegou?'), await texto(co, '#body'));
  await tocar(co, '[data-act=nao]'); chk('Não: nada muda', (await tela(co)).view === 'scan' && await filaVazia(co) && situacao() === 'ok7,ok7,arm,arm', situacao());
  await co.waitForTimeout(800); await bipe(co, ET('K3')); await naTela(co, 'ask'); await tocar(co, '[data-act=sim]');
  chk('Sim: a gaiola que veio sem o bip de saída entra na vaga da rota', await esperar(co, () => /sem bip de saída/.test((document.querySelector('#body .det') || {}).textContent), null, 3000) && await filaVazia(co) && situacao() === 'ok7,ok7,ok7,arm', [await tela(co), situacao()]);
  // ---------- "Outra vaga" que não consegue sair da primeira ----------
  planilha('corrigir', {origem: 'painel', dev: 'PC', nome: 'Painel', ids: [ids()[2]], para: 8});
  await co.click('#body [data-act=outra]').catch(() => co.evaluate(() => trocarVaga(HIST[0]))); await naTela(co, 'vaga'); await tocar(co, '#body [data-vaga="9"]'); if (await naTela(co, 'vagaconf', '', 900)) await tocar(co, '#body .big.y');
  chk('o painel já tinha corrigido a vaga: a chegada nova não cai em outra gaiola', await filaVazia(co) && await esperar(co, () => !document.querySelector('#tarde').hidden) && situacao() === 'ok7,ok7,ok8,arm', [await tela(co), situacao()]);
  await tocar(co, '#tarde [data-act=ok]');
  chk('as últimas bipagens contam o que houve', (await co.$$eval('#hist .hi', es => es.slice(0, 2).map(e => e.children[2].textContent.trim()))).join(' | ') === 'não mudou de vaga | não deu para desfazer', await co.$$eval('#hist .hi', es => es.map(e => e.textContent)));
  await co.context().close();
}

async function parteRede({s, abrir, COLETOR, da, outro}) {
  const co = await abrir('coletor da rede', 'coletor', COLETOR); await conectado(co);
  // ---------- a pergunta que chega depois ----------
  await semConsulta(co); outro('stage', {gaiola: ET('M5'), zona: RUA3B, confirmar: true});
  s.estado.atraso = 1200; await bipe(co, ET('M5')); await bipe(co, RUA3B); await naTela(co, 'ok', 'M5');
  await esperar(co, () => !document.querySelector('#tarde').hidden, null, 6000); await co.waitForTimeout(600); await co.click('#tarde [data-act=sim]'); await co.waitForTimeout(200);
  chk('dois coletores com a primeira: tocou em Criar, e a linha já é da sombra, ainda salvando', (await texto(co, '#hist .hi')).startsWith('M5salvando… → Sombra da rua 3 · Lado B') && await barra(co) === 'Desfazer sombra da M5', await texto(co, '#hist .hi'));
  chk('e a planilha guarda na sombra', await filaVazia(co) && da('M5').map(c => c.area).join() === 'r,s', da('M5').map(c => c.area)); s.estado.atraso = 300;
  // ---------- o script trocado com o coletor aberto ----------
  let antigo = true;
  await co.route(/\/macros\//, async r => { const res = await r.fetch().catch(() => null); if (!res) return r.abort().catch(() => {}); let b = await res.text(); if (antigo) b = b.replace(/"versao":"[\d.]+"/, '"versao":"3.12"'); await r.fulfill({response: res, body: b}).catch(() => {}); });
  await co.evaluate(() => { EST.versao = '3.12'; }); await co.waitForTimeout(700); await co.evaluate(() => reset()); await bipe(co, ET('T8'));
  chk('com o script antigo na planilha, o coletor diz o que falta', await naTela(co, 'bloq', 'O script da planilha é antigo', 6000), await tela(co));
  antigo = false; await co.click('[data-act=prox]'); await bipe(co, ET('T8'));
  chk('o script novo foi colado agora: o coletor percebe no primeiro bip, sem recarregar', await esperar(co, () => M.view === 'scan' && M.step === 2 && M.g.rot === 'T8', null, 6000), await tela(co));
  await co.click('[data-act=trocar]');
  // ---------- sem rede e sem a lista do dia: a sombra não nasce sozinha ----------
  await co.unroute(/\/macros\//); await co.evaluate(() => { document.querySelector('[data-mode=stage]').click(); }); await filaVazia(co); await semConsulta(co); aceitar.set(co, /net::ERR_INTERNET_DISCONNECTED/); await co.context().setOffline(true); await co.evaluate(() => { EST = null; setNet(false); });
  for (let k = 0; k < 2; k++) { await bipe(co, ET('B6')); await bipe(co, RUA1B); await naTela(co, 'ok', 'B6'); await co.waitForTimeout(800); }
  await co.context().setOffline(false);
  chk('a rede voltou: a primeira entra, e a segunda pergunta antes de virar sombra', await esperar(co, () => /Criar sombra da B6/.test(document.querySelector('#tarde').textContent) && !document.querySelector('#tarde').hidden, null, 20000) && da('B6').length === 1, [await tela(co), da('B6').length]);
  await co.waitForTimeout(600); await co.click('#tarde [data-act=sim]'); chk('Criar: agora são duas', await filaVazia(co) && da('B6').map(c => c.area).join() === 'r,s', da('B6').map(c => c.area)); aceitar.delete(co);
  chk('a gaiola de QR próprio na mão não troca de número por causa de outra', await co.evaluate(() => { const g = M.g; M.g = {codigo: 'G-2Z76X'}; trocarChave({acao: 'saida', g: 'G-2Z76X', hid: 'nenhuma'}, {id: 9999, g: ''}); const c = M.g.codigo; M.g = g; return c === 'G-2Z76X'; }), null);
  // ---------- a resposta que se perde ----------
  await co.waitForTimeout(800); await co.evaluate(() => { document.querySelector('[data-mode=stage]').click(); }); s.estado.modo = 'perder1';
  await bipe(co, ET('W9')); await bipe(co, RUA5B); if (await naTela(co, 'ask', '', 900)) await tocar(co, '[data-act=sim]'); await naTela(co, 'ok', 'W9'); await co.waitForTimeout(900);
  chk('gravou e a resposta se perdeu: a gaiola não aparece duas vezes', da('W9').length === 1 && await co.evaluate(() => { const antes = EST; return new Promise(ok => { const t = setInterval(() => { if (EST !== antes) { clearInterval(t); ok(); } }, 50); atualizar(); }).then(() => FILA.length === 1 && EST.cages.some(c => c.r[0] === 'W9') && gaiolasAgora().filter(c => c.r[0] === 'W9').length === 1); }), await co.evaluate(() => [FILA.length, gaiolasAgora().filter(c => c.r[0] === 'W9')]));
  aceitar.set(co, /./); await co.context().close();
}

async function parteCamera({abrir, COLETOR, da, outro}) {
  const co = await abrir('coletor pequeno', 'coletor', COLETOR, {viewport: {width: 320, height: 480}}); await conectado(co);
  /** O que a câmera vê: a etiqueta na frente por um tempo, uma leitura a cada 120 ms. */
  const ver = (raw, ms) => co.evaluate(async ([raw, ms]) => { const t = Date.now(); do { aoBipar(raw, 'camera'); await new Promise(ok => setTimeout(ok, 120)); } while (Date.now() - t < ms); }, [raw, ms]);
  // ---------- stage: a próxima etiqueta igual conta logo que a anterior sai da frente ----------
  outro('stage', {gaiola: ET('I2'), zona: RUA1B, confirmar: true}); await co.evaluate(() => atualizar());
  await ver(ET('I2'), 500); await esperar(co, () => M.view === 'ask'); await tocar(co, '[data-act=sim]'); await ver(ET('I2'), 1300);
  chk('câmera no Stage: a mesma etiqueta parada na frente não pergunta de novo', (await tela(co)).view === 'ok' && await barra(co) === 'Desfazer sombra da I2', await tela(co));
  await co.waitForTimeout(650); await ver(ET('I2'), 100);
  chk('saiu da frente e veio a gaiola seguinte: pergunta na hora', (await tela(co)).p === 'Criar sombra da I2', await tela(co)); await tocar(co, '[data-act=nao]');
  // ---------- chegada: a mesma etiqueta na frente não conta de novo, e a tela diz o que fazer ----------
  for (let k = 0; k < 3; k++) { outro('stage', {gaiola: ET('K3'), zona: RUA5B, confirmar: true, sombra: k > 0}); outro('saida', {gaiola: ET('K3'), expedicao: EXPED}); } outro('chegada', {gaiola: ET('K3'), vaga: 7});
  await co.click('[data-mode=chegada]'); await co.evaluate(() => atualizar()); await ver(ET('K3'), 3000);
  chk('câmera na Chegada: conta uma vez, e avisa', da('K3').filter(c => c.st === 'ok').length === 2 && (await tela(co)).toast.startsWith('Mesma etiqueta.'), [da('K3').map(c => c.st), await tela(co)]);
  await co.waitForTimeout(1700); await ver(ET('K3'), 100); chk('afastou e apontou de novo: conta a outra', await filaVazia(co) && da('K3').every(c => c.st === 'ok'), da('K3').map(c => c.st));
  // ---------- nomes compridos e muitos lugares ----------
  for (const [zona, n] of [[RUA1B, 1], [RUA3B, 1], [qrDe('rua', 'A', 2), 12]]) for (let k = 0; k < n; k++) outro('stage', {gaiola: ET('TRANSFERENCIA'), zona, confirmar: true, sombra: k > 0});
  await co.click('[data-mode=saida]'); await co.evaluate(() => atualizar()); await bipe(co, ET('TRANSFERENCIA')); await naTela(co, 'lugar');
  chk('De onde saiu: o lugar e a conta aparecem inteiros, até na tela pequena', await co.evaluate(() => { const l = [...document.querySelectorAll('.op.lug button')]; return l.length >= 4 && l.every(b => [...b.children].every(e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= b.getBoundingClientRect().right)); }), await co.$$eval('.op.lug button', es => es.map(e => e.textContent)));
  await tocar(co, '.op.lug button');
  chk('o nome comprido cabe na plaquinha, e nada passa por baixo do Trocar', await co.evaluate(() => { const t = document.querySelector('.gchip .tag'), d = document.querySelector('.gchip div'), b = document.querySelector('.gchip button').getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(t); const r = g.getBoundingClientRect(), q = t.getBoundingClientRect(); g.selectNodeContents(d); return r.left >= q.left - 1 && r.right <= q.right + 1 && g.getBoundingClientRect().right <= b.left + 1; }), await texto(co, '.gchip'));
  await co.click('[data-act=trocar]');
  // ---------- o "Faltam N" de rota que não é letra e número ----------
  outro('stage', {gaiola: ET('7B'), zona: RUA3B, confirmar: true}); outro('stage', {gaiola: ET('7B'), zona: RUA3B, sombra: true}); await co.evaluate(() => atualizar());
  await bipe(co, ET('7B')); await naTela(co, 'lugar'); await tocar(co, '.op.lug button'); await bipe(co, EXPED); await naTela(co, 'ok', '7B expedida!');
  chk('expediu a 7B: o pé do cartão fala dela e da rua dela', await esperar(co, () => document.querySelector('#faltam').textContent === 'Falta 1 gaiola da 7B na Rua 3 · Lado B', null, 2000), await texto(co, '#faltam'));
  await filaVazia(co); await co.context().close();
}

/** A etiqueta rasgou: digitar só a rota vale como o QR original dela, nos três modos. */
async function parteDigitar({abrir, COLETOR, da}) {
  const co = await abrir('coletor', 'coletor', COLETOR); await conectado(co);
  const digita = async v => { await tocar(co, '[data-act=digitar]'); await co.fill('#digV', v); await co.press('#digV', 'Enter'); };
  await digita('i2'); chk('no Stage, só a rota: pede a rua', await esperar(co, () => M.step === 2 && M.g && M.g.rot === 'I2', null, 1500), await tela(co));
  await bipe(co, RUA1B); await naTela(co, 'ok', 'I2'); await filaVazia(co); chk('e guarda na rua, sem código próprio', da('I2').length === 1 && da('I2')[0].rua === 1 && !da('I2')[0].g, da('I2'));
  await co.waitForTimeout(800); await digita('I2_AM1'); chk('como está escrito na etiqueta: é a mesma rota, e pergunta da sombra', await esperar(co, () => M.view === 'ask', null, 3000) && (await tela(co)).p === 'Criar sombra da I2', await tela(co)); await tocar(co, '[data-act=nao]');
  await co.click('[data-mode=saida]'); await co.waitForTimeout(800); await digita('I2'); await naTela(co, 'scan'); await bipe(co, EXPED); await naTela(co, 'ok', 'I2 expedida!'); await filaVazia(co); chk('na Saída, expede', da('I2')[0].st === 'cam', da('I2'));
  await co.click('[data-mode=chegada]'); await co.waitForTimeout(800); await digita('I2'); chk('na Chegada, pede a vaga', await esperar(co, () => M.view === 'corredor' && M.g.rot === 'I2', null, 5000), await tela(co)); await co.click('[data-mode=stage]');
  await digita('qualquer coisa'); await co.waitForTimeout(400); chk('texto que não é rota: a tela vermelha de sempre', (await tela(co)).view === 'bloq', await tela(co)); await co.waitForTimeout(400);
  await filaVazia(co); await co.context().close();
}

const PARTES = {digitar: parteDigitar, rodape: parteRodape, pergunta: partePergunta, rede: parteRede, camera: parteCamera};
(async () => {
  const quais = process.argv.slice(2).filter(k => PARTES[k]), m = await montar(vigiar, {atraso: 300});
  m.da = rota => m.planilha('estado', {origem: 'painel'}).cages.filter(c => c.r.indexOf(rota) >= 0);
  for (const k of quais.length ? quais : Object.keys(PARTES)) {
    try { m.planilha('novoDia', {origem: 'painel', dev: 'PC', nome: 'Painel'}); await PARTES[k](m); } catch (e) { falhas++; console.log(`FALHA a parte ${k} parou:`, e.message.slice(0, 700)); }
  }
  chk('console limpo', !sujeira.length, sujeira);
  await m.fechar();
  console.log(falhas ? `casos do original: FALHAS: ${falhas}` : 'casos do original: tudo certo', '· verificações ok:', ok);
  process.exit(falhas ? 1 : 0);
})();
