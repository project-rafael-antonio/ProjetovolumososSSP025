/** @OnlyCurrentDoc */
/*
 * VOLUMOSO · API da planilha: stage zones, saída para a vaga e chegada com baixa
 *
 * Este script fica anexado à planilha "Volumoso" e é publicado como App da Web
 * (executar como: eu · quem pode acessar: qualquer pessoa). Ele NÃO tem tela:
 * recebe o bip do site (GitHub Pages), aplica as regras com trava e devolve JSON.
 *
 *   GET  ?a=estado&k=CHAVE&desde=SEQ     estado do dia (resposta mínima se nada mudou)
 *   GET  ?a=rota&k=CHAVE&raw=ETIQUETA    onde a rota está agora
 *   GET  ?a=gaiola&k=CHAVE&raw=QR         o que o QR de uma gaiola diz agora (rota, onde, situação)
 *   GET  ?a=ping[&k=CHAVE]               teste de vida; diz se a chave vale
 *   POST {a, k, uid, dados}               corpo em texto (Content-Type: text/plain)
 *        a = stage | saida | chegada | finalizar | corrigir | anotar | desfazer | novoDia | trocarChave
 *
 * Abas que o sistema cria nesta planilha:
 *   Painel           o link do painel, já com a chave (não compartilhe)
 *   Gaiolas          uma linha por gaiola do dia (onde está, saída, chegada, QR da gaiola, vaga, a hora em que a rota foi finalizada, a onda e a correção)
 *   Eventos          uma linha por bip: quem, quando, onde
 *   Arquivo gaiolas  os dias anteriores, guardados pelo "Começar novo dia"
 *   Arquivo eventos  idem, para os bips
 *   Sistema          uso interno (fica oculta); não edite
 */
var VERSAO = '3.16';

// Endereço do site no GitHub Pages. Serve só para escrever o link do painel na aba "Painel".
var SITE = 'https://project-rafael-antonio.github.io/ProjetovolumososSSP025/';

// ============================================================================================================
// Stage zones fixos — exatamente os registros dos QR das placas ({"id":778744,"name":"SR1-3-1-1"}). NÃO ALTERAR.
// ============================================================================================================
var _B = [[1, 778744, 'SR1-3-1-1', 778751, 'SR1-3-1-2'], [2, 778752, 'SR1-3-1-3', 778753, 'SR1-3-1-4'],
          [3, 778754, 'SR1-3-1-5', 778755, 'SR1-3-1-6'], [4, 778756, 'SR1-3-1-7', 778757, 'SR1-3-1-8'],
          [5, 778758, 'SR1-3-1-9', 778759, 'SR1-3-1-10'], [6, 778760, 'SR1-3-1-11', 778761, 'SR1-3-1-12'],
          [7, 778762, 'SR1-3-1-13', 778763, 'SR1-3-1-14']];
var _A_RUAS = [[1, 778764, 'SR1-3-1-15'], [2, 778766, 'SR1-3-1-17'], [3, 778768, 'SR1-3-1-19'], [4, 778770, 'SR1-3-1-21'],
               [5, 778772, 'SR1-3-1-23'], [6, 778774, 'SR1-3-1-25'], [7, 778776, 'SR1-3-1-27']];
var _A_SOMBRA = [778765, 'SR1-3-1-16'];
var _TVS = [[778779, 'SR1-3-1-30', 'A1'], [778781, 'SR1-3-1-32', 'A2'], [778783, 'SR1-3-1-34', 'A3'], [778785, 'SR1-3-1-36', 'A4'],
            [778787, 'SR1-3-1-38', 'A5'], [778789, 'SR1-3-1-40', 'A6'], [778791, 'SR1-3-1-42', 'A7'], [778793, 'SR1-3-1-44', 'A8'],
            [778795, 'SR1-3-1-46', 'A9'], [778778, 'SR1-3-1-29', 'B1'], [778780, 'SR1-3-1-31', 'B2'], [778782, 'SR1-3-1-33', 'B3'],
            [778784, 'SR1-3-1-35', 'B4'], [778786, 'SR1-3-1-37', 'B5'], [778788, 'SR1-3-1-39', 'B6'], [778790, 'SR1-3-1-41', 'B7'],
            [778792, 'SR1-3-1-43', 'B8'], [778794, 'SR1-3-1-45', 'Revisar caso'], [778796, 'SR1-3-1-47', 'Revisar caso']];
var ZONAS = (function () {
  var z = [];
  _B.forEach(function (b) {
    z.push({id: b[1], name: b[2], tipo: 'rua', lado: 'B', rua: b[0], label: 'Rua ' + b[0] + ' · Lado B'});
    z.push({id: b[3], name: b[4], tipo: 'sombra', lado: 'B', rua: b[0], label: 'Sombra da rua ' + b[0] + ' · Lado B'});
  });
  _A_RUAS.forEach(function (a) { z.push({id: a[1], name: a[2], tipo: 'rua', lado: 'A', rua: a[0], label: 'Rua ' + a[0] + ' · Lado A'}); });
  z.push({id: _A_SOMBRA[0], name: _A_SOMBRA[1], tipo: 'sombra-area', lado: 'A', rua: null, label: 'Área de sombras · Lado A'});
  _TVS.forEach(function (t) { z.push({id: t[0], name: t[1], tipo: 'tv', lado: null, rua: null, label: 'Área de TVs · ' + t[2]}); });
  return z;
})();
var Z_NOME = {}, Z_ID = {};
ZONAS.forEach(function (z) { Z_NOME[z.name] = z; Z_ID[z.id] = z; });

/** Identifica o stage zone pelo conteúdo do QR (tolerante a teclado do coletor trocando aspas e chaves). */
function zonaDe(raw) {
  var s = String(raw == null ? '' : raw).trim(), o = null;
  if (ORIGINAL_RE.test(s)) return null;             // QR original: nenhum número dele é lido como placa
  try { o = JSON.parse(s); } catch (e) { o = null; }
  if (o && typeof o === 'object') {
    if (Z_NOME[o.name]) return Z_NOME[o.name];
    if (typeof o.id === 'number' && Z_ID[o.id]) return Z_ID[o.id];
  }
  var m = s.toUpperCase().match(/SR\d+-\d+-\d+-\d+/);
  if (m && Z_NOME[m[0]]) return Z_NOME[m[0]];
  var re = /(?:^|\D)(77\d{4})(?!\d)/g, k;
  while ((k = re.exec(s))) if (Z_ID[+k[1]]) return Z_ID[+k[1]];
  return null;
}

/** Um QR de stage zone, mesmo um que não é do volumoso (ex.: SR1-3-1-26): nunca é rota nem gaiola. */
function pareceZona(raw) { return !!zonaDe(raw) || /SR\d+-\d+-\d+-\d+/.test(String(raw == null ? '' : raw).toUpperCase()); }

// ============================================================================================================
// QR original: a etiqueta que a operação já cola em cada gaiola. {"container_id":10203040,"facility_id":"SSP25","assignment":"I7_AM1"}
//   - Só o assignment vale: a rota e, depois do último "_", o ciclo. Na etiqueta impressa a rota vem em letra grande e o ciclo em letra pequena:
//     I7_AM1 é a rota I7. Só sai o que tem cara de ciclo (até quatro letras e dois números); na dúvida, o texto fica inteiro. Não existe lista
//     de rotas: uma identificação que nunca apareceu vale do mesmo jeito.
//   - Ele diz a rota, e não qual das gaiolas é: a operação reimprime a mesma etiqueta, com o mesmo container_id, para todas as gaiolas da rota.
//     Quem conta as gaiolas é o trabalho: na mesma rua, cada bip a mais só vira outra gaiola quando a pessoa toca em "Criar" (d.sombra).
//   - A etiqueta inteira fica guardada na coluna "Etiqueta lida".
// O site tem um espelho em js/etiqueta.js; testes/original.test.js compara os dois. Mudou aqui, mude lá.
// ============================================================================================================
var ORIGINAL_RE = /ontainer.?id|ssignment/i;    // sem a primeira letra: o leitor em modo teclado pode trocá-la por uma com acento
var CICLO_RE = /^(.+)_[A-Z]{1,4}\d{0,2}$/;      // AM1, PM2, SD

/** Lê o QR original: {rota, etiqueta: o assignment inteiro}. Sem assignment, ou cortado no meio: {erro: true}. Outro QR qualquer: null. */
function originalDe(raw) {
  var s = String(raw == null ? '' : raw).trim(), o = null, et = '';
  if (!ORIGINAL_RE.test(s)) return null;
  try { o = JSON.parse(s); } catch (e) { o = null; }
  if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { if (k.toLowerCase() === 'assignment' && /^(string|number)$/.test(typeof o[k])) et = o[k]; });
  else {                                          // modo teclado: aspas, chaves, dois-pontos e o "_" podem chegar trocados, e o acento cola na vogal seguinte
    var t = s.replace(/[Çç]/g, ':').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(), sep = /(?:ONTAINER|ACILITY)(.?)ID/.exec(t);
    if (sep && sep[1]) t = t.split(sep[1]).join('_');
    var m = t.split('SSIGNMENT').length === 2 && /SSIGNMENT[^A-Z0-9]+([A-Z0-9][A-Z0-9._/-]*)[^A-Z0-9._/-][^A-Z0-9]*(?:$|[A-Z]?(?:ONTAINER|ACILITY))/.exec(t);      // o valor só vale fechado, e com o fim da etiqueta ou outro campo dela depois: leitura cortada no meio, ou emendada na próxima, não vira outra rota
    if (m && !(sep && !sep[1])) et = m[1];        // o "_" sumiu: não dá para separar a rota do ciclo
  }
  et = String(et == null ? '' : et).replace(/\s+/g, ' ').trim().toUpperCase();
  return !/^[A-Z0-9]/.test(et) || et === 'NULL' || et.length > 40 || /["'{}<>\\]/.test(et) ? {erro: true} : {rota: et.replace(CICLO_RE, '$1').trim(), etiqueta: et};
}

// ============================================================================================================
// Etiqueta da gaiola: ÚNICO lugar que decide como ler a etiqueta. Ela é guardada crua; a rota é extraída quando
// possível (VC5, "VX6 VX7", {"rota":"VC5"}, "ROTA VC5 …"). Nada de biblioteca de letras ou rotas: o stage zone
// define o sistema. O coletor tem um espelho em js/etiqueta.js, só para mostrar a rota antes da resposta;
// o teste testes/etiqueta.test.js confere que os dois leem igual. Mudou aqui, mude lá.
// ============================================================================================================
var ROTA_RE = /^[A-Z]{1,4}\d{1,4}$/;            // uma rota: 1 a 4 letras e 1 a 4 números (VC5, VS13, XPT30)
var CHAVES = ['rota', 'route', 'routeid', 'route_id', 'routename', 'name', 'nome', 'codigo', 'code', 'label', 'id'];  // campos preferidos numa etiqueta em JSON, nesta ordem

function rotaEm(o) {
  if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) { var r = rotaEm(o[i]); if (r) return r; } return null; }
  if (!o || typeof o !== 'object') return null;
  var ks = Object.keys(o).sort(function (a, b) {
    var pa = CHAVES.indexOf(a.toLowerCase()), pb = CHAVES.indexOf(b.toLowerCase());
    return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);
  });
  for (var j = 0; j < ks.length; j++) { var v = o[ks[j]]; if (typeof v === 'string' && ROTA_RE.test(v.trim().toUpperCase())) return v.trim().toUpperCase(); }
  for (var k = 0; k < ks.length; k++) { var r2 = rotaEm(o[ks[k]]); if (r2) return r2; }
  return null;
}

/** Lê a etiqueta crua e devolve as rotas dela (até 4 numa gaiola mista). */
function lerEtiqueta(raw) {
  var s = String(raw == null ? '' : raw).trim(), og = originalDe(s);
  if (og) return og.erro ? [] : [og.rota];
  var toks = s.toUpperCase().split(/[\s,;·|]+/).filter(function (t) { return t; });
  if (toks.length && toks.length <= 4 && toks.every(function (t) { return ROTA_RE.test(t); })) {
    return toks.filter(function (t, i) { return toks.indexOf(t) === i; });
  }
  try { var r = rotaEm(JSON.parse(s)); if (r) return [r]; } catch (e) {}
  var m = s.toUpperCase().match(/(?:^|[^A-Z0-9])([A-Z]{1,4}\d{1,4})(?![A-Z0-9])/);
  if (m) return [m[1]];
  return s ? [s.slice(0, 40)] : [];
}

