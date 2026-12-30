// O painel e o coletor mostram o resultado do bip antes da resposta da planilha: js/previsao.js repete a regra do script.
// Este teste sorteia milhares de bips (stage, saída, chegada e desfazer), compara a previsão com o que o script respondeu
// (rua, área, posição, regra e o texto inteiro) e confere quando o script pergunta ou recusa. Metade das rodadas usa o QR original, que só diz a rota.
// Também confere a vaga que a chegada escolhe sozinha (js/dados.js).
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const {criarGoogle, scriptLocal, clienteDe} = require('./gas/google');
const RAIZ = path.join(__dirname, '..');

let ok = 0, falhas = 0;
const chk = (nome, cond, got) => { if (cond) ok++; else { falhas++; console.log('FALHA', nome, JSON.stringify(got).slice(0, 700)); } };
const js = v => JSON.stringify(v);

const servidor = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'servidor', 'Codigo.gs'), 'utf8'), servidor);
const site = vm.createContext({});
site.window = site;
for (const f of ['js/dados.js', 'js/etiqueta.js', 'js/previsao.js']) vm.runInContext(fs.readFileSync(path.join(RAIZ, f), 'utf8'), site, {filename: f});
const QRG = n => { const g = servidor.gaiolaDoNumero(n); return {raw: js({id: g.id, name: g.name}), codigo: g.name}; };
const EXPED = '{"id":1,"name":"G-EXPEDICAO"}', ET = rota => js({container_id: 10203040, facility_id: 'SSP25', assignment: rota + '_AM1'});

/** Sorteio com semente: a mesma sequência toda vez. */
function sorteio(semente) { let s = semente; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; r.de = l => l[Math.floor(r() * l.length)]; return r; }

