// Painel · a janela que pergunta a vaga (1 a 64, em quatro corredores: 1–15, 16–44, 45–54 e 55–64). Serve para duas coisas:
// Chegou: em qual vaga? Toca o corredor, abre a fileira de quadradinhos das vagas dele, toca a vaga e confirma. Se a rota já chegou numa vaga hoje, a
// janela abre com ela marcada: é só confirmar. Se a vaga ainda está com outra onda, ela diz qual é, em que pé está, e pergunta se a rota entra como a próxima.
// Mudar de vaga: a gaiola (ou a onda inteira) foi parar na vaga errada, e a janela pergunta a certa.
// O mapa das vagas, com as ondas de cada uma, fica em js/painel/corredor.js.
'use strict';
let CH = null, chBuf = '', chBufT = 0, chDesde = 0;
const todasGaiolas = () => S.cages.concat(SEM);
const camPorId = id => todasGaiolas().find(c => c.id === id && c.st === 'cam');
const lerLocal = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } };
const gravarLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* navegador sem armazenamento: só não lembra */ } };
/** O corredor da última chegada dada neste computador: a janela Chegou já abre nele. Vale só no dia em que foi usado. */
const lembrarCorredor = i => gravarLocal('vol-corredor-painel', {i, ini: S.ini});
const corredorLembrado = () => { const u = lerLocal('vol-corredor-painel', null); return u && u.ini === S.ini && CORREDORES[u.i] ? u.i : -1; };
function esquecerCorredor() { try { localStorage.removeItem('vol-corredor-painel'); } catch (_) { /* navegador sem armazenamento */ } }
/** vaga → as rotas que chegaram nela hoje */
function rotasPorVaga() {
  const m = new Map();
  for (const c of todasGaiolas()) if (c.st === 'ok' && c.vg) { if (!m.has(c.vg)) m.set(c.vg, new Set()); for (const r of c.r) m.get(c.vg).add(r); }
  return m;
}
// ---------- Chegou: em qual vaga? ----------
/** Antes de confirmar a vaga. engano: a rota já chegou em outra; pergunta: a vaga ainda está com outra onda, e esta rota entraria como a próxima; nota: a vaga
 *  está livre, mas já teve ondas hoje; n: em que onda a gaiola entra. */
