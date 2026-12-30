// Painel · a aba Vagas. Primeiro ela pergunta em qual corredor a pessoa está: 1 a 15, 16 a 44, 45 a 54 ou 55 a 64. Escolheu: a câmera entra no corredor, e só
// ele aparece, visto de uma ponta, como no desenho da operação. Cada vaga tem uma caixa na beira do corredor, com a onda, a rota, quantas gaiolas chegaram e
// quantas faltam. Amarelo: ainda falta gaiola. Verde: chegaram todas, e o Finalizar aparece. Finalizou: a caixa vai embora, e a da onda seguinte atravessa o
// corredor e entra no lugar dela. A onda que acabou continua ali, para consultar.
// Onde há parede em frente às vagas, é nela que a próxima onda espera, na altura da vaga dela. O corredor 16 a 44 não tem essa parede: ali se passa de uma onda
// para a outra pelas setinhas da caixa. Tocar numa vaga leva a câmera até ela e abre, do lado, as gaiolas: as que chegaram, as que faltam e onde estão, e o que
// dá para corrigir. As gaiolas aparecem pela rota, e nunca pelo código do QR.
// O desenho do corredor fica em js/painel/cenavagas.js; as contas, em js/painel/ondas.js; quem grava é js/painel/acoes.js.
'use strict';
// Cada corredor, como nos desenhos da operação. esq e dir: as colunas de vagas, da do fundo para a de perto de quem olha, e o lado em que ficam (o veículo
// encosta do lado de fora). parede: de que lado ela fica, em frente às vagas; vazio: não existe. grades: onde há guarda-corpo. setas: por onde os puxadores
// sobem. Outro setor, com outro galpão, entra com a planta dele aqui, sem mexer nas contas.
const PLANTAS = [
  {dir: [15, 1], parede: 'esq', setas: true},
  {esq: [16, 29], dir: [44, 30], parede: '', grades: ['meio-topo', 'esq-pe', 'dir-pe'], setas: true},
  {dir: [45, 54], parede: 'esq', grades: ['dir-topo', 'dir-pe']},
  {esq: [64, 55], parede: 'dir', setas: true},
];
const deAte = ([a, b]) => Array.from({length: Math.abs(b - a) + 1}, (_, i) => a + i * Math.sign(b - a)), hora = t => new Date(t + DRIFT).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
const PASSA = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d < 0 ? 'M15 5 8 12l7 7' : 'm9 5 7 7-7 7'}"/></svg>`;
// vagCorr: o corredor na tela (-1: ainda na pergunta) · vagSel: a vaga aberta (0: nenhuma) · vagOnda: a onda dela que se está vendo (0: a de agora) · vagMexe: a
// gaiola com as opções abertas, ou 'onda' · vagPede: a correção que espera o sim · vagNota: o texto da anotação que está sendo escrita (null: nenhuma)
let vagCorr = -1, vagSel = 0, vagOnda = 0, vagMexe = 0, vagPede = null, vagNota = null, vagCena = -1;
/** vaga → {k, t}: o Finalizar que está nela (o número da onda; vazio: não há botão) e desde quando. O que acabou de aparecer ainda não vale: quem ia tocar ali via outra coisa, o "Falta 1", o Finalizar da onda anterior ou a caixa ainda longe. */
const vagBotao = new Map(), ACABOU_DE_ENTRAR = 650;

/** Da janela para o mapa: a câmera vai até as gaiolas da rota que ainda estão no stage, na rua e na sombra, e elas piscam. O Voltar devolve à janela. */
function verAsQueFaltam(code) { const R = routes().get(code); if (!R || !R.N) return; fecharJanelas(); selId = 0; go({v: 'route', code, todas: true, volta: {v: 'home', abre: 'vagas'}}); }
/** Abre a aba. Sem nada, ela pergunta em qual corredor a pessoa está. v: já se sabe a vaga, e ela abre direto; true: volta para onde a pessoa estava. */
function abrirVagas(v) {
  if (v !== true || !CORREDORES[vagCorr]) { fecharVaga(); vagCorr = v > 0 ? corredorDa(v) : -1; vagCena = -1; if (v > 0) abrirVaga(v); }
  $('#vagas').hidden = false; drawVagas(); setTimeout(() => { const x = vagCorr < 0 ? $(`#vagQ [data-corr="${lerLocal('vol-vagas-corredor', 0)}"]`) : $('#vagL .xb'); if (x) x.focus({preventScroll: true}); }, 30);
}
/** Respondeu a pergunta: a câmera entra no corredor escolhido. -1: volta para a pergunta. */
function escolherCorredor(i) { vagCorr = CORREDORES[i] ? i : -1; vagCena = -1; if (vagCorr >= 0) gravarLocal('vol-vagas-corredor', i); fecharVaga(); }
/** Abre uma vaga. n: a onda que se quer ver; sem ela, a que está na vaga agora. */
function abrirVaga(v, n = 0) { vagSel = v; vagOnda = n; vagMexe = 0; vagPede = vagNota = null; }
function fecharVaga() { abrirVaga(0); }

