// O QR original: a etiqueta que a operação já cola em cada gaiola, {"container_id":10203040,"facility_id":"SSP25","assignment":"I2_AM1"}.
// Ela diz a rota, e não qual das gaiolas é: a operação reimprime a mesma etiqueta para todas as gaiolas da rota.
//  - a leitura: a rota vem do assignment, igual no script e no site; leitura cortada no meio nunca vira outra rota;
//  - o stage: a primeira gaiola da rota entra direto; bipar a mesma etiqueta de novo na mesma rua pergunta "Criar sombra da I2", quantas vezes for preciso;
//  - Desfazer tira só a sombra certa; na saída e na chegada, cada bip é uma gaiola da rota; dois coletores ao mesmo tempo;
//  - a planilha guarda a etiqueta inteira; os 600 QR próprios continuam como eram.
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const {criarGoogle, scriptLocal, clienteDe, abaDe} = require('./gas/google');
const RAIZ = path.join(__dirname, '..');

let ok = 0, falhas = 0;
const chk = (nome, cond, got) => { if (cond) ok++; else { falhas++; console.log('FALHA', nome, (JSON.stringify(got) || '').slice(0, 500)); } };
const js = v => JSON.stringify(v);

const servidor = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'servidor', 'Codigo.gs'), 'utf8'), servidor);
const site = vm.createContext({});
site.window = site;
for (const f of ['js/dados.js', 'js/etiqueta.js', 'js/previsao.js']) vm.runInContext(fs.readFileSync(path.join(RAIZ, f), 'utf8'), site, {filename: f});
const ET = (a, n, f) => js({container_id: n === undefined ? 10203040 : n, facility_id: f || 'SSP25', assignment: a});

