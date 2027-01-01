// Camada de dados: reenvio do mesmo bip (uid), estado ilegível, colunas da planilha, aparelhos conectados (no máximo 10)
// e o rastreio de cada um (na tela, fora da tela, fechou, renomear e desconectar pelo painel), e os computadores.
'use strict';
const {criarGoogle, scriptLocal, clienteDe, abaDe} = require('./gas/google');

let ok = 0, falhas = 0;
const chk = (nome, cond, got) => { if (cond) ok++; else { falhas++; console.log('FALHA', nome, JSON.stringify(got).slice(0, 300)); } };
const Z = (i, n) => `{"id":${i},"name":"${n}"}`;
const RUA3B = Z(778754, 'SR1-3-1-5'), RUA4B = Z(778756, 'SR1-3-1-7'), RUA7B = Z(778762, 'SR1-3-1-13');

function novo() {
  const google = criarGoogle(), ctx = scriptLocal(google);
  ctx.doGet({parameter: {}});
  return {google, ctx, api: clienteDe(ctx, google.props.get('CHAVE'))};
}

// ---------- reenvio do mesmo bip: devolve o que já foi feito, sem gravar de novo ----------
let {google, ctx, api} = novo();
const D = {dev: 'C1', nome: 'Coletor 1'};
const a = api('stage', Object.assign({raw: 'VC5', zona: RUA3B, uid: 'b1'}, D));
const b = api('stage', Object.assign({raw: 'VC5', zona: RUA3B, uid: 'b1'}, D));
chk('reenvio de stage: mesma mensagem e mesmo evento', b.status === 'ok' && b.repetido === true && b.msg === a.msg && b.evento === a.evento && b.cage.id === a.cage.id, b);
chk('reenvio de stage: uma gaiola só', api('estado').cages.length === 1, null);
const s1 = api('saida', Object.assign({raw: 'VC5', uid: 'b2'}, D)), s2 = api('saida', Object.assign({raw: 'VC5', uid: 'b2'}, D));
chk('reenvio de saída', s2.repetido && s2.msg === s1.msg && s2.resumo && s2.resumo.caminho === 1 && s2.rota === 'VC5', s2);
const c1 = api('chegada', Object.assign({raw: 'VC5', uid: 'b3'}, D)), c2 = api('chegada', Object.assign({raw: 'VC5', uid: 'b3'}, D));
chk('reenvio de chegada', c2.repetido && c2.msg === c1.msg && c2.resumo.chegou === 1, c2);
const st2 = api('stage', Object.assign({raw: 'VC6', zona: RUA3B, uid: 'b4'}, D));
const d1 = api('desfazer', Object.assign({evento: st2.evento, uid: 'b5'}, D)), d2 = api('desfazer', Object.assign({evento: st2.evento, uid: 'b5'}, D));
chk('reenvio de desfazer', d1.status === 'ok' && d2.status === 'ok' && d2.repetido && d2.msg === d1.msg, d2);
const eventos = abaDe(google, 'Eventos').getLastRow() - 1;
chk('reenvios não entram na aba Eventos', eventos === 5, eventos);
chk('pedir de novo sem uid é outro bip', api('stage', Object.assign({raw: 'VC7', zona: RUA4B}, D)).status === 'ok' && api('stage', Object.assign({raw: 'VC7', zona: RUA4B}, D)).regra === 'R3', null);

// o coletor pode ficar horas sem rede: o reenvio continua reconhecido depois de 400 bips de outros
api('stage', Object.assign({raw: 'VE1', zona: RUA7B, uid: 'antigo'}, D));
for (let i = 1; i <= 400; i++) api('stage', {raw: 'W' + i, zona: RUA7B, origem: 'painel', confirmar: true, uid: 'x' + i});
const ant = api('stage', Object.assign({raw: 'VE1', zona: RUA7B, uid: 'antigo'}, D));
chk('reenvio reconhecido depois de 400 bips', ant.repetido === true && ant.status === 'ok', ant);
chk('reenvio antigo não duplica', api('estado').cages.filter(c => c.r[0] === 'VE1').length === 1, null);
api('novoDia', {dev: 'P1', origem: 'painel'});
const pos = api('stage', Object.assign({raw: 'VE1', zona: RUA7B, uid: 'antigo'}, D));
chk('reenvio de ontem não vira bip de hoje', pos.repetido === true && api('estado').cages.length === 0, pos);