// ---------- as caixas do corredor ----------
/** A onda que a caixa da vaga mostra: a escolhida nas setinhas ou nas abas, se for a da vaga aberta; senão, a que está nela agora. null: livre. */
const naTela = (v, l) => (vagSel === v && vagOnda && l.find(o => o.n === vagOnda)) || abertas(l)[0] || null;
/** A onda que espera e tem caixa própria na parede: não precisa ocupar a da vaga para ser vista. */
const naParede = (v, l, o) => !!(o && !o.fim && PLANTAS[corredorDa(v)].parede && abertas(l).slice(1, 3).includes(o));
/** Em que pé a onda está: a cor, o texto da caixa e o de quem ouve a tela. */
function peDa(o, l) {
  if (o.fim) return {c: 'foi', t: `Finalizada ${hora(o.fim)}`, q: 0}; const {faltam, fora} = faltaDa(o), q = faltam.length, vez = abertas(l)[0] === o;
  return {c: q || fora.length ? 'falta' : 'feita', t: q ? (q === 1 ? 'Falta 1' : `Faltam ${q}`) : fora.length ? ondeFora(fora) : vez ? '' : 'Aguardando', q, vez, g: q ? (q === 1 ? ' gaiola' : ' gaiolas') : ''};
}
/** Onde estão as gaiolas da rota que chegaram, mas não aqui: "1 na vaga 5", "3 em outras vagas". A vaga não fica verde com elas fora: pode ser gaiola na vaga errada. */
const ondeFora = cs => { const vs = [...new Set(cs.map(c => c.vg || 0))]; return `${cs.length} ${vs.length > 1 ? 'em outras vagas' : vs[0] ? `na vaga ${vs[0]}` : 'sem vaga'}`; };
/** A rota da gaiola mista em poucas letras, para a caixa do fundo: "VX10·11·12" vira "VX10+". */
const breveDa = r => { const l = r.split('·'); return l.length > 1 ? l[0] + '+' : r; };
/** O que vai escrito na caixa: a onda, a rota, o número de gaiolas que chegaram e, embaixo, quantas faltam ou o Finalizar. na: 0, na vaga; 1 ou 2, esperando na parede; mais: quantas ondas não couberam. */
function escrito(v, l, o, na, mais) {
  const p = peDa(o, l), r = rotaDa(o), i = l.indexOf(o), n = o.gaiolas.length, foco = na ? `w${v}-${o.n}` : `vg${v}`, abre = vagSel === v && naTela(v, l) === o, fala = `${na ? `Na parede, para a vaga ${v}` : `Vaga ${v}`}: ${o.n}ª onda, ${esc(r)}, ${gaiolasTxt(n)} ${n === 1 ? 'chegou' : 'chegaram'}${p.t ? `, ${p.t.toLowerCase()}` : ', chegaram todas'}`;
  const ir = (k, d) => (!na && l.length > 1 && l[k] ? `<button type="button" class="ir ${d < 0 ? 'a' : 'p'}" data-vg="${v}" data-onda="${l[k].n}" data-f="${d < 0 ? 'a' : 'p'}${v}" aria-label="Vaga ${v}: ver a ${l[k].n}ª onda, ${esc(rotaDa(l[k]))}">${PASSA(d)}</button>` : '');
  return `<button type="button" class="on1" data-vg="${v}"${na ? ` data-onda="${o.n}"` : ''} data-f="${foco}" aria-expanded="${abre}" aria-label="${fala}"></button><small>${ir(i - 1, -1)}<span>${o.n}ª onda</span>${ir(i + 1, 1)}</small><b data-breve="${esc(breveDa(r))}">${esc(r)}</b><span class="qt">${n}</span>${mais ? `<span class="cxm">+${mais}</span>` : ''}${p.c === 'feita' && !na && p.vez ? `<button type="button" class="fim" data-fim="${v}" data-f="f${v}-${o.n}" aria-label="Finalizar a ${esc(r)} na vaga ${v}">Finalizar</button><em class="est pronta">Completa</em>` : `<em class="est">${esc(p.t)}<i>${p.g || ''}</i></em>`}`;
}
/** As caixas que o corredor tem de ter agora e o que está escrito nas vagas livres. A caixa da vaga é sempre a mesma enquanto a onda dela for a mesma, ainda que se esteja olhando outra. */
function caixasDe(W) {
  const lista = [], livres = new Map(), parede = PLANTAS[vagCorr].parede;
  for (let v = CORREDORES[vagCorr].de; v <= CORREDORES[vagCorr].ate; v++) {
    const l = W.get(v) || [], ab = abertas(l), vista = naTela(v, l), o = naParede(v, l, vista) ? ab[0] : vista, espera = parede ? ab.slice(1) : [], sel = vagSel === v;
    if (o) { const p = peDa(o, l); lista.push({k: `${v}-${(ab[0] || o).n}`, v, onde: 0, sel, cls: `${p.c}${o.fim || (ab[0] && o !== ab[0]) ? ' outra' : ''}${sel && vista === o ? ' sel' : ''}`, rota: rotaDa(o), n: o.gaiolas.length, dentro: escrito(v, l, o, 0)}); }
    else { const u = l[l.length - 1]; livres.set(v, {sel, onda: u ? u.n : 0, dentro: u ? `${CHECK}${esc(rotaDa(u))}` : '', fala: `Vaga ${v}, livre${u ? `. A ${u.n}ª onda, ${esc(rotaDa(u))}, já foi finalizada` : ''}`}); }
    espera.slice(0, estreita() ? 1 : 2).forEach((w, i, t) => lista.push({k: `${v}-${w.n}`, v, onde: i || t.length === 1 ? 2 : 1, sel, cls: `${peDa(w, l).c} espera${sel && vista === w ? ' sel' : ''}`, rota: rotaDa(w), n: w.gaiolas.length, dentro: escrito(v, l, w, i + 1, i === t.length - 1 ? espera.length - t.length : 0)}));
  } return {lista, livres};
}

