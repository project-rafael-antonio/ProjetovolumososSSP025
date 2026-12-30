// A barra de carregamento, sem navegador: o caminho que js/carga.js combina, com o relógio na mão do teste. O que se cobra, em aparelho ligeiro, lento, com rede
// ruim e com uma etapa que demora muito mais do que o previsto:
//  - ela nunca volta, nunca pula e nunca fica parada;
//  - ela só chega a 100% quando o trabalho acabou mesmo, e fica cheia por um instante antes de avisar que a tela pode sair;
//  - com a página presa, o caminho novo é igual ao de antes enquanto o navegador não o recebe: nada pula na tela;
//  - o que cada etapa levou fica guardado, e a próxima carga já acerta o passo;
//  - sem memória no navegador, sem animação de elemento e com número estranho guardado, ela funciona do mesmo jeito.
// Se ela aparece assim na tela, com o galpão de verdade: telas/carga.test.js.
//   node barra.test.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const CODIGO = fs.readFileSync(path.join(__dirname, '../js/carga.js'), 'utf8'), TETO = 0.985;
let ok = 0, falhas = 0;
const chk = (nome, cond, got) => { if (cond) ok++; else { falhas++; console.log('FALHA', nome, (JSON.stringify(got) || '').slice(0, 500)); } };