const conta = {}, diferentes = [];
const soma = k => { conta[k] = (conta[k] || 0) + 1; };
/** Uma rodada: um dia inteiro de bips sorteados, numa planilha nova. original: a chance de o bip ser do QR original. */
function rodada(semente, passos, letras, numeros, zonas, pesos, original = 0) {
  const google = criarGoogle(), ctx = scriptLocal(google);
  ctx.doGet({parameter: {}});
  const api = clienteDe(ctx, google.props.get('CHAVE')), r = sorteio(semente), eventos = [];
  const D = {dev: 'T1', nome: 'Coletor T1', origem: 'coletor'}, P = {dev: 'P1', nome: 'Painel', origem: 'painel'};
  let cages = [], acabaram = [];                          // acabaram: os códigos das gaiolas que o painel já finalizou. O coletor não as recebe mais
  const conferir = (passo, previsto, resp, dados) => {
    const iguais = previsto === null ? resp.status !== 'ok' : js(previsto) === js(resp.status === 'ok' ? dados(resp) : {status: resp.status, msg: resp.msg});
    if (!iguais) diferentes.push({semente, passo, previsto, resp: {status: resp.status, msg: resp.msg, detalhe: resp.detalhe, motivo: resp.motivo}});
  };
  for (let p = 0; p < passos; p++) {
    const q = QRG(1 + Math.floor(r() * 560)), x = r(), uid = `s${semente}-${p}`, orig = original && r() < original;
    if (orig && x < pesos[0]) {
      const rota = r.de(letras) + (1 + Math.floor(r() * numeros)), z = r.de(zonas), confirmar = r() < 0.4, sombra = r() < 0.5, pv = site.preverStage(cages, [rota], z, confirmar, true, sombra);
      const resp = api('stage', Object.assign({gaiola: ET(rota), zona: js({id: z.id, name: z.name}), confirmar, sombra, uid}, D));
      delete resp.eu; if (pv && pv.status) { if (js(pv) !== js(resp)) diferentes.push({semente, passo: 'pergunta', pv, resp}); }
      else conferir('stage original', pv && {side: pv.side, rua: pv.rua, area: pv.area, pos: pv.pos, regra: pv.regra, detalhe: pv.detalhe, msg: `${rota} → ${site.ondeEsta(pv)}`}, resp,
        v => ({side: v.cage.side, rua: v.cage.rua, area: v.cage.area, pos: v.cage.pos, regra: v.regra, detalhe: v.detalhe, msg: v.msg}));
      soma('original ' + (pv ? pv.motivo || pv.regra : resp.motivo || 'recusado'));
      if (resp.status === 'ok') eventos.push(resp.evento);
    } else if (orig && x < pesos[2]) {
      const passo = x < pesos[1] ? 'saida' : 'chegada', vaga = 1 + Math.floor(r() * 5), alvo = cages.filter(c => c.st === 'arm' || c.st === 'cam'), rota = r() < 0.9 && alvo.length ? r.de(r.de(alvo).r) : r.de(letras) + 1;
      const dela = cages.filter(c => c.r.indexOf(rota) >= 0), id = r() < 0.3 ? 0 : dela.length ? r.de(dela).id : 9999;      // a que o coletor mostrou: às vezes ela já mudou de situação
      const semSaida = r() < 0.6, c = site.gaiolaDaRota(cages, rota, id, passo), pede = !!c && passo === 'chegada' && c.st === 'arm' && !semSaida;      // pede: só tem no stage, e o coletor pergunta se ela chegou
      const pv = !c ? {status: 'bloqueado', msg: site.rotaSemGaiola(cages, rota, passo)} : passo === 'saida' ? site.preverSaida(cages, c, 1) : pede ? site.semSaidaDe(rota, c) : site.preverChegada(cages, c, vaga, 1);
      const resp = api(passo, Object.assign({gaiola: ET(rota), id, uid}, passo === 'saida' ? {expedicao: EXPED} : {vaga, semSaida}, D));
      const curto = v => ({id: v.cage.id, msg: v.msg, detalhe: v.detalhe, rota: v.rota, resumo: v.resumo, st: v.cage.st, vg: v.cage.vg});
      if (pede) { delete resp.eu; if (js(pv) !== js(resp)) diferentes.push({semente, passo: 'sem saída', pv, resp}); }
      else if (!c && api('estado', P).cages.some(i => i.st === 'fin' && i.r.indexOf(rota) >= 0)) { if (resp.status !== 'bloqueado') diferentes.push({semente, passo, pv, resp}); } else conferir(passo + ' original', c ? curto(pv) : pv, resp, curto);
      soma(`original ${passo}${pede ? ' sem saída' : c ? c.id === id ? '' : ' de outra da rota' : ' recusada'}`);
      if (resp.status === 'ok') eventos.push(resp.evento);
    } else if (x < pesos[0]) {
      const n = r() < 0.12 ? 2 + Math.floor(r() * 2) : 1, rotas = [];
      while (rotas.length < n) { const t = r.de(letras) + (1 + Math.floor(r() * numeros)); if (rotas.indexOf(t) < 0) rotas.push(t); }
      const z = r.de(zonas), confirmar = r() < 0.5, erro = site.gaiolaErrada(cages, q.codigo, 'stage');
      const pv = erro ? {status: 'bloqueado', msg: erro} : site.preverStage(cages, rotas, z, confirmar);
      const resp = api('stage', Object.assign({raw: rotas.join(' '), gaiola: q.raw, zona: js({id: z.id, name: z.name}), confirmar, uid}, D));
      conferir('stage', erro || !pv ? pv : {side: pv.side, rua: pv.rua, area: pv.area, pos: pv.pos, regra: pv.regra, detalhe: pv.detalhe, msg: `${site.rotulo(rotas)} → ${site.ondeEsta(pv)}`}, resp,
        v => ({side: v.cage.side, rua: v.cage.rua, area: v.cage.area, pos: v.cage.pos, regra: v.regra, detalhe: v.detalhe, msg: v.msg}));
      soma(erro ? 'stage recusado' : pv ? pv.regra : resp.status === 'confirmar' ? resp.motivo : 'sombra recusada');
      if (resp.status === 'ok') eventos.push(resp.evento);
    } else if (x < pesos[1] || x < pesos[2]) {
      const passo = x < pesos[1] ? 'saida' : 'chegada', vaga = 1 + Math.floor(r() * 5), alvo = cages.filter(c => c.g && (c.st === 'arm' || (passo === 'chegada' && c.st === 'cam')));
      const g = r() < 0.9 && alvo.length ? {codigo: r.de(alvo).g} : q, erro = site.gaiolaErrada(cages, g.codigo, passo);
      const c = cages.filter(i => i.g === g.codigo && (i.st === 'arm' || i.st === 'cam'))[0];
      const pv = erro ? {status: 'bloqueado', msg: erro} : passo === 'saida' ? site.preverSaida(cages, c, 1) : site.preverChegada(cages, c, vaga, 1);
      const resp = api(passo, Object.assign({gaiola: g.codigo, uid}, passo === 'saida' ? {expedicao: EXPED} : {vaga}, D));
      const curto = v => ({msg: v.msg, detalhe: v.detalhe, rota: v.rota, resumo: v.resumo, st: v.cage.st, vg: v.cage.vg});
      if (erro && acabaram.indexOf(g.codigo) >= 0) { if (resp.status !== 'bloqueado') diferentes.push({semente, passo, erro, resp}); } else      // de uma rota já finalizada: os dois recusam, e só o texto muda
      conferir(passo, erro ? pv : curto(pv), resp, curto);
      soma(erro ? `${passo} recusada` : passo);
      if (resp.status === 'ok') eventos.push(resp.evento);
    } else if (eventos.length) { const resp = api('desfazer', Object.assign({evento: eventos[eventos.length - 1 - Math.floor(r() * Math.min(3, eventos.length))], uid}, D)); soma(resp.status === 'ok' ? 'desfeito' : 'desfazer recusado'); }
    if (r() < 0.02) {                                     // a gaiola chegou e a esvaziaram: o código fica livre de novo (a chegada libera)
      const t = r.de(cages.filter(c => c.g && c.st === 'cam').concat([null])); if (t) api('chegada', Object.assign({gaiola: t.g, vaga: 9, uid: uid + 'x'}, D));
    }
    if (r() < 0.12) {                                     // o painel finaliza uma rota que está completa numa vaga
      const dia = api('estado', P).cages, c = r.de(dia.filter(c => c.st === 'ok' && !dia.some(x => (x.st === 'arm' || x.st === 'cam') && x.r.some(y => c.r.indexOf(y) >= 0))).concat([null]));
      if (c) { const f = api('finalizar', Object.assign({rota: c.r[0], vaga: c.vg, uid: uid + 'f'}, P)); soma(f.status === 'ok' ? 'finalizada' : 'finalizar recusado'); }
    }
    cages = api('estado', {origem: 'coletor'}).cages; acabaram = api('estado', P).cages.filter(c => c.st === 'fin').map(c => c.g);
  }
}
const Z = (lado, ruas, tipos) => site.ZONAS.filter(z => z.lado === lado && tipos.indexOf(z.tipo) >= 0 && (!z.rua || ruas.indexOf(z.rua) >= 0));
const inicio = Date.now();
rodada(11, 420, ['VC', 'VS', 'VF'], 9, Z('B', [3, 4, 5, 6], ['rua', 'sombra']).concat(Z('A', [1, 2, 3], ['rua', 'sombra-area'])), [0.55, 0.72, 0.9]);
rodada(12, 260, ['VD'], 40, Z('B', [3], ['rua', 'sombra']), [0.9, 0.93, 0.96]);                    // uma rua só: enche as fileiras, as ilhotas e a sombra
rodada(13, 260, ['VK', 'VW'], 30, Z('A', [1, 2], ['rua', 'sombra-area']), [0.88, 0.92, 0.96]);
rodada(14, 420, ['VC', 'VS', 'VF', 'VG', 'VH'], 4, site.ZONAS.filter(z => z.tipo !== 'tv'), [0.45, 0.7, 0.94]);
rodada(15, 420, ['VC', 'VS', 'I'], 6, Z('B', [3, 4, 5], ['rua', 'sombra']).concat(Z('A', [1, 2], ['rua', 'sombra-area'])), [0.55, 0.74, 0.92], 0.7);      // QR original junto com o próprio
rodada(16, 300, ['U'], 30, Z('B', [3], ['rua', 'sombra']), [0.88, 0.92, 0.96], 1);                                                                        // só o original, uma rua só, até encher
chk('a previsão é igual à resposta do script em todos os bips sorteados', diferentes.length === 0, diferentes.slice(0, 3));
for (const k of ['R2', 'R3', 'R4', 'R5', 'S1', 'S2', 'outra-rua', 'letra-outra-rua', 'sombra-com-vaga', 'sombra recusada', 'stage recusado', 'saida', 'saida recusada', 'chegada', 'chegada recusada', 'finalizada', 'desfeito',
  'original R2', 'original R4', 'original R6', 'original S1', 'original S2', 'original criar-sombra', 'original outra-rua', 'original letra-outra-rua', 'original sombra-com-vaga', 'original saida', 'original saida de outra da rota', 'original saida recusada',
  'original chegada', 'original chegada de outra da rota', 'original chegada recusada', 'original chegada sem saída']) {
  chk(`o sorteio passou por: ${k}`, conta[k] > 0, conta);
}
chk('gaiola em área de TV: a resposta é do script', site.preverStage([], ['VC1'], site.ZONAS.filter(z => z.tipo === 'tv')[0], true) === null, null);