// ---------- estado grande atravessa os pedaços do cache e da planilha ----------
({google, ctx, api} = novo());
for (let i = 1; i <= 400; i++) api('stage', {raw: 'W' + i, zona: RUA7B, origem: 'painel', confirmar: true, nome: 'Coletor com nome comprido ' + i, uid: 'g' + i});
const pedacos = Number(google.cache.get('n')), linhasSis = abaDe(google, 'Sistema').getLastRow();
chk('estado grande usa vários pedaços', pedacos >= 3 && linhasSis >= 3, [pedacos, linhasSis]);
google.cache.clear();
const grande = api('estado');
chk('estado grande volta inteiro da planilha', grande.cages.length === 400 && grande.seq === 400, grande.cages && grande.cages.length);

// ---------- aba Sistema ilegível: nunca recomeça o dia por cima ----------
const sis = google.abas.get('Sistema'), guardado = sis.v.get('2:1');
sis.v.set('2:1', 'J:{"isto foi apagado');
google.cache.clear();
let r = api('estado');
chk('estado ilegível avisa', r.status === 'erro' && r.msg === 'Erro no Google: a aba Sistema está ilegível; nada foi gravado', r);
r = api('stage', Object.assign({raw: 'VC1', zona: RUA3B, uid: 'z1'}, D));
chk('bip com estado ilegível não grava', r.status === 'erro' && sis.v.get('2:1') === 'J:{"isto foi apagado', r);
chk('novo dia com estado ilegível não apaga', api('novoDia', {origem: 'painel'}).status === 'erro' && abaDe(google, 'Gaiolas').getLastRow() === 401, null);
sis.v.set('2:1', guardado);
chk('consertada a aba, tudo volta', api('estado').cages.length === 400, null);

// ---------- planilha: só as colunas usadas (limite de 10 milhões de células) ----------
api('novoDia', {origem: 'painel'});
const cols = ['Gaiolas', 'Eventos', 'Sistema', 'Painel', 'Arquivo gaiolas', 'Arquivo eventos'].map(n => [n, google.abas.get(n) && google.abas.get(n).colunas]);
chk('abas com as colunas certas', cols.map(c => c[1]).join() === '20,10,1,1,20,10', cols);
chk('grava tudo antes de soltar a trava', google.cont.flush >= 400, google.cont.flush);