// ===================== 1. a leitura =====================
const LEITURAS = [
  // o ciclo (AM1, PM2, SD) sai; o que não tem cara de ciclo fica inteiro. Nenhuma rota precisa estar cadastrada
  ['I2_AM1', 'I2'], ['I7_AM1', 'I7'], ['U10_AM1', 'U10'], ['VC4_AM1', 'VC4'], ['VC4_PM2', 'VC4'], ['VQ9_SD', 'VQ9'], ['XPT30_AM1', 'XPT30'], ['ZK15_AM3', 'ZK15'], ['7B_AM1', '7B'],
  ['P4', 'P4'], ['VF2', 'VF2'], ['VC4_2', 'VC4_2'], ['VC4-AM1', 'VC4-AM1'], ['NOVA_ROTA_AM1', 'NOVA_ROTA'], [' vc4_am1 ', 'VC4'],
].map(([a, rota]) => [ET(a), {rota, etiqueta: a.trim().toUpperCase()}]).concat([
  // só o assignment decide: o resto da etiqueta pode mudar, faltar ou parecer outra coisa
  ['{ "container_id" : 1 , "assignment" : "I7_AM1" }', {rota: 'I7', etiqueta: 'I7_AM1'}], ['{"assignment":"I7_AM1"}', {rota: 'I7', etiqueta: 'I7_AM1'}],
  ['{"CONTAINER_ID":10203040,"FACILITY_ID":"SSP25","ASSIGNMENT":"I7_AM1"}', {rota: 'I7', etiqueta: 'I7_AM1'}],
  [ET('I7_AM1', null), {rota: 'I7', etiqueta: 'I7_AM1'}], [ET('I7_AM1', 5, 'OUTRA1'), {rota: 'I7', etiqueta: 'I7_AM1'}], [ET('I7_AM1', 778754), {rota: 'I7', etiqueta: 'I7_AM1'}],   // 778754 é o número da rua 3 · Lado B: aqui não é placa
  // o leitor em modo teclado troca os sinais, e o acento cola na vogal seguinte
  ['Ç^container_id^Ç10203040,^facility_id^Ç^SSP25^,^assignment^Ç^U10_AM1^ç', {rota: 'U10', etiqueta: 'U10_AM1'}],
  ['[~container?id~ç10203040,~facility?id~ç~SSP25~,ãssignment~çŨ10?AM1~]', {rota: 'U10', etiqueta: 'U10_AM1'}],
  ["['container-id';10203040,'facility-id';'SSP25','assignment';'U10-AM1']", {rota: 'U10', etiqueta: 'U10_AM1'}],
  // sem a rota: incompleta, e nada é gravado
  [ET(''), {erro: true}], [ET(null), {erro: true}], [ET('___'), {erro: true}], [ET('I7"<b>'), {erro: true}], ['{"container_id":10203040,"facility_id":"SSP25"}', {erro: true}],
  ['containerid10203040facilityidSSP25assignmentI7AM1', {erro: true}], ['[ÂcontainerxidÂ;1,ÂassignmentÂ;ÂU10xAM1Â]', {erro: true}],
  // outro QR qualquer não é QR original
  ['{"id":1031908,"name":"G-2Z76X"}', null], ['{"id":778754,"name":"SR1-3-1-5"}', null], ['{"id":3000000,"name":"G-EXPEDICAO"}', null], ['VC4', null], ['', null], ['{"rota":"VC4"}', null],
]);
let iguais = 0;
for (const [raw, quer] of LEITURAS) {
  const a = servidor.originalDe(raw), b = site.originalDe(raw);
  chk('leitura do QR original: ' + raw, js(a) === js(quer), [quer, a]);
  if (js(a) === js(b) && js(servidor.lerEtiqueta(raw)) === js(site.lerEtiqueta(raw)) && js(servidor.gaiolaDe(raw)) === js(site.gaiolaDe(raw)) && js(servidor.zonaDe(raw)) === js(site.zonaDe(raw))) iguais++; else console.log('   o site lê diferente:', raw, js([a, b]));
}
chk('o site lê igual ao script', iguais === LEITURAS.length, iguais);
chk('a etiqueta dá a rota, sem código de gaiola, e nunca é lida como placa de rua', js(site.lerEtiqueta(ET('VC4_AM1'))) === '["VC4"]' && js(site.gaiolaDe(ET('VC4_AM1'))) === '{"codigo":"","rota":"VC4","etiqueta":"VC4_AM1"}' && site.zonaDe(ET('VC4_AM1', 778754)) === null, null);
let cortes = 0; const errados = [];
for (const [s] of LEITURAS.filter(([, q]) => q && q.rota === 'U10')) for (let i = 1; i < s.length; i++) for (const de of [servidor, site]) {
  const o = de.originalDe(s.slice(0, i)); cortes++;
  if (o && !o.erro && o.rota !== 'U10') errados.push([s.slice(0, i), o]);
}
chk('leitura cortada em qualquer ponto nunca vira outra rota', cortes > 500 && !errados.length, errados.slice(0, 3));
const torta = x => `{"container_id":10203040,"facility_id":"SSP25","assignment":${x}}`, tortas = ['{"a":1}', 'true', '["I2_AM1","I3_AM1"]', '"_AM1"', '"-I2_AM1"', 'null', '""'];
chk('assignment que não é um texto com cara de rota: etiqueta incompleta', tortas.every(x => [servidor, site].every(de => (de.originalDe(torta(x)) || {}).erro === true)) && [servidor, site].every(de => de.originalDe(torta('77')).rota === '77'), tortas.map(x => servidor.originalDe(torta(x))));
// a leitura cortada emendada na próxima, sem o Enter no meio: vale a que chegou inteira, ou nenhuma
let emendas = 0; const trocadas = [];
for (const [s] of LEITURAS.filter(([, q]) => q && q.rota === 'U10')) for (const prox of [ET('I2_AM1'), js({id: 778750, name: 'SR1-3-1-1'}), 'SR1-3-1-1', js({id: 3000000, name: 'G-EXPEDICAO'}), 'VC4']) for (let i = 1; i < s.length; i++) for (const de of [servidor, site]) {
  const o = de.originalDe(s.slice(0, i) + prox); emendas++;
  if (o && !o.erro && !(o.rota === 'I2' && prox === ET('I2_AM1'))) trocadas.push([s.slice(0, i) + prox, o]);
}
chk('leitura cortada e emendada na próxima nunca vira uma rota que não existe', emendas > 2000 && !trocadas.length, [trocadas.length, trocadas.slice(0, 3)]);