function letraDe(rota) { var m = /^([A-Z]+)\d+$/.exec(rota || ''); return m ? m[1] : null; }

function rotulo(rs) {
  if (!rs || rs.length < 2) return (rs && rs[0]) || '?';
  var p = letraDe(rs[0]);
  if (p && rs.every(function (x) { return letraDe(x) === p; })) return p + rs.map(function (x) { return x.slice(p.length); }).join('·');
  return rs.join('·');
}

// ============================================================================================================
// QR próprios das gaiolas (os 600 de antes do QR original, que continuam valendo) e QR da expedição: são nossos e nunca se
// confundem com a etiqueta do cliente nem com stage zone.
// QR de gaiola: {"id":1031908,"name":"G-2Z76X"}. O código é "G-" e mais 5 símbolos, sem 0, 1, I e O.
//   - O primeiro símbolo é um algarismo, então o código nunca parece rota.
//   - O último confere os outros e pega erro de digitação.
//   - Os códigos saem de um embaralhamento fixo dos números 1 a GAIOLAS, então dá para conferir sem lista.
//   - O id é o mesmo embaralhamento em número. Se o id vier junto, tem de bater com o código.
// O site tem um espelho em js/etiqueta.js e qr/gerar.js usa estas funções para gerar os QR. Mudou aqui, mude lá.
// ============================================================================================================
var MAX_APARELHOS = 10;                        // coletores e celulares ao mesmo tempo (o painel não conta): mais que isso, a planilha fica lenta
var GAIOLAS = 600;                       // quantos QR de gaiola existem (para ter mais: aumente aqui e lá, e gere de novo)
var VAGAS = 64;                          // vagas da expedição (os corredores ficam em js/dados.js)
var G_ALF = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', G_MOD = 262144, G_K = 120243, G_KINV = 57723, G_C = 173809, G_ID = 1000000;
var EXPEDICAO = {id: 3000000, name: 'G-EXPEDICAO'};   // o QR da expedição: um conteúdo só, quantas cópias quiser

function gConfere(v) { return (v[0] + 3 * v[1] + 5 * v[2] + 7 * v[3] + 11) % 32; }

/** O QR da gaiola número n (1 a GAIOLAS): {id, name}. */
function gaiolaDoNumero(n) {
  var b = (n * G_K + G_C) % G_MOD, v = [b >> 15, (b >> 10) & 31, (b >> 5) & 31, b & 31];
  return {id: G_ID + b, name: 'G-' + v.map(function (x) { return G_ALF.charAt(x); }).join('') + G_ALF.charAt(gConfere(v))};
}

/** O QR (ou o código digitado à mão) é de uma gaiola? QR próprio: {codigo, id}. QR original: {codigo: '', rota, etiqueta}. Senão, null. */
function gaiolaDe(raw) {
  var s = String(raw == null ? '' : raw).toUpperCase().replace(/\s+/g, ''), og = originalDe(raw);
  if (og) return og.erro ? null : {codigo: '', rota: og.rota, etiqueta: og.etiqueta};
  var m = /(?:^|[^A-Z0-9])G-?([2-9][2-9A-HJ-NP-Z]{4})(?![A-Z0-9])/.exec(s);
  if (!m) return null;
  var v = m[1].split('').map(function (ch) { return G_ALF.indexOf(ch); });
  if (gConfere(v) !== v[4]) return null;
  var b = v[0] * 32768 + v[1] * 1024 + v[2] * 32 + v[3], n = (b - G_C + G_MOD) % G_MOD * G_KINV % G_MOD;
  if (n < 1 || n > GAIOLAS) return null;
  var id = /"?ID"?:"?(\d+)/.exec(s);
  if (id && Number(id[1]) !== G_ID + b) return null;
  return {codigo: 'G-' + m[1], id: G_ID + b};
}

/** O QR da expedição (bipado na saída, depois do QR da gaiola). Digitado à mão também vale: "EXPEDICAO". */
function expedicaoDe(raw) {
  var s = String(raw == null ? '' : raw).toUpperCase().replace(/\s+/g, '').replace(/Ç/g, 'C').replace(/[ÃÂÁ]/g, 'A');
  return s === 'EXPEDICAO' || /(?:^|[^A-Z0-9])G-?EXPEDICAO(?![A-Z0-9])/.test(s);
}

// ============================================================================================================
// Onde fica cada gaiola
// ============================================================================================================
var FILL_R = [8, 7, 6, 5, 4, 3, 2, 1, 0, 17, 16, 15, 14, 13, 12, 11, 10, 9];   // a partir da esteira: fileira de cima, depois a de baixo
var FILL_I = [4, 3, 2, 1, 0];                                                  // ilhotas: a partir da carretilha
var AORD = {r: 0, i: 1, s: 2, n: 3};
var SITUACAO = {arm: 'No stage', cam: 'A caminho da vaga', ok: 'Chegou na vaga', fin: 'Finalizada', del: 'Desfeita'};

function agora() { return Date.now(); }

function onde(c) {
  if (c.area === 'n' || !c.side) return 'Sem stage';
  var lado = 'Lado ' + c.side;
  if (c.area === 's') return c.side === 'A' ? 'Área de sombras · Lado A (rua ' + c.rua + ')' : 'Sombra da rua ' + c.rua + ' · ' + lado;
  if (c.area === 'i') return 'Ilhota da rua ' + c.rua + ' · ' + lado;
  return 'Rua ' + c.rua + ' · ' + lado;
}

function detalhe(c) {
  if (c.area === 'r') return 'fileira de ' + (c.pos < 9 ? 'cima' : 'baixo') + ', posição ' + (9 - (c.pos % 9)) + ' a partir da esteira';
  if (c.area === 'i') return 'ilhota ' + (5 - c.pos) + ' a partir da carretilha';
  if (c.area === 's') return 'sombra';
  return 'sem stage';
}

function ordFam(a, b) { return AORD[a.area] - AORD[b.area] || a.seq - b.seq; }
function bloq(msg, extra) { var o = {status: 'bloqueado', msg: msg}; for (var k in (extra || {})) o[k] = extra[k]; return o; }
function porId(S, id) { for (var i = 0; i < S.cages.length; i++) if (S.cages[i].id === id) return S.cages[i]; return null; }

/** Quantas gaiolas a rota tem: no stage, a caminho e na vaga. As que já foram finalizadas acabaram e não entram na conta. */
function progresso(S, rota) {
  var cs = S.cages.filter(function (c) { return c.st !== 'del' && c.st !== 'fin' && c.r.indexOf(rota) >= 0; });
  var arm = cs.filter(function (c) { return c.st === 'arm'; }).sort(ordFam);
  var faltam = [];
  arm.forEach(function (c) {
    var o = onde(c), f = null;
    for (var i = 0; i < faltam.length; i++) if (faltam[i].onde === o) f = faltam[i];
    if (f) f.n++; else faltam.push({onde: o, n: 1});
  });
  return {rota: rota, total: cs.length, stage: arm.length,
          caminho: cs.filter(function (c) { return c.st === 'cam'; }).length,
          chegou: cs.filter(function (c) { return c.st === 'ok'; }).length, faltam: faltam};
}

/** Onde estão as gaiolas que faltam na vaga: "Sombra da rua 3 · Lado A (2) · 1 a caminho". p: o progresso da rota. */
function oQueFalta(p) {
  return p.faltam.map(function (f) { return f.onde + (f.n > 1 ? ' (' + f.n + ')' : ''); }).concat(p.caminho ? [p.caminho + ' a caminho'] : []).join(' · ');
}

// ============================================================================================================
// Motor de regras (uma única verdade: coletores e painel só pedem)
// ============================================================================================================
function novaGaiola(S, rotas, raw, side, rua, area, pos, st, d) {
  S.id += 1;
  var t = agora();
  return {id: S.id, r: rotas, raw: String(raw == null ? '' : raw).slice(0, 400), side: side, rua: rua, area: area, pos: pos,
          st: st, t: t, ts: 0, tc: 0, seq: S.seq + 1, conf: 'prov', ns: nomeDe(d), nsa: '', nc: '', regra: '', g: '', vg: 0};
}

function nomeDe(d) { return String((d && d.nome) || '').slice(0, 40); }

function evento(tipo, d, extra) {
  var e = {tipo: tipo, nome: nomeDe(d), dev: String((d && d.dev) || '').slice(0, 40), origem: String((d && d.origem) || 'coletor').slice(0, 12),
           uid: (d && d.uid) || null, t: agora()};
  for (var k in extra) e[k] = extra[k];
  return e;
}

function sombraLivre(fam) {
  var u = {}, p = 0;
  fam.forEach(function (c) { if (c.area === 's') u[c.pos] = 1; });
  while (u[p]) p++;
  return p;
}

/** A gaiola com esse QR que está em uso agora (no stage ou a caminho da vaga). */
function gaiolaAtiva(S, codigo) {
  for (var i = S.cages.length - 1; i >= 0; i--) { var c = S.cages[i]; if (c.g === codigo && (c.st === 'arm' || c.st === 'cam')) return c; }
  return null;
}

/** Por que uma gaiola em uso não pode ser stageada (ou sair) de novo. */
function gaiolaOcupada(c) {
  return c.st === 'arm' ? 'Essa gaiola já está com ' + rotulo(c.r) + ' na ' + onde(c) + '.' : 'Essa gaiola (' + rotulo(c.r) + ') já saiu para a vaga.';
}

/** Por que uma gaiola sem uso agora não pode sair nem chegar. */
function gaiolaFora(S, codigo) {
  var ult = null;
  S.cages.forEach(function (c) { if (c.g === codigo && (c.st === 'ok' || c.st === 'fin')) ult = c; });
  if (ult) return 'Essa gaiola (' + rotulo(ult.r) + ') já chegou na vaga' + (ult.vg ? ' ' + ult.vg : '') + '.';
  return 'Essa gaiola ainda não foi stageada.';
}

/** QR original na saída e na chegada: ele diz a rota, e não qual das gaiolas dela é. Vale a que o coletor mostrou (id). Se ela já mudou de situação
 *  (outro aparelho bipou antes), na saída vale outra da rota no mesmo lugar. Senão, a próxima da rota: na saída, a da rua, a da ilhota e as da
 *  sombra, na ordem de chegada; na chegada, a que saiu primeiro. A que ainda está no stage só chega quando não tem nenhuma a caminho.
 *  A que foi guardada com o QR próprio e a mista (duas rotas) ficam por último: a primeira ainda pode ser bipada pelo código dela.
 *  Igual à de js/previsao.js. */
function gaiolaDaRota(cages, rota, id, passo) {
  var serve = function (c) { return c.r.indexOf(rota) >= 0 && (c.st === 'arm' || (passo === 'chegada' && c.st === 'cam')); };
  var ex = cages.filter(function (c) { return c.id === Number(id); })[0];
  if (ex && serve(ex) && (passo === 'saida' || ex.st === 'cam')) return ex;
  var cs = cages.filter(serve).sort(function (a, b) { return a.st !== b.st ? (a.st === 'cam' ? -1 : 1) : (a.g ? 1 : 0) - (b.g ? 1 : 0) || a.r.length - b.r.length || (a.st === 'cam' ? a.ts - b.ts || a.id - b.id : ordFam(a, b)); });
  return (ex && passo === 'saida' && cs.filter(function (c) { return c.side === ex.side && c.rua === ex.rua && c.area === ex.area; })[0]) || cs[0] || null;
}
/** Por que a rota não tem gaiola para este passo. */
function rotaSemGaiola(cages, rota, passo) {
  var foi = cages.some(function (c) { return c.r.indexOf(rota) >= 0 && c.st !== 'del'; });
  return foi ? 'Todas as gaiolas da ' + rota + ' já ' + (passo === 'saida' ? 'saíram' : 'chegaram') + '.' : 'A ' + rota + ' ainda não foi stageada.';
}

