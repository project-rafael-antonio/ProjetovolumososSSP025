// O coletor e o celular com o QR original da gaiola, a etiqueta igual em todas as gaiolas da rota, e a planilha lenta de propósito (900 ms por resposta):
//  - Stage sem digitar nada; "Criar sombra da I2" na hora, um toque, quantas vezes for preciso; Cancelar; a placa da sombra e a de outra rua respondem a pergunta;
//  - a sombra só aparece como pronta depois que a planilha grava;
//  - "Desfazer sombra da I2" no rodapé, até 5 segundos depois da próxima bipagem;
//  - dois coletores com a primeira gaiola da rota ao mesmo tempo; Saída (de onde saiu) e Chegada pela rota; sem rede; câmera. O script antigo está em original-casos.
// Falha com qualquer erro ou aviso no console.
'use strict';
const {criarVideo, cameraFalsa} = require('./camera');
const {qrDe, EXPED, texto, esperar, conectado, criarVigia, montar, bipe, tocar, tela, naTela, filaVazia, semConsulta} = require('./comum');

const LIMITE_TELA = 150;         // do Enter do leitor até a resposta desenhada, em ms (a planilha leva 900)
const ET = a => JSON.stringify({container_id: 10203040, facility_id: 'SSP25', assignment: a}), I2 = ET('I2_AM1'), U10 = ET('U10_AM1'), P4 = ET('P4_AM1');
const RUA1B = qrDe('rua', 'B', 1), RUA3B = qrDe('rua', 'B', 3), RUA5B = qrDe('rua', 'B', 5), SOM1B = qrDe('sombra', 'B', 1);
let ok = 0, falhas = 0;
const chk = (nome, cond, got) => { if (cond) ok++; else { falhas++; console.log('FALHA', nome, got === undefined ? '' : (typeof got === 'string' ? got : JSON.stringify(got)).slice(0, 600)); } };
const {sujeira, aceitar, vigiar} = criarVigia();
const barra = co => co.evaluate(() => (document.querySelector('#desf').hidden ? '' : document.querySelector('#desfB').textContent));
const pergunta = co => co.evaluate(() => (M.view === 'ask' && document.querySelector('.ask.somb') ? document.querySelector('.somb p').textContent + ' | ' + document.querySelector('.somb small').textContent + ' | ' + [...document.querySelectorAll('.somb button')].map(b => b.textContent).join() : ''));

