// As verificações do motor de regras, agora pela API JSON (GET para consultar, POST para gravar, com a chave).
'use strict';
const {criarGoogle, scriptLocal, clienteDe, abaDe} = require('./gas/google');

let ok = 0, falhas = 0;
const chk = (nome, cond, got) => { if (cond) ok++; else { falhas++; console.log('FALHA', nome, JSON.stringify(got).slice(0, 400)); } };
const Z = (i, n) => `{"id":${i},"name":"${n}"}`;
const RUA3B = Z(778754, 'SR1-3-1-5'), SOM3B = Z(778755, 'SR1-3-1-6'), RUA4B = Z(778756, 'SR1-3-1-7'), SOM4B = Z(778757, 'SR1-3-1-8');
const RUA5B = Z(778758, 'SR1-3-1-9'), RUA6B = Z(778760, 'SR1-3-1-11'), RUA2A = Z(778766, 'SR1-3-1-17'), SOMA = Z(778765, 'SR1-3-1-16'), TVB1 = Z(778778, 'SR1-3-1-29');

const google = criarGoogle();
const ctx = scriptLocal(google);
ctx.doGet({parameter: {}});                                   // primeiro acesso: o script cria a chave
const api = clienteDe(ctx, google.props.get('CHAVE')), D = {dev: 'T1', nome: 'Coletor T1'};
const G = {ctx, cache: google.cache};
const st = (raw, zona, x = {}) => api('stage', Object.assign({raw, zona}, D, x));
const sai = (raw, x = {}) => api('saida', Object.assign({raw}, D, x));
const che = (raw, x = {}) => api('chegada', Object.assign({raw}, D, x));

// ---------- stage ----------
let r = st('VC5', RUA3B); chk('R2', r.status === 'ok' && r.regra === 'R2' && r.cage.pos === 8 && r.cage.area === 'r', r);
r = st('VC5', RUA3B); chk('R3', r.regra === 'R3' && r.cage.area === 's' && r.cage.pos === 0, r);
r = st('VC6', SOM3B); chk('sombra com vaga confirma', r.status === 'confirmar' && r.motivo === 'sombra-com-vaga' && r.prefer === 'nao', r);
r = st('VC6', SOM3B, {confirmar: true}); chk('S2', r.status === 'ok' && r.regra === 'S2', r);
r = st('VF1', SOM4B); chk('sombra sem a letra bloqueia', r.status === 'bloqueado' && r.msg.includes('não tem nenhuma VF'), r);
r = st('VC5', SOM4B); chk('sombra de outra rua bloqueia', r.status === 'bloqueado' && r.msg.includes('Rua 3'), r);
r = st('VC5', RUA4B); chk('rota em outra rua: alerta no coletor, "não" leva para a rua certa', r.status === 'confirmar' && r.motivo === 'outra-rua' && r.prefer === 'nao' && r.msg.startsWith('VC5 já está na Rua 3 · Lado B') && r.nao === 'Não, levar para a Rua 3', r);
r = st('VC5', RUA4B, {origem: 'painel'}); chk('rota em outra rua confirma no painel', r.status === 'confirmar' && r.motivo === 'outra-rua', r);
r = st('VC20', RUA4B); chk('letra em outra rua confirma', r.status === 'confirmar' && r.motivo === 'letra-outra-rua', r);
r = st('VC20', RUA4B, {confirmar: true}); chk('letra confirmada', r.status === 'ok' && r.cage.rua === 4, r);
r = st('VC21', RUA4B); chk('letra já na rua', r.status === 'ok', r);
r = st('VC7', TVB1); chk('TV bloqueia', r.status === 'bloqueado' && r.msg.includes('TVs'), r);
r = st(RUA3B, RUA3B); chk('zona como gaiola', r.status === 'bloqueado' && r.msg.includes('Primeiro bipe a gaiola'), r);
r = st('VC7', 'abc'); chk('zona desconhecida', r.status === 'bloqueado', r);
r = st('VC9', 'Ç"id":778754,"name":"SR1-3-1-5"Ç'); chk('teclado trocado', r.status === 'ok' && r.cage.rua === 3, r);
r = st('{"rota":"VC10","x":1}', RUA3B); chk('rota em JSON', r.status === 'ok' && r.cage.r[0] === 'VC10', r);
r = st('ROTA VC11 12/12', RUA3B); chk('rota no texto', r.cage.r[0] === 'VC11', r);
r = st('=HYPERLINK("x")', RUA6B); chk('etiqueta estranha guardada', r.status === 'ok', r);
for (let i = 1; i <= 18; i++) st('VD' + i, RUA5B);
r = st('VD19', RUA5B); chk('R4', r.regra === 'R4' && r.cage.area === 'i' && r.cage.pos === 4, r);
for (let i = 20; i <= 23; i++) st('VD' + i, RUA5B);
r = st('VD24', RUA5B); chk('R5', r.regra === 'R5' && r.cage.area === 's', r);
r = st('VK1', RUA2A); chk('A R2', r.regra === 'R2' && r.cage.side === 'A', r);
r = st('VK1', RUA2A); chk('A R3', r.regra === 'R3' && r.cage.area === 's', r);
r = st('VK1', SOMA); chk('A área de sombras', r.status === 'ok' && r.regra === 'S1' && r.cage.rua === 2, r);
r = st('VZ1', SOMA); chk('A sombra sem letra', r.status === 'bloqueado' && r.msg.includes('Nenhuma rua do lado A tem VZ'), r);
r = st('VX6 VX7 VX8', RUA6B, {origem: 'painel'}); chk('mista', r.cage.r.join() === 'VX6,VX7,VX8', r);
r = st('VC30', RUA3B, {uid: 'u1'}); const r2 = st('VC30', RUA3B, {uid: 'u1'}); chk('reenvio não duplica', r2.repetido === true, r2);