// ---------- a gravação falha no meio: o bip não se perde, não entra duas vezes, e as abas continuam contando a mesma história ----------
// Cada falha: [nome, o pedido ao Google que falha, 1 se o que já tinha sido mandado para a planilha se perde junto]
const FALHAS = [
  ['ao escrever o evento', p => p[1] === 'acrescentar' && p[2] === 'Eventos', 0],
  ['ao escrever a gaiola', p => p[1] === 'gravar' && p[2] === 'Gaiolas', 0],
  ['ao escrever o estado', p => p[1] === 'gravar' && p[2] === 'Sistema', 0],
  ['ao terminar, e nada ficou na planilha', p => p[1] === 'flush', 1],
  ['ao terminar, com tudo já na planilha', p => p[1] === 'flush', 0],
];
/** O próximo pedido que combina com "qual" falha, uma vez só. */
function falhar(google, qual, perde) {
  const ja = google.executarJa, antes = [...google.abas.values()].map(a => [a, new Map(a.v)]);
  google.executarJa = (p, q) => {
    if (!qual(p)) return ja(p, q);
    google.executarJa = ja; if (perde) for (const [a, v] of antes) a.v = v;
    throw new Error('Falha do serviço: Planilhas');
  };
}
const contas = g => ({
  eventos: g.valores('Eventos').slice(1).map(l => l[0] + ' ' + l[3]).join(), gaiolas: g.valores('Gaiolas').slice(1).map(l => l[0] + ' ' + l[1]).join(),
});
for (const [nome, qual, perde] of FALHAS) for (const meio of [false, true]) {
  ({google, ctx, api} = novo()); const quando = `a gravação falha ${nome}${meio ? ', e outro aparelho bipa antes do reenvio' : ''}`;
  api('stage', Object.assign({raw: 'VC5', zona: RUA3B, uid: 'f1'}, D)); falhar(google, qual, perde);
  const b2 = Object.assign({raw: 'VE6', zona: RUA4B, uid: 'f2'}, D), erro = api('stage', b2);
  chk(`${quando}: o aparelho fica sabendo`, erro.status === 'erro' && api('estado').cages.length === 1, erro);
  if (meio) api('stage', {raw: 'VK7', zona: RUA7B, uid: 'f3', dev: 'C2', nome: 'Coletor 2'});
  const de = api('stage', b2), c = contas(google), certo = meio ? ['1 VC5,2 VK7,3 VE6', '1 VC5,2 VK7,3 VE6'] : ['1 VC5,2 VE6', '1 VC5,2 VE6'];
  chk(`${quando}: o reenvio grava uma vez em cada aba`, de.status === 'ok' && !de.repetido && c.eventos === certo[0] && c.gaiolas === certo[1], [de, c]);
  google.cache.clear(); chk(`${quando}: e continua lá quando o cache some`, api('estado').cages.length === (meio ? 3 : 2), null);
}
({google, ctx, api} = novo());
api('stage', Object.assign({raw: 'VC5', zona: RUA3B, uid: 'n1'}, D)); falhar(google, p => p[1] === 'flush', 1);
chk('novo dia que não foi gravado não aparece como feito', api('novoDia', {origem: 'painel'}).status === 'erro' && api('estado').cages.length === 1, api('estado').cages);
chk('e de novo, começa o dia', api('novoDia', {origem: 'painel'}).status === 'ok' && api('estado').cages.length === 0 && contas(google).gaiolas === '', contas(google));
// O novo dia falha em cada ponto, com e sem um bip antes da nova tentativa: cada linha vai uma vez para o arquivo, com a situação mais nova
const FALHAS_DIA = [
  ['ao copiar os eventos', p => p[1] === 'gravar' && p[2] === 'Arquivo eventos' && p[3] > 1, 0],
  ['ao limpar os eventos', p => p[1] === 'limpar' && p[2] === 'Eventos', 0],
  ['ao copiar as gaiolas', p => p[1] === 'gravar' && p[2] === 'Arquivo gaiolas' && p[3] > 1, 0],
  ['ao limpar as gaiolas', p => p[1] === 'limpar' && p[2] === 'Gaiolas', 0],
  ['ao escrever o estado', p => p[1] === 'gravar' && p[2] === 'Sistema', 0],
  ['ao terminar, e nada ficou na planilha', p => p[1] === 'flush', 1],
  ['ao terminar, com tudo já na planilha', p => p[1] === 'flush', 0],
];
for (const [nome, qual, perde] of FALHAS_DIA) for (const meio of [false, true]) {
  ({google, ctx, api} = novo()); const quando = `o novo dia falha ${nome}${meio ? ', e alguém bipa antes da nova tentativa' : ''}`, P = {origem: 'painel'};
  const relogio = ctx.agora; let passou = 0; ctx.agora = () => relogio() + passou;
  api('stage', Object.assign({raw: 'VC9', zona: RUA3B, uid: 'd0'}, D)); api('novoDia', P); passou = 864e5;      // ontem: os números das gaiolas recomeçam, e o que já estava no arquivo não muda
  api('stage', Object.assign({raw: 'VC5', zona: RUA3B, uid: 'd1'}, D)); api('stage', Object.assign({raw: 'VE6', zona: RUA4B, uid: 'd2'}, D));
  falhar(google, qual, perde); const erro = api('novoDia', P); passou += 6e4;
  if (meio) { api('saida', Object.assign({raw: 'VC5', uid: 'd3'}, D)); api('stage', Object.assign({raw: 'VK7', zona: RUA7B, uid: 'd4'}, D)); }
  const de = api('novoDia', P), eventos = google.valores('Arquivo eventos').slice(1).map(l => l[3]).join(), gaiolas = google.valores('Arquivo gaiolas').slice(1).map(l => l[1] + (l[10] ? ' saiu' : '')).join();
  chk(`${quando}: cada linha uma vez no arquivo`, erro.status === 'erro' && de.status === 'ok' && eventos === (meio ? 'VC9,VC5,VE6,VC5,VK7' : 'VC9,VC5,VE6') && gaiolas === (meio ? 'VC9,VC5 saiu,VE6,VK7' : 'VC9,VC5,VE6'), [erro.status, eventos, gaiolas]);
  chk(`${quando}: e o dia começa limpo`, api('estado').cages.length === 0 && contas(google).gaiolas === '' && contas(google).eventos === '', contas(google));
}

