// Painel · abertura: avisos (toast), teclado, tamanho da tela e a carga da planta em qualidade cheia (planta/*.webp).
'use strict';
let tt = 0, tfn = null;
function toast(m, act = '', fn = null, err = false) {
  const t = $('#toast'), b = $('#tact'); $('#tmsg').textContent = m; t.classList.toggle('err', !!err);
  b.hidden = !act; b.textContent = act; tfn = fn; t.classList.add('on'); contarAviso();
}
/** Quanto tempo o aviso fica. A tela de carregamento cobre até os avisos: com ela na frente, a conta só começa quando ela sai. */
function contarAviso() { clearTimeout(tt); if (largou) tt = setTimeout(() => { $('#toast').classList.remove('on'); tfn = null; }, $('#tact').hidden ? 3800 : 6500); }
$('#tact').onclick = () => { const f = tfn; tfn = null; $('#toast').classList.remove('on'); if (f) f(); };
/** Esc fecha o que estiver por cima; sem nada aberto, volta um lugar no mapa. O Esc de dentro do 4D também chega aqui (mapa4d.js). */
function escapar() {
  if (document.body.classList.contains('m4d-filme')) { MAPA4D.sair(); return; }      // no modo standby, a tecla só acorda
  if (!$('#alerta').hidden) fecharAlerta(); else if (!$('#con').hidden) $('#con').hidden = true; else if (!$('#cheg').hidden) fecharChegada(); else if (!$('#vagas').hidden) { if (!vagasEscapar()) $('#vagas').hidden = true; } else if (!$('#exped').hidden) { if (menuOrd) { menuOrd = false; drawExped(); } else $('#exped').hidden = true; } else if (!$('#stg').hidden) closeStage(); else if (!$('#cons').hidden) $('#cons').hidden = true;
  else if (!$('#tudo').hidden) closeTudo(); else if (!vst.hidden) abrirVistas(false); else if (maisDe) abrirMais(false); else if (document.activeElement !== q && st.v !== 'home') back();
}
addEventListener('keydown', e => { if (e.key === 'Escape') escapar(); });
let rz = 0, booted = false, eraEstreita = estreita();
new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => {
  layout(); if (estreita() !== eraEstreita) { eraEstreita = !eraEstreita; if (booted) render(); }      // girou o tablet: a ficha do lado aparece ou dá lugar ao mapa
  if (booted && !MAPA4D.naTela()) camera();
}); }).observe(map);
const fetchAll = urls => Promise.all(urls.map(async u => { try { const r = await fetch(u); if (!r.ok) throw 0; return URL.createObjectURL(await r.blob()); } catch (e) { return new URL(u, location.href).href; } }));      // não veio: o navegador busca sozinho
// A planta (a base) e as figuras das gaiolas, cada uma baixada uma vez só. Com o mapa 4D elas são a reserva: a planta vem por trás, com o
// galpão já aberto, e as figuras (2 MB) só se ela precisar entrar.
let planta = null, figuras = null;
const DE_NOVO = 5000;                                         // a rede falhou bem na hora de baixar uma delas: tenta de novo até ela chegar
/** depois: o que já pode começar a baixar quando ela chegar. */
const carregarPlanta = (depois = () => {}) => planta || (planta = fetchAll(['planta/base.webp?v=213a8528']).then(async ([b]) => {
  depois(); const img = $('#base'); img.src = b; try { await img.decode(); } catch (_) { if (!img.naturalWidth) setTimeout(() => { planta = null; carregarPlanta(); }, DE_NOVO); }
}));
function carregarFiguras() {
  const atlas = 'planta/gaiolas.webp?v=74240a74';
  return figuras || (figuras = Promise.race([fetchAll([atlas]),
    new Promise(ok => setTimeout(() => ok([new URL(atlas, location.href).href]), 20000))])   // rede travada: o navegador busca sozinho
    .then(async ([a]) => {
      cg.style.setProperty('--atlas', `url("${a}")`);
      const pre = new Image(); pre.src = a; try { await pre.decode(); } catch (_) { if (!pre.naturalWidth) setTimeout(() => { figuras = null; carregarFiguras(); }, DE_NOVO); }
    }));
}
/** O mapa 4D saiu: a planta entra no lugar dele, onde o gestor está. */
async function usarPlanta() {
  layout(); render(); camera(); carregarPlanta();
  await carregarFiguras(); if (!MAPA4D.naTela()) { figurasProntas = true; syncSprites('anim'); }
}
// Abre o mapa assim que a planta (a base) chega. A planilha e as figuras das gaiolas chegam por trás: a consulta ao vivo
// começa assim que a planilha responde (um bip feito enquanto as figuras carregam já entra no mapa) e as gaiolas caem
// no mapa quando as figuras chegarem. Com o mapa 4D, a mesma tela de carregamento cobre tudo até o galpão avisar que já desenha liso
// (MAPA4D.pronto): é uma só, do começo ao fim, e nada aparece por cima dela.
let largou = false;
/** A tela de carregamento se desmancha. true, ou false se ela já tinha saído. A barra já está cheia (completarCarga), a não ser que a carga comprida demais continue no lugar do mapa. */
function sairDaCarga() { if (largou) return false; largou = true; $('#boot').classList.add('off'); contarAviso(); setTimeout(() => { $('#boot').hidden = true; CARGA.aprender(); CARGA.soltar(); }, 700); return true; }      // depois de sumir, sai da página
/** A barra vai até os 100%, à vista, fica cheia um instante, e só então a tela se desmancha. */
async function completarCarga() { if (!largou) await CARGA.encher(); return sairDaCarga(); }
async function boot() {
  const pedido = api('estado', {});                     // a planilha responde enquanto a planta carrega
  aplicarEstado({cages: [], seq: -1, dia: ''});           // o mapa abre vazio até a planilha responder
  buildSprites(); drawLines(); layout();
  const em4D = MAPA4D.abrir(); if (!em4D) { $('#boott').textContent = 'Carregando a planta…'; CARGA.curta(); await Promise.race([carregarPlanta(carregarFiguras), new Promise(ok => setTimeout(ok, 12000))]); await completarCarga(); }      // rede presa: aos 12 s o painel fica livre, e a planta entra quando chegar
  const h = location.hash.slice(1);
  st = fromHash(h) || {v: 'home'}; if (st.v === 'xpt') st.intro = true;
  layout(); abertura = performance.now();
  document.body.classList.add('ready'); booted = true;
  render(); if (!em4D) abrirMapa();
  const est = await pedido;
  if (est && Array.isArray(est.cages) && est.seq >= S.seq) { aplicarEstado(est); render(); }   // o painel não gravou nada mais novo nesse meio tempo
  if (h === 'ver-tudo') openTudo();
  iniciarAoVivo(est);
  if (em4D) return;
  await carregarFiguras();
  figurasProntas = true; syncSprites(RM ? '' : 'intro');
}
boot();