(async () => {
  const video = criarVideo([[I2, 1.4], ['', 0.6], [RUA5B, 1.4], ['', 2.2], [I2, 1.4], ['', 60]]);
  const {s, outro, planilha, abrir, fechar, COLETOR} = await montar(vigiar, {atraso: 900, args: cameraFalsa(video)});
  const cages = () => planilha('estado', {origem: 'painel'}).cages, da = rota => cages().filter(c => c.r.indexOf(rota) >= 0), onde = rota => da(rota).map(c => `${c.st} ${c.side}${c.rua}${c.area}${c.pos}`).join(' | ');
  let t;
  try {
    const co = await abrir('coletor', 'coletor', COLETOR);
    chk('coletor conectado', await conectado(co), await tela(co));
    // mede do Enter até o quadro em que a tela nova aparece
    await co.evaluate(() => { let t0 = 0; window.ritmo = []; addEventListener('keydown', e => { if (e.key === 'Enter') t0 = performance.now(); }, true);
      new MutationObserver(() => { if (!t0) return; const t = t0; t0 = 0; requestAnimationFrame(() => requestAnimationFrame(() => window.ritmo.push(Math.round(performance.now() - t)))); }).observe(document.querySelector('#body'), {childList: true}); });

    // ===================== 1. stage: a primeira direto, as outras com um toque =====================
    await bipe(co, I2); await co.waitForTimeout(120); t = await tela(co);
    chk('a rota aparece no bip, sem digitar: falta só a rua', t.view === 'scan' && t.passo === 2 && t.tag === 'I2' && await texto(co, '.gchip b') === 'Etiqueta I2_AM1' && await co.evaluate(() => document.querySelector('#rota').hidden), t);
    await bipe(co, RUA1B); await naTela(co, 'ok', 'I2'); t = await tela(co);
    chk('a primeira I2 entra direto na rua', t.dest === '→ Rua 1 · Lado B' && !await barra(co), t);
    await co.waitForTimeout(750); await bipe(co, I2); await co.waitForTimeout(120);
    chk('a mesma etiqueta de novo: "Criar sombra da I2", com a rua, Criar e Cancelar', await pergunta(co) === 'Criar sombra da I2 | Rua 1 · Lado B | Criar,Cancelar', [await pergunta(co), await tela(co)]);
    chk('e nada foi gravado ainda', da('I2').length <= 1, onde('I2'));
    await tocar(co, '[data-act=sim]'); t = await tela(co);
    chk('Criar: a sombra aparece na hora, mas como "salvando…"', t.view === 'ok' && t.dest === '→ Sombra da rua 1 · Lado B' && t.det === 'salvando…' && await co.evaluate(() => document.querySelector('#body .ic').className.includes('q') && document.querySelector('#hist .hi').textContent.includes('salvando…')), t);
    chk('o botão de desfazer está no rodapé, e só ele desfaz', await barra(co) === 'Desfazer sombra da I2' && await co.evaluate(() => !document.querySelector('#body [data-act=desfazer]')), await barra(co));
    chk('a planilha gravou: agora sim, pronta', await esperar(co, () => (document.querySelector('#body .det') || {}).textContent === '1ª sombra da I2' && !document.querySelector('#body .ic').className.includes('q')), await tela(co));
    chk('na planilha: uma na rua e uma na sombra', onde('I2') === 'arm B1r8 | arm B1s0', onde('I2'));
    for (let k = 3; k <= 6; k++) { await bipe(co, I2); await esperar(co, () => M.view === 'ask'); await tocar(co, '[data-act=sim]'); await naTela(co, 'ok', 'I2'); }
    chk('mais quatro em sequência, sem esperar a planilha: cada toque é uma gaiola', await filaVazia(co) && onde('I2') === 'arm B1r8 | arm B1s0 | arm B1s1 | arm B1s2 | arm B1s3 | arm B1s4', onde('I2'));
    const ritmo = await co.evaluate(() => window.ritmo.splice(0));
    chk(`a tela responde em até ${LIMITE_TELA} ms, com a planilha levando 900`, ritmo.length >= 7 && ritmo.every(x => x <= LIMITE_TELA), ritmo);

    // ===================== 2. cancelar, e responder com uma placa =====================
    await bipe(co, I2); await esperar(co, () => M.view === 'ask'); await bipe(co, U10); await co.waitForTimeout(100);
    chk('com a pergunta aberta, outra gaiola espera', (await tela(co)).toast === 'Toque em Criar ou em Cancelar primeiro.' && !!await pergunta(co), await tela(co));
    await tocar(co, '[data-act=nao]'); t = await tela(co);
    chk('Cancelar: volta para o visor, e nada é gravado', t.view === 'scan' && t.passo === 1 && await filaVazia(co) && da('I2').length === 6, [t, onde('I2')]);
    await co.waitForTimeout(400); await bipe(co, I2); await esperar(co, () => M.view === 'ask'); await bipe(co, SOM1B); await naTela(co, 'ok', 'I2');
    chk('bipar a placa da sombra também cria', await filaVazia(co) && da('I2').length === 7 && await barra(co) === 'Desfazer sombra da I2', onde('I2'));
    await bipe(co, I2); await esperar(co, () => M.view === 'ask'); await bipe(co, RUA3B);
    chk('bipar a placa de outra rua: o aviso de sempre', await naTela(co, 'ask', '', 6000) && await esperar(co, () => (document.querySelector('.ask .at') || {}).textContent === 'Essa rota já está em outra rua'), await tela(co));
    await tocar(co, '[data-act=nao]'); await co.click('[data-act=trocar]');

    // ===================== 3. desfazer a sombra =====================
    const antes = onde('I2');
    await co.waitForTimeout(400); await bipe(co, I2); await esperar(co, () => M.view === 'ask'); await tocar(co, '[data-act=sim]'); await naTela(co, 'ok', 'I2');
    chk('sem outra bipagem, o botão continua ali', await filaVazia(co) && await co.waitForTimeout(6000).then(() => barra(co)) === 'Desfazer sombra da I2', await barra(co));
    await bipe(co, U10); await co.waitForTimeout(4200);
    chk('a próxima bipagem não tira o botão na hora', await barra(co) === 'Desfazer sombra da I2' && (await tela(co)).tag === 'U10', [await barra(co), await tela(co)]);
    await co.click('#desfB'); await co.waitForTimeout(100); t = await tela(co);
    chk('desfaz a sombra sem mexer na gaiola que está na mão', !await barra(co) && t.toast === 'Desfeito: I2 → Sombra da rua 1 · Lado B' && t.tag === 'U10' && t.passo === 2, t);
    await bipe(co, RUA5B); await naTela(co, 'ok', 'U10');
    chk('só aquela sombra sai, e as outras ficam onde estavam', await filaVazia(co) && onde('I2') === antes && onde('U10') === 'arm B5r8', [antes, onde('I2'), onde('U10')]);
    await bipe(co, I2); await esperar(co, () => M.view === 'ask'); await tocar(co, '[data-act=sim]'); await co.click('#desfB');
    chk('desfazer antes de a planilha gravar', await filaVazia(co) && onde('I2') === antes, onde('I2'));
    await co.waitForTimeout(400); await bipe(co, I2); await esperar(co, () => M.view === 'ask'); await tocar(co, '[data-act=sim]'); await bipe(co, P4);
    const t0 = Date.now(), sumiu = await esperar(co, () => document.querySelector('#desf').hidden, null, 7000), durou = Date.now() - t0;
    chk('o botão some sozinho uns 5 segundos depois da próxima bipagem', sumiu && durou > 4000 && durou < 5800, durou);
    await bipe(co, RUA5B); await naTela(co, 'ok', 'P4'); await filaVazia(co);

    // ===================== 4. dois coletores com a primeira gaiola da rota ao mesmo tempo =====================
    await semConsulta(co); outro('stage', {gaiola: ET('R4_AM1'), zona: RUA3B});
    await bipe(co, ET('R4_AM1')); await bipe(co, RUA3B); await naTela(co, 'ok', 'R4');
    chk('o outro chegou antes: a pergunta da sombra aparece depois, por cima', await esperar(co, () => !document.querySelector('#tarde').hidden) && (await texto(co, '#tarde p')) === 'Criar sombra da R4', await texto(co, '#tarde'));
    await co.waitForTimeout(550); await co.click('#tarde [data-act=sim]');
    chk('Criar ali também vale, com o botão de desfazer', await barra(co) === 'Desfazer sombra da R4' && await filaVazia(co) && onde('R4') === 'arm B3r8 | arm B3s0', [await barra(co), onde('R4')]);

    // ===================== 5. saída e chegada =====================
    await co.evaluate(() => atualizar()); await co.click('[data-mode=saida]');
    chk('mudou de passo: o botão de desfazer sai', !await barra(co), await barra(co));
    await bipe(co, P4); await co.waitForTimeout(150); t = await tela(co);
    chk('saída com a rota num lugar só: direto para o QR da expedição', t.view === 'scan' && t.passo === 2 && t.tag === 'P4' && (await texto(co, '.gchip div')).endsWith('de Rua 5 · Lado B'), [t, await texto(co, '.gchip div')]);
    await bipe(co, EXPED); await naTela(co, 'ok', 'P4 expedida!');
    await bipe(co, I2);
    chk('rota na rua e na sombra: pergunta de onde saiu', await naTela(co, 'lugar') && (await co.$$eval('#body .op button', es => es.map(e => e.textContent))).join(' | ') === `Rua 1 · Lado B1 gaiola | Sombra da rua 1 · Lado B${da('I2').length - 1} gaiolas`, await co.$$eval('#body .op button', es => es.map(e => e.textContent)));
    await tocar(co, '[data-lugar]:nth-of-type(2)'); await bipe(co, EXPED); await naTela(co, 'ok', 'I2 expedida!');
    chk('sai uma da sombra; a da rua continua', await filaVazia(co) && da('I2')[0].st === 'arm' && da('I2').filter(c => c.st === 'cam').length === 1 && da('I2').find(c => c.st === 'cam').area === 's', onde('I2'));
    await bipe(co, ET('R4_AM1')); await naTela(co, 'lugar'); await tocar(co, '[data-lugar]'); await semConsulta(co);
    outro('saida', {gaiola: ET('R4_AM1'), id: da('R4')[0].id, expedicao: EXPED}); await bipe(co, EXPED); await naTela(co, 'ok', 'R4 expedida!');
    chk('outro coletor levou a mesma antes: sai a outra da rota, sem recusa', await filaVazia(co) && da('R4').every(c => c.st === 'cam') && await co.evaluate(() => document.querySelector('#tarde').hidden), onde('R4'));
    await co.evaluate(() => atualizar()); await bipe(co, ET('R4_AM1'));
    chk('um bip a mais: tela vermelha, e nada é gravado', await naTela(co, 'bloq', 'Todas as gaiolas da R4 já saíram.', 5000), await tela(co));
    await co.click('[data-mode=chegada]'); await bipe(co, ET('R4_AM1'));
    chk('chegada: a primeira da rota pergunta a vaga', await naTela(co, 'corredor'), await tela(co));
    await tocar(co, '[data-corredor="0"]'); await tocar(co, '#body [data-vaga="7"]'); await naTela(co, 'ok', 'R4');
    await co.waitForTimeout(1900); await bipe(co, ET('R4_AM1'));
    chk('a segunda, com a etiqueta igual, conta sozinha na mesma vaga', await esperar(co, () => (document.querySelector('#body .det') || {}).textContent.startsWith('2 de 2 chegaram')) && await filaVazia(co) && da('R4').every(c => c.st === 'ok' && c.vg === 7), [await tela(co), onde('R4')]);
    await co.click('#body [data-act=outra]'); await tocar(co, '#body [data-vaga="8"]'); if (await naTela(co, 'vagaconf', '', 800)) await tocar(co, '#body .big.y');
    chk('"Outra vaga" muda só a última', await filaVazia(co) && da('R4').map(c => c.vg).sort().join() === '7,8', da('R4').map(c => c.vg));

    // ===================== 6. sem rede =====================
    await co.click('[data-mode=stage]'); await filaVazia(co);
    aceitar.set(co, /net::ERR_INTERNET_DISCONNECTED/); await co.context().setOffline(true);
    await bipe(co, ET('VQ2_AM1')); await bipe(co, RUA5B); await naTela(co, 'ok', 'VQ2'); await co.waitForTimeout(900);
    await bipe(co, ET('VQ2_AM1')); await esperar(co, () => M.view === 'ask'); await tocar(co, '[data-act=sim]'); await esperar(co, () => /guardado no coletor/.test((document.querySelector('#body .det') || {}).textContent));
    chk('sem rede a sombra fica guardada, e a tela diz', /guardado no coletor/.test((await tela(co)).det) && (await tela(co)).net === '2 na fila' && await barra(co) === 'Desfazer sombra da VQ2' && !da('VQ2').length, await tela(co));
    await co.context().setOffline(false);
    chk('a rede voltou: as duas entram sozinhas, uma vez cada', await filaVazia(co, 20000) && onde('VQ2') === 'arm B5r7 | arm B5s0', onde('VQ2'));
    aceitar.delete(co);

    // o coletor que abriu sem rede não conhece nenhuma gaiola: duas rotas seguidas não podem virar a mesma
    const cego = await abrir('coletor sem lista', 'coletor', COLETOR);
    await conectado(cego); await semConsulta(cego); aceitar.set(cego, /net::ERR_INTERNET_DISCONNECTED/); await cego.context().setOffline(true);
    await cego.evaluate(() => { EST = null; setNet(false); }); await cego.click('[data-mode=chegada]');
    await bipe(cego, ET('I3_AM1')); await naTela(cego, 'corredor'); await tocar(cego, '[data-corredor="0"]'); await tocar(cego, '#body [data-vaga="5"]'); await naTela(cego, 'ok', 'I3'); await cego.waitForTimeout(750);
    await bipe(cego, ET('U2_AM1'));
    chk('chegada sem rede e sem a lista: a segunda rota é ela mesma, e a vaga da primeira não vale para ela', await naTela(cego, 'vaga') && await cego.evaluate(() => M.g.rot === 'U2' && FILA.length === 1), [await tela(cego), await cego.evaluate(() => [M.g && M.g.rs, FILA.map(x => [x.g, x.rot, x.body.vaga])])]);
    await cego.context().close(); aceitar.delete(cego);

    // ===================== 7. leitor sem Enter e etiqueta cortada =====================
    await co.waitForTimeout(800); await co.waitForFunction(() => document.activeElement.id === 'wedge');
    await co.keyboard.type(I2.slice(0, 40), {delay: 1}); await co.waitForTimeout(260); await co.keyboard.type(I2.slice(40), {delay: 1});
    chk('leitor que manda a etiqueta em dois pedaços e sem Enter', await esperar(co, () => M.view === 'ask' && M.g.rot === 'I2'), await tela(co));
    await tocar(co, '[data-act=nao]'); await bipe(co, I2.slice(0, 60)); t = await tela(co);
    chk('etiqueta cortada: tela vermelha, e nada é gravado', await naTela(co, 'bloq', 'A etiqueta veio incompleta'), t);

    // ===================== 8. celular: a câmera =====================
    planilha('novoDia', {origem: 'painel', dev: 'PC', nome: 'Painel'});
    const cel = await abrir('celular', 'celular', COLETOR, {permissions: ['camera']});
    chk('câmera: a gaiola e a rua entram sem toque', await esperar(cel, () => M.view === 'ok' && M.res.x.rot === 'I2', null, 15000), await tela(cel));
    chk('câmera: a segunda gaiola, com a etiqueta igual, pergunta da sombra', await esperar(cel, () => M.view === 'ask' && M.res.motivo === 'criar-sombra', null, 9000), await tela(cel));
    await tocar(cel, '[data-act=sim]'); await naTela(cel, 'ok', 'I2'); await cel.waitForTimeout(2500);
    chk('câmera: a etiqueta ainda na frente não cria outra', await filaVazia(cel) && onde('I2') === 'arm B5r8 | arm B5s0' && await cel.evaluate(() => M.view !== 'ask'), [onde('I2'), await tela(cel)]);
  } catch (e) { falhas++; console.log('FALHA o teste parou:', e.message.slice(0, 700)); }
  chk('console limpo', !sujeira.length, sujeira);
  await fechar();
  console.log(falhas ? `original na tela: FALHAS: ${falhas}` : 'original na tela: tudo certo', '· verificações ok:', ok);
  process.exit(falhas ? 1 : 0);
})();