// ---------- a vaga da chegada: a primeira gaiola da rota escolhe, as próximas vão sozinhas ----------
let seq = 0;
const g = (rotas, vg, st) => ({id: ++seq, g: 'G' + seq, r: rotas, st: st || 'ok', vg: vg || 0, tc: ++seq, ts: seq, seq, side: 'B', rua: 3, area: 'r', pos: 0});
chk('primeira gaiola da rota: ainda não tem vaga', site.vagaCerta([g(['VF4'], 0, 'arm'), g(['VF9'], 12)], ['VF4']) === 0, null);
chk('a rota já chegou na vaga 45: a próxima vai para a 45', site.vagaCerta([g(['VF4'], 45), g(['VF4'], 0, 'cam')], ['VF4']) === 45, null);
chk('a rota em duas vagas: pergunta', site.vagaCerta([g(['VF4'], 45), g(['VF4'], 46)], ['VF4']) === 0, null);
chk('mista igual já chegou: vai para a mesma vaga', site.vagaCerta([g(['VX6', 'VX7'], 20)], ['VX7', 'VX6']) === 20, null);
chk('mista diferente que só divide uma rota: pergunta', site.vagaCerta([g(['VX6', 'VX7'], 20)], ['VX6']) === 0, null);
chk('mista com as duas rotas já na mesma vaga: vai para ela', site.vagaCerta([g(['VX6'], 20), g(['VX7'], 20)], ['VX6', 'VX7']) === 20, null);
chk('mista com só uma das rotas conhecida: pergunta', site.vagaCerta([g(['VX6'], 20)], ['VX6', 'VX7']) === 0, null);
chk('aviso: a rota já chegou em outra vaga, e a vaga tem outra rota', site.avisoVaga([g(['VF4'], 45), g(['VK1'], 47)], ['VF4'], 47) === 'VF4 já chegou na vaga 45. A vaga 47 já tem VK1.', site.avisoVaga([g(['VF4'], 45), g(['VK1'], 47)], ['VF4'], 47));
chk('sem aviso na vaga onde a rota já está, mesmo com gaiolas dela em outra', site.avisoVaga([g(['VF4'], 45), g(['VF4'], 46)], ['VF4'], 46) === '', site.avisoVaga([g(['VF4'], 45), g(['VF4'], 46)], ['VF4'], 46));
chk('sem aviso na primeira gaiola da rota, numa vaga livre', site.avisoVaga([g(['VK1'], 47), g(['VF4'], 0, 'cam')], ['VF4'], 45) === '', null);
chk('as vagas da rota, da mais recente para a mais antiga, com quantas gaiolas', js(site.vagasDaRota([g(['VF4'], 45), g(['VF4'], 45), g(['VF4'], 46), g(['VF1'], 45), g(['VF4'], 0, 'cam')], ['VF4'])) === '[{"vg":46,"r":"VF4","n":1},{"vg":45,"r":"VF4","n":2}]',
  site.vagasDaRota([g(['VF4'], 45), g(['VF4'], 46)], ['VF4']));

console.log(`  ${Object.values(conta).reduce((a, b) => a + b, 0)} bips em ${((Date.now() - inicio) / 1000).toFixed(1)} s: ${Object.entries(conta).map(([k, n]) => `${k} ${n}`).join(' · ')}`);
console.log(falhas ? `previsão: FALHAS: ${falhas}` : 'previsão: tudo certo', '· verificações ok:', ok);
process.exit(falhas ? 1 : 0);