// ---------- planilha de antes do QR da gaiola: ganha as colunas novas no fim, sem tirar nada do lugar ----------
({google, ctx, api} = novo());
api('stage', Object.assign({raw: 'VC5', zona: RUA3B, uid: 'v1'}, D));
for (const [n, k] of [['Gaiolas', 3], ['Eventos', 1]]) {                 // como a planilha ficou naquela versão
  const x = google.abas.get(n);
  for (const key of [...x.v.keys()]) if (+key.split(':')[1] > x.colunas - k) x.v.delete(key);
  x.colunas -= k;
}
api('stage', Object.assign({raw: 'VC6', zona: RUA3B, uid: 'v2'}, D));
const gv = abaDe(google, 'Gaiolas'), ev = abaDe(google, 'Eventos');
chk('aba antiga ganha as colunas novas', gv.colunas === 20 && ev.colunas === 10 && gv.getRange(1, 16, 1, 5).getValues()[0].join() === 'QR da gaiola,Vaga,Finalizada,Onda,Correção'
  && ev.getRange(1, 10).getValues()[0][0] === 'QR da gaiola', [gv.colunas, ev.colunas, gv.getRange(1, 1, 1, gv.colunas).getValues()[0]]);
chk('a coluna nova da hora já nasce com o formato das outras, e a da correção, como texto', google.abas.get('Gaiolas').fmt.get('c18') === 'dd/MM HH:mm:ss' && google.abas.get('Gaiolas').fmt.get('c20') === '@', [...google.abas.get('Gaiolas').fmt]);
chk('as colunas antigas ficam no lugar', gv.getRange(2, 2).getValues()[0][0] === 'VC5' && gv.getRange(3, 2).getValues()[0][0] === 'VC6' && ev.getRange(3, 4).getValues()[0][0] === 'VC6', null);
const arq = api('novoDia', {origem: 'painel'});
chk('novo dia arquiva a aba antiga', arq.status === 'ok' && abaDe(google, 'Arquivo gaiolas').getLastRow() === 3 && abaDe(google, 'Arquivo gaiolas').colunas === 20, arq);
// o script novo colado no meio do dia: a planilha estava com 17 colunas, e as gaiolas não têm a hora do fim nem a onda
({google, ctx, api} = novo());
{
  const P = {dev: 'P1', nome: 'Painel', origem: 'painel'}, id = api('stage', Object.assign({raw: 'VX4', zona: RUA3B}, D)).cage.id; api('chegada', Object.assign({raw: 'VX4', id, vaga: 20}, P)); const x = google.abas.get('Gaiolas'); for (const k of [...x.v.keys()]) if (+k.split(':')[1] > 17) x.v.delete(k); x.colunas = 17; x.fmt.delete('c18');
  const f = api('finalizar', Object.assign({rota: 'VX4', vaga: 20}, P)); chk('script novo no meio do dia: finaliza, e a aba ganha as colunas da hora e da onda', f.status === 'ok' && x.colunas === 20 && x.v.get('1:19') === 'Onda' && x.v.get('2:19') === 1 && x.v.get('1:18') === 'Finalizada' && typeof (x.v.get('2:18') || {}).getTime === 'function' && x.v.get('2:17') === 20 && x.fmt.get('c18') === 'dd/MM HH:mm:ss', [f, x.colunas]);
}