// ===================== 2. o stage, na planilha =====================
const google = criarGoogle(), ctx = scriptLocal(google);
ctx.doGet({parameter: {}});
const api = clienteDe(ctx, google.props.get('CHAVE')), A = {dev: 'T1', nome: 'Coletor 1'}, B = {dev: 'T2', nome: 'Coletor 2'}, P = {dev: 'P1', nome: 'Painel', origem: 'painel'};
const RUA1B = site.qrDaRua('B', 1), RUA3B = site.qrDaRua('B', 3), RUA5B = site.qrDaRua('B', 5), RUA2A = site.qrDaRua('A', 2), SOM1B = js({id: 778751, name: 'SR1-3-1-2'});
const EXPED = js({id: 3000000, name: 'G-EXPEDICAO'}), I2 = ET('I2_AM1');
let serie = 0, r;
const st = (raw, zona, x) => api('stage', Object.assign({gaiola: raw, zona, uid: 'u' + (++serie)}, A, x));
const sai = (raw, x) => api('saida', Object.assign({gaiola: raw, expedicao: EXPED, uid: 'u' + (++serie)}, A, x)), che = (raw, vaga, x) => api('chegada', Object.assign({gaiola: raw, vaga, uid: 'u' + (++serie)}, A, x));
const cages = () => api('estado', P).cages, da = rota => cages().filter(c => c.r.indexOf(rota) >= 0), onde = rota => da(rota).map(c => `${c.st} ${c.side}${c.rua}${c.area}${c.pos}`).join(' | ');

r = st(I2, RUA1B);
chk('a primeira I2 entra direto na rua, sem pergunta', r.status === 'ok' && r.msg === 'I2 → Rua 1 · Lado B' && r.cage.area === 'r' && js(r.cage.r) === '["I2"]' && r.cage.g === '', r);
r = st(I2, RUA1B);
chk('a mesma etiqueta de novo na mesma rua: só a pergunta da sombra, e nada é gravado', r.status === 'confirmar' && r.motivo === 'criar-sombra' && r.msg === 'Criar sombra da I2' && r.onde === 'Rua 1 · Lado B' && r.sim === 'Criar' && r.prefer === 'sim' && da('I2').length === 1, r);
r = st(I2, RUA1B, {sombra: true, uid: 'toque-1'});
chk('Criar: a segunda gaiola da I2 vai para a sombra da rua', r.status === 'ok' && r.msg === 'I2 → Sombra da rua 1 · Lado B' && r.detalhe === '1ª sombra da I2' && onde('I2') === 'arm B1r8 | arm B1s0', [r, onde('I2')]);
const evSombra1 = r.evento;
r = st(I2, RUA1B, {sombra: true, uid: 'toque-1'});
chk('o mesmo toque reenviado (a rede caiu no meio) não cria outra', r.status === 'ok' && r.repetido === true && da('I2').length === 2, r);
for (let k = 3; k <= 9; k++) {
  const p = st(I2, RUA1B); r = st(I2, RUA1B, {sombra: true});
  chk(`gaiola ${k} da I2: pergunta de novo e vira a ${k - 1}ª sombra`, p.status === 'confirmar' && p.msg === 'Criar sombra da I2' && r.detalhe === `${k - 1}ª sombra da I2` && da('I2').length === k, [p, r]);
}
chk('na ordem de chegada, e ninguém mudou de lugar', onde('I2') === 'arm B1r8 | arm B1s0 | arm B1s1 | arm B1s2 | arm B1s3 | arm B1s4 | arm B1s5 | arm B1s6 | arm B1s7', onde('I2'));
chk('são nove gaiolas da mesma rota, e não rotas novas', api('rota', {raw: 'I2'}).resumo.total === 9 && new Set(cages().map(c => c.r.join())).size === 1, api('rota', {raw: 'I2'}));