// ---------- saída para a vaga ----------
r = sai('VC5'); chk('saída pede o lugar quando há dois', r.status === 'escolher' && r.opcoes.length === 2 && r.opcoes[0].onde.includes('Rua 3'), r);
r = sai('VC5', {id: r.opcoes[1].id}); chk('saída da sombra', r.status === 'ok' && r.cage.st === 'cam' && r.detalhe.includes('Sombra da rua 3'), r);
const evSaida = r.evento;
r = sai('VC5'); chk('segunda saída direta', r.status === 'ok' && r.detalhe.includes('Rua 3'), r);
r = sai('VC5'); chk('sem mais no stage pergunta', r.status === 'confirmar' && r.msg.includes('2 já a caminho'), r);
r = sai(RUA3B); chk('zona na saída', r.status === 'bloqueado', r);
r = sai('VX7'); chk('mista sai inteira', r.status === 'ok' && r.cage.r.length === 3, r);
const vx = r.cage;

// ---------- chegada na vaga (baixa) ----------
r = che('VC5'); chk('chegada 1 de 2', r.status === 'ok' && r.msg === 'VC5 chegou · 1 de 2' && r.detalhe.includes('1 a caminho'), r);
r = che('VC5'); chk('chegada 2 de 2: as gaiolas do volumoso da rota chegaram', r.msg === 'VC5 chegou · 2 de 2' && r.detalhe === 'as gaiolas VC5 do volumoso chegaram', r);
r = che('VC6'); chk('chegada sem saída', r.status === 'ok' && r.semSaida && r.detalhe === 'sem bip de saída', r);
r = che('ZZ9'); chk('chegada desconhecida pergunta', r.status === 'confirmar' && r.motivo === 'sem-stage', r);
r = che('ZZ9', {confirmar: true}); chk('chegada desconhecida registrada', r.status === 'ok' && r.detalhe === 'não estava no sistema', r);
const evChegZZ = r.evento;
r = che('VX7', {id: vx.id, vaga: 99}); chk('painel: vaga fora de 1 a 64 bloqueia', r.status === 'bloqueado' && r.motivo === 'sem-vaga', r);
r = che('VX7', {id: vx.id, vaga: 12}); chk('painel: a chegada grava a vaga escolhida', r.status === 'ok' && r.cage.vg === 12 && r.msg.includes(' chegou na vaga 12 · '), r);
r = api('desfazer', Object.assign({evento: r.evento}, D));
chk('desfazer a chegada: a caminho de novo e sem vaga', r.status === 'ok' && api('estado', {}).cages.some(c => c.id === vx.id && c.st === 'cam' && !c.vg), r);
r = api('desfazer', Object.assign({evento: evChegZZ}, D)); chk('desfazer chegada desconhecida', r.status === 'ok', r);

// ---------- desfazer ----------
r = api('desfazer', Object.assign({evento: evSaida}, D)); chk('desfazer saída que já chegou bloqueia', r.status === 'bloqueado', r);
r = sai('VD3'); const evD3 = r.evento;
r = api('desfazer', Object.assign({evento: evD3}, D)); chk('desfazer saída', r.status === 'ok', r);
let est = api('estado', {});
chk('VD3 voltou para o stage', est.cages.find(c => c.r[0] === 'VD3').st === 'arm', est.cages.find(c => c.r[0] === 'VD3'));
r = st('VC40', RUA3B); r = api('desfazer', Object.assign({evento: r.evento}, D)); chk('desfazer stage', r.status === 'ok', r);
est = api('estado', {}); chk('stage desfeito some', !est.cages.some(c => c.r[0] === 'VC40'), est.cages.length);
const velho = G.ctx.agora; const ev2 = st('VC41', RUA3B).evento; G.ctx.agora = () => velho() + 11 * 60000;
r = api('desfazer', {evento: ev2}); chk('desfazer depois de 10 min', r.msg.includes('10 minutos'), r); G.ctx.agora = velho;

// ---------- rota (o que o coletor mostra depois do bip) ----------
r = api('rota', {raw: 'VD7'}); chk('rota onde', r.gaiolas.length === 1 && r.resumo.total === 1, r);
r = api('rota', {raw: 'VC99'}); chk('rota nova com letra', r.gaiolas.length === 0 && r.letra_em && /Rua [34]/.test(r.letra_em.onde), r);

// ---------- estado e consulta rápida ----------
est = api('estado', {});
const seq = est.seq;
r = api('estado', {desde: seq}); chk('consulta rápida sem mudança', r.igual === true && r.seq === seq, r);
chk('estado tem eventos', est.ev.length > 5 && est.ev.at(-1).seq === seq, est.ev.length);
chk('aparelhos conectados', est.devs === 1, est.devs);
api('estado', {dev: 'P1', origem: 'painel'}); chk('painel não conta', api('estado', {}).devs === 1);