function antesDeConfirmar(rot, rotas, vaga) {
  const p = ondaPara(rotas, vaga), d = p.dona, f = d ? faltaDa(d).faltam.length : 0, parede = d && PLANTAS[corredorDa(vaga)].parede;
  return {n: p.n, nova: p.nova, engano: avisoVaga(todasGaiolas().filter(c => c.r.some(r => rotas.includes(r))), rotas, vaga),
    pergunta: d ? `A vaga ${vaga} está com a ${d.n}ª onda, ${rotaDa(d)}, ${f ? `que ainda espera ${gaiolasTxt(f)}` : 'já completa e em expedição'}. Colocar a ${rot} na ${p.n}ª onda${parede ? ', esperando na parede' : ''}?` : '',
    nota: p.nova && !d && p.antes ? `A ${p.antes.n}ª onda desta vaga, ${rotaDa(p.antes)}, já foi finalizada. A ${rot} entra na ${p.n}ª.` : ''};
}
function abrirChegada(c, vaga = 0) {
  const sug = vaga || vagaSugerida(todasGaiolas(), c.r);
  mostrarChegada({id: c.id, r: c.r.slice(), corredor: sug ? corredorDa(sug) : corredorLembrado(), vaga: sug, sugerida: !vaga && !!sug});
}
/** A mesma janela, para corrigir: estas gaiolas, todas da mesma onda, vão para outra vaga. de: a vaga em que elas estão (0: chegaram sem vaga); para: a certa, quando já se sabe qual é. */
function abrirMudanca(cs, de, para = 0) { const r = [...new Set(cs.flatMap(c => c.r))].sort(byCode); mostrarChegada({muda: true, ids: cs.map(c => c.id), de, r, corredor: para || de ? corredorDa(para || de) : corredorLembrado(), vaga: para, sugerida: false}); }
function mostrarChegada(o) {
  CH = o; $('#cheg').hidden = false; chDesde = Date.now(); $('#chegB').classList.remove('quieto'); drawChegada();
  setTimeout(() => focarCh(CH && CH.vaga ? '[data-confirmar]' : CH && CH.corredor >= 0 ? '[data-vaga]' : '[data-corredor]'), 60);
}
function fecharChegada() { $('#cheg').hidden = true; CH = null; }
const focarCh = sel => { const b = $('#chegB ' + sel); if (b) b.focus(); };
function drawChegada() {
  const n = CH.muda ? CH.ids.length : 1, c = n > 1 ? null : todasGaiolas().find(x => x.id === (CH.muda ? CH.ids[0] : CH.id)), pv = rotasPorVaga();
  const minha = v => [...(pv.get(v) || [])].some(r => CH.r.includes(r));
  const corr = CORREDORES.map((k, i) => {
    const aqui = [...pv.keys()].filter(v => v >= k.de && v <= k.ate && minha(v)).sort((a, b) => a - b);
    return `<button type="button" data-corredor="${i}" aria-pressed="${CH.corredor === i}"${aqui.length ? ' class="sua"' : ''}><b>${k.de} a ${k.ate}</b><small>${aqui.length ? esc(`${CH.r.filter(r => aqui.some(v => pv.get(v).has(r))).join('·')} na ${aqui.join(', ')}`) : `${k.ate - k.de + 1} vagas`}</small></button>`;
  }).join('');
  let quadros = '';
  if (CH.corredor >= 0) {
    const k = CORREDORES[CH.corredor], q = [];
    for (let v = k.de; v <= k.ate; v++) {
      const rs = [...(pv.get(v) || [])].sort(byCode), cls = [CH.vaga === v ? 'on' : '', minha(v) ? 'sua' : rs.length ? 'tem' : ''].filter(Boolean).join(' ');
      q.push(`<button type="button" data-vaga="${v}"${cls ? ` class="${cls}"` : ''} aria-pressed="${CH.vaga === v}" aria-label="Vaga ${v}${rs.length ? ', com ' + esc(rs.join(', ')) : ''}"><b>${v}</b>${rs.length ? `<small>${esc(rs.join('·'))}</small>` : ''}</button>`);
    }
    quadros = `<div class="vgs" role="group" aria-label="Vagas ${k.de} a ${k.ate}">${q.join('')}</div>`;
  }
  const rot = c ? lbl(c) : rotulo(CH.r), aqui = CH.vaga && CH.vaga === CH.de, A = CH.vaga && !aqui ? antesDeConfirmar(rot, CH.r, CH.vaga) : {}, {pergunta, nota} = A, engano = CH.muda ? '' : A.engano, onda = A.nova && A.n > 1 ? ` · ${A.n}ª onda` : '';
  $('#cheg').setAttribute('aria-label', CH.muda ? 'Mudar de vaga' : 'Chegada na vaga');
  $('#chegB').innerHTML = `<div class="hd"><span class="plate">${CH.muda ? 'Mudar de vaga' : 'Chegou'}</span><span><b>${esc(rot)}</b>${n > 1 ? ` · ${gaiolasTxt(n)}` : ''}</span><button type="button" class="xb" data-close aria-label="Fechar">×</button></div>
    <p class="pq">${CH.muda ? `<small>${CH.de ? `Agora na vaga ${CH.de}` : 'Chegou sem vaga informada'}</small>Qual é a vaga certa?` : `${c && c.side ? `<small>Saiu ${esc(daOnde(c))} · ${ha(c.ts)}</small>` : ''}Em qual vaga?`}</p>
    <div class="corr" role="group" aria-label="Corredor">${corr}</div>${quadros}
    ${CH.sugerida ? `<p class="dica">${CHECK}A ${esc(CH.r.filter(r => (pv.get(CH.vaga) || new Set()).has(r)).join(' · ') || CH.r[0])} já chegou na vaga ${CH.vaga} hoje: é só confirmar.</p>` : ''}
    ${engano || pergunta ? `<p class="warn">${esc([engano, pergunta].filter(Boolean).join(' '))}</p>` : nota ? `<p class="nota">${esc(nota)}</p>` : aqui ? `<p class="nota">É a vaga em que ${n > 1 ? 'elas já estão' : 'ela já está'}.</p>` : ''}
    <button type="button" class="cta ${CH.vaga && !aqui ? 'ok' : 'n'}" data-confirmar${CH.vaga && !aqui ? '' : ' disabled'}>${!CH.vaga || aqui ? (CH.muda ? 'Escolha a vaga certa' : 'Escolha o corredor e a vaga') : `${engano ? 'Confirmar mesmo assim' : CH.muda ? 'Mudar' : 'Confirmar'} · vaga ${CH.vaga}${onda}`}</button>`;
}
// Um bip de outro aparelho com a janela aberta: redesenha no lugar, e o foco fica onde estava.
function redesenharChegada() {
  if (CH.muda ? !CH.ids.every(id => todasGaiolas().some(c => c.id === id && c.st === 'ok' && (c.vg || 0) === CH.de)) : !camPorId(CH.id)) { const m = CH.muda; fecharChegada(); toast(m ? 'Outro aparelho já mexeu nessa gaiola.' : 'Essa gaiola já foi dada como chegada em outro aparelho.'); return; }
  const f = document.activeElement, sel = f && f.closest && f.closest('#chegB')
    ? ['data-vaga', 'data-corredor', 'data-confirmar', 'data-close'].filter(a => f.hasAttribute(a)).map(a => f.getAttribute(a) ? `[${a}="${f.getAttribute(a)}"]` : `[${a}]`)[0] : '';
  $('#chegB').classList.add('quieto'); drawChegada(); if (sel) focarCh(sel);
}
function escolherVaga(v) { CH.vaga = v; CH.corredor = corredorDa(v); CH.sugerida = false; drawChegada(); focarCh('[data-confirmar]'); }
function confirmarChegada() {
  if (!CH || !CH.vaga || CH.vaga === CH.de) return;
  if (CH.muda) { const {ids, vaga} = CH; fecharChegada(); corrigirAoVivo(ids, vaga); return; }
  const c = camPorId(CH.id), vaga = CH.vaga;
  lembrarCorredor(corredorDa(vaga));
  fecharChegada();
  if (!c) { toast('Essa gaiola já chegou.', '', null, true); return; }
  chegadaAoVivo(c, vaga);
}
$('#cheg').addEventListener('click', e => {
  if (e.detail > 1) return;                                      // o 2º clique de um duplo clique (no Chegou ou no Confirmar) não age
  if (e.target === $('#cheg')) { if (Date.now() - chDesde > 400) fecharChegada(); return; }   // o 2º clique de um duplo clique não fecha a janela que acabou de abrir
  if (e.target.closest('[data-close]')) { fecharChegada(); return; }
  const k = e.target.closest('[data-corredor]');
  if (k) { CH.corredor = +k.dataset.corredor; if (CH.vaga && corredorDa(CH.vaga) !== CH.corredor) CH.vaga = 0; CH.sugerida = false; drawChegada(); focarCh(`[data-corredor="${CH.corredor}"]`); return; }
  const v = e.target.closest('[data-vaga]'); if (v) { escolherVaga(+v.dataset.vaga); return; }
  if (e.target.closest('[data-confirmar]')) confirmarChegada();
});
document.addEventListener('keydown', e => {            // no computador, dá para digitar o número da vaga (ex.: 3 e 4 → vaga 34)
  if (!/^\d$/.test(e.key) || !CH || $('#cheg').hidden) return;
  e.preventDefault(); clearTimeout(chBufT);
  chBuf = (chBuf + e.key).slice(-2); chBufT = setTimeout(() => { chBuf = ''; }, 1200);
  const v = +chBuf; if (v >= 1 && v <= 64) escolherVaga(v); else if (+e.key >= 1) escolherVaga(+e.key);
});