// ---------- do lado: o que está chegando ou, com uma vaga aberta, as gaiolas dela ----------
function chegando(W) {
  const k = CORREDORES[vagCorr], cam = todasGaiolas().filter(c => c.st === 'cam'), m = new Map(), semVaga = todasGaiolas().filter(c => c.st === 'ok' && !c.vg);
  for (const c of cam) { const r = rotulo(c.r), vs = [...W].filter(([, l]) => abertas(l).some(o => o.rotas.some(x => c.r.includes(x)))).map(([v]) => v), daqui = vs.filter(v => v >= k.de && v <= k.ate); if (vs.length && !daqui.length) continue; if (!m.has(r)) m.set(r, {r, cs: [], v: daqui.length === 1 && vs.length === 1 ? daqui[0] : 0, vs: daqui}); m.get(r).cs.push(c); }
  const linhas = [...m.values()].sort((a, b) => (b.v > 0) - (a.v > 0) || a.v - b.v || byCode(a.r, b.r)), item = x => { const o = x.v && abertas(W.get(x.v)).find(o => o.rotas.some(r => x.cs[0].r.includes(r))); return `<li><b>${esc(x.r)}</b><span>${gaiolasTxt(x.cs.length)}<small>${x.v ? `vaga ${x.v} · ${o.n}ª onda` : x.vs.length ? `vagas ${x.vs.join(' e ')}` : 'ainda sem vaga'}</small></span><button type="button" class="ch1" data-chegou="${x.cs.sort((a, b) => a.ts - b.ts)[0].id}" data-f="c${esc(x.r)}">Chegou</button></li>`; };
  return `<h3>A caminho${linhas.length ? '' : '<small>nenhuma gaiola agora</small>'}</h3>${linhas.length ? `<ul class="cam">${linhas.map(item).join('')}</ul>` : ''}
    ${semVaga.length ? `<h3>Chegaram sem vaga informada</h3><ul class="cam">${semVaga.map(c => `<li><b>${esc(lbl(c))}</b><span>1 gaiola<small>chegou ${ha(c.tc)}</small></span><button type="button" class="ch1" data-muda="${c.id}" data-f="s${c.id}">Dizer a vaga</button></li>`).join('')}</ul>` : ''}
    <ul class="leg"><li><i class="falta"></i>Ainda falta gaiola nesta vaga</li><li><i class="feita"></i>Chegaram todas: dá para finalizar</li>${PLANTAS[vagCorr].parede ? '<li><i class="esp"></i>Na parede: a onda que espera a vaga</li>' : ''}</ul>`;
}
/** A pergunta antes de corrigir, ou de finalizar com gaiola fora daqui: o que vai mudar, em uma frase. */
const pergunta = () => `<div class="pede"><p>${esc(vagPede.t)}</p><div><button type="button" class="sim${vagPede.divide ? ' ok' : ''}" data-sim data-f="sim">${vagPede.b}</button><button type="button" data-nao data-f="nao">Cancelar</button></div></div>`;
function vagaAberta(W) {
  const v = vagSel, l = W.get(v) || [], ab = abertas(l), o = naTela(v, l);
  if (!o && !l.length) return '<p class="vazia">Livre. Nenhuma onda passou por aqui hoje.</p>';
  const abas = `<div class="abas" role="group" aria-label="Ondas da vaga ${v}">${l.map(x => `<button type="button" class="${peDa(x, l).c}" data-vg="${v}" data-onda="${x.n}" data-f="o${x.n}" aria-pressed="${x === o}" aria-label="${x.n}ª onda, ${esc(rotaDa(x))}: ${(peDa(x, l).t || 'chegaram todas').toLowerCase()}"><small>${x.n}ª onda</small><b>${esc(rotaDa(x))}</b></button>`).join('')}</div>`;
  if (!o) return `${abas}<p class="vazia">Livre: a última onda daqui já foi finalizada.</p>`;
  const cs = o.gaiolas.slice().sort((a, b) => (b.tc || 0) - (a.tc || 0)), n = cs.length;
  if (o.fim) {
    const nota = cs.map(c => c.ob).find(Boolean);
    return `${abas}<p class="sit foi">${CHECK}<span>Finalizada às ${hora(o.fim)}<small>${gaiolasTxt(n)}${cs[0].nf ? ' · ' + esc(cs[0].nf) : ''}</small></span></p><ul class="gls">${cs.map(c => `<li><b>${esc(lbl(c))}</b><span>chegou às ${hora(c.tc)}</span></li>`).join('')}</ul>
      ${nota ? `<p class="obs"><b>Correção anotada</b>${esc(nota)}</p>` : ''}${vagNota === null ? '<button type="button" class="txt" data-nota data-f="nota">Anotar uma correção</button>' : `<form class="nota1"><label for="vagNt">O registro não muda. A anotação fica junto dele, com a hora.</label><textarea id="vagNt" rows="3" maxlength="160" placeholder="O que precisa ser corrigido?">${esc(vagNota)}</textarea><div><button type="submit" class="sim">Anotar</button><button type="button" data-nota0>Cancelar</button></div></form>`}`;
  }
  const {faltam, fora} = faltaDa(o), vez = ab[0] === o, parede = PLANTAS[vagCorr].parede, cam = faltam.filter(c => c.st === 'cam'), arm = faltam.filter(c => c.st === 'arm'), lugares = new Map(); for (const c of arm) { const w = whereOf(c); if (!lugares.has(w)) lugares.set(w, []); lugares.get(w).push(c); }
  const linhaCam = c => `<li><b>${esc(lbl(c))}</b><span>a caminho${c.ts ? ` · saiu ${ha(c.ts)}` : ''}</span><button type="button" class="ch1" data-chegou="${c.id}" data-vaga="${v}" data-f="c${c.id}">Chegou</button></li>`;
  const linhaArm = ([w, l]) => `<li><b>${esc(lbl(l[0]))}</b><span>${l.length === 1 ? '' : `${gaiolasTxt(l.length)} · `}${esc(w)}</span><button type="button" class="ver1" data-ver="${esc(o.rotas.find(r => l[0].r.includes(r)))}" data-f="v${l[0].id}">Ver no mapa</button></li>`;
  const linhaFora = c => `<li><b>${esc(lbl(c))}</b><span>${c.vg ? `na vaga ${c.vg}` : 'sem vaga informada'}${c.tc ? ` · ${ha(c.tc)}` : ''}</span><button type="button" class="ver1" data-traz="${c.id}" data-f="z${c.id}" aria-label="Trazer a gaiola da ${esc(lbl(c))} para a vaga ${v}">Trazer</button></li>`;
  const linhaOk = c => (vagPede && vagPede.ids.length === 1 && vagPede.ids[0] === c.id ? `<li class="perg">${pergunta()}</li>` : `<li${vagMexe === c.id ? ' class="ab"' : ''}><b>${esc(lbl(c))}</b><span>chegou ${ha(c.tc)}${c.nc && c.nc !== 'Painel' ? ' · ' + esc(c.nc) : ''}</span><button type="button" class="tres" data-mexe="${c.id}" data-f="m${c.id}" aria-expanded="${vagMexe === c.id}" aria-label="Corrigir a gaiola da ${esc(lbl(c))} que chegou ${ha(c.tc)}">⋯</button>${vagMexe === c.id ? `<div class="ops"><button type="button" data-muda="${c.id}" data-f="u${c.id}">Mudar de vaga</button><button type="button" data-tira="${c.id}" data-f="t${c.id}">Tirar da vaga</button></div>` : ''}</li>`);
  const sit = faltam.length ? `<p class="sit falta"><span>${faltam.length === 1 ? 'Falta 1 gaiola' : `Faltam ${faltam.length} gaiolas`}<small>${n} de ${n + faltam.length + fora.length} já ${n === 1 ? 'chegou' : 'chegaram'}${fora.length ? ` aqui · ${ondeFora(fora)}` : ''}</small></span></p>` : fora.length ? `<p class="sit falta"><span>${fora.length === 1 ? 'Falta 1 gaiola aqui' : `Faltam ${fora.length} gaiolas aqui`}<small>${n} de ${n + fora.length} já ${n === 1 ? 'chegou' : 'chegaram'} aqui · ${ondeFora(fora)}</small></span></p>` : `<p class="sit feita">${CHECK}<span>${n === 1 ? 'A gaiola chegou' : `Chegaram as ${n} gaiolas`}<small>${vez ? 'em expedição até finalizar' : `entra na vaga quando a ${esc(rotaDa(ab[0]))} for finalizada`}</small></span></p>`;
  return `${abas}${sit}${vez ? '' : `<p class="onde">${parede ? 'Esperando na parede, em frente à vaga.' : 'Esperando a vez. Este corredor não tem parede para a próxima onda.'}</p>`}${vez && !faltam.length && !fora.length ? `<button type="button" class="fim gde" data-fim="${v}" data-f="g${v}-${o.n}">Finalizar ${esc(rotaDa(o))}</button>` : ''}
    ${faltam.length || fora.length ? `<h3>Faltam</h3><ul class="gls">${cam.map(linhaCam).join('')}${[...lugares].map(linhaArm).join('')}${fora.map(linhaFora).join('')}</ul>` : ''}${vez && !faltam.length && fora.length ? (vagPede && vagPede.divide ? pergunta() : `<button type="button" class="txt" data-divide data-f="divide">Finalizar só com ${n === 1 ? 'a que está' : `as ${n} que estão`} aqui</button>`) : ''}<h3>Chegaram</h3><ul class="gls">${cs.map(linhaOk).join('')}</ul>
    ${vagPede && vagPede.onda && !vagPede.divide ? pergunta() : `<div class="corr1${vagMexe === 'onda' ? ' ab' : ''}"><button type="button" class="txt" data-mexe="onda" data-f="monda" aria-expanded="${vagMexe === 'onda'}">Corrigir a onda inteira</button>${vagMexe === 'onda' ? `<div class="ops"><button type="button" data-muda="onda" data-f="uonda">Mudar de vaga</button><button type="button" data-tira="onda" data-f="tonda">Tirar da vaga</button></div>` : ''}</div>`}`;
}