// ---------- aparelhos conectados ----------
({google, ctx, api} = novo());
api('estado', {dev: 'C1', origem: 'coletor', nome: 'Coletor 1'});
api('estado', {dev: 'C2', origem: 'coletor', nome: 'Coletor 2'});
api('estado', {dev: 'P1', origem: 'painel'});
chk('conta coletores, não o painel', api('estado').devs === 2, api('estado').devs);
chk('consulta rápida também conta', api('estado', {desde: 0}).devs === 2, null);
r = api('estado', {desde: ''}); chk('desde vazio traz o estado inteiro', Array.isArray(r.cages) && !r.igual, r);
const velho = ctx.agora; ctx.agora = () => velho() + 91000;
api('estado', {dev: 'C3', origem: 'coletor'});
chk('quem sumiu há 90 s sai da conta dos online (fica como sem sinal)', api('estado').devs === 1 && api('estado').aps.filter(x => x.st === 'sinal').length === 2, api('estado').aps);
ctx.agora = velho;
chk('cada aparelho tem a sua entrada no cache', google.cache.has('dv:C1') && google.cache.has('dv:C2') && !google.cache.has('dv:P1'), [...google.cache.keys()]);

// ---------- no máximo 10 aparelhos conectados (coletores e celulares; o painel não conta) ----------
({google, ctx, api} = novo());
for (let i = 1; i <= 10; i++) api('estado', {dev: 'L' + i, origem: 'coletor', nome: 'Aparelho ' + String(i).padStart(2, '0'), tipo: i <= 7 ? 'coletor' : 'celular', modo: i % 2 ? 'stage' : 'chegada'});
let est10 = api('estado');
chk('dez conectados: o painel recebe nome, tipo e modo de cada um', est10.devs === 10 && est10.aps.length === 10 && est10.aps.filter(x => x.ti === 'celular').length === 3
  && est10.aps[0].n === 'Aparelho 01' && est10.aps[0].ti === 'coletor' && est10.aps[0].m === 'stage' && est10.aps[1].m === 'chegada', est10.aps);
r = api('estado', {dev: 'L11', origem: 'coletor', nome: 'Aparelho 11'});
chk('o 11º espera a vez', r.status === 'erro' && r.motivo === 'limite' && r.msg.startsWith('Já tem 10 aparelhos conectados, o máximo.'), r);
r = api('stage', {raw: 'VC1', zona: RUA3B, dev: 'L11', origem: 'coletor', uid: 'l11'});
chk('e não grava até entrar', r.status === 'erro' && r.motivo === 'limite' && !api('estado').cages.length, r);
chk('o painel não conta e continua entrando', Array.isArray(api('estado', {dev: 'P1', origem: 'painel'}).cages), null);
chk('quem já está conectado continua bipando', api('stage', {raw: 'VC1', zona: RUA3B, dev: 'L1', origem: 'coletor', uid: 'l1'}).status === 'ok', null);
chk('a resposta rápida também traz a lista', api('estado', {desde: api('estado').seq}).aps.length === 10, null);
const antes91 = ctx.agora; ctx.agora = () => antes91() + 91000;
r = api('estado', {dev: 'L11', origem: 'coletor', nome: 'Aparelho 11'});
chk('quem ficou 90 s parado libera a vaga: o 11º entra; os parados ficam como sem sinal', Array.isArray(r.cages) && r.devs === 1
  && r.aps.find(x => x.id === 'L11').st === 'online' && r.aps.filter(x => x.st === 'sinal').length === 10 && r.aps.find(x => x.id === 'L1').n === 'Aparelho 01', r.aps.map(x => x.id + ':' + x.st + ':' + x.n));
ctx.agora = antes91;