/** Um navegador de mentira: só a barra, e o relógio anda quando o teste manda. */
function navegador({guarda = {}, semMemoria = false, semAnimar = false} = {}) {
  let t = 0, fila = [], n = 0, preso = null; const avisos = []; const relogio = () => (preso === null ? Math.floor(t / 16.7 + 1e-6) * 16.7 : preso), feitas = [],      // relogio: o das animações só anda de quadro em quadro, e para enquanto a página está presa
     fala = {}, depois = (f, ms = 0) => { fila.push({t: t + Math.max(0, ms), n: ++n, f}); return n; }, para = id => { fila = fila.filter(x => x.n !== id); };
  const i = {dataset: {carga: 'barra'}, style: {}, setAttribute() {}, animate: semAnimar ? undefined : (quadros, o) => { const a = {quadros, dura: o.duration, startTime: 0, fora: false, cancel() { a.fora = true; }, get currentTime() { return relogio() - a.startTime; }}; feitas.push(a); return a; }};
  const tela = {classes: [], querySelector: s => (s === '[role=progressbar]' ? {setAttribute: (k, v) => { fala[k] = +v; }} : null), querySelectorAll: s => (s === 'img' ? [] : [i]), classList: {add: c => tela.classes.push(c)}}, memoria = {getItem: k => (k in guarda ? guarda[k] : null), setItem: (k, v) => { guarda[k] = v; }};
  const ctx = {performance: {now: () => t}, document: {timeline: {get currentTime() { return relogio(); }}, hidden: false, addEventListener: (nome, f) => { avisos.push(f); }, querySelector: s => (s === '#boot, #carga' ? tela : null)}, setTimeout: depois, clearTimeout: para, setInterval: (f, ms) => { const vez = () => { f(); id = depois(vez, ms); }; let id = depois(vez, ms); return id; }, clearInterval: para, requestAnimationFrame: f => depois(() => f(t), (Math.floor(t / 16.7 + 1e-6) + 1) * 16.7 - t)}; ctx.window = ctx;
  if (semMemoria) Object.defineProperty(ctx, 'localStorage', {get() { throw new Error('bloqueado'); }}); else ctx.localStorage = memoria;
  vm.createContext(ctx); const entra = quando => { t = quando; vm.runInContext(CODIGO + ';this.CARGA = CARGA;', ctx); return ctx.CARGA; };
  /** Anda o relógio até ate, com tudo o que estava marcado para esse meio tempo. */
  const ir = async ate => { for (;;) { fila.sort((a, b) => a.t - b.t || a.n - b.n); if (!fila.length || fila[0].t > ate) break; const x = fila.shift(); t = Math.max(t, x.t); x.f(); await new Promise(setImmediate); } t = ate; };
  /** Onde ela aparece na tela neste quadro, de 0 a 1. */
  const vista = () => { const a = feitas[feitas.length - 1], u = Math.max(0, Math.min(1, a.currentTime / a.dura)), x = q => 1 + parseFloat(q.transform.slice(11)) / 100; let k = 0; while (k < a.quadros.length - 2 && a.quadros[k + 1].offset < u) k++; const [p, q] = [a.quadros[k], a.quadros[k + 1]]; return x(p) + (x(q) - x(p)) * (u - p.offset) / (q.offset - p.offset); };
  /** A página presa por ms: a hora passa, e nenhum quadro nem relógio de animação anda. */
  const prender = ms => { preso = relogio(); t += ms; }, soltar = () => { preso = null; };
  const esconder = () => { ctx.document.hidden = true; for (const f of avisos) f(); ctx.document.hidden = false; };
  return {entra, ir, tela, fala, i, guarda, feitas, vista, prender, soltar, esconder, parado: () => !fila.length, agora: () => t};
}
const ETAPAS = ['pagina', 'arquivos', 'montagem', 'programas', 'pecas', 'ensaio'];
/** Uma carga inteira, com cada etapa levando o que ms manda. Os programas não dizem em que pé estão: é uma espera só. */
async function carregar(N, ms, entraEm = 90) {
  const C = N.entra(Math.min(entraEm, ms.pagina * 0.6)), anda = []; let base = 0, t = N.agora();
  for (const e of ETAPAS) { const de = Math.max(base, t), ate = base + ms[e]; if (e !== 'pagina') C.andou(e, 0); for (let x = de, k = 0; x < ate; x += 16.7, k++) { await N.ir(x); if (k % 6 === 5 && e !== 'programas') C.andou(e, (x - base) / ms[e]); anda.push([x, C.onde(), e]); } base = t = ate; }
  await N.ir(base); const antes = C.onde(); let cheia = 0, avisou = 0; const foi = C.encher().then(r => { avisou = N.agora(); return r; }); for (let k = 0; k < 90 && !avisou; k++) { await N.ir(N.agora() + 16.7); const p = C.onde(); anda.push([N.agora(), p, 'cheia']); if (!cheia && p >= 1) cheia = N.agora(); }
  return {C, anda, fim: base, antes, cheia, avisou, r: await foi};
}
const CASOS = {
  'como no primeiro acesso previsto': {pagina: 600, arquivos: 1500, montagem: 1200, programas: 900, pecas: 900, ensaio: 900}, 'aparelho lento': {pagina: 900, arquivos: 2400, montagem: 3200, programas: 2200, pecas: 2400, ensaio: 1700},
  'aparelho ligeiro': {pagina: 200, arquivos: 300, montagem: 450, programas: 200, pecas: 250, ensaio: 400}, 'rede ruim': {pagina: 1200, arquivos: 7000, montagem: 1100, programas: 600, pecas: 700, ensaio: 900}, 'programas que demoram': {pagina: 400, arquivos: 500, montagem: 900, programas: 5200, pecas: 700, ensaio: 700},
};