for (const [a, rota, zona, rua] of [['U2_AM1', 'U2', RUA3B, 'Rua 3 · Lado B'], ['P4_AM1', 'P4', RUA2A, 'Rua 2 · Lado A'], ['ZK15_AM3', 'ZK15', RUA5B, 'Rua 5 · Lado B'], ['7B_AM1', '7B', RUA5B, 'Rua 5 · Lado B']]) {
  r = st(ET(a), zona); const p = st(ET(a), zona), c = st(ET(a), zona, {sombra: true});
  chk(`${rota}: o texto vem da etiqueta, sem cadastro`, r.status === 'ok' && r.msg === `${rota} → ${rua}` && p.msg === 'Criar sombra da ' + rota && p.onde === rua && c.detalhe === '1ª sombra da ' + rota, [r, p, c]);
}
r = st(I2, RUA3B); chk('rota que já está em outra rua: o aviso de sempre, antes de guardar na rua errada', r.status === 'confirmar' && r.motivo === 'outra-rua' && r.msg.startsWith('I2 já está na Rua 1 · Lado B.'), r);
r = st(I2, RUA3B, {confirmar: true}); chk('confirmou: entra na outra rua, na posição principal', r.status === 'ok' && r.cage.rua === 3 && r.cage.area === 'r', r);
r = st(I2, RUA1B); chk('a rota em duas ruas: na rua onde ela já está, só a pergunta da sombra', r.status === 'confirmar' && r.motivo === 'criar-sombra' && r.onde === 'Rua 1 · Lado B', r);
r = st(I2, SOM1B); chk('bipar a placa da sombra já cria, sem pergunta', r.status === 'ok' && r.cage.area === 's' && r.cage.rua === 1 && r.regra === 'S1', r);
r = st('{"container_id":10203040,"facility_id":"SSP25"}', RUA1B); chk('etiqueta incompleta: nada é gravado', r.status === 'bloqueado' && r.motivo === 'nao-gaiola', r);

// ===================== 3. desfazer =====================
const f0 = onde('I2'); r = st(I2, RUA1B, {sombra: true}); const ev = r.evento; r = api('desfazer', Object.assign({evento: ev}, A));
chk('Desfazer tira só a sombra criada', r.status === 'ok' && onde('I2') === f0, [f0, onde('I2')]);
chk('desfazer de novo: não há o que desfazer', api('desfazer', Object.assign({evento: ev}, A)).status === 'bloqueado', null);
r = st(I2, RUA1B); chk('a gaiola desfeita pode ser bipada de novo', r.status === 'confirmar' && r.motivo === 'criar-sombra', r);