/** Pedido pela etiqueta (o painel digita a rota): nunca um QR de stage zone, de gaiola ou da expedição no lugar dela. */
function semQR(raw) {
  if (pareceZona(raw)) return bloq('Isso é um QR de stage zone. Primeiro bipe a gaiola.');
  if (gaiolaDe(raw) && !originalDe(raw)) return bloq('Recarregue a página do coletor.', {motivo: 'coletor-antigo'});
  if (expedicaoDe(raw)) return bloq('Esse é o QR da expedição. Bipe primeiro o QR da gaiola.', {motivo: 'expedicao'});
  return null;
}

/** Bip da gaiola + bip do QR da rua (ou da sombra). A rota vem do QR original; com um QR próprio, vem digitada em raw.
 *  QR original: a segunda gaiola da rota na mesma rua só vai para a sombra depois do "Criar" de quem está bipando (d.sombra). */
function motorStage(S, d) {
  var gq = null, original = false;
  if (d.gaiola != null && d.gaiola !== '') {
    gq = gaiolaDe(d.gaiola);
    if (!gq) return bloq('Bipe o QR da gaiola.', {motivo: 'nao-gaiola'});
    original = !!gq.rota;
    if (original) d.raw = d.gaiola;                // a rota sai da própria etiqueta, que fica guardada inteira
    if (pareceZona(d.raw)) return bloq('Isso é um Stage Zone. Digite a rota da gaiola.', {motivo: 'rota'});
    var ativa = original ? null : gaiolaAtiva(S, gq.codigo);
    if (ativa) return bloq(gaiolaOcupada(ativa), {motivo: 'gaiola-ocupada'});
  }
  var raw = d.raw, rotas = lerEtiqueta(raw);
  if (!rotas.length) return bloq(gq ? 'Digite a rota da gaiola.' : 'Etiqueta vazia. Bipe o QR da gaiola.');
  if (zonaDe(raw)) return bloq('Isso é um QR de stage zone. Primeiro bipe a gaiola.');
  if (gq && !original && !rotas.every(function (x) { return ROTA_RE.test(x); })) return bloq('Digite a rota (ex.: VC4).', {motivo: 'rota'});
  var aviso = gq ? null : semQR(raw);
  if (aviso) return aviso;
  d.gq = gq ? gq.codigo : '';
  var zona = d.zona == null ? null : zonaDe(d.zona);
  if (!zona) return bloq('Esse QR não é um stage zone. Bipe o QR da rua.');
  if (zona.tipo === 'tv') return bloq('Esse é um stage zone da ' + zona.label + '. Aqui é o volumoso: bipe o QR da rua.');
  var rota = rotas[0], letra = letraDe(rota), side = zona.lado, criar = original && !!d.sombra, confirmar = !!d.confirmar || criar, origem = d.origem || 'coletor';
  var arm = S.cages.filter(function (c) { return c.st === 'arm'; });
  var porSeq = arm.slice().sort(function (a, b) { return a.seq - b.seq; });
  var tem = function (c) { return rotas.some(function (x) { return c.r.indexOf(x) >= 0; }); };
  var qual = function (c) { return rotas.filter(function (x) { return c.r.indexOf(x) >= 0; })[0] || rota; };   // gaiola mista: a rota que já está lá
  var famDe = function (r) { return arm.filter(function (c) { return c.side === side && c.rua === r; }); };
  var temLetra = function (c) { return c.r.some(function (x) { return letraDe(x) === letra; }); };
  var area, pos, regra, prev, alvo;

  if (zona.tipo === 'rua') {
    var rua = zona.rua;
    var aqui = function (c) { return c.side === side && c.rua === rua; };
    var fam = famDe(rua), pede = original && !criar && fam.some(tem);      // pede: a rota já está nesta rua, e uma a mais precisa do "Criar"
    var outra = porSeq.filter(function (c) { return tem(c) && !aqui(c); })[0];
    if (outra && !confirmar && !pede) {                     // a rota já está em outra rua: tela de alerta no painel e no coletor
      return {status: 'confirmar', motivo: 'outra-rua', prefer: 'nao', msg: qual(outra) + ' já está na ' + onde(outra) + '. Guardar na ' + zona.label + ' mesmo assim?',
              sim: 'Sim, guardar na ' + zona.label.split(' · ')[0], nao: origem === 'painel' ? 'Cancelar' : 'Não, levar para a Rua ' + outra.rua};
    }
    if (letra && !confirmar && !arm.some(tem) && !arm.some(function (c) { return aqui(c) && temLetra(c); })) {
      var la = porSeq.filter(temLetra)[0];
      if (la) {
        return {status: 'confirmar', motivo: 'letra-outra-rua', prefer: 'nao',
                msg: 'A letra ' + letra + ' está na Rua ' + la.rua + ' · Lado ' + la.side + '. Guardar ' + rota + ' na rua ' + rua + '?',
                sim: 'Sim, rua ' + rua, nao: 'Bipar outra rua'};
      }
    }
    prev = fam.filter(function (c) { return (c.area === 'r' || c.area === 'i') && tem(c); })[0] || null;
    if (prev || criar) { area = 's'; pos = sombraLivre(fam); regra = criar ? 'R6' : 'R3'; }
    else {
      var ur = {}; fam.forEach(function (c) { if (c.area === 'r') ur[c.pos] = 1; });
      var pr = FILL_R.filter(function (p) { return !ur[p]; })[0];
      if (pr !== undefined) { area = 'r'; pos = pr; regra = 'R2'; }
      else {
        var ui = {}; fam.forEach(function (c) { if (c.area === 'i') ui[c.pos] = 1; });
        var pi = FILL_I.filter(function (p) { return !ui[p]; })[0];
        if (pi !== undefined) { area = 'i'; pos = pi; regra = 'R4'; } else { area = 's'; pos = sombraLivre(fam); regra = 'R5'; }
      }
    }
    if (pede && area === 's') return {status: 'confirmar', motivo: 'criar-sombra', prefer: 'sim', msg: 'Criar sombra da ' + rota, onde: zona.label, sim: 'Criar', nao: 'Cancelar'};
    return registrarStage(S, d, rotas, side, rua, area, pos, regra, prev);
  }

  // sombra da rua (lado B) ou área de sombras (lado A, uma para as 7 ruas)
  var ruas = zona.tipo === 'sombra' ? [zona.rua] : [1, 2, 3, 4, 5, 6, 7];
  alvo = ruas.filter(function (r) { return famDe(r).some(tem); })[0];
  regra = 'S1';
  if (alvo === undefined) {
    var outra2 = arm.filter(tem)[0];
    if (outra2) return bloq(qual(outra2) + ' está na Rua ' + outra2.rua + ' · Lado ' + outra2.side + '. Bipe o QR de lá.');
    if (letra) alvo = ruas.filter(function (r) { return famDe(r).some(temLetra); })[0];
    if (alvo === undefined) {
      var quem = zona.tipo === 'sombra' ? 'A rua ' + zona.rua + ' não tem nenhuma ' + (letra || 'gaiola dessa rota')
                                        : 'Nenhuma rua do lado A tem ' + (letra || 'essa rota');
      return bloq(quem + '. Sombra é só para excedente: bipe o QR da rua.');
    }
    var famA = famDe(alvo);
    var cheia = famA.filter(function (c) { return c.area === 'r'; }).length >= 18 && famA.filter(function (c) { return c.area === 'i'; }).length >= 5;
    if (!cheia && !confirmar) {
      return {status: 'confirmar', motivo: 'sombra-com-vaga', prefer: 'nao', msg: rota + ' é rota nova e a rua ' + alvo + ' tem vaga. Bipe o QR da rua ' + alvo + '.',
              sim: 'Mandar para a sombra', nao: 'Bipar a rua ' + alvo};
    }
    regra = 'S2';
  }
  var famS = famDe(alvo);
  prev = famS.filter(function (c) { return (c.area === 'r' || c.area === 'i') && tem(c); })[0] || null;
  return registrarStage(S, d, rotas, side, alvo, 's', sombraLivre(famS), regra, prev);
}

function registrarStage(S, d, rotas, side, rua, area, pos, regra, prev) {
  var c = novaGaiola(S, rotas, d.raw, side, rua, area, pos, 'arm', d);
  c.regra = regra; c.g = d.gq || '';
  S.cages.push(c);
  var L = rotulo(rotas), msg = L + ' → ' + onde(c), nela = S.cages.filter(function (x) { return x.st === 'arm' && x.side === side && x.rua === rua && x.area === 's' && x.r.indexOf(rotas[0]) >= 0; }).length;
  var det = {R2: detalhe(c), R3: L + ' já tinha gaiola na rua: a nova é excedente', R4: 'rua cheia: foi para a ilhota',
             R5: 'rua e ilhotas cheias: foi para a sombra', R6: nela + 'ª sombra da ' + L, S1: 'excedente da ' + L, S2: 'sombra confirmada'}[regra];
  var pv = prev ? {side: prev.side, rua: prev.rua, area: prev.area, pos: prev.pos} : null;
  return {status: 'ok', msg: msg, detalhe: det, regra: regra, cage: c,
          _mud: [c], _ev: evento('stage', d, {ids: [c.id], antes: [{id: c.id, st: null, depois: 'arm'}], regra: regra, msg: msg, detalhe: det,
                                              cage: c, prev: pv, rotas: rotas, onde: onde(c), g: c.g})};
}

/** Saída para a vaga: o expedidor bipa a gaiola ao sair. Ela sai do stage e fica "a caminho". */
function motorSaida(S, d) {
  if (d.gaiola != null && d.gaiola !== '') return saidaPorGaiola(S, d);
  var rotas = lerEtiqueta(d.raw);
  if (!rotas.length) return bloq('Etiqueta vazia. Bipe a etiqueta da gaiola.');
  if (zonaDe(d.raw)) return bloq('Isso é um QR de stage zone. Bipe a etiqueta da gaiola.');
  var aviso = semQR(d.raw);
  if (aviso) return aviso;
  var rota = rotas[0], c = null;
  if (d.id) {
    c = porId(S, Number(d.id));
    if (!c || c.st !== 'arm') return bloq('Essa gaiola já saiu.');
    if (c.r.indexOf(rota) < 0) rota = c.r[0];
  } else {
    var arm = S.cages.filter(function (x) { return x.st === 'arm' && x.r.indexOf(rota) >= 0; }).sort(ordFam);
    if (!arm.length) {
      var jaCam = S.cages.filter(function (x) { return x.st === 'cam' && x.r.indexOf(rota) >= 0; }).length;
      if (!d.confirmar) {
        return {status: 'confirmar', motivo: 'sem-stage', sim: 'Sim, registrar', nao: 'Cancelar',
                msg: jaCam ? rota + ' não tem mais gaiola no stage (' + jaCam + ' já a caminho). Registrar outra saída?'
                           : rota + ' não está no stage. Registrar a saída mesmo assim?'};
      }
      c = novaGaiola(S, rotas, d.raw, null, null, 'n', 0, 'arm', d);
      c.regra = 'sem stage';
      S.cages.push(c);
    } else {
      var lugares = [];
      arm.forEach(function (x) {
        var o = onde(x), l = null;
        for (var i = 0; i < lugares.length; i++) if (lugares[i].onde === o) l = lugares[i];
        if (l) l.n++; else lugares.push({id: x.id, onde: o, n: 1});
      });
      if (lugares.length > 1) return {status: 'escolher', msg: 'De onde saiu a ' + rota + '?', rota: rota, opcoes: lugares};
      c = arm[0];
    }
  }
  return marcarSaida(S, d, c, rota);
}

/** Saída pelo QR da gaiola: o QR diz qual gaiola é, e o QR da expedição confirma que ela saiu. */
function saidaPorGaiola(S, d) {
  var gq = gaiolaDe(d.gaiola);
  if (!gq) return bloq('Bipe o QR da gaiola.', {motivo: 'nao-gaiola'});
  if (!expedicaoDe(d.expedicao)) return bloq('Bipe o QR da expedição.', {motivo: 'sem-expedicao'});
  var c = gq.rota ? gaiolaDaRota(S.cages, gq.rota, d.id, 'saida') : gaiolaAtiva(S, gq.codigo);
  if (!c) return bloq(gq.rota ? rotaSemGaiola(S.cages, gq.rota, 'saida') : gaiolaFora(S, gq.codigo), {motivo: 'gaiola-livre'});
  if (c.st !== 'arm') return bloq(gaiolaOcupada(c), {motivo: 'ja-saiu'});
  return marcarSaida(S, d, c, c.r[0]);
}