// ---------- a janela ----------
/** A pergunta de entrada: as quatro opções, e mais nada. */
const aPergunta = () => `<button type="button" class="xb" data-f="xq" aria-label="Fechar">×</button><h2 id="vagT">Em qual vaga você está?</h2><div class="quatro" role="group" aria-labelledby="vagT">${CORREDORES.map((k, i) => `<div class="opc" style="--i:${i}"><i></i><i></i><i></i><i></i><button type="button" data-corr="${i}" data-f="k${i}" aria-label="${k.de} a ${k.ate}"><span><b>${k.de}</b>a<b>${k.ate}</b></span></button></div>`).join('')}</div>`;
function drawVagas(refaz) {
  const B = $('#vagB'), cs = todasGaiolas();
  if (!$('#vagQ')) { B.innerHTML = '<section class="perg4" id="vagQ"></section><div class="cv" id="vagM"><div class="palco"><div class="cena" id="vagP"></div></div><aside class="cvl" id="vagL" aria-label="Gaiolas"></aside></div>'; $('#vagQ').innerHTML = aPergunta(); CENA.ligar($('#vagP')); }
  B.classList.toggle('escolhe', vagCorr < 0); if (vagCorr < 0) { vagCena = -1; return; }
  if (vagSel && corredorDa(vagSel) !== vagCorr) fecharVaga(); const W = ondasDoDia(); if (vagSel && vagOnda && !(W.get(vagSel) || []).some(o => o.n === vagOnda)) vagOnda = 0; if (vagPede && !vagPede.ids.every(id => cs.some(c => c.id === id && c.st === 'ok' && c.vg === vagSel))) vagPede = null;
  for (let v = CORREDORES[vagCorr].de; v <= CORREDORES[vagCorr].ate; v++) { const o = abertas(W.get(v) || [])[0], q = o && faltaDa(o), k = o && !q.faltam.length && !q.fora.length ? o.n : '', era = vagBotao.get(v); if (!era || era.k !== k) vagBotao.set(v, {k, t: era ? performance.now() : -1e9}); }
  const k = CORREDORES[vagCorr], daqui = [...W].filter(([v]) => corredorDa(v) === vagCorr).flatMap(([, l]) => l), foi = daqui.filter(o => o.fim).length, falta = daqui.filter(o => !o.fim && faltaDa(o).faltam.length).length;
  B.classList.toggle('com-vaga', !!vagSel); if (vagNota === null || !$('#vagNt')) fichaDoLado(W, k, falta, foi);      // quem está escrevendo uma anotação não perde o texto quando chega um bip
  const p = $('#vagP'), nova = refaz === true || vagCena !== vagCorr; CENA.coberto(estreita() ? Math.round($('#vagL').getBoundingClientRect().top - p.getBoundingClientRect().top) : 0); if (nova) { CENA.montar(p, PLANTAS[vagCorr]); vagCena = vagCorr; }
  const {lista, livres} = caixasDe(W); CENA.pintar(lista, livres, q => { const [v, n] = q.split('-').map(Number); return (W.get(v) || []).some(o => o.n === n && o.fim); }, nova); if (CENA.alvo() !== vagSel) CENA.ir(vagSel, nova ? 0 : undefined); else CENA.medir();
}
/** O que fica do lado do corredor (na tela estreita, no pé dela): qual corredor é, o botão de trocar e o que vem a caminho ou, com uma vaga aberta, as gaiolas dela. */
function fichaDoLado(W, k, falta, foi) {
  const L = $('#vagL');
  const conta = [falta ? `<b class="sf">${falta} esperando gaiola</b>` : '', foi ? `${foi} ${foi === 1 ? 'finalizada' : 'finalizadas'}` : ''].filter(Boolean).map(t => `<span>${t}</span>`).join('') || 'Nenhuma onda ainda', X = '<button type="button" class="xb" data-f="x" aria-label="Fechar">×</button>';
  const html = vagSel ? `<header><span class="plate">Vaga ${vagSel}</span><button type="button" class="volta" data-fecha data-f="fecha" aria-label="Fechar a vaga ${vagSel} e ver o corredor inteiro">${PASSA(-1)}Corredor</button>${X}</header>${vagaAberta(W)}`
    : `<header><span class="plate">Vagas ${k.de} a ${k.ate}</span><button type="button" class="troca" data-troca data-f="troca" aria-label="Trocar de corredor">Trocar</button>${X}</header><div class="conta"><span class="sum">${conta}</span><button type="button" class="csv" data-planilha data-f="csv">${BAIXAR}<span>Baixar planilha</span></button></div>${chegando(W)}`;
  if (L.escrito === html) return; const era = L.querySelector('.abas'), rola = era && era.childElementCount > 3 && +L.dataset.v === vagSel ? era.scrollLeft : -1; L.innerHTML = L.escrito = html; L.dataset.v = vagSel;      // um bip que não muda nada daqui não refaz a ficha
  const A = L.querySelector('.abas'), on = A && A.querySelector('[aria-pressed=true]'); if (A && A.childElementCount > 3) { A.scrollLeft = Math.max(0, rola); if (on && (on.offsetLeft - A.offsetLeft < A.scrollLeft || on.offsetLeft - A.offsetLeft + on.offsetWidth > A.scrollLeft + A.clientWidth)) A.scrollLeft = on.offsetLeft - A.offsetLeft - 40; }      // muitas ondas: a lista delas não volta ao começo a cada bip, e a escolhida está sempre à vista
}
/** Uma gaiola acabou de chegar nesta vaga: a caixa dela acende, se for deste corredor. */
const acenderVaga = v => CENA.acender(v);
/** Respondeu a pergunta, ou quer trocar: a opção afunda e as outras somem. Enquanto isso o corredor é montado por baixo, com a hora de tudo já combinada: quando a pergunta se desfaz, a câmera entra nele sem esperar conta nenhuma. */
function entrarNo(i, b) {
  if (i < 0) { escolherCorredor(-1); drawVagas(); focarVaga(`k${lerLocal('vol-vagas-corredor', 0)}`); return; }
  if (RM) { escolherCorredor(i); drawVagas(); focarVaga('troca'); return; }
  const o = b.closest('.opc'), Q = $('#vagQ'); if (Q.classList.contains('indo')) return; Q.classList.add('indo'); o.classList.add('esta'); const t0 = performance.now(), sai = () => { Q.classList.remove('indo'); o.classList.remove('esta'); };
  requestAnimationFrame(() => setTimeout(() => {      // primeiro o quadro em que a opção responde ao toque; a montagem vem depois dele
    if ($('#vagas').hidden || vagCorr >= 0) { sai(); return; } escolherCorredor(i); drawVagas(); const falta = Math.max(0, 230 - (performance.now() - t0)); CENA.entrar(falta);
    Q.animate([{opacity: 1}, {opacity: 0}], {duration: 300, delay: falta, easing: 'ease-out', fill: 'both'}).onfinish = e => { sai(); e.target.cancel(); }; focarVaga('troca');
  }));
}
/** Esc com uma vaga aberta: fecha só ela. Com uma anotação pela metade, só sai do campo: o texto não se perde. */
function vagasEscapar() {
  if (!vagSel) return false; const v = vagSel, t = $('#vagNt'); if (t && document.activeElement === t && t.value.trim()) { t.blur(); return true; } if (t && !t.value.trim()) { vagNota = null; drawVagas(); focarVaga('nota'); return true; }
  fecharVaga(); drawVagas(); focarVaga(`vg${v}`); return true;
}
/** O foco volta para o botão de nome f. Se ele não existe mais (a onda saiu da vaga, a pergunta foi respondida), vai para o que ficou no lugar: quem usa o teclado não se perde. */
const focarVaga = f => { const v = /^[a-z]+(\d+)/.exec(f), acha = x => x && $(`#vagB [data-f="${CSS.escape(x)}"]`), b = acha(f) || (v && /^(f|d|w|a|p|g|vg)\d/.test(f) && acha('vg' + v[1])) || acha(vagSel ? 'fecha' : vagCorr < 0 ? 'k0' : 'troca'); if (b) b.focus({preventScroll: true}); };
$('#vagas').addEventListener('submit', async e => { e.preventDefault(); const t = $('#vagNt').value.trim(), v = vagSel, o = naTela(v, ondasDaVaga(v)); if (!t || !o || !o.fim) return; vagNota = null; const foi = anotarAoVivo(v, o, t); drawVagas(); focarVaga('nota'); if (!await foi && vagSel === v && vagNota === null) { vagNota = t; drawVagas(); } });      // não gravou: o que a pessoa escreveu volta para o campo
$('#vagas').addEventListener('input', e => { if (e.target.id === 'vagNt') vagNota = e.target.value; });
$('#vagas').addEventListener('click', e => {
  if (e.detail > 1 && !e.target.closest('.ir')) return;
  if (e.target === $('#vagas') || e.target.closest('.xb')) { $('#vagas').hidden = true; fecharVaga(); vagCorr = vagCena = -1; return; }
  if (e.target.closest('[data-planilha]')) { baixarPlanilha(); return; }
  const b = e.target.closest('button'), d = b ? b.dataset : {}, redesenha = f => { drawVagas(); if (f) focarVaga(f); }, da = v => naTela(v, ondasDaVaga(v));
  if (d.corr) { entrarNo(+d.corr, b); return; }
  if ('troca' in d) { entrarNo(-1); return; }
  if (d.fim) { const v = +d.fim, o = abertas(ondasDaVaga(v))[0]; if (o && performance.now() - Math.max((vagBotao.get(v) || {t: 0}).t, b.closest('#vagP') ? CENA.desde() : 0) > ACABOU_DE_ENTRAR) { if (vagSel === v) abrirVaga(v); finalizarAoVivo(o, v); } return; }
  if (d.chegou) { const c = camPorId(+d.chegou); if (c) abrirChegada(c, +d.vaga || 0); return; }
  if (d.ver) { verAsQueFaltam(d.ver); return; }
  if (d.muda) { const o = da(vagSel), cs = d.muda === 'onda' ? o.gaiolas : todasGaiolas().filter(c => c.id === +d.muda); if (cs.length) abrirMudanca(cs, cs[0].vg || 0); return; }
  if (d.traz) { const c = todasGaiolas().find(c => c.id === +d.traz && c.st === 'ok'); if (c) abrirMudanca([c], c.vg || 0, vagSel); return; }
  if ('divide' in d) { const o = da(vagSel), n = o.gaiolas.length; vagPede = {ids: o.gaiolas.map(c => c.id), onda: true, divide: true, de: 'divide', b: 'Finalizar', t: `A ${rotaDa(o)} tem ${ondeFora(faltaDa(o).fora).replace(/^(\d+)/, (_, q) => gaiolasTxt(+q))}. Finalizar na vaga ${vagSel} só com ${n === 1 ? 'a que está' : `as ${n} que estão`} aqui?`}; redesenha('nao'); return; }
  if (d.tira) { const o = da(vagSel), onda = d.tira === 'onda', cs = onda ? o.gaiolas : o.gaiolas.filter(c => c.id === +d.tira), n = cs.length; if (!n) return; vagPede = {ids: cs.map(c => c.id), onda, de: d.f, b: 'Tirar', t: `Tirar ${onda ? (n === 1 ? 'a única gaiola' : `as ${n} gaiolas`) : 'esta gaiola'} da ${onda ? rotaDa(o) : lbl(cs[0])} da vaga ${vagSel}? ${paraOnde(cs)}`}; redesenha('nao'); return; }
  if ('sim' in d) { const p = vagPede, v = vagSel, o = da(v); vagPede = null; vagMexe = 0; if (p.divide) { abrirVaga(v); finalizarAoVivo(o, v, true); } else corrigirAoVivo(p.ids, 0); return; }
  if ('nao' in d) { const de = vagPede.de; vagPede = null; redesenha(de); return; }
  if (d.mexe) { const k = d.mexe === 'onda' ? 'onda' : +d.mexe; vagMexe = vagMexe === k ? 0 : k; vagPede = null; redesenha(d.f); return; }
  if ('nota' in d) { vagNota = ''; redesenha(); $('#vagNt').focus(); return; }
  if ('nota0' in d) { vagNota = null; redesenha('nota'); return; }
  if ('fecha' in d) { vagasEscapar(); return; }
  const cx = e.target.closest('[data-cx]'), fx = e.target.closest('[data-faixa]'), v = +(d.vg || (cx && cx.dataset.v) || (fx && fx.dataset.faixa) || 0); if (!v) { if (vagSel && e.target.closest('#vagP')) vagasEscapar(); return; }
  const n = +(d.onda || (cx && cx.dataset.onde !== '0' && cx.dataset.cx.split('-')[1]) || 0), l = ondasDaVaga(v), vale = n === (abertas(l)[0] || {}).n ? 0 : n; if (vagSel === v && vagOnda === vale && !d.f?.startsWith('o')) fecharVaga(); else abrirVaga(v, vale); redesenha(d.f || `vg${v}`);
});
$('#bVag').onclick = () => abrirVagas();