// ===================== 4. saída e chegada: cada bip é uma gaiola da rota =====================
const id = k => da('U2')[k].id, U2 = ET('U2_AM1'); st(U2, RUA3B, {sombra: true});                    // U2: uma na rua e duas na sombra
r = sai(U2, {id: id(1)}); chk('a saída leva a gaiola do lugar que o coletor mostrou', r.status === 'ok' && r.detalhe === 'saiu da Sombra da rua 3 · Lado B' && onde('U2') === 'arm B3r8 | cam B3s0 | arm B3s1', [r, onde('U2')]);
r = sai(U2, Object.assign({id: id(1)}, B)); chk('outro coletor tinha a mesma na tela: sai outra do mesmo lugar, sem recusa', r.status === 'ok' && onde('U2') === 'arm B3r8 | cam B3s0 | cam B3s1', [r, onde('U2')]);
r = sai(U2); chk('sem lugar escolhido (bip guardado sem rede), sai a próxima da rota', r.status === 'ok' && onde('U2') === 'cam B3r8 | cam B3s0 | cam B3s1', [r, onde('U2')]);
r = sai(U2); chk('um bip a mais na saída não inventa gaiola', r.status === 'bloqueado' && r.msg === 'Todas as gaiolas da U2 já saíram.' && da('U2').length === 3, r);
r = che(U2, 5); chk('a chegada conta uma de cada vez, a que saiu primeiro', r.status === 'ok' && r.msg === 'U2 chegou na vaga 5 · 1 de 3' && onde('U2') === 'cam B3r8 | ok B3s0 | cam B3s1', [r, onde('U2')]);
che(U2, 5); r = che(U2, 5); chk('a última chegou', r.status === 'ok' && r.msg === 'U2 chegou na vaga 5 · 3 de 3', r);
r = che(U2, 5); chk('um bip a mais na chegada não inventa gaiola', r.status === 'bloqueado' && r.msg === 'Todas as gaiolas da U2 já chegaram.' && da('U2').length === 3, r);
st(ET('VT2_AM1'), RUA5B, {confirmar: true}); st(ET('VT2_AM1'), RUA5B, {sombra: true}); sai(ET('VT2_AM1'), {id: da('VT2')[1].id}); r = che(ET('VT2_AM1'), 6, {id: da('VT2')[0].id});
chk('chega a que está a caminho, mesmo que o coletor ainda não saiba da saída', r.status === 'ok' && da('VT2').map(c => c.st).join() === 'arm,ok', [r, onde('VT2')]);
// na mesma rota, uma gaiola com o QR próprio e outra só com a etiqueta: a etiqueta conta primeiro a que só tem ela
const QP3 = (() => { const g = servidor.gaiolaDoNumero(3); return js({id: g.id, name: g.name}); })(), W5 = ET('W5_AM1');
api('stage', Object.assign({gaiola: QP3, raw: 'W5', zona: RUA5B, confirmar: true}, A)); st(W5, RUA5B, {sombra: true}); api('saida', Object.assign({gaiola: QP3, expedicao: EXPED}, A)); sai(W5);
r = che(W5, 8); const r3 = api('chegada', Object.assign({gaiola: QP3, vaga: 8}, A));
chk('os dois QR na mesma rota: chegam as duas, sem recusa', r.status === 'ok' && r.cage.g === '' && r3.status === 'ok' && r3.msg === 'W5 chegou na vaga 8 · 2 de 2', [r, r3]);
api('stage', Object.assign({raw: 'N1 N2', zona: RUA5B, confirmar: true}, P)); st(ET('N1_AM1'), RUA5B, {sombra: true}); for (const c of da('N1')) api('saida', Object.assign({raw: c.r.join(' '), id: c.id}, P)); r = che(ET('N1_AM1'), 9);
chk('gaiola mista e gaiola só da rota a caminho: a etiqueta é da que só tem a rota', r.status === 'ok' && js(r.cage.r) === '["N1"]', r);
// a etiqueta é igual em todas: bipar de novo a que já chegou não pode dar baixa na que ainda está na rua
st(ET('H2_AM1'), RUA5B, {confirmar: true}); st(ET('H2_AM1'), RUA5B, {sombra: true}); sai(ET('H2_AM1')); che(ET('H2_AM1'), 6); r = che(ET('H2_AM1'), 6);
chk('nenhuma a caminho: a que está no stage só chega com a palavra de quem bipa', r.status === 'confirmar' && r.motivo === 'sem-saida' && r.msg === 'Nenhuma H2 está a caminho. Ainda tem na Sombra da rua 5 · Lado B. Ela chegou?' && r.prefer === 'nao' && da('H2').map(c => c.st).join() === 'ok,arm', [r, onde('H2')]);
r = che(ET('H2_AM1'), 6, {semSaida: true}); chk('disse que chegou: entra, como sem bip de saída', r.status === 'ok' && r.detalhe === 'sem bip de saída' && da('H2').every(c => c.st === 'ok'), r);
r = che(ET('H2_AM1'), 6, {semSaida: true}); chk('e depois disso não sobra nenhuma', r.status === 'bloqueado' && r.msg === 'Todas as gaiolas da H2 já chegaram.', r);
r = sai(ET('VT1_AM1')); chk('rota que nunca foi stageada', r.status === 'bloqueado' && r.motivo === 'gaiola-livre' && r.msg === 'A VT1 ainda não foi stageada.', r);
r = sai(I2, {expedicao: RUA1B}); chk('a saída continua pedindo o QR da expedição', r.status === 'bloqueado' && r.motivo === 'sem-expedicao', r);
r = sai(I2, {id: da('I2')[1].id}); r = api('desfazer', Object.assign({evento: evSombra1}, A));
chk('a sombra que já saiu para a vaga não se desfaz', r.status === 'bloqueado' && r.msg === 'Essa gaiola já mudou de situação; não dá para desfazer.', r);