function marcarSaida(S, d, c, rota) {
  var antes = c.area === 'n' ? null : 'arm', de = onde(c);
  c.st = 'cam'; c.ts = agora(); c.nsa = nomeDe(d);
  var p = progresso(S, rota), L = rotulo(c.r);
  var msg = L + ' a caminho da vaga', det = c.area === 'n' ? 'não estava no stage' : 'saiu da ' + de;
  return {status: 'ok', msg: msg, detalhe: det, cage: c, rota: rota, resumo: p,
          _mud: [c], _ev: evento('saida', d, {ids: [c.id], antes: [{id: c.id, st: antes, depois: 'cam'}], msg: msg, detalhe: det, rotas: c.r, onde: de, g: c.g})};
}

// ---------- as ondas de cada vaga ----------
// Onda é um carregamento: as gaiolas de uma rota que chegaram numa vaga para o mesmo veículo. A primeira rota que chega abre a 1ª onda da vaga; outra
// rota, ou a mesma depois de finalizada, abre a seguinte. São quantas o dia tiver. O número fica na gaiola (on) e na planilha: finalizar libera a vaga
// e não muda número nenhum. Se uma onda some porque o bip dela estava errado, as que vêm depois e ainda estão abertas andam um número.

/** As ondas da vaga hoje, na ordem: [{n: o número, rotas, gaiolas, t: a primeira chegada, fim: a hora em que acabou (0: aberta)}]. As rotas de uma
 *  gaiola mista são uma onda só. Igual à de js/painel/ondas.js: testes/gaiolas.test.js confere. */
function ondasDe(cages, vaga) {
  var l = [], livre = 1, acabaram = {};
  cages.filter(function (c) { return c.vg === vaga && (c.st === 'ok' || c.st === 'fin'); })
    .sort(function (a, b) { return (a.tc || 0) - (b.tc || 0) || a.id - b.id; })
    .forEach(function (c) {
      var fim = c.st === 'fin' ? c.tf || 1 : 0, dela = l.filter(function (o) { return o.fim === fim && (fim || c.r.some(function (x) { return o.rotas.indexOf(x) >= 0; })); }), o = dela[0];
      if (!o) l.push(o = {n: 0, rotas: [], gaiolas: [], t: c.tc || 0, fim: fim});
      dela.slice(1).concat({n: c.on || 0, rotas: c.r, gaiolas: [c]}).forEach(function (x) {      // a mista pode juntar duas que já estavam ali
        x.rotas.forEach(function (r) { if (o.rotas.indexOf(r) < 0) o.rotas.push(r); });
        o.gaiolas = o.gaiolas.concat(x.gaiolas); o.n = Math.min(o.n || x.n, x.n || o.n); if (l.indexOf(x) >= 0) l.splice(l.indexOf(x), 1);
      });
    });
  l.sort(function (a, b) { return (a.n || 1e9) - (b.n || 1e9) || a.t - b.t; });
  l.forEach(function (o) { if (o.fim && o.n) acabaram[o.n] = 1; });
  l.forEach(function (o) {
    if (o.fim && o.n) { livre = Math.max(livre, o.n + 1); return; }      // a que já acabou nunca muda de número
    while (acabaram[livre]) livre++;
    o.n = livre++;
  });
  return l.sort(function (a, b) { return a.n - b.n; });
}

/** Grava em cada gaiola da vaga o número da onda dela. Devolve as gaiolas que mudaram. */
function numerarOndas(S, vaga) {
  var mud = [];
  if (vaga) ondasDe(S.cages, vaga).forEach(function (o) { o.gaiolas.forEach(function (c) { if (c.on !== o.n) { c.on = o.n; mud.push(c); } }); });
  return mud;
}
function juntar(a, b) { return a.concat(b.filter(function (c) { return a.indexOf(c) < 0; })); }

/** Chegada na vaga: o gestor da baixa bipa a gaiola; o sistema reconhece e dá baixa na rota. */
function motorChegada(S, d) {
  if (d.gaiola != null && d.gaiola !== '') return chegadaPorGaiola(S, d);
  var rotas = lerEtiqueta(d.raw);
  if (!rotas.length) return bloq('Etiqueta vazia. Bipe a etiqueta da gaiola.');
  if (zonaDe(d.raw)) return bloq('Isso é um QR de stage zone. Bipe a etiqueta da gaiola.');
  var aviso = semQR(d.raw);
  if (aviso) return aviso;
  var rota = rotas[0], semSaida = false, c = null, vaga = d.vaga == null || d.vaga === '' ? 0 : Number(d.vaga);
  if (vaga && !(vaga >= 1 && vaga <= VAGAS && Math.floor(vaga) === vaga)) return bloq('Escolha a vaga (1 a ' + VAGAS + ').', {motivo: 'sem-vaga'});
  if (d.id) {                                     // o painel aponta a gaiola exata
    c = porId(S, Number(d.id));
    if (!c || (c.st !== 'cam' && c.st !== 'arm')) return bloq('Essa gaiola já chegou.');
    if (c.r.indexOf(rota) < 0) rota = c.r[0];
    semSaida = c.st === 'arm';
  } else {
    c = S.cages.filter(function (x) { return x.st === 'cam' && x.r.indexOf(rota) >= 0; }).sort(function (a, b) { return a.ts - b.ts; })[0];
  }
  if (!c) {
    c = S.cages.filter(function (x) { return x.st === 'arm' && x.r.indexOf(rota) >= 0; }).sort(ordFam)[0];
    if (c) semSaida = true;
    else {
      if (!d.confirmar) return {status: 'confirmar', motivo: 'sem-stage', msg: rota + ' não está no sistema. Registrar a chegada mesmo assim?', sim: 'Sim, registrar', nao: 'Cancelar'};
      c = novaGaiola(S, rotas, d.raw, null, null, 'n', 0, 'arm', d);
      c.regra = 'sem stage';
      S.cages.push(c);
    }
  }
  return marcarChegada(S, d, c, rota, semSaida, vaga);
}

/** Chegada pelo QR da gaiola: quem está na vaga bipa a gaiola e escolhe a vaga (1 a VAGAS). */
function chegadaPorGaiola(S, d) {
  var gq = gaiolaDe(d.gaiola), vaga = Number(d.vaga);
  if (!gq) return bloq('Bipe o QR da gaiola.', {motivo: 'nao-gaiola'});
  if (!(vaga >= 1 && vaga <= VAGAS && Math.floor(vaga) === vaga)) return bloq('Escolha a vaga (1 a ' + VAGAS + ').', {motivo: 'sem-vaga'});
  var c = gq.rota ? gaiolaDaRota(S.cages, gq.rota, d.id, 'chegada') : gaiolaAtiva(S, gq.codigo);
  if (!gq.rota && d.id && (!c || c.id !== Number(d.id))) return bloq('Essa gaiola já chegou.');
  if (!c) return bloq(gq.rota ? rotaSemGaiola(S.cages, gq.rota, 'chegada') : gaiolaFora(S, gq.codigo), {motivo: 'gaiola-livre'});
  if (gq.rota && c.st === 'arm' && !d.semSaida) return semSaidaDe(gq.rota, c);
  return marcarChegada(S, d, c, c.r[0], c.st === 'arm', vaga);
}
/** QR original, e nenhuma da rota está a caminho: pode ser a que já chegou, bipada de novo. A que ainda está no stage só chega se a pessoa disser
 *  (d.semSaida). Igual à de js/previsao.js. */
function semSaidaDe(rota, c) {
  return {status: 'confirmar', motivo: 'sem-saida', prefer: 'nao', msg: 'Nenhuma ' + rota + ' está a caminho. Ainda tem na ' + onde(c) + '. Ela chegou?', sim: 'Sim, chegou', nao: 'Não'};
}

function marcarChegada(S, d, c, rota, semSaida, vaga) {
  var antes = c.area === 'n' && c.st === 'arm' ? null : c.st, de = onde(c);
  c.st = 'ok'; c.tc = agora(); c.nc = nomeDe(d); c.vg = vaga || 0; c.on = 0;
  if (semSaida) c.ts = c.tc;
  var mud = vaga ? numerarOndas(S, vaga) : [], p = progresso(S, rota), L = rotulo(c.r);
  var msg = L + ' chegou' + (vaga ? ' na vaga ' + vaga : '') + ' · ' + p.chegou + ' de ' + p.total;      // sem a onda: o coletor já mostrou este mesmo texto antes da resposta (js/previsao.js). O número vai em onda
  var det = c.area === 'n' ? 'não estava no sistema' : semSaida ? 'sem bip de saída' : p.faltam.length || p.caminho
    ? 'falta ' + (p.stage + p.caminho) + ': ' + oQueFalta(p)
    : gaiolasProntas(S, rota, p.total);
  return {status: 'ok', msg: msg, detalhe: det, cage: c, rota: rota, resumo: p, semSaida: semSaida, onda: c.on,
          _mud: juntar([c], mud), _ev: evento('chegada', d, {ids: [c.id], antes: [{id: c.id, st: antes, depois: 'ok'}], msg: msg, detalhe: det, rotas: c.r, onde: de, g: c.g})};
}

/** Todas as gaiolas do volumoso da rota chegaram: "as gaiolas VS1 do volumoso estão na vaga 3" (a rota pode ter carga de outros setores). */
function gaiolasProntas(S, rota, total) {
  var vs = [];
  S.cages.forEach(function (x) { if (x.st === 'ok' && x.vg && x.r.indexOf(rota) >= 0 && vs.indexOf(x.vg) < 0) vs.push(x.vg); });
  vs.sort(function (a, b) { return a - b; });
  var um = total === 1, ondeV = vs.length > 1 ? 'nas vagas ' + vs.slice(0, -1).join(', ') + ' e ' + vs[vs.length - 1] : vs.length ? 'na vaga ' + vs[0] : '';
  return (um ? 'a gaiola ' : 'as gaiolas ') + rota + ' do volumoso ' + (ondeV ? (um ? 'está ' : 'estão ') + ondeV : um ? 'chegou' : 'chegaram');
}

/** Finalizar: o serviço da rota nesta vaga acabou. As gaiolas dela saem da vaga, que fica livre para a próxima onda, e a hora fica guardada.
 *  Só com a rota completa (nenhuma gaiola dela no stage nem a caminho). As rotas de uma gaiola mista chegaram juntas e acabam juntas.
 *  d.onda: a onda que a pessoa estava vendo. Se nesse meio tempo a vaga passou para outra, nada se finaliza por engano.
 *  d.dividida: a rota tem gaiola em outra vaga, e a pessoa já disse que é assim mesmo (dois veículos). Sem isso, pode ser gaiola na vaga errada. */
