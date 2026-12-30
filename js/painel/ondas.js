// Painel · as ondas de cada vaga: o que já chegou nela hoje, carregamento por carregamento. A tela das vagas (corredor.js), a janela Chegou (vagas.js) e o
// Finalizar (acoes.js) perguntam aqui, e a resposta sai sempre das mesmas gaiolas que o mapa mostra: não há outra lista em lugar nenhum.
// Onda é um carregamento: as gaiolas de uma rota que chegaram numa vaga para o mesmo veículo. A primeira rota que chega abre a 1ª onda da vaga; outra rota,
// ou a mesma depois de finalizada, abre a seguinte. São quantas o dia tiver. Quem numera é o script da planilha (o campo on de cada gaiola); enquanto ele
// não responde, ou com o script de antes da 3.12, a conta daqui dá o mesmo número.
'use strict';
/** As ondas da vaga hoje, na ordem: [{n: o número, rotas, gaiolas, t: a primeira chegada, fim: a hora em que acabou (0: aberta)}]. As rotas de uma
 *  gaiola mista são uma onda só. Igual à de servidor/Codigo.gs: testes/gaiolas.test.js confere. */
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

const ondasDaVaga = vaga => ondasDe(todasGaiolas(), vaga);
/** O aviso da chegada da gaiola c, com a onda quando não é a primeira. O texto da planilha não fala dela: é o mesmo que o coletor já mostrou antes da resposta. */
const comOnda = (msg, c) => { const o = c && c.vg && ondasDaVaga(c.vg).find(o => o.gaiolas.includes(c)); return o && o.n > 1 ? msg.replace(/ na vaga \d+/, m => `${m} · ${o.n}ª onda`) : msg; };
/** Todas as vagas que receberam alguma coisa hoje: vaga → as ondas dela. */
function ondasDoDia() {
  const m = new Map(); for (const c of todasGaiolas()) if (c.vg && (c.st === 'ok' || c.st === 'fin')) { if (!m.has(c.vg)) m.set(c.vg, []); m.get(c.vg).push(c); }
  for (const [v, cs] of m) m.set(v, ondasDe(cs, v)); return m;
}
const rotaDa = o => rotulo(o.rotas.slice().sort(byCode)), abertas = l => l.filter(o => !o.fim);
/** O que falta para a onda estar inteira na vaga. faltam: as gaiolas das rotas dela que estão a caminho ou no stage; fora: as que já chegaram, mas não aqui. */
function faltaDa(o) {
  if (o.fim) return {faltam: [], fora: []}; const dela = c => c.r.some(r => o.rotas.includes(r));
  return {faltam: todasGaiolas().filter(c => (c.st === 'cam' || c.st === 'arm') && dela(c)).sort((a, b) => (a.st === b.st ? ordCage(a, b) : a.st === 'cam' ? -1 : 1)), fora: todasGaiolas().filter(c => c.st === 'ok' && dela(c) && !o.gaiolas.includes(c))};
}
/** Em que onda entra uma gaiola destas rotas nesta vaga: {n, nova: abre uma onda, dona: a que está na vaga agora, antes: a última que já acabou ali}. */
function ondaPara(rotas, vaga) {
  const l = ondasDaVaga(vaga), ab = abertas(l), dela = ab.find(o => o.rotas.some(r => rotas.includes(r)));
  return {n: dela ? dela.n : l.length ? l[l.length - 1].n + 1 : 1, nova: !dela, dona: dela ? null : ab[0] || null, antes: l.filter(o => o.fim).pop() || null};
}