// ---------- planilha ----------
const sh = n => abaDe(google, n);
chk('aba Gaiolas', sh('Gaiolas') && sh('Gaiolas').getRange(1, 1, 1, 3).getValues()[0].join() === 'ID,Rotas,Etiqueta lida', null);
chk('aba Eventos', sh('Eventos').getLastRow() === seq + 1, [sh('Eventos').getLastRow(), seq]);
const linhas = sh('Gaiolas').getRange(2, 1, sh('Gaiolas').getLastRow() - 1, 15).getValues();
chk('etiqueta estranha vira texto', linhas.some(l => l[2] === '=HYPERLINK("x")'), linhas.map(l => l[2]).filter(x => String(x).includes('HYPER')));
chk('nenhuma fórmula na planilha', ![...sh('Gaiolas').v.values(), ...sh('Eventos').v.values()].some(v => String(v).startsWith('#FÓRMULA')), null);
chk('situação legível', linhas.some(l => l[7] === 'Chegou na vaga') && linhas.some(l => l[7] === 'A caminho da vaga') && linhas.some(l => l[7] === 'No stage'), linhas.map(l => l[7]));
chk('Sistema oculta', sh('Sistema').hidden === true, null);

// ---------- cache perdido: o estado volta da planilha ----------
G.cache.clear();
const est2 = api('estado', {});
chk('reconstrói da planilha', est2.seq === seq && est2.cages.length === est.cages.length, [est2.seq, seq, est2.cages.length, est.cages.length]);
for (let i = 1; i <= 120; i++) st('W' + i, Z(778762, 'SR1-3-1-13'), {origem: 'painel', confirmar: true, nome: 'Coletor com nome bem comprido ' + i});
G.cache.clear();
const est3 = api('estado', {}); chk('estado grande volta inteiro', est3.cages.length === est2.cages.length + 120, est3.cages.length);

// ---------- desfazer nunca põe uma gaiola em cima de outra; gaiola mista diz a rota que já está lá ----------
const RUA5A = Z(778772, 'SR1-3-1-23');                       // rua vazia: a VW1 cai no lugar que a VY1 deixou
const k1 = st('VY1', RUA5A), sk = sai('VY1', {id: k1.cage.id}), k2 = st('VW1', RUA5A);
r = api('desfazer', Object.assign({evento: sk.evento}, D));
chk('desfazer a saída com o lugar ocupado bloqueia', k2.cage.pos === k1.cage.pos && r.status === 'bloqueado' && r.msg.includes('ocupou esse lugar'), [k1.cage.pos, k2.cage.pos, r]);
st('VX7', RUA3B); r = st('VX6 VX7', RUA4B);
chk('mista: a mensagem diz a rota que já está na outra rua', r.status === 'confirmar' && r.msg.startsWith('VX7 já está na Rua 3'), r);