function motorFinalizar(S, d) {
  var rota = String(d.rota == null ? '' : d.rota).trim().toUpperCase(), vaga = Number(d.vaga);
  if (!rota) return bloq('Escolha a rota que acabou.');
  if (!(vaga >= 1 && vaga <= VAGAS && Math.floor(vaga) === vaga)) return bloq('Escolha a vaga (1 a ' + VAGAS + ').', {motivo: 'sem-vaga'});
  var aqui = S.cages.filter(function (c) { return c.st === 'ok' && c.vg === vaga; }), rotas = [rota], cs = [], antes = -1;
  while (cs.length !== antes) {                    // cada mista traz as outras rotas dela, e estas as gaiolas delas
    antes = cs.length;
    cs = aqui.filter(function (c) { return c.r.some(function (x) { return rotas.indexOf(x) >= 0; }); });
    cs.forEach(function (c) { c.r.forEach(function (x) { if (rotas.indexOf(x) < 0) rotas.push(x); }); });
  }
  if (!cs.length) {
    var ja = S.cages.some(function (c) { return c.st === 'fin' && c.vg === vaga && c.r.indexOf(rota) >= 0; });
    return bloq(ja ? rota + ' já foi finalizada na vaga ' + vaga + '.' : 'Nenhuma gaiola da ' + rota + ' está na vaga ' + vaga + '.', {motivo: 'sem-gaiola'});
  }
  rotas.sort(ordRota);
  var falta = rotas.map(function (x) { return progresso(S, x); }).filter(function (p) { return p.stage + p.caminho > 0; })[0];
  if (falta) {
    var q = falta.stage + falta.caminho;
    return bloq((q === 1 ? 'Falta 1 gaiola' : 'Faltam ' + q + ' gaiolas') + ' da ' + falta.rota + ': ' + oQueFalta(falta) + '.', {motivo: 'falta'});
  }
  var fora = S.cages.filter(function (c) { return c.st === 'ok' && c.vg !== vaga && c.r.some(function (x) { return rotas.indexOf(x) >= 0; }); });
  if (fora.length && !d.dividida) return bloq(foraDaVaga(rotulo(rotas), fora) + '. Confira antes de finalizar.', {motivo: 'dividida'});
  var agoraE = ondasDe(S.cages, vaga).filter(function (o) { return o.gaiolas.indexOf(cs[0]) >= 0; })[0];
  if (d.onda && Number(d.onda) !== agoraE.n) return bloq('A vaga ' + vaga + ' mudou: a ' + rotulo(rotas) + ' que está nela agora é a ' + agoraE.n + 'ª onda. Confira antes de finalizar.', {motivo: 'mudou'});
  var t = agora(), quem = nomeDe(d), msg = rotulo(rotas) + ' finalizada na vaga ' + vaga, det = cs.length + (cs.length === 1 ? ' gaiola' : ' gaiolas'), mud = numerarOndas(S, vaga), n = cs[0].on;
  cs.forEach(function (c) { c.st = 'fin'; c.tf = t; c.nf = quem; });
  return {status: 'ok', msg: msg, detalhe: det, rota: rota, rotas: rotas, vaga: vaga, onda: n,
          _mud: juntar(cs, mud), _ev: evento('finalizar', d, {ids: cs.map(function (c) { return c.id; }), antes: cs.map(function (c) { return {id: c.id, st: 'ok', depois: 'fin'}; }),
                                                 msg: msg, detalhe: det, rotas: rotas, onde: 'Vaga ' + vaga + ' · ' + n + 'ª onda'})};
}

/** "A VC4 tem 1 gaiola na vaga 5", "A VC4 tem 3 gaiolas em outras vagas", "A VC4 tem 1 gaiola sem vaga informada". cs: as que chegaram, mas não aqui. */
function foraDaVaga(rot, cs) {
  var vs = [], n = cs.length; cs.forEach(function (c) { if (vs.indexOf(c.vg || 0) < 0) vs.push(c.vg || 0); });
  return 'A ' + rot + ' tem ' + n + (n === 1 ? ' gaiola ' : ' gaiolas ') + (vs.length > 1 ? 'em outras vagas' : vs[0] ? 'na vaga ' + vs[0] : 'sem vaga informada');
}

/** Corrigir, com calma, uma associação que ainda não foi finalizada. d.ids: as gaiolas, todas da mesma vaga (uma só, ou a onda inteira). d.para: a vaga
 *  certa; sem ela, a gaiola sai da vaga e volta para onde estava antes do bip. O que já foi finalizado não muda: ver motorAnotar. */
function motorCorrigir(S, d) {
  var cs = (Array.isArray(d.ids) ? d.ids : []).map(function (i) { return porId(S, Number(i)); }), para = d.para == null || d.para === '' ? 0 : Number(d.para), de = cs[0] ? cs[0].vg : 0;
  if (!cs.length) return bloq('Escolha a gaiola.');
  if (para && !(para >= 1 && para <= VAGAS && Math.floor(para) === para)) return bloq('Escolha a vaga (1 a ' + VAGAS + ').', {motivo: 'sem-vaga'});
  if (cs.some(function (c) { return c && c.st === 'fin'; })) return bloq('Essa onda já foi finalizada: o registro dela não muda.', {motivo: 'finalizada'});
  if (cs.some(function (c) { return !c || c.st !== 'ok' || (c.vg || 0) !== (de || 0); })) return bloq('Essa gaiola já mudou de situação.', {motivo: 'mudou'});
  if (para && para === de) return bloq('Já está na vaga ' + de + '.');
  if (!para) {
    var usada = cs.filter(function (c) { return c.g && gaiolaAtiva(S, c.g); })[0];
    if (usada) return bloq('A gaiola ' + usada.g + ' já está em uso de novo. Não dá para tirar da vaga.', {motivo: 'em-uso'});
  }
  var rotas = [], era = cs.map(function (c) { return {id: c.id, vg: c.vg || 0, on: c.on || 0, tc: c.tc}; }), volta = '';
  cs.forEach(function (c) { c.r.forEach(function (x) { if (rotas.indexOf(x) < 0) rotas.push(x); }); });
  rotas.sort(ordRota);
  cs.forEach(function (c) { if (para) { c.vg = para; c.on = 0; } else volta = sairDaVaga(S, c); });
  var mud = juntar(juntar(cs, numerarOndas(S, de)), numerarOndas(S, para)), n = cs.length, L = rotulo(rotas) + (n > 1 ? ': ' + n + ' gaiolas' : '');
  var msg = para ? L + (de ? ' da vaga ' + de : '') + ' para a vaga ' + para + (cs[0].on > 1 ? ' · ' + cs[0].on + 'ª onda' : '') : L + (n > 1 ? ' saíram' : ' saiu') + ' da vaga' + (de ? ' ' + de : '');
  var det = para ? '' : n > 1 ? 'voltaram para antes do bip' : volta;
  return {status: 'ok', msg: msg, detalhe: det, cage: cs[0], rota: rotas[0], resumo: progresso(S, rotas[0]), onda: cs[0].on,
          _mud: mud, _ev: evento('corrigir', d, {ids: cs.map(function (c) { return c.id; }), era: era, msg: msg, detalhe: det, rotas: rotas, onde: de ? 'Vaga ' + de : 'Sem vaga', g: n > 1 ? '' : cs[0].g})};
}

/** A gaiola sai da vaga e volta para antes do bip da chegada: a caminho; no stage, se nunca teve bip de saída e o lugar dela continua livre; ou fora do
 *  sistema, se só entrou nele por aquele bip. Devolve em que pé ela ficou. */
function sairDaVaga(S, c) {
  var semSaida = !c.ts || (c.ts === c.tc && !c.nsa);
  c.tc = 0; c.nc = ''; c.vg = 0; c.on = 0; c.st = 'cam';
  if (!semSaida) return 'voltou a ficar a caminho';
  if (c.area === 'n') { c.st = 'del'; c.ts = 0; return 'saiu do sistema: só tinha esse bip'; }
  var fam = S.cages.filter(function (o) { return o !== c && o.st === 'arm' && o.side === c.side && o.rua === c.rua && o.area === c.area; });
  if (fam.some(function (o) { return o.pos === c.pos; })) { if (c.area !== 's') return 'ficou a caminho: outra gaiola já ocupou o lugar dela no stage'; c.pos = sombraLivre(fam); }
  c.st = 'arm'; c.ts = 0;
  return 'voltou para a ' + onde(c);
}

/** Uma onda que já foi finalizada não muda. A correção fica anotada ao lado do registro, com a hora e quem anotou. */
function motorAnotar(S, d) {
  var vaga = Number(d.vaga), texto = String(d.texto == null ? '' : d.texto).replace(/\s+/g, ' ').trim().slice(0, 160);
  var o = ondasDe(S.cages, vaga).filter(function (x) { return x.n === Number(d.onda); })[0];
  if (!texto) return bloq('Escreva o que precisa ficar anotado.');
  if (!o) return bloq('Essa onda não existe mais nesta vaga.', {motivo: 'mudou'});
  if (!o.fim) return bloq('Essa onda ainda não foi finalizada: dá para corrigir direto nela.', {motivo: 'aberta'});
  var rotas = o.rotas.slice().sort(ordRota), msg = 'Vaga ' + vaga + ' · ' + o.n + 'ª onda (' + rotulo(rotas) + '): ' + texto;
  o.gaiolas.forEach(function (c) { c.ob = ((c.ob ? c.ob + ' | ' : '') + texto).slice(-400); });
  return {status: 'ok', msg: 'Correção anotada', detalhe: msg, onda: o.n,
          _mud: o.gaiolas, _ev: evento('anotar', d, {ids: o.gaiolas.map(function (c) { return c.id; }), msg: msg, rotas: rotas, onde: 'Vaga ' + vaga + ' · ' + o.n + 'ª onda'})};
}

/** A ordem das rotas: pela letra e, dentro dela, pelo número (VX4, VX10). */
function ordRota(a, b) {
  var la = letraDe(a) || a, lb = letraDe(b) || b;
  return la < lb ? -1 : la > lb ? 1 : Number(a.slice(la.length)) - Number(b.slice(lb.length));
}

function motorDesfazer(S, d) {
  var seq = Number(d.evento), ref = null;
  for (var i = S.ev.length - 1; i >= 0; i--) if (S.ev[i].seq === seq) { ref = S.ev[i]; break; }
  if (!ref || ref.desfeito || ['stage', 'saida', 'chegada', 'finalizar'].indexOf(ref.tipo) < 0) return bloq('Nada para desfazer.');
  if (agora() - ref.t > 10 * 60000) return bloq('Passou do tempo para desfazer (10 minutos).');
  // a gaiola mudou de vaga, saiu dela ou chegou de novo depois deste bip: desfazer aqui apagaria o que veio depois
  if (ref.tipo === 'chegada' && S.ev.some(function (e) { return e.seq > seq && !e.desfeito && (e.tipo === 'corrigir' || e.tipo === 'chegada') && (e.ids || []).some(function (x) { return ref.ids.indexOf(x) >= 0; }); })) return bloq('Essa gaiola já foi corrigida depois desse bip; não dá para desfazer.');
  for (var j = 0; j < ref.antes.length; j++) {
    var c0 = porId(S, ref.antes[j].id);
    if (!c0 || c0.st !== ref.antes[j].depois) return bloq('Essa gaiola já mudou de situação; não dá para desfazer.');
    var volta = ref.antes[j].st;                                     // para onde a gaiola volta
    var emUso = (volta === 'arm' || volta === 'cam') && c0.g ? gaiolaAtiva(S, c0.g) : null;
    if (emUso && emUso !== c0) return bloq('Essa gaiola já está em uso de novo (' + rotulo(emUso.r) + '). Não dá para desfazer.');
    if (volta === 'arm' && c0.side && c0.area !== 's' && S.cages.some(function (o) {
      return o !== c0 && o.st === 'arm' && o.side === c0.side && o.rua === c0.rua && o.area === c0.area && o.pos === c0.pos; })) {
      return bloq('Outra gaiola já ocupou esse lugar. Não dá para desfazer.');   // voltaria uma em cima da outra
    }
  }
  var mud = [], vagas = [];
  ref.antes.forEach(function (a) {
    var c = porId(S, a.id);
    if (c.vg && vagas.indexOf(c.vg) < 0) vagas.push(c.vg);
    c.st = a.st === null ? 'del' : a.st;
    if (ref.tipo === 'saida') { c.ts = 0; c.nsa = ''; }
    if (ref.tipo === 'chegada') { c.tc = 0; c.nc = ''; c.vg = 0; c.on = 0; if (a.st === 'arm') c.ts = 0; }
    if (ref.tipo === 'finalizar') { c.tf = 0; c.nf = ''; }
    if (c.st === 'arm' && c.area === 's' && c.side) {                // a vaga da sombra pode ter sido reaproveitada
      var fam = S.cages.filter(function (o) { return o !== c && o.st === 'arm' && o.side === c.side && o.rua === c.rua; });
      if (fam.some(function (o) { return o.area === 's' && o.pos === c.pos; })) c.pos = sombraLivre(fam);
    }
    mud.push(c);
  });
  vagas.forEach(function (v) { mud = juntar(mud, numerarOndas(S, v)); });
  ref.desfeito = true;
  var msg = 'Desfeito: ' + (ref.msg || '');
  return {status: 'ok', msg: msg, _mud: mud, _ev: evento('desfazer', d, {ref: seq, ids: ref.ids, msg: msg, rotas: ref.rotas || [], onde: ref.onde || '', g: ref.g || ''})};
}

/** O que o QR de uma gaiola diz agora: para o coletor mostrar a rota e avisar antes do segundo bip. */
function motorGaiola(S, raw) {
  var gq = gaiolaDe(raw);
  if (!gq) return {gaiola: null};
  if (gq.rota) return motorRota(S, raw);          // QR original: o que ele diz é a rota
  var c = gaiolaAtiva(S, gq.codigo);
  return {gaiola: gq.codigo, cage: c ? gaiolaPublica(c) : null, onde: c ? onde(c) : '', rotulo: c ? rotulo(c.r) : '',
          resumo: c ? progresso(S, c.r[0]) : null, ocupada: c ? gaiolaOcupada(c) : '', fora: c ? '' : gaiolaFora(S, gq.codigo)};
}