// ===================== 5. a planilha =====================
const daAba = nome => { const a = abaDe(google, nome); return a.getRange(2, 1, a.getLastRow() - 1, a.colunas).getValues(); }, linhas = daAba('Gaiolas');
chk('a planilha guarda a rota e a etiqueta inteira', linhas[0][1] === 'I2' && linhas[0][2] === I2 && linhas[0][15] === '', linhas[0]);
chk('a sombra desfeita continua no histórico, como desfeita', linhas.some(l => l[1] === 'I2' && l[7] === 'Desfeita'), null);
chk('novo dia arquiva a etiqueta inteira', api('novoDia', P).status === 'ok' && daAba('Arquivo gaiolas').some(l => l.indexOf(I2) >= 0) && st(I2, RUA1B).cage.area === 'r', null);

// ===================== 6. os 600 QR próprios continuam como eram =====================
const QP = n => { const g = servidor.gaiolaDoNumero(n); return js({id: g.id, name: g.name}); }, sp = (n, rota, zona) => api('stage', Object.assign({gaiola: QP(n), raw: rota, zona}, A));
r = sp(1, 'VK1', RUA3B); const r2 = sp(2, 'VK1', RUA3B);
chk('QR próprio: a rota é digitada e o excedente vai sozinho para a sombra', r.status === 'ok' && r2.status === 'ok' && r2.regra === 'R3' && r2.cage.area === 's', [r, r2]);
r = sp(1, 'VK1', RUA3B); chk('QR próprio em uso: recusado como antes', r.status === 'bloqueado' && r.motivo === 'gaiola-ocupada', r);
r = st(ET('VK1_AM1'), RUA3B); chk('os dois convivem: a rota já está na rua, e o original pergunta', r.status === 'confirmar' && r.motivo === 'criar-sombra', r);
r = sai(ET('VK1_AM1')); chk('gaiola guardada com o QR próprio sai com o original', r.status === 'ok' && r.cage.g === servidor.gaiolaDoNumero(1).name, r);
r = st(ET('VC4_2'), RUA5B, {confirmar: true}); const sp1 = api('saida', Object.assign({raw: 'VC4_2', id: r.cage.id}, P)), ch1 = api('chegada', Object.assign({raw: 'VC4_2', id: r.cage.id, vaga: 9}, P));
chk('no painel, rota de formato diferente sai e chega com a conta certa', sp1.status === 'ok' && sp1.rota === 'VC4_2' && ch1.msg === 'VC4_2 chegou na vaga 9 · 1 de 1', [sp1, ch1]);
r = api('stage', Object.assign({raw: ET('VK1_AM1'), zona: RUA3B}, P)); chk('no painel, a etiqueta lida no campo da rota vale como a rota', r.status === 'ok' && r.cage.r[0] === 'VK1', r);

sp(5, 'VK5', RUA3B); r = api('chegada', Object.assign({gaiola: QP(5), vaga: 3}, A)); chk('QR próprio sem o bip de saída chega direto, como sempre: ele diz qual gaiola é', r.status === 'ok' && r.detalhe === 'sem bip de saída', r);

console.log(falhas ? `original: FALHAS: ${falhas}` : 'original: tudo certo', '· verificações ok:', ok);
process.exit(falhas ? 1 : 0);