// ---------- finalizar: a rota acabou naquela vaga, que fica livre para a próxima onda ----------
{
  const g2 = criarGoogle(), c2 = scriptLocal(g2); c2.doGet({parameter: {}}); const a2 = clienteDe(c2, g2.props.get('CHAVE')), P = {dev: 'P1', nome: 'Painel', origem: 'painel'};
  const poe = (raw, x = {}) => a2('stage', Object.assign({raw, zona: RUA2A}, D, x)).cage.id, chega = (id, raw, vaga) => a2('chegada', Object.assign({raw, id, vaga}, P)), fim = (rota, vaga, x = {}) => a2('finalizar', Object.assign({rota, vaga}, P, x));
  const dia = (x = P) => a2('estado', x).cages, linha = id => abaDe(g2, 'Gaiolas').getRange(id + 1, 1, 1, 18).getValues()[0], ultimo = () => abaDe(g2, 'Eventos').getRange(abaDe(g2, 'Eventos').getLastRow(), 1, 1, 10).getValues()[0], S = ids => ids.map(i => dia().find(c => c.id === i).st).join();
  const ehHora = v => !!v && typeof v.getTime === 'function';
  const x4 = [poe('VX4'), poe('VX4')], x10 = [poe('VX10'), poe('VX10')], mista = poe('VX6 VX7'), x6 = poe('VX6'), x7 = poe('VX7');
  chega(x4[0], 'VX4', 20); r = fim('VX4', 20); chk('finalizar com gaiola ainda no stage: não, e diz onde ela está', r.status === 'bloqueado' && r.motivo === 'falta' && r.msg === 'Falta 1 gaiola da VX4: Área de sombras · Lado A (rua 2).', r);
  a2('saida', Object.assign({raw: 'VX4', id: x4[1]}, P)); r = fim('VX4', 20); chk('finalizar com gaiola a caminho: também não', r.status === 'bloqueado' && r.msg === 'Falta 1 gaiola da VX4: 1 a caminho.', r); chk('e nada mudou', S(x4) === 'ok,cam', S(x4));
  chega(x4[1], 'VX4', 20); chega(x10[0], 'VX10', 20); r = fim('VX4', 20, {origem: 'coletor'}); chk('só o painel finaliza', r.status === 'erro' && r.msg === 'Só o painel faz isso.' && S(x4) === 'ok,ok', r);
  r = fim('', 20); chk('finalizar sem rota', r.status === 'bloqueado', r); r = fim('VX4', 65); chk('finalizar com vaga que não existe', r.status === 'bloqueado' && r.motivo === 'sem-vaga', r); r = fim('VX4', 21); chk('finalizar na vaga errada', r.status === 'bloqueado' && r.msg === 'Nenhuma gaiola da VX4 está na vaga 21.', r);
  r = fim('vx4', 20, {uid: 'f1', comEstado: true}); chk('rota completa: finalizada, com quantas gaiolas', r.status === 'ok' && r.msg === 'VX4 finalizada na vaga 20' && r.detalhe === '2 gaiolas' && S(x4) === 'fin,fin', r); chk('a resposta já traz o dia, com a hora e quem', r.estado.cages.filter(c => c.st === 'fin' && c.tf > 0 && c.nf === 'Painel' && c.vg === 20).length === 2, r.estado && r.estado.cages); chk('a outra rota da vaga não muda', S(x10) === 'ok,arm', S(x10));
  const ev = r.evento, rep = fim('VX4', 20, {uid: 'f1'}); chk('o mesmo toque duas vezes grava uma vez', rep.repetido === true && rep.evento === ev && rep.msg === r.msg, rep); r = fim('VX4', 20); chk('de novo: já foi finalizada', r.status === 'bloqueado' && r.msg === 'VX4 já foi finalizada na vaga 20.', r);
  chk('planilha: a situação e a hora na linha de cada gaiola', x4.every(i => linha(i)[7] === 'Finalizada' && linha(i)[16] === 20 && ehHora(linha(i)[17])) && linha(x10[0])[17] === '', x4.map(linha)); chk('planilha: o evento, com a rota e a vaga', ultimo()[2] === 'Rota finalizada' && ultimo()[3] === 'VX4' && ultimo()[4] === 'Vaga 20 · 1ª onda' && ultimo()[5] === 'VX4 finalizada na vaga 20' && ultimo()[6] === 'Painel', ultimo());
  chk('o coletor não recebe as finalizadas: para ele a vaga está livre', !dia(D).some(c => c.st === 'fin' || c.r[0] === 'VX4') && dia(D).length === dia().length - 2, dia(D).map(c => c.r + c.st)); g2.cache.clear(); chk('cache perdido: continuam finalizadas', S(x4) === 'fin,fin', S(x4));
  const nova = poe('VX4'); r = chega(nova, 'VX4', 31); chk('gaiola da mesma rota que aparece depois: conta de novo, do começo', r.msg === 'VX4 chegou na vaga 31 · 1 de 1' && a2('rota', {raw: 'VX4'}).resumo.total === 1, r); r = fim('VX4', 31); chk('e finaliza na vaga dela', r.status === 'ok' && r.detalhe === '1 gaiola', r);
  r = a2('desfazer', Object.assign({evento: ev}, P)); chk('desfazer: as duas voltam para a vaga', r.status === 'ok' && r.msg === 'Desfeito: VX4 finalizada na vaga 20' && S(x4) === 'ok,ok' && dia().filter(c => x4.includes(c.id)).every(c => c.vg === 20 && c.tc > 0 && !c.tf), r); chk('e a planilha também volta', x4.every(i => linha(i)[7] === 'Chegou na vaga' && linha(i)[17] === ''), x4.map(linha)); r = a2('desfazer', Object.assign({evento: ev}, P)); chk('desfazer duas vezes: não', r.status === 'bloqueado', r);
  chega(mista, 'VX6', 12); chega(x6, 'VX6', 12); r = fim('VX6', 12); chk('gaiola mista: falta gaiola da outra rota dela', r.status === 'bloqueado' && r.msg === 'Falta 1 gaiola da VX7: Área de sombras · Lado A (rua 2).', r); chega(x7, 'VX7', 13); r = fim('VX7', 12); chk('gaiola da rota em outra vaga: pode ser engano, e nada acaba sem a pessoa dizer que é assim mesmo', r.status === 'bloqueado' && r.motivo === 'dividida' && r.msg === 'A VX6·7 tem 1 gaiola na vaga 13. Confira antes de finalizar.' && S([mista, x6, x7]) === 'ok,ok,ok', r);
  r = fim('VX7', 12, {dividida: true}); chk('gaiola mista: as rotas dela acabam juntas', r.status === 'ok' && r.msg === 'VX6·7 finalizada na vaga 12' && r.detalhe === '2 gaiolas' && S([mista, x6, x7]) === 'fin,fin,ok', r); r = fim('VX7', 13); chk('e a que ficou em outra vaga, na vaga dela', r.status === 'ok' && r.msg === 'VX7 finalizada na vaga 13', r);
  const velha = c2.agora; r = fim('VX4', 20); c2.agora = () => velha() + 11 * 60000; r = a2('desfazer', Object.assign({evento: r.evento}, P)); chk('desfazer depois de 10 min: não', r.msg.includes('10 minutos'), r); c2.agora = velha;
  const antes = Date.now() - 5; a2('novoDia', P); chk('o arquivo guarda a hora em que acabou', abaDe(g2, 'Arquivo gaiolas').getRange(2, 1, 9, 18).getValues().filter(l => l[7] === 'Finalizada' && ehHora(l[17])).length === 6, null); r = fim('VX10', 20, {t0: antes - 1000}); chk('finalizar o que era do dia que acabou: fica fora', r.motivo === 'outro-dia', r);
}