/** Onde está a rota agora (para o coletor mostrar depois do bip da gaiola). */
function motorRota(S, raw) {
  var rotas = lerEtiqueta(raw);
  if (!rotas.length) return {rota: null};
  var rota = rotas[0], letra = letraDe(rota);
  var arm = S.cages.filter(function (c) { return c.st === 'arm'; }).sort(ordFam);
  var cs = arm.filter(function (c) { return c.r.indexOf(rota) >= 0; });
  var mesma = cs.length ? null : arm.filter(function (c) { return letra && c.r.some(function (x) { return letraDe(x) === letra; }); })[0];
  return {rota: rota, rotulo: rotulo(rotas), letra: letra, resumo: progresso(S, rota),
          gaiolas: cs.map(function (c) { return {onde: onde(c), lado: c.side, rua: c.rua, area: c.area}; }),
          letra_em: mesma ? {onde: 'Rua ' + mesma.rua + ' · Lado ' + mesma.side} : null};
}

// ============================================================================================================
// Dados: planilha (abas Gaiolas, Eventos e Sistema) + cache para o painel e os coletores consultarem rápido
// ============================================================================================================
var CAB_G = ['ID', 'Rotas', 'Etiqueta lida', 'Lado', 'Rua', 'Local', 'Detalhe', 'Situação', 'Stage', 'Quem stage', 'Saída', 'Quem saída', 'Chegada', 'Quem chegada', 'Regra',
             'QR da gaiola', 'Vaga', 'Finalizada', 'Onda', 'Correção'];
var FMT_G = [[2, '@'], [3, '@'], [9, 'dd/MM HH:mm:ss'], [11, 'dd/MM HH:mm:ss'], [13, 'dd/MM HH:mm:ss'], [18, 'dd/MM HH:mm:ss'], [20, '@']];
var FMT_E = [[2, 'dd/MM HH:mm:ss'], [4, '@']];
var CAB_E = ['Seq', 'Hora', 'O que', 'Rotas', 'Onde', 'Mensagem', 'Quem', 'Aparelho', 'Origem', 'QR da gaiola'];
var TIPO_TXT = {stage: 'Stage', saida: 'Saída para a vaga', chegada: 'Chegada na vaga', finalizar: 'Rota finalizada', corrigir: 'Vaga corrigida', anotar: 'Correção anotada', desfazer: 'Desfeito', 'novo-dia': 'Novo dia'};
var LOCAL_TXT = {r: 'Fileira', i: 'Ilhota', s: 'Sombra', n: 'Sem stage'};
var PEDACO = 45000, PEDACO_CACHE = 30000;
var EV_PAINEL = 30;         // quantos bips vão em cada consulta
var UIDS = 1500;            // quantos bips recentes o sistema lembra para não gravar duas vezes o mesmo reenvio

function planilha() { return SpreadsheetApp.getActiveSpreadsheet(); }

/** Aba de um dia antigo, com menos colunas: ganha as colunas novas no fim, já com o formato delas (as outras não mudam de lugar). */
function garantirColunas(sh, cab, formatos) {
  var tinha = sh.getMaxColumns(), falta = cab.length - tinha;
  if (falta <= 0) return;
  sh.insertColumnsAfter(tinha, falta);
  sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold');
  (formatos || []).forEach(function (f) { if (f[0] > tinha) sh.getRange(2, f[0], sh.getMaxRows() - 1, 1).setNumberFormat(f[1]); });
}

function aba(nome, cab, formatos) {
  var ss = planilha(), sh = ss.getSheetByName(nome);
  if (sh && cab) garantirColunas(sh, cab, formatos);
  if (!sh) {
    sh = ss.insertSheet(nome);
    var nc = cab ? cab.length : 1;                  // só as colunas usadas: a planilha tem limite de células
    if (sh.getMaxColumns() > nc) sh.deleteColumns(nc + 1, sh.getMaxColumns() - nc);
    if (cab) {
      sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold');
      sh.setFrozenRows(1);
      (formatos || []).forEach(function (f) { sh.getRange(2, f[0], sh.getMaxRows() - 1, 1).setNumberFormat(f[1]); });
    }
  }
  return sh;
}

function hoje() { return Utilities.formatDate(new Date(), planilha().getSpreadsheetTimeZone(), 'yyyy-MM-dd'); }

function novoEstado() { return {v: 2, seq: 0, dia: hoje(), id: 0, cages: [], ev: [], u: []}; }

/** Estado gravado na aba Sistema (lido de uma vez só). null só quando nada foi gravado ainda; ilegível é erro: nunca recomeça vazio por cima do dia. */
function lerSistema() {
  var sh = planilha().getSheetByName('Sistema');
  if (!sh || sh.getLastRow() < 1) return null;
  var vals = sh.getRange(1, 1, sh.getLastRow(), 1).getValues(), n = Number(String(vals[0][0]).replace(/^J:/, '')), js = '', S = null;
  if (n > 0 && vals.length >= n + 1) {
    for (var i = 1; i <= n; i++) js += String(vals[i][0]).replace(/^J:/, '');
    try { S = JSON.parse(js); } catch (e) { S = null; }
  }
  if (!S || !S.cages) throw new Error('a aba Sistema está ilegível; nada foi gravado');
  return S;
}

/** Lê da planilha o que a gravação do estado precisa saber e devolve quem grava. Quem está com a trava lê tudo antes de gravar: uma
 *  leitura depois de uma gravação obriga o Google a terminar a gravação naquela hora, e os outros aparelhos ficam esperando. */
function prepararSistema(js) {
  var sh = aba('Sistema'), n = Math.ceil(js.length / PEDACO) || 1, linhas = [['J:' + n]], visivel = !sh.isSheetHidden(), cabem = sh.getMaxRows(), tinha = sh.getLastRow();
  for (var i = 0; i < n; i++) linhas.push(['J:' + js.substr(i * PEDACO, PEDACO)]);   // "J:" evita que a planilha converta o texto
  return function () {
    if (visivel) { try { sh.hideSheet(); } catch (e) {} }
    if (cabem < linhas.length) sh.insertRowsAfter(cabem, linhas.length - cabem);
    sh.getRange(1, 1, linhas.length, 1).setValues(linhas);
    if (tinha > linhas.length) sh.getRange(linhas.length + 1, 1, tinha - linhas.length, 1).clearContent();
  };
}
function salvarSistema(S, js) { prepararSistema(js)(); }

function cacheSalvar(S, js) {
  var c = CacheService.getScriptCache(), n = Math.ceil(js.length / PEDACO_CACHE) || 1, o = {v: String(S.seq), n: String(n)};
  for (var i = 0; i < n; i++) o['e' + i] = js.substr(i * PEDACO_CACHE, PEDACO_CACHE);
  c.putAll(o, 21600);
}

function cacheLer() {
  var c = CacheService.getScriptCache(), h = c.getAll(['v', 'n']);
  if (!h.v || !h.n) return null;
  var ks = [], i;
  for (i = 0; i < Number(h.n); i++) ks.push('e' + i);
  var p = c.getAll(ks), js = '';
  for (i = 0; i < ks.length; i++) { if (p[ks[i]] == null) return null; js += p[ks[i]]; }
  try { var S = JSON.parse(js); return S && S.seq === Number(h.v) ? S : null; } catch (e) { return null; }
}

/** Para quem grava (sempre com a trava na mão): cache ou planilha, e repõe o cache. */
function carregar() {
  var S = cacheLer();
  if (S) return S;
  S = lerSistema() || novoEstado();
  cacheSalvar(S, JSON.stringify(S));
  return S;
}

/** Para quem só consulta. Se o cache sumiu, espera a vez de quem grava e repõe: um estado velho nunca vai para o cache. */
function carregarLeitura() {
  var S = cacheLer();
  if (S) return S;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return lerSistema() || novoEstado();
  try { return carregar(); } finally { lock.releaseLock(); }
}