// ---------- rastreio dos aparelhos: na tela, fora da tela, fechou, renomear e desconectar pelo painel; computadores ----------
({google, ctx, api} = novo());
const CO = {dev: 'K1', origem: 'coletor', nome: 'Coletor 1', tipo: 'coletor', modo: 'stage', nt: 1000};
const PN = {dev: 'P9', origem: 'painel', pc: 'PC1'};
api('estado', CO);
api('estado', {dev: 'K2', origem: 'coletor', nome: 'Celular 2', tipo: 'celular', modo: 'chegada'});
api('estado', PN); api('estado', {dev: 'P8', origem: 'painel', pc: 'PC1'}); api('estado', {dev: 'P7', origem: 'painel', pc: 'PC2'});
let e1 = api('estado', PN);
chk('dois computadores (duas abas no mesmo navegador contam um)', e1.pcs === 2, e1.pcs);
r = api('presenca', {dev: 'K2', origem: 'coletor', ev: 'fora'});
e1 = api('estado', PN);
chk('saiu da tela: fica como fora da tela e sai da conta dos online', r.status === 'ok' && e1.aps.find(x => x.id === 'K2').st === 'fora' && e1.devs === 1, e1.aps);
api('estado', {dev: 'K2', origem: 'coletor', nome: 'Celular 2', tipo: 'celular', modo: 'chegada', vis: 1});
chk('voltou para a tela: online de novo', api('estado', PN).aps.find(x => x.id === 'K2').st === 'online', null);
api('stage', Object.assign({raw: 'VC1', zona: RUA3B, uid: 'k1a'}, CO));
let k1 = api('estado', PN).aps.find(x => x.id === 'K1');
chk('o painel vê o que o aparelho faz: modo, último bip e quantos bips', k1.m === 'stage' && k1.b === 1 && k1.u.msg === 'VC1 → Rua 3 · Lado B' && k1.ti === 'coletor', k1);
const saiu = api('saida', Object.assign({raw: 'VC1', uid: 'k1s'}, CO, {modo: 'saida'}));
k1 = api('estado', PN).aps.find(x => x.id === 'K1');
chk('saída: conta o bip e guarda de onde a gaiola saiu (para o "faltam" do painel)', saiu.status === 'ok' && k1.b === 2 && !!k1.sa && k1.sa.side === 'B' && k1.sa.rua === 3
  && k1.sa.r.join() === 'VC1' && k1.sa.dia === api('estado').dia, k1);
r = api('desfazer', Object.assign({evento: saiu.evento, uid: 'k1u'}, CO));
k1 = api('estado', PN).aps.find(x => x.id === 'K1');
chk('Desfazer não conta como bip e não apaga a última saída', r.status === 'ok' && k1.b === 2 && !!k1.sa && k1.sa.rua === 3, [r.msg, k1]);
const antes25 = ctx.agora; ctx.agora = () => antes25() + 25000;
api('estado', CO);
chk('a última saída fica guardada quando o aparelho só consulta', api('estado', PN).aps.find(x => x.id === 'K1').sa.rua === 3, null);
ctx.agora = antes25;
r = api('renomear', Object.assign({alvo: 'K1', nome: '  Coletor   Lado A '}, PN));
chk('renomear pelo painel', r.status === 'ok' && r.aps.find(x => x.id === 'K1').n === 'Coletor Lado A', r);
const eu1 = api('estado', CO).eu;
chk('o coletor recebe o nome novo na próxima consulta', !!eu1 && eu1.n === 'Coletor Lado A' && eu1.nt > 1000, eu1);
const euBip = api('gaiola', Object.assign({raw: 'VC2'}, CO)).eu, euStage = api('stage', Object.assign({raw: 'VC2', zona: RUA3B, uid: 'k1b'}, CO)).eu;
chk('e também na resposta de cada bip (leitura e gravação)', !!euBip && euBip.n === 'Coletor Lado A' && !!euStage && euStage.n === 'Coletor Lado A', [euBip, euStage]);
chk('a resposta ao painel não leva nome de aparelho', !('eu' in api('estado', PN)) && !('eu' in r), r);
r = api('renomear', Object.assign({alvo: 'K1', nome: 'Coletor Lado A'}, PN));
chk('renomear com o mesmo nome não muda nada', r.status === 'ok' && api('estado', CO).eu.nt === eu1.nt, null);
api('estado', Object.assign({}, CO, {nome: 'Coletor Doca 2', nt: eu1.nt + 5}));
chk('renomeado depois no próprio coletor: vale o mais recente', api('estado', PN).aps.find(x => x.id === 'K1').n === 'Coletor Doca 2', null);
api('estado', Object.assign({}, CO, {nome: 'Nome velho', nt: eu1.nt - 5}));
chk('pedido atrasado com um nome mais velho não volta o nome', api('estado', PN).aps.find(x => x.id === 'K1').n === 'Coletor Doca 2', null);
chk('só o painel renomeia', api('renomear', Object.assign({alvo: 'K1', nome: 'X'}, CO)).status === 'erro', null);
r = api('desligar', Object.assign({alvo: 'K2'}, PN));
chk('desconectar pelo painel: some da lista na hora', r.status === 'ok' && !r.aps.some(x => x.id === 'K2'), r.aps);
r = api('estado', {dev: 'K2', origem: 'coletor', nome: 'Celular 2'});
chk('e o aparelho recebe a ordem de fechar', r.status === 'erro' && r.motivo === 'desligado', r);
chk('aberto de novo, ele entra', Array.isArray(api('estado', {dev: 'K2', origem: 'coletor', nome: 'Celular 2'}).cages), null);
api('presenca', {dev: 'K2', origem: 'coletor', ev: 'sair'});
chk('fechou o coletor: some da lista na hora', !api('estado', PN).aps.some(x => x.id === 'K2'), null);
api('presenca', {dev: 'P7', origem: 'painel', pc: 'PC2', ev: 'sair'});
chk('fechou o painel: o computador sai da conta', api('estado', PN).pcs === 1, null);
const regA = abaDe(google, 'Aparelhos'), linhasA = regA.getRange(2, 1, regA.getLastRow() - 1, 5).getValues().map(l => `${l[1]} ${l[4]}`);
chk('aba Aparelhos: conectou, saiu e voltou da tela, renomeado (painel e aparelho), desconectado e fechou', ['K1 Conectou', 'K2 Saiu da tela', 'K2 Voltou para a tela', 'K1 Renomeado no painel (antes: Coletor 1)',
  'K1 Renomeado no aparelho (antes: Coletor Lado A)', 'K2 Desconectado pelo painel', 'K2 Fechou o coletor'].every(x => linhasA.includes(x)), linhasA);