// ---------- as ondas: o que cada vaga já recebeu hoje, na ordem ----------
{
  const P = {dev: 'P1', nome: 'Painel', origem: 'painel'}, novo = () => {
    const g = criarGoogle(), c = scriptLocal(g); c.doGet({parameter: {}}); const a = clienteDe(c, g.props.get('CHAVE')), dia = (x = P) => a('estado', x).cages, de = id => dia().find(c => c.id === id) || {};
    const poe = raw => a('stage', Object.assign({raw, zona: RUA2A, confirmar: true}, D)).cage.id, sai = (id, raw) => a('saida', Object.assign({raw, id}, P)), chega = (id, raw, vaga, x = {}) => a('chegada', Object.assign({raw, id, vaga}, P, x)), vem = (raw, vaga) => { const id = poe(raw); sai(id, raw); return Object.assign({id}, chega(id, raw, vaga)); };
    const fim = (rota, vaga, x = {}) => a('finalizar', Object.assign({rota, vaga}, P, x)), corrige = (ids, para, x = {}) => a('corrigir', Object.assign({ids: [].concat(ids), para}, P, x)), anota = (vaga, onda, texto, x = {}) => a('anotar', Object.assign({vaga, onda, texto}, P, x)), desfaz = evento => a('desfazer', Object.assign({evento}, P));
    /** As ondas de uma vaga, como o script as vê: "1 VC4 ok ok | 2 VX10 ok". */
    const ondas = vaga => c.ondasDe(c.lerSistema().cages, vaga).map(o => `${o.n} ${o.rotas.join('+')} ${o.gaiolas.map(x => x.st).join(' ')}`).join(' | '), linha = id => abaDe(g, 'Gaiolas').getRange(id + 1, 1, 1, 20).getValues()[0], evs = () => { const e = abaDe(g, 'Eventos'); return e.getRange(1, 1, e.getLastRow(), 10).getValues(); };
    return {g, c, a, dia, de, poe, sai, chega, vem, fim, corrige, anota, desfaz, ondas, linha, evs};
  };
  // a vaga 4: VC4 na primeira, VX10 na segunda
  let q = novo(), v1 = q.vem('VC4', 4); chk('a primeira gaiola abre a 1ª onda, sem ninguém dizer qual é', v1.onda === 1 && v1.msg === 'VC4 chegou na vaga 4 · 1 de 1' && q.de(v1.id).on === 1, v1); const falta = q.poe('VC4'); let v2 = q.vem('VC4', 4); chk('as outras da mesma rota entram na mesma onda', v2.onda === 1 && q.ondas(4) === '1 VC4 ok ok', q.ondas(4));
  let x1 = q.vem('VX10', 4); chk('outra rota na vaga ainda ocupada: abre a 2ª, e a 1ª fica como estava', x1.onda === 2 && x1.msg === 'VX10 chegou na vaga 4 · 1 de 1' && q.ondas(4) === '1 VC4 ok ok | 2 VX10 ok', [x1.msg, q.ondas(4)]); chk('a onda vai para a coluna da planilha', q.linha(v1.id)[18] === 1 && q.linha(x1.id)[18] === 2 && q.linha(falta)[18] === '', q.linha(x1.id));
  r = q.fim('VC4', 4); chk('faltando gaiola, a 1ª não acaba, mesmo com a 2ª completa', r.motivo === 'falta' && q.ondas(4) === '1 VC4 ok ok | 2 VX10 ok', r); q.sai(falta, 'VC4'); q.chega(falta, 'VC4', 4); r = q.fim('VC4', 4); chk('finalizada a 1ª, a 2ª continua a 2ª, com tudo dela', r.status === 'ok' && r.onda === 1 && q.ondas(4) === '1 VC4 fin fin fin | 2 VX10 ok' && q.linha(v1.id)[18] === 1, q.ondas(4)); chk('o evento diz a vaga e a onda', q.evs().pop()[4] === 'Vaga 4 · 1ª onda', q.evs().pop());
  // a vaga 16: a primeira já foi, e a que chega depois é a segunda
  q = novo(); q.vem('H2', 16); q.fim('H2', 16); r = q.vem('L16', 16); chk('vaga livre com história: a rota que chega é a 2ª onda, e não outra 1ª', r.onda === 2 && q.ondas(16) === '1 H2 fin | 2 L16 ok', q.ondas(16)); r = q.vem('H2', 16); chk('a mesma rota depois de finalizada: é outro carregamento, a 3ª', r.onda === 3 && r.msg === 'H2 chegou na vaga 16 · 1 de 1' && q.ondas(16) === '1 H2 fin | 2 L16 ok | 3 H2 ok', q.ondas(16));
  r = q.desfaz(q.evs().find(l => l[2] === 'Rota finalizada')[0]); chk('desfeita a finalização da 1ª, a que chegou depois era dela mesma: uma onda só', r.status === 'ok' && q.ondas(16) === '1 H2 ok ok | 2 L16 ok', q.ondas(16));
  // quantas o dia tiver
  q = novo(); for (let i = 1; i <= 7; i++) q.vem('VS' + i, 30); chk('sete rotas na mesma vaga: sete ondas, sem nenhuma vazia', q.ondas(30) === [1, 2, 3, 4, 5, 6, 7].map(i => `${i} VS${i} ok`).join(' | '), q.ondas(30)); r = q.fim('VS3', 30); chk('a do meio pode acabar antes; as outras não mudam de número', r.onda === 3 && q.ondas(30) === [1, 2, 3, 4, 5, 6, 7].map(i => `${i} VS${i} ${i === 3 ? 'fin' : 'ok'}`).join(' | '), q.ondas(30)); chk('e a vaga do lado não tem onda nenhuma', q.ondas(31) === '');
  // desfazer o bip
  q = novo(); v1 = q.vem('VC4', 4); x1 = q.vem('VX10', 4); v2 = q.vem('VC4', 4); q.desfaz(v1.evento); chk('desfeito o primeiro bip da 1ª, que tem outra gaiola: continua a 1ª', q.ondas(4) === '1 VC4 ok | 2 VX10 ok' && !q.de(v1.id).on && q.linha(v1.id)[18] === '', q.ondas(4)); q.desfaz(v2.evento); chk('desfeita a última da 1ª, ela some, e a que esperava é a 1ª', q.ondas(4) === '1 VX10 ok' && q.linha(x1.id)[18] === 1, [q.ondas(4), q.linha(x1.id)]);
  q = novo(); v1 = q.vem('VC4', 4); q.vem('VX10', 4); q.fim('VX10', 4); q.vem('VJ7', 4); q.desfaz(v1.evento); chk('some a 1ª, mas a 2ª já foi finalizada: o registro dela não muda, nem o de quem veio depois', q.ondas(4) === '2 VX10 fin | 3 VJ7 ok', q.ondas(4));
  // dois computadores: quem finaliza diz qual onda estava vendo
  q = novo(); q.vem('VC4', 4); q.fim('VC4', 4, {onda: 1}); q.vem('VC4', 4); r = q.fim('VC4', 4, {onda: 1}); chk('a tela atrasada ainda mostrava a 1ª onda: a 2ª, que acabou de chegar, não se finaliza por engano', r.status === 'bloqueado' && r.motivo === 'mudou' && r.msg === 'A vaga 4 mudou: a VC4 que está nela agora é a 2ª onda. Confira antes de finalizar.' && q.ondas(4) === '1 VC4 fin | 2 VC4 ok', [r, q.ondas(4)]); r = q.fim('VC4', 4, {onda: 2}); chk('vista a certa, ela acaba', r.status === 'ok' && r.onda === 2, r);
  // desfazer um bip que já foi corrigido depois
  q = novo(); v1 = q.vem('VC4', 4); q.corrige(v1.id, 5); r = q.desfaz(v1.evento); chk('a gaiola mudou de vaga depois do bip: desfazer o bip não apaga a correção', r.status === 'bloqueado' && q.ondas(5) === '1 VC4 ok' && q.ondas(4) === '', [r, q.ondas(5)]); q.corrige(v1.id, 0); v2 = q.chega(v1.id, 'VC4', 5); r = q.desfaz(v1.evento); chk('tirada e bipada de novo: o desfazer do primeiro bip não vale', r.status === 'bloqueado' && q.ondas(5) === '1 VC4 ok', [r, q.ondas(5)]); r = q.desfaz(v2.evento); chk('o do último bip vale', r.status === 'ok' && q.de(v1.id).st === 'cam' && q.ondas(5) === '', r);
  q = novo(); q.vem('VC4', 4); v2 = q.vem('VC4', 5); r = q.fim('VC4', 4); chk('uma da rota na vaga 5: a da 4 não acaba sem confirmar', r.motivo === 'dividida' && r.msg === 'A VC4 tem 1 gaiola na vaga 5. Confira antes de finalizar.', r); q.corrige(v2.id, 4); r = q.fim('VC4', 4); chk('trazida para a 4, as duas acabam juntas', r.status === 'ok' && r.detalhe === '2 gaiolas' && q.ondas(4) === '1 VC4 fin fin' && q.ondas(5) === '', r); q.vem('VC4', 4); q.chega(q.poe('VC4'), 'VC4', 0); r = q.fim('VC4', 4); chk('e a que chegou sem dizer a vaga também conta', r.motivo === 'dividida' && r.msg.startsWith('A VC4 tem 1 gaiola sem vaga informada.'), r);
  // corrigir com calma: uma gaiola
  q = novo(); v1 = q.vem('VC4', 4); v2 = q.vem('VC4', 4); q.vem('VX10', 4); r = q.corrige(v1.id, 0); chk('tirar uma gaiola da onda: volta a ficar a caminho, e a rota volta a esperar por ela', r.status === 'ok' && r.msg === 'VC4 saiu da vaga 4' && r.detalhe === 'voltou a ficar a caminho' && q.de(v1.id).st === 'cam' && !q.de(v1.id).vg && r.resumo.caminho === 1 && r.resumo.chegou === 1 && q.ondas(4) === '1 VC4 ok | 2 VX10 ok', r); r = q.fim('VC4', 4); chk('e a onda não acaba sem ela', r.motivo === 'falta', r); r = q.chega(v1.id, 'VC4', 4); chk('ela pode chegar de novo, na mesma onda', r.onda === 1 && q.ondas(4) === '1 VC4 ok ok | 2 VX10 ok', q.ondas(4));
  let semBip = q.poe('VC4'); q.chega(semBip, 'VC4', 4); r = q.corrige(semBip, 0); chk('a que chegou sem bip de saída volta para o stage', r.detalhe.startsWith('voltou para a ') && q.de(semBip).st === 'arm' && !q.de(semBip).ts, r); q.chega(semBip, 'VC4', 4); const lugar = q.de(semBip); q.a('stage', Object.assign({raw: 'VC4', zona: RUA2A, confirmar: true}, D)); q.c.lerSistema(); r = q.corrige(semBip, 0); chk('com o lugar dela ocupado, fica a caminho ou numa vaga livre da sombra: nunca uma em cima da outra', q.dia().filter(c => c.st === 'arm' && c.side === lugar.side && c.rua === lugar.rua && c.area === lugar.area && c.pos === lugar.pos).length <= 1 && ['arm', 'cam'].includes(q.de(semBip).st), [lugar, q.de(semBip), r]);
  r = q.a('chegada', Object.assign({raw: 'VZ9', vaga: 9, confirmar: true}, P)); const solta = r.cage.id; r = q.corrige(solta, 0); chk('a que só existia por aquele bip sai do sistema', r.status === 'ok' && !q.de(solta).id && q.ondas(9) === '', r);
  // corrigir com calma: a onda inteira na vaga errada
  q = novo(); const w = [q.vem('VC4', 4), q.vem('VC4', 4)].map(x => x.id); q.vem('VX10', 4); q.vem('VB1', 5); r = q.corrige(w, 5); chk('a onda inteira muda de vaga: lá é a próxima, e aqui quem esperava é a 1ª', r.status === 'ok' && r.msg === 'VC4: 2 gaiolas da vaga 4 para a vaga 5 · 2ª onda' && q.ondas(4) === '1 VX10 ok' && q.ondas(5) === '1 VB1 ok | 2 VC4 ok ok', [r.msg, q.ondas(4), q.ondas(5)]); chk('fica escrito quem corrigiu, e de onde', (l => l[2] === 'Vaga corrigida' && l[4] === 'Vaga 4' && l[6] === 'Painel' && l[3] === 'VC4')(q.evs().pop()), q.evs().pop());
  r = q.corrige(w, 5); chk('para a mesma vaga: não', r.status === 'bloqueado', r); r = q.corrige(w, 65); chk('vaga que não existe: não', r.motivo === 'sem-vaga', r); r = q.corrige([], 7); chk('sem gaiola: não', r.status === 'bloqueado', r); r = q.corrige(999, 7); chk('gaiola que não existe: não', r.motivo === 'mudou', r); r = q.corrige(w, 7, {origem: 'coletor'}); chk('só o painel corrige', r.status === 'erro' && r.msg === 'Só o painel faz isso.' && q.ondas(7) === '', r);
  r = q.corrige(w, 7, {uid: 'c1'}); const rr = q.corrige(w, 7, {uid: 'c1'}); chk('o mesmo pedido duas vezes grava uma vez', r.status === 'ok' && rr.repetido === true && rr.evento === r.evento && q.ondas(7) === '1 VC4 ok ok', rr);
  // o que já acabou não muda: só ganha uma anotação
  q.fim('VC4', 7); r = q.corrige(w, 8); chk('onda finalizada: não muda de vaga nem sai dela', r.motivo === 'finalizada' && q.ondas(7) === '1 VC4 fin fin', r); r = q.corrige(w[0], 0); chk('nem uma gaiola dela', r.motivo === 'finalizada', r); const antes = q.dia().filter(c => w.includes(c.id)).map(c => [c.tf, c.nf, c.vg, c.on].join()).join('|');
  r = q.anota(7, 1, '  Saiu com uma gaiola\n a menos ', {uid: 'n1'}); chk('anotar a correção: fica ao lado do registro, que não muda', r.status === 'ok' && r.detalhe === 'Vaga 7 · 1ª onda (VC4): Saiu com uma gaiola a menos' && q.dia().filter(c => w.includes(c.id)).map(c => [c.tf, c.nf, c.vg, c.on].join()).join('|') === antes && w.every(i => q.linha(i)[19] === 'Saiu com uma gaiola a menos' && q.linha(i)[7] === 'Finalizada'), r); chk('com o evento, a hora e quem anotou', (l => l[2] === 'Correção anotada' && l[4] === 'Vaga 7 · 1ª onda' && l[6] === 'Painel')(q.evs().pop()), q.evs().pop()); q.anota(7, 1, 'x', {uid: 'n1'}); chk('a mesma anotação reenviada não repete', q.de(w[0]).ob === 'Saiu com uma gaiola a menos', q.de(w[0])); q.anota(7, 1, 'Conferido'); chk('outra anotação soma', q.de(w[0]).ob === 'Saiu com uma gaiola a menos | Conferido', q.de(w[0]));
  r = q.anota(4, 1, 'a'); chk('onda aberta não se anota: corrige-se', r.motivo === 'aberta', r); r = q.anota(7, 3, 'a'); chk('onda que não existe', r.motivo === 'mudou', r); r = q.anota(7, 1, ' '); chk('sem texto', r.status === 'bloqueado', r); r = q.anota(7, 1, 'a', {origem: 'coletor'}); chk('só o painel anota', r.status === 'erro', r); chk('o coletor não recebe as finalizadas nem as anotações', !q.dia(D).some(c => c.ob || c.st === 'fin'), null);
  // a mesma gaiola física já em outra rota não volta por engano
  q = novo(); const QG = n => { const g = q.c.gaiolaDoNumero(n); return JSON.stringify({id: g.id, name: g.name}); }; r = q.a('stage', Object.assign({raw: 'VC4', gaiola: QG(3), zona: RUA2A, confirmar: true}, D)); const fis = r.cage.id; q.chega(fis, 'VC4', 4); q.a('stage', Object.assign({raw: 'VX1', gaiola: QG(3), zona: RUA2A, confirmar: true}, D)); r = q.corrige(fis, 0); chk('gaiola que já está em uso de novo não sai da vaga onde o bip dela ficou', r.motivo === 'em-uso' && q.ondas(4) === '1 VC4 ok', r);
  // gaiola mista: junta as rotas dela numa onda
  q = novo(); q.vem('VX6', 12); q.vem('VB2', 12); q.vem('VX7', 12); chk('três rotas soltas, três ondas', q.ondas(12) === '1 VX6 ok | 2 VB2 ok | 3 VX7 ok', q.ondas(12)); r = q.vem('VX6 VX7', 12); chk('chega a mista das duas: viram uma onda só, a 1ª', r.onda === 1 && /^1 VX6\+VX7 ok ok ok \| 2 VB2 ok$/.test(q.ondas(12)), q.ondas(12)); q.corrige(r.id, 0); chk('sem a mista, cada uma na sua de novo, sem número repetido', q.ondas(12) === '1 VX6 ok | 2 VX7 ok | 3 VB2 ok' || q.ondas(12) === '1 VX6 ok | 2 VB2 ok | 3 VX7 ok', q.ondas(12));
  // o dia começou com o script de antes: as gaiolas ainda não têm número
  q = novo(); q.vem('VC4', 4); q.vem('VX10', 4); const E = q.c.lerSistema(); E.cages.forEach(c => { delete c.on; }); q.c.salvarSistema(E, JSON.stringify(E)); q.g.cache.clear(); chk('sem número gravado, vale a ordem das chegadas', q.ondas(4) === '1 VC4 ok | 2 VX10 ok', q.ondas(4)); r = q.vem('VJ1', 4); chk('o próximo bip numera a vaga inteira', r.onda === 3 && q.dia().map(c => c.on).join() === '1,2,3', q.dia().map(c => c.on)); r = q.a('chegada', Object.assign({raw: 'VK9', id: q.poe('VK9')}, P)); chk('chegada sem vaga informada: sem onda', r.status === 'ok' && !r.onda && !q.de(r.cage.id).on, r);
}