(async () => {
  for (const [nome, ms] of Object.entries(CASOS)) {
    const N = navegador(), r = await carregar(N, ms), v = r.anda.slice(1).map((q, i) => (q[1] - r.anda[i][1]) / Math.max(1, q[0] - r.anda[i][0]) * 1000), trabalho = r.anda.filter(q => q[2] !== 'cheia'), nela = v.slice(0, trabalho.length - 1);
    chk(`${nome}: nunca volta`, v.every(x => x > -1e-6), Math.min(...v)); chk(`${nome}: nunca fica parada enquanto há trabalho`, nela.every(x => x > 0.0004), Math.min(...nela)); chk(`${nome}: nunca pula`, r.anda.slice(1).every((q, i) => q[1] - r.anda[i][1] < 0.07), Math.max(...v));
    chk(`${nome}: não promete o fim antes da hora`, trabalho.every(q => q[1] < TETO + 1e-6), Math.max(...trabalho.map(q => q[1]))); chk(`${nome}: acabou o trabalho, chega a 100% em até meio segundo`, r.cheia > 0 && r.cheia - r.fim <= 560 && r.r === true, [r.fim, r.cheia]); chk(`${nome}: e fica cheia uns dois décimos antes de a tela sair`, r.avisou - r.cheia >= 190 && r.avisou - r.cheia < 330, r.avisou - r.cheia);
    chk(`${nome}: quem lê a tela em voz alta também sabe que acabou`, N.fala['aria-valuenow'] === 100 && N.tela.classes.join() === 'cheia', N.fala); const vivas = N.feitas.filter(a => !a.fora); chk(`${nome}: uma animação só fica valendo, e ela acaba cheia`, vivas.length === 1 && /translateX\(0\.000%\)/.test(vivas[0].quadros[vivas[0].quadros.length - 1].transform), vivas.length);
  }

  // ---------- começa calma e ganha velocidade no fim ----------
  { const r = await carregar(navegador(), CASOS['como no primeiro acesso previsto']), em = f => r.anda[Math.floor((r.anda.length - 1) * f)][1]; chk('começa calma e ganha velocidade: na metade do tempo ainda não passou da metade', em(0.25) < 0.2 && em(0.5) < 0.45 && em(0.5) > 0.2, [em(0.25), em(0.5), em(0.75)]); }

  // ---------- com a página presa: o navegador ainda segue o caminho de antes, e o novo encosta nele ----------
  for (const [nome, preso] of [['um pouco', 120], ['meio segundo', 450]]) {
    const N = navegador(), C = N.entra(60); await N.ir(500); C.andou('arquivos', 0); await N.ir(900); let pior = 0; const T0 = N.agora();
    for (const [e, k, em] of [['arquivos', 0.1, 1000], ['arquivos', 0.12, 1500], ['montagem', 0, 1600], ['montagem', 0.1, 2300], ['programas', 0, 2400], ['pecas', 0, 5200], ['pecas', 0.2, 6400], ['ensaio', 0, 7600]]) { await N.ir(em); const era = C.caminho(), ve = t => { let i = 0; while (i < era.T.length - 2 && era.T[i + 1] < t) i++; return era.P[i] + (era.P[i + 1] - era.P[i]) * Math.min(1, (t - era.T[i]) / (era.T[i + 1] - era.T[i])); }; C.andou(e, k); const novo = C.caminho(); if (novo.T[0] === era.T[0]) continue; await N.ir(em + preso); pior = Math.max(pior, ve(em + preso) - C.onde()); }
    chk(`página presa por ${nome}: quando o caminho novo chega ao navegador, a barra não dá passo para trás`, pior < 0.004 && T0 > 0, pior);
  }

  // ---------- o caminho novo combinado no meio de uma conta comprida: a barra continua de onde estava, sem adiantar nem voltar ----------
  { const N = navegador(), C = N.entra(60); await N.ir(500); C.andou('arquivos', 0); await N.ir(900); const l = []; let longe = 0;
    for (const [e, k, ms] of [['arquivos', 0.4, 700], ['montagem', 0, 40], ['montagem', 0.5, 1500], ['programas', 0, 300], ['pecas', 0, 5], ['pecas', 0.6, 900], ['ensaio', 0, 250]]) { for (let i = 0; i < 12; i++) { await N.ir(N.agora() + 16.7); l.push(N.vista()); } N.prender(ms); C.andou(e, k); N.soltar(); for (let i = 0; i < 12; i++) { await N.ir(N.agora() + 16.7); l.push(N.vista()); longe = Math.max(longe, Math.abs(N.vista() - C.onde())); } }
    chk('depois de uma conta comprida ela segue de onde estava, sem dar passo para trás', l.every((p, i) => !i || p >= l[i - 1] - 1e-6), l.map((p, i) => (i && p < l[i - 1] ? [i, l[i - 1] - p] : 0)).filter(Boolean)); chk('e o que aparece na tela é o que ela diz', longe < 0.012, longe); }

  // ---------- a segunda vez já sabe quanto este aparelho leva ----------
  {
    const ms = CASOS['aparelho lento'], N = navegador(), r = await carregar(N, ms); r.C.aprender(); const v = JSON.parse(N.guarda['vol-carga']); chk('o que cada etapa levou fica guardado, como primeira visita', v.primeira && !v.repetida && ETAPAS.every(e => v.primeira[e] > 40) && Math.abs(v.primeira.montagem - 3200) < 60, v);      // a primeira conta de um aparelho vale inteira
    let guarda = N.guarda, erros = []; for (let k = 0; k < 4; k++) { const M = navegador({guarda}), q = await carregar(M, ms); q.C.aprender(); erros.push(q.antes); guarda = M.guarda; } chk('na quarta visita ela chega perto do fim na hora certa', erros[3] > 0.93 && erros[3] < TETO, erros); const u = JSON.parse(guarda['vol-carga']); chk('e a visita repetida tem os tempos dela, sem mexer nos da primeira', !!u.repetida && u.primeira.montagem === v.primeira.montagem, u);
  }
  for (const [nome, onde] of [['aparelho lento', 0.9], ['aparelho ligeiro', 0.75]]) { const N = navegador(); (await carregar(N, CASOS[nome])).C.aprender(); const q = await carregar(navegador({guarda: N.guarda}), CASOS[nome]); chk(`${nome}, na segunda visita: ainda sem os tempos da repetida, ela já vai no passo dele`, q.antes > onde, q.antes); }
  // ---------- a barra sai para o fim ainda no ensaio, e chega junto com ele ----------
  for (const [falta, chega] of [[600, 600], [1800, 1800], [9000, 3000], [20, 150]]) { const N = navegador(), C = N.entra(60); await N.ir(300); C.andou('arquivos'); await N.ir(900); C.andou('montagem'); await N.ir(2100); C.andou('programas'); await N.ir(3000); C.andou('pecas'); await N.ir(4000); C.andou('ensaio'); await N.ir(5400); const t = N.agora(), l = [C.onde()]; let cheia = 0, avisou = 0; C.encher(falta).then(() => { avisou = N.agora(); }); while (!avisou && N.agora() < t + 12000) { await N.ir(N.agora() + 16.7); C.andou('ensaio', 0.9); l.push(C.onde()); if (!cheia && C.onde() >= 1) cheia = N.agora() - t; }
    chk(`faltam ${falta} ms do ensaio: ela chega a 100% em ${chega}, sem voltar nem parar, e fica cheia à vista`, Math.abs(cheia - chega) < 40 && avisou - t - cheia >= 190 && l.every((p, i) => !i || p >= l[i - 1]) && l.slice(1, Math.floor(cheia / 16.7)).every((p, i) => p > l[i]), [cheia, avisou - t, l[0]]); }
  { const N = navegador(), C = N.entra(60); await N.ir(700); C.andou('arquivos', 0.4); await N.ir(1200); const foi = C.encher(); await N.ir(2400); await foi; C.aprender(); chk('carga que não foi até o ensaio (a planta, ou o 4D que não abriu) não ensina nada', !('vol-carga' in N.guarda), N.guarda); }

  { const ms = CASOS['aparelho ligeiro'];
    for (const [nome, f] of [['a página ficou escondida no meio', (N, C) => N.esconder()], ['o galpão caiu no meio', (N, C) => C.estragou()]]) { const N = navegador(), C = N.entra(60); await N.ir(300); C.andou('arquivos'); await N.ir(700); C.andou('montagem'); f(N, C); for (const e of ['programas', 'pecas', 'ensaio']) { await N.ir(N.agora() + 300); C.andou(e); } await N.ir(N.agora() + 300); C.encher(); await N.ir(N.agora() + 1500); C.aprender(); chk(`${nome}: esta carga não ensina nada`, !('vol-carga' in N.guarda), N.guarda); }
    // a carga passou dos 12 s e a tela saiu sem ela: os tempos valem do mesmo jeito, quando o galpão enfim acaba
    const N = navegador(), C = N.entra(60); let t = 300; for (const e of ['arquivos', 'montagem', 'programas', 'pecas', 'ensaio']) { await N.ir(t); C.andou(e); t += 3000; } C.aprender(); chk('tela que saiu antes: a barra pela metade não ensina', !('vol-carga' in N.guarda), N.guarda); await N.ir(t); C.aprender(true); const v = JSON.parse(N.guarda['vol-carga'] || '{}'); chk('mas o galpão, quando acaba, ensina', v.primeira && Math.abs(v.primeira.montagem - 3000) < 40 && Math.abs(v.primeira.ensaio - 3000) < 40, v); }
  // ---------- o mapa simples: só os arquivos ----------
  { const N = navegador(), C = N.entra(60); await N.ir(250); C.curta(); await N.ir(1300); const p = C.onde(); C.encher(); await N.ir(2600); C.aprender(); chk('no mapa simples a barra já vai longe quando a planta chega, e não ensina nada ao 4D', p > 0.4 && C.onde() === 1 && !('vol-carga' in N.guarda), p); }
  // ---------- a tela saiu: nada dela continua vivo por trás ----------
  { const N = navegador(), r = await carregar(N, CASOS['aparelho ligeiro']); r.C.soltar(); r.C.andou('ensaio', 1); chk('depois que a tela sai, nenhuma animação dela fica viva', N.feitas.length > 1 && N.feitas.every(a => a.fora), N.feitas.filter(a => !a.fora).length); }
  // ---------- quantos quadros ela conta: uma carga, e não o turno inteiro ----------
  { const N = navegador(), C = N.entra(60); await N.ir(40000); chk('a contagem dos quadros acaba sozinha', N.parado(), null); }

  // ---------- o que pode vir torto ----------
  for (const [nome, o] of [['sem memória no navegador', {semMemoria: true}], ['com lixo guardado', {guarda: {'vol-carga': '{"primeira":'}}], ['com números estranhos guardados', {guarda: {'vol-carga': '{"repetida":{"montagem":-5,"pecas":"x","ensaio":1e9}}'}}], ['sem animação de elemento', {semAnimar: true}]]) {
    const N = navegador(o); let r = null, erro = ''; try { r = await carregar(N, CASOS['aparelho ligeiro']); r.C.aprender(); } catch (e) { erro = e.message; } chk(`${nome}: ela enche do mesmo jeito`, !erro && r.cheia > 0 && r.avisou > r.cheia && r.anda.every((q, i) => !i || q[1] >= r.anda[i - 1][1] - 1e-9), erro || [r.cheia, r.avisou]); if (o.semAnimar) chk(`${nome}: a página move a barra`, /translateX\(0\.000%\)/.test(N.i.style.transform), N.i.style);
  }
  { const N = navegador(), C = N.entra(60); await N.ir(1500); const t = C.tique(); chk('o tique da tela, contado durante a carga', Math.abs(t - 16.7) < 0.5, t); { const M = navegador(), D = M.entra(60); await M.ir(90); chk('dois quadros ainda não dizem o tique', D.tique() === 0, D.tique()); await M.ir(170); chk('numa tela comum, uns poucos já dizem', Math.abs(D.tique() - 16.7) < 0.5, D.tique()); } chk('uma etapa que já passou não faz a barra recomeçar', (C.andou('montagem', 0.5), C.andou('arquivos', 0.2), C.agora().etapa === 'montagem' && C.agora().k === 0.5), C.agora()); let foi = 0, outra = 0; C.encher().then(r => { foi = [r, N.agora()]; }); C.encher().then(r => { outra = [r, N.agora()]; }); await N.ir(1600); chk('pedida duas vezes, a segunda espera: a tela não sai com a barra no meio', !foi && !outra, [foi, outra]); await N.ir(3000); chk('e ela só enche uma vez', foi && foi[0] === true && outra && outra[0] === false && outra[1] >= foi[1], [foi, outra]); C.andou('ensaio', 1); chk('e depois de cheia nada mais a move', C.onde() === 1, C.onde()); }

  console.log(falhas ? `barra: FALHAS: ${falhas}` : 'barra: tudo certo', '· verificações ok:', ok); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error('barra: parou:', e); process.exit(1); });