/** Texto que a planilha não pode transformar em fórmula, número ou data. */
function txt(v) { v = String(v == null ? '' : v); return /^[=+\-@']/.test(v) ? "'" + v : v; }

function linhaGaiola(c) {
  var d = function (t) { return t ? new Date(t) : ''; };
  return [c.id, txt(c.r.join(' ')), txt(c.raw), c.side || '', c.rua || '', LOCAL_TXT[c.area] || '', c.area === 'n' ? '' : detalhe(c), SITUACAO[c.st] || c.st,
          d(c.t), txt(c.ns), d(c.ts), txt(c.nsa), d(c.tc), txt(c.nc), c.regra || '', c.g || '', c.vg || '', d(c.tf), c.on || '', txt(c.ob)];
}

/** Manda a planilha gravar e só depois põe o estado no cache. Se a gravação falha, o cache continua com o de antes: o reenvio do bip grava tudo de novo. */
function concluir(S, js) {
  SpreadsheetApp.flush();
  try { cacheSalvar(S, js); } catch (e) { CacheService.getScriptCache().remove('v'); }   // cache velho nunca fica valendo: o próximo lê a planilha
}

function persistir(S, r) {
  var ev = r._ev, js = JSON.stringify(S), g = aba('Gaiolas', CAB_G, FMT_G), e = aba('Eventos', CAB_E, FMT_E), cabem = g.getMaxRows(), gravarSistema = prepararSistema(js);
  var fim = e.getLastRow(), sobra = fim > 1 && e.getRange(fim, 1).getValue() === ev.seq;      // sobra: a linha de um bip que falhou no meio e não valeu; este fica no lugar dela
  var linha = [ev.seq, new Date(ev.t), TIPO_TXT[ev.tipo] || ev.tipo, txt((ev.rotas || []).join(' ')), ev.onde || '', txt(ev.msg), txt(ev.nome), txt(ev.dev), ev.origem || '', ev.g || ''];
  if (sobra) e.getRange(fim, 1, 1, linha.length).setValues([linha]); else e.appendRow(linha);
  (r._mud || []).forEach(function (c) {
    var row = c.id + 1;
    if (cabem < row) { g.insertRowsAfter(cabem, row - cabem + 50); cabem = row + 50; }
    g.getRange(row, 1, 1, CAB_G.length).setValues([linhaGaiola(c)]);
  });
  gravarSistema();
  concluir(S, js);
}

/** Mesmo bip chegando de novo (fila do coletor, rede que caiu no meio): devolve o que já foi feito, sem gravar outra vez. */
function jaRegistrado(S, d) {
  if (!d || !d.uid || (S.u || []).indexOf(d.uid) < 0) return null;
  var ev = null;
  for (var i = S.ev.length - 1; i >= 0; i--) if (S.ev[i].uid === d.uid) { ev = S.ev[i]; break; }
  if (!ev) return {status: 'ok', msg: 'Já registrado.', repetido: true};
  var r = {status: 'ok', msg: ev.msg || 'Já registrado.', detalhe: ev.detalhe || '', repetido: true, evento: ev.seq}, c = porId(S, (ev.ids || [])[0]);
  if (ev.regra) r.regra = ev.regra;
  if (c) r.cage = c;
  if (ev.tipo !== 'stage' && ev.rotas && ev.rotas.length) { r.rota = ev.rotas[0]; r.resumo = progresso(S, ev.rotas[0]); }
  return r;
}

/** Executa uma mudança com trava: dois coletores bipando ao mesmo tempo não se atropelam. */
function escrever(fn, d) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return {status: 'erro', msg: 'Sistema ocupado. Bipe de novo.'};
  try {
    var S = carregar(), r = jaRegistrado(S, d) || foraDoDia(S, d) || fn(S);
    if (r && r._ev) {
      S.seq += 1;
      r._ev.seq = S.seq;
      S.ev.push(r._ev);
      if (S.ev.length > EV_PAINEL) delete S.ev[S.ev.length - EV_PAINEL - 1].cage;   // a cópia da gaiola só serve a quem recebe o bip: o estado fica um quarto menor
      if (S.ev.length > 300) S.ev = S.ev.slice(-300);
      if (d && d.uid) { S.u = (S.u || []).concat([d.uid]); if (S.u.length > UIDS) S.u = S.u.slice(-UIDS); }
      (r._mud || []).forEach(function (c) { if (c.seq > S.seq) c.seq = S.seq; });
      persistir(S, r);                              // grava tudo antes de soltar a trava
      r.evento = S.seq;
      contarBip(d, r, S.dia);                       // o painel vê o último bip de cada aparelho
    }
    if (r) { delete r._ev; delete r._mud; if (r.cage) r.cage = gaiolaPublica(r.cage); }
    if (d && d.comEstado) r.estado = publico(S, d.origem === 'painel');
    return r;
  } finally {
    lock.releaseLock();
  }
}

/** Bip que ficou guardado no coletor (sem rede) desde antes do "Começar novo dia" não entra no dia novo. t0: a hora do bip. */
function foraDoDia(S, d) {
  return d && d.t0 && S.ini && Number(d.t0) < S.ini ? bloq('Bip de antes do novo dia: ficou fora.', {motivo: 'outro-dia'}) : null;
}

function gaiolaPublica(c) {
  var o = {id: c.id, r: c.r, side: c.side, rua: c.rua, area: c.area, pos: c.pos, st: c.st, t: c.t, ts: c.ts || 0, tc: c.tc || 0,
           seq: c.seq, conf: c.conf || 'prov', ns: c.ns || '', nsa: c.nsa || '', nc: c.nc || '', g: c.g || '', vg: c.vg || 0};
  if (c.on) o.on = c.on;
  if (c.st === 'fin') { o.tf = c.tf || 0; o.nf = c.nf || ''; if (c.ob) o.ob = c.ob; }
  return o;
}

function eventoPublico(e) {
  var o = {seq: e.seq, t: e.t, tipo: e.tipo, msg: e.msg || '', detalhe: e.detalhe || '', regra: e.regra || '', nome: e.nome || '', dev: e.dev || '',
           origem: e.origem || '', ids: e.ids || [], rotas: e.rotas || [], onde: e.onde || '', desfeito: !!e.desfeito};
  if (e.tipo === 'stage') { o.cage = e.cage ? gaiolaPublica(e.cage) : null; o.prev = e.prev || null; }
  return o;
}

/** O dia para quem consulta. As gaiolas finalizadas vão só para o painel: para o coletor a vaga já está livre, e a rota, encerrada. */
function publico(S, painel) {
  var aps = listaAparelhos();
  return {seq: S.seq, dia: S.dia, ini: S.ini || 0, versao: VERSAO, devs: online(aps), aps: aps, pcs: computadores(), agora: agora(),
          cages: S.cages.filter(function (c) { return c.st !== 'del' && (painel || c.st !== 'fin'); }).map(gaiolaPublica),
          ev: S.ev.slice(-EV_PAINEL).map(eventoPublico)};
}

// ---------- aparelhos conectados (coletores e celulares; o painel não conta) ----------
// Cada aparelho tem a sua entrada no cache: dois aparelhos consultando juntos não apagam um ao outro.
function lerJson(s, padrao) { try { var v = JSON.parse(s); return v == null ? padrao : v; } catch (e) { return padrao; } }

// Cada aparelho tem um ID próprio, criado nele na primeira vez (o IP não é usado). A entrada "dv:ID" no cache guarda:
//   t visto por último · c conectado desde · n nome · nt hora do nome · nr quem deu o nome ('painel' ou 'aparelho')
//   ti coletor/celular · m modo (stage, saida, chegada) · v na tela (1) ou fora da tela (0) · f bips na fila do aparelho
//   b bips gravados · u último bip {msg, t} · sa de onde saiu a última gaiola que ele expediu {r, side, rua, dia}
//   x desconectado pelo painel (o aparelho fecha na próxima consulta)
// Situação: online (na tela, visto há menos de 90 s), fora da tela (trocou de página ou de aplicativo) ou sem sinal
// (parou de consultar). Fechou o coletor: sai da lista na hora. Sem notícia por 30 min: sai da lista.
// Os computadores (painéis) só são contados: entrada "pc:ID", vista há menos de 150 s.
var ONLINE_MS = 90000, SUMIR_MS = 30 * 60000, PC_MS = 150000;
var EU = null;                                   // nesta consulta: o nome que vale para o aparelho que consultou (vai em toda resposta)
var CAB_A = ['Hora', 'Aparelho', 'Nome', 'Tipo', 'O que aconteceu'];
var FMT_A = [[1, 'dd/MM HH:mm:ss'], [2, '@'], [3, '@']];

/** Aba Aparelhos: quando cada coletor ou celular conectou, saiu da tela, voltou, foi renomeado ou desconectado. */
function registrarAparelho(dev, info, oque) {
  try { aba('Aparelhos', CAB_A, FMT_A).appendRow([new Date(), txt(dev), txt(info.n || ''), info.ti || '', oque]); } catch (e) { /* o registro não pode parar o bip */ }
}
function lerAparelho(c, dev) { return lerJson(c.get('dv:' + dev), null); }
function gravarAparelho(c, dev, info) { c.put('dv:' + dev, JSON.stringify(info), 21600); }
function situacao(a, t) { return a.v === 0 ? 'fora' : t - a.t < ONLINE_MS ? 'online' : 'sinal'; }
function listaDe(c, chave) { var l = lerJson(c.get(chave), []); return Array.isArray(l) ? l : []; }
function tirarDaLista(c, dev) { var l = listaDe(c, 'devs'), i = l.indexOf(dev); if (i >= 0) { l.splice(i, 1); c.put('devs', JSON.stringify(l), 21600); } c.remove('dv:' + dev); }

/** Marca o aparelho que consultou: computador (painel) ou coletor/celular, com nome, tipo, modo e se está na tela.
 *  Já com MAX_APARELHOS online, um aparelho novo recebe a recusa (motivo 'limite') até um dos outros sair.
 *  Aparelho desconectado pelo painel recebe a recusa 'desligado' e fecha. */
function marcar(d) {
  if (!d || !d.dev) return null;
  var c = CacheService.getScriptCache(), t = agora();
  if (d.origem === 'painel') {                     // computador: só conta (um por navegador, mesmo com várias abas)
    if (d.pc) { var pid = String(d.pc).slice(0, 40), pl = listaDe(c, 'pcs'), pa = lerJson(c.get('pc:' + pid), 0);
      if (!pa || t - pa >= 20000) c.put('pc:' + pid, String(t), 21600);
      if (pl.indexOf(pid) < 0) c.put('pcs', JSON.stringify(pl.concat([pid]).slice(-100)), 21600); }
    return null;
  }
  var dev = String(d.dev).slice(0, 40), ant = lerAparelho(c, dev), lista = listaDe(c, 'devs');
  if (ant && ant.x) {                              // o painel mandou desconectar
    tirarDaLista(c, dev);
    return {status: 'erro', motivo: 'desligado', msg: 'Este aparelho foi desconectado pelo painel.'};
  }
  var vis = String(d.vis) === '0' ? 0 : 1, vivo = ant && t - ant.t < SUMIR_MS;
  if (vis && !(ant && ant.v !== 0 && t - ant.t < ONLINE_MS)
      && ativos(c, lista).filter(function (a) { return a.dev !== dev && a.st === 'online'; }).length >= MAX_APARELHOS) {
    return {status: 'erro', motivo: 'limite', msg: 'Já tem ' + MAX_APARELHOS + ' aparelhos conectados, o máximo. Feche o coletor num aparelho parado e este entra sozinho.'};
  }
  var nt = Number(d.nt) || 0, nomeD = String(d.nome || '').slice(0, 30);
  var fica = ant && (!nomeD || (ant.nt || 0) > nt);   // vale o nome mais recente (do painel ou do aparelho); pedido sem nome não apaga o nome
  var info = {t: t, c: vivo ? ant.c : t, n: fica ? ant.n : nomeD, nt: fica ? ant.nt : nt, nr: fica ? ant.nr : 'aparelho',
              o: String(d.origem || '').slice(0, 12), ti: d.tipo === 'celular' ? 'celular' : 'coletor', m: String(d.modo || '').slice(0, 10), v: vis,
              f: Math.max(0, Math.min(999, Number(d.fila) || 0)), b: vivo ? ant.b || 0 : 0, u: vivo ? ant.u || null : null, sa: vivo ? ant.sa || null : null};
  if (!vivo || t - ant.t >= 20000 || ['n', 'm', 'v', 'f', 'ti'].some(function (k) { return ant[k] !== info[k]; })) gravarAparelho(c, dev, info);
  if (lista.indexOf(dev) < 0) c.put('devs', JSON.stringify(lista.concat([dev]).slice(-200)), 21600);
  if (!vivo) registrarAparelho(dev, info, 'Conectou');
  else if (ant.v !== vis) registrarAparelho(dev, info, vis ? 'Voltou para a tela' : 'Saiu da tela');
  if (vivo && info.n !== ant.n) registrarAparelho(dev, info, 'Renomeado no aparelho (antes: ' + ant.n + ')');
  EU = {id: dev, n: info.n, nt: info.nt};
  return null;
}

/** Os aparelhos da lista (os desconectados e os sem notícia há 30 min ficam de fora), com a situação de cada um. */
function ativos(c, lista) {
  if (!lista.length) return [];
  var ks = lista.map(function (x) { return 'dv:' + x; }), m = c.getAll(ks), t = agora(), r = [];
  ks.forEach(function (k, i) {
    var v = lerJson(m[k], null);
    if (v && !v.x && t - v.t < SUMIR_MS && v.o !== 'painel') r.push({dev: lista[i], n: v.n || '', ti: v.ti || 'coletor', m: v.m || '', t: v.t, c: v.c || v.t, st: situacao(v, t), f: v.f || 0, b: v.b || 0, u: v.u || null, sa: v.sa || null});
  });
  return r;
}

/** Para o painel: ID, nome, tipo, modo, situação, desde quando, bips, fila, o último bip e a última saída de cada aparelho. */
function listaAparelhos() {
  var c = CacheService.getScriptCache();
  return ativos(c, listaDe(c, 'devs')).map(function (a) { return {id: a.dev, n: a.n, ti: a.ti, m: a.m, st: a.st, t: a.t, c: a.c, f: a.f, b: a.b, u: a.u, sa: a.sa}; })
    .sort(function (a, b) { return a.n < b.n ? -1 : a.n > b.n ? 1 : a.id < b.id ? -1 : 1; });
}
function online(aps) { return aps.filter(function (a) { return a.st === 'online'; }).length; }
/** Quantos computadores estão com o painel aberto. */
function computadores() {
  var c = CacheService.getScriptCache(), l = listaDe(c, 'pcs'), t = agora(), n = 0;
  if (!l.length) return 0;
  var m = c.getAll(l.map(function (x) { return 'pc:' + x; }));
  l.forEach(function (x) { var v = Number(m['pc:' + x]); if (v && t - v < PC_MS) n++; });
  return n;
}
/** Depois de um bip gravado (stage, saída ou chegada; o Desfazer não conta): conta o bip e guarda o último, para o painel
 *  mostrar o que o aparelho está fazendo. Na saída guarda também de onde a gaiola saiu (sa), para o painel mostrar quantas
 *  gaiolas da mesma letra ainda faltam naquela rua. */
function contarBip(d, r, dia) {
  if (!d || !d.dev || d.origem === 'painel' || !r || r.status !== 'ok' || !r._ev || r._ev.tipo === 'desfazer') return;
  var c = CacheService.getScriptCache(), dev = String(d.dev).slice(0, 40), a = lerAparelho(c, dev);
  if (!a) return;
  a.b = (a.b || 0) + 1; a.u = {msg: String(r.msg || '').slice(0, 80), t: agora()};
  if (r._ev.tipo === 'saida' && r.cage && r.cage.side) a.sa = {r: r.cage.r, side: r.cage.side, rua: r.cage.rua, dia: dia};
  gravarAparelho(c, dev, a);
}

/** Novo dia: cada aparelho conectado começa sem bips, sem último bip e sem última saída. */
function zerarAparelhos() {
  var c = CacheService.getScriptCache(), l = listaDe(c, 'devs'), novos = {};
  if (!l.length) return;
  var m = c.getAll(l.map(function (x) { return 'dv:' + x; }));
  l.forEach(function (x) { var a = lerJson(m['dv:' + x], null); if (a) { a.b = 0; a.u = null; a.sa = null; novos['dv:' + x] = JSON.stringify(a); } });
  if (Object.keys(novos).length) c.putAll(novos, 21600);
}

/** O aparelho avisa: saiu da tela (fora), fechou a página (sair) ou desconectou pelo botão (desconectar). Também o painel (sair). */
function presenca(d) {
  var c = CacheService.getScriptCache(), ev = String(d.ev || '');
  if (d.origem === 'painel') {
    if (ev === 'sair' && d.pc) { var pid = String(d.pc).slice(0, 40), pl = listaDe(c, 'pcs'), i = pl.indexOf(pid);
      if (i >= 0) { pl.splice(i, 1); c.put('pcs', JSON.stringify(pl), 21600); } c.remove('pc:' + pid); }
    return {status: 'ok'};
  }
  var dev = String(d.dev || '').slice(0, 40), a = dev ? lerAparelho(c, dev) : null;
  if (!a) return {status: 'ok'};
  if (ev === 'fora') { if (a.v !== 0) { a.v = 0; a.t = agora(); gravarAparelho(c, dev, a); registrarAparelho(dev, a, 'Saiu da tela'); } }
  else if (ev === 'sair' || ev === 'desconectar') { tirarDaLista(c, dev); registrarAparelho(dev, a, ev === 'sair' ? 'Fechou o coletor' : 'Desconectou (no aparelho)'); }
  return {status: 'ok'};
}

/** Painel: renomear um aparelho (o aparelho pega o nome novo na próxima consulta) ou desconectar (ele fecha). */
function aparelhoPeloPainel(acao, d) {
  var c = CacheService.getScriptCache(), dev = String(d.alvo || '').slice(0, 40), a = dev ? lerAparelho(c, dev) : null;
  if (!a || a.x) return {status: 'erro', msg: 'Esse aparelho já não está conectado.', aps: listaAparelhos()};
  if (acao === 'renomear') {
    var nome = String(d.nome || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!nome) return {status: 'erro', msg: 'Escreva o nome do aparelho.', aps: listaAparelhos()};
    if (nome === a.n) return {status: 'ok', aps: listaAparelhos()};   // o mesmo nome: nada muda
    var antigo = a.n; a.n = nome; a.nt = agora(); a.nr = 'painel';
    gravarAparelho(c, dev, a); registrarAparelho(dev, a, 'Renomeado no painel (antes: ' + antigo + ')');
  } else {
    a.x = 1; gravarAparelho(c, dev, a); registrarAparelho(dev, a, 'Desconectado pelo painel');
  }
  return {status: 'ok', aps: listaAparelhos()};
}

// ============================================================================================================
// Novo dia: guarda o dia nas abas de arquivo e limpa o mapa
// ============================================================================================================
var CONFERE_ARQ = 5000;   // limite: a nova tentativa só procura nas últimas 5000 linhas do arquivo. Aumente se um dia passar disso

/** Copia o dia para o arquivo e limpa a aba. Se uma tentativa de antes já tinha copiado e falhou depois, a linha é atualizada no lugar, e não repetida. */
function arquivar(nome, nomeArq, cab) {
  var sh = planilha().getSheetByName(nome);
  if (!sh || sh.getLastRow() < 2) return;
  garantirColunas(sh, cab, nome === 'Gaiolas' ? FMT_G : FMT_E);
  var ler = function (a, de, n) {
    return a.getRange(de, 1, n, cab.length).getValues().map(function (l) { return l.map(function (v) { return typeof v === 'string' ? txt(v) : v; }); });   // texto como "=..." não vira fórmula no arquivo
  };
  var vals = ler(sh, 2, sh.getLastRow() - 1).filter(function (l) { return l[0] !== ''; });
  if (vals.length) {
    var arq = aba(nomeArq, cab, nome === 'Gaiolas' ? FMT_G : FMT_E), fim = arq.getLastRow(), ini = Math.max(2, fim - CONFERE_ARQ + 1);
    var hora = nome === 'Gaiolas' ? 8 : 1, chave = function (l) { return l[0] + ' ' + Number(l[hora]); };   // número e hora: o número da gaiola recomeça a cada dia
    var ja = fim >= ini ? ler(arq, ini, fim - ini + 1) : [], onde = {}, prim = ja.length;
    ja.forEach(function (l, i) { onde[chave(l)] = i; });
    vals.forEach(function (l) {
      var i = onde[chave(l)];
      if (i === undefined) ja.push(l); else { ja[i] = l; prim = Math.min(prim, i); }
    });
    vals = ja.slice(prim); ini += prim;             // do primeiro que já estava lá em diante; num dia normal, só as linhas novas
    if (arq.getMaxRows() < ini + vals.length - 1) arq.insertRowsAfter(arq.getMaxRows(), ini + vals.length - 1 - arq.getMaxRows());
    arq.getRange(ini, 1, vals.length, cab.length).setValues(vals);
  }
  sh.getRange(2, 1, sh.getMaxRows() - 1, sh.getMaxColumns()).clearContent();
}

function novoDia(d) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return {status: 'erro', msg: 'Sistema ocupado. Tente de novo.'};
  try {
    var S = carregar();
    arquivar('Eventos', 'Arquivo eventos', CAB_E);
    arquivar('Gaiolas', 'Arquivo gaiolas', CAB_G);
    var N = novoEstado();
    N.seq = S.seq + 1;
    N.ini = agora();                                // a hora em que o dia começou: os coletores apagam o que é de antes
    N.u = S.u || [];                                // um reenvio de ontem que chegar agora continua sendo ignorado
    N.ev = [{seq: N.seq, t: agora(), tipo: 'novo-dia', msg: 'Novo dia: mapa limpo', nome: nomeDe(d), dev: String((d && d.dev) || ''), origem: 'painel', ids: []}];
    var js = JSON.stringify(N);
    salvarSistema(N, js);
    concluir(N, js);
    zerarAparelhos();
    return {status: 'ok', msg: 'Novo dia iniciado', estado: publico(N, true)};
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================================================
// Chave do aparelho: sem login. O painel abre uma vez pelo link com ?k=CHAVE (está na aba "Painel");
// o botão "Conectar coletor" mostra o QR do coletor já com a chave. "Trocar chave" desconecta os aparelhos antigos.
// A chave fica nas Propriedades do script (CHAVE) e, para não gastar a cota diária de leitura, também no cache.
// ============================================================================================================
function chaveAtual() {
  var c = CacheService.getScriptCache(), k = c.get('chave');
  if (k) return k;
  k = PropertiesService.getScriptProperties().getProperty('CHAVE') || criarChave(false);
  if (k) c.put('chave', k, 21600);
  return k;
}

function chaveValida(k) { var atual = chaveAtual(); return !!(atual && k && String(k) === atual); }

/** Cria a chave na primeira vez (ou troca, se pedido) e escreve o link do painel na aba "Painel", a primeira da planilha. */
function criarChave(trocar) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return null;
  try {
    var props = PropertiesService.getScriptProperties(), k = props.getProperty('CHAVE');
    if (!k || trocar) {
      k = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
      props.setProperty('CHAVE', k);
      var ss = planilha(), sh = ss.getSheetByName('Painel');
      if (!sh) {
        sh = ss.insertSheet('Painel', 0);
        if (sh.getMaxColumns() > 1) sh.deleteColumns(2, sh.getMaxColumns() - 1);
        sh.setColumnWidth(1, 820);
      }
      sh.getRange(1, 1, 3, 1).setValues([['Link do painel (abra no computador do painel; não compartilhe):'], [SITE + '?k=' + k],
                                          ['Chave criada em ' + Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'dd/MM/yyyy HH:mm')]]);
      SpreadsheetApp.flush();
    }
    CacheService.getScriptCache().put('chave', k, 21600);
    return k;
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================================================
// Web: só JSON, nenhuma tela. GET para consultar; POST (text/plain, sem preflight) para gravar.
// ============================================================================================================
var LEITURAS = {estado: 1, rota: 1, gaiola: 1};
var ESCRITAS = {stage: 1, saida: 1, chegada: 1, finalizar: 1, corrigir: 1, anotar: 1, desfazer: 1, novoDia: 1, trocarChave: 1, presenca: 1, renomear: 1, desligar: 1};

function doGet(e) {
  var p = (e && e.parameter) || {};
  var d = {raw: p.raw, dev: p.dev, nome: p.nome, origem: p.origem, tipo: p.tipo, modo: p.modo, vis: p.vis, fila: p.fila, nt: p.nt, pc: p.pc,
           desde: p.desde === undefined || p.desde === '' ? null : Number(p.desde)};
  return responder(atender(String(p.a || ''), p.k, d, 'GET'));
}

function doPost(e) {
  var corpo = lerJson((e && e.postData && e.postData.contents) || '', null);
  if (!corpo || typeof corpo !== 'object') return responder({status: 'erro', msg: 'Pedido ilegível.'});
  var d = corpo.dados && typeof corpo.dados === 'object' ? corpo.dados : {};
  if (corpo.uid) d.uid = String(corpo.uid).slice(0, 60);
  return responder(atender(String(corpo.a || ''), corpo.k, d, 'POST'));
}

function responder(r) { return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON); }

/** Porta única: confere a chave e chama o motor. */
function atender(acao, k, d, metodo) {
  d = d || {};
  try {
    var ok = chaveValida(k);
    if (!acao || acao === 'ping') return {status: 'ok', sistema: 'Volumoso', versao: VERSAO, chave: ok, agora: agora()};
    if (!LEITURAS[acao] && !ESCRITAS[acao]) return {status: 'erro', msg: 'Ação desconhecida: ' + acao};
    if (!ok) return {status: 'erro', motivo: 'chave', msg: 'Chave inválida. Conecte este aparelho pelo QR do painel.'};
    if (ESCRITAS[acao] && metodo !== 'POST') return {status: 'erro', msg: 'Para gravar, use POST.'};
    if (acao === 'presenca') return presenca(d);   // saiu da tela, fechou ou desconectou: não conta como consulta
    EU = null;
    var cheio = marcar(d);                         // já com MAX_APARELHOS conectados, um aparelho novo espera a vez; desconectado pelo painel fecha
    if (cheio) return cheio;
    var r = executar(acao, d);
    if (EU && r && typeof r === 'object') r.eu = EU;   // o nome que vale para este aparelho (o painel pode ter renomeado)
    return r;
  } catch (err) {
    return {status: 'erro', msg: 'Erro no Google: ' + (err && err.message ? err.message : err)};
  }
}

/** Cada ação do site, já com a chave conferida e o aparelho marcado. */
function executar(acao, d) {
  switch (acao) {
    case 'estado': {
      var v = CacheService.getScriptCache().get('v');
      var est = v !== null && d.desde != null && Number(v) === Number(d.desde) ? {seq: Number(v), igual: true} : publico(carregarLeitura(), d.origem === 'painel');
      if (est.igual) { var aps = listaAparelhos(); est.devs = online(aps); est.aps = aps; est.pcs = computadores(); est.agora = agora(); }
      return est;
    }
    case 'rota': return motorRota(carregarLeitura(), d.raw);
    case 'gaiola': return motorGaiola(carregarLeitura(), d.raw);
    case 'stage': return escrever(function (S) { return motorStage(S, d); }, d);
    case 'saida': return escrever(function (S) { return motorSaida(S, d); }, d);
    case 'chegada': return escrever(function (S) { return motorChegada(S, d); }, d);
    case 'finalizar': case 'corrigir': case 'anotar': {
      var motor = {finalizar: motorFinalizar, corrigir: motorCorrigir, anotar: motorAnotar}[acao];
      return d.origem === 'painel' ? escrever(function (S) { return motor(S, d); }, d) : {status: 'erro', msg: 'Só o painel faz isso.'};
    }
    case 'desfazer': return escrever(function (S) { return motorDesfazer(S, d); }, d);
    case 'novoDia': return novoDia(d);
    case 'renomear': case 'desligar': return d.origem === 'painel' ? aparelhoPeloPainel(acao, d) : {status: 'erro', msg: 'Só o painel faz isso.'};
    default: {
      var nova = criarChave(true);
      return nova ? {status: 'ok', msg: 'Chave trocada', chave: nova} : {status: 'erro', msg: 'Sistema ocupado. Tente de novo.'};
    }
  }
}