// ---------- com vários aparelhos: a trava fica na mão o mínimo ----------
{
  const g = criarGoogle(), l = [], ja = g.executarJa; g.executarJa = (p, q) => { l.push(p); return ja(p, q); };      // tudo o que o script pede ao Google, na ordem
  const c = scriptLocal(g); c.doGet({parameter: {}}); const a = clienteDe(c, g.props.get('CHAVE')); for (let i = 1; i <= 34; i++) a('stage', Object.assign({raw: 'VC' + i, zona: i < 19 ? RUA3B : SOM3B, confirmar: true}, D));
  const GRAVA = ['acrescentar', 'gravar', 'limpar', 'inserirLinhas', 'ocultar'], daPlanilha = p => ['ss', 'aba', 'faixa'].includes(p[0]) && p[1] !== 'conferir' && p[1] !== 'flush';
  const voltas = f => { l.length = 0; f(); const s = l.filter(daPlanilha).map(p => GRAVA.includes(p[1])), i = s.indexOf(true); return {gravou: i >= 0, leu: i < 0 ? -1 : s.slice(i).filter(x => !x).length}; };      // leu: quantas leituras caem depois da primeira gravação
  let v = voltas(() => a('stage', Object.assign({raw: 'VC40', zona: RUA3B, confirmar: true}, D))); chk('um bip lê a planilha toda antes de gravar: nenhuma leitura no meio faz os outros coletores esperarem', v.gravou && v.leu === 0, v);
  v = voltas(() => a('saida', Object.assign({raw: 'VC40'}, D))); chk('a saída também', v.gravou && v.leu === 0, v);
  const S = c.lerSistema(), comCopia = S.ev.filter(e => e.cage).length; chk('a cópia da gaiola só fica nos bips que o painel recebe', S.ev.length === 36 && comCopia <= 30 && S.ev.slice(-30).filter(e => e.tipo === 'stage').every(e => e.cage), [S.ev.length, comCopia]);
  const antiga = S.ev[0]; r = a('desfazer', Object.assign({evento: antiga.seq}, D, {origem: 'painel'})); chk('desfazer um bip antigo continua valendo', r.status === 'ok' && !a('estado', {}).cages.some(x => x.r[0] === 'VC1'), r);
  const js = JSON.stringify(c.lerSistema()); c.salvarSistema(c.lerSistema(), js.slice(0, 0) + JSON.stringify(c.novoEstado())); chk('um estado menor apaga a sobra do maior', c.lerSistema().cages.length === 0, null); c.salvarSistema(null, js); chk('e o maior volta inteiro', JSON.stringify(c.lerSistema()) === js, null);
}

// ---------- novo dia ----------
r = api('novoDia', {dev: 'P1', origem: 'painel'});
chk('novo dia', r.status === 'ok' && r.estado.cages.length === 0 && r.estado.seq > seq, r.estado && r.estado.cages.length);
chk('arquivo', sh('Arquivo eventos').getLastRow() > 10 && sh('Gaiolas').getLastRow() === 1, [sh('Arquivo eventos').getLastRow(), sh('Gaiolas').getLastRow()]);
r = st('VC1', RUA3B); chk('id recomeça', r.cage.id === 1, r);
G.cache.clear(); chk('depois do novo dia, planilha certa', api('estado', {}).cages.length === 1, null);

console.log(falhas ? `motor: FALHAS: ${falhas}` : 'motor: tudo certo', '· verificações ok:', ok);
process.exit(falhas ? 1 : 0);