chk('aba Aparelhos: o mesmo nome não vira linha', linhasA.filter(x => x.startsWith('K1 Renomeado')).length === 2, linhasA);

// ---------- novo dia: a hora em que o dia começou, bip guardado de antes fica fora, aparelhos zerados ----------
({google, ctx, api} = novo());
const ZC = {dev: 'Z1', origem: 'coletor', nome: 'Zebra', tipo: 'coletor', modo: 'saida'};
api('stage', Object.assign({raw: 'VC1', zona: RUA3B, uid: 'z1'}, ZC));
api('saida', Object.assign({raw: 'VC1', uid: 'z2'}, ZC));
chk('antes do primeiro novo dia, o estado não tem hora de início', api('estado').ini === 0, api('estado').ini);
const antesDoDia = ctx.agora(), relogio = ctx.agora;
ctx.agora = () => relogio() + 1000;
const nd = api('novoDia', {dev: 'P1', origem: 'painel'}), ini = api('estado').ini;
chk('novo dia marca a hora em que o dia começou (vai no estado)', nd.status === 'ok' && ini > antesDoDia && nd.estado.ini === ini, [ini, antesDoDia]);
const z1 = api('estado', {dev: 'P1', origem: 'painel'}).aps.find(x => x.id === 'Z1');
chk('novo dia zera os bips, o último bip e a última saída de cada aparelho', !!z1 && z1.b === 0 && !z1.u && !z1.sa, z1);
r = api('stage', Object.assign({raw: 'VC2', zona: RUA3B, uid: 'z3', t0: antesDoDia}, ZC));
chk('bip guardado no coletor desde antes do novo dia fica fora', r.status === 'bloqueado' && r.motivo === 'outro-dia' && r.msg === 'Bip de antes do novo dia: ficou fora.' && !api('estado').cages.length, r);
r = api('stage', Object.assign({raw: 'VC2', zona: RUA3B, uid: 'z4', t0: ini + 5}, ZC));
chk('bip guardado depois do novo dia entra', r.status === 'ok' && api('estado').cages.length === 1, r);
chk('bip na hora (sem t0) entra', api('stage', Object.assign({raw: 'VC3', zona: RUA3B, uid: 'z5'}, ZC)).status === 'ok', null);
ctx.agora = relogio;

console.log(falhas ? `dados: FALHAS: ${falhas}` : 'dados: tudo certo', '· verificações ok:', ok);
process.exit(falhas ? 1 : 0);
