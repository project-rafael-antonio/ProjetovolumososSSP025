// A barra de carregamento, a mesma no painel e no galpão aberto sozinho. Ela anda com o trabalho de verdade: cada etapa pesa o tempo que costuma levar neste
// aparelho, e não o número de arquivos. Começa calma, ganha velocidade no fim, chega a 100%, fica cheia por um instante e só então a tela se desfaz.
// Quem move a barra é o navegador, sozinho (transform): enquanto a página monta o galpão, ela não consegue mandar em nada. Por isso o caminho dos próximos
// segundos fica combinado com ele antes de cada trabalho pesado, e cada combinado emenda no anterior, no mesmo ponto e na mesma velocidade: a barra nunca volta,
// nunca pula e nunca fica parada, nem quando o trabalho demora mais do que o previsto.
//   CARGA.comecar(tela, {repetida})   a tela é o elemento que cobre tudo; dentro dele, data-carga diz o que cada peça é (ver PECAS)
//   CARGA.andou(etapa, k)             aquela etapa está em k, de 0 a 1 (ETAPAS); as de antes dela acabaram. true: o caminho mudou, e o navegador precisa de um quadro para recebê-lo
//   CARGA.curta()                     é o mapa simples: só os arquivos, e acabou
//   await CARGA.encher(ms)            vai até o fim e fica cheia um instante. ms: quanto falta para o trabalho acabar, para as duas coisas chegarem juntas. false: já tinha enchido
//   CARGA.aprender(tarde)             guarda quanto cada etapa levou, para a próxima vez. tarde: a tela já tinha saído, porque a carga foi comprida demais, e o galpão só acabou agora
//   CARGA.estragou()                  esta carga não ensina nada: o galpão caiu no meio dela
//   CARGA.soltar()                    a tela já saiu: nenhuma animação dela fica viva por trás
//   CARGA.tique()                     de quantos em quantos ms a tela se renova, contado durante a carga (0: ainda não dá para saber)
'use strict';
const CARGA = (() => {
  const ETAPAS = ['pagina', 'arquivos', 'montagem', 'programas', 'pecas', 'ensaio']; let guarda = 'vol-carga';      // guarda: onde ficam os tempos deste aparelho. O galpão aberto sozinho tem os dele
  // Quanto cada etapa leva, em ms, num aparelho que ainda não se conhece: na primeira visita, com os arquivos vindo da rede, e na repetida
  const PRIMEIRA = {pagina: 600, arquivos: 1500, montagem: 1200, programas: 900, pecas: 900, ensaio: 900}, REPETIDA = {pagina: 300, arquivos: 450, montagem: 1100, programas: 500, pecas: 800, ensaio: 900};
  const IDA = 0.9, NO_FIM = 0.965, TETO = 0.985, CHEIA = 220;           // IDA: até onde ela vai no tempo previsto, e NO_FIM, já na última etapa; TETO: o trabalho atrasou, e ela segue cada vez mais devagar, sem nunca passar daqui; CHEIA: quantos ms ela fica cheia
  const agora = () => performance.now(), prender = (v, a, b) => Math.max(a, Math.min(b, v));
  let fuso = 0, tela = null, fala = null, pecas = [], T = [0], P = [0], fim = 0, tempos = PRIMEIRA, repete = false, marcas = {}, atual = 'pagina', quanto = 0, encheu = null, enchendo = null, sujo = false, aprendeu = false, reserva = 0;      // T e P: o caminho combinado, a hora e o ponto (0 a 1); fim: quando ele chega a IDA; marcas: quando cada etapa começou; fuso: a diferença entre o relógio das animações e o da página, conferida a cada quadro. No meio de uma conta comprida o das animações está atrasado, e não serve de hora

  // ---------- o caminho ----------
  /** Onde a barra está nesta hora. */
  function onde(t) { let i = T.length - 1; if (t >= T[i]) return P[i]; if (t <= T[0]) return P[0]; while (T[i] > t) i--; return P[i] + (P[i + 1] - P[i]) * (t - T[i]) / (T[i + 1] - T[i]); }
  const pressa = t => (onde(t + 30) - onde(t - 30)) / 60;              // em ms
  /** Um trecho macio de (t, p), já na velocidade v, até (t + d, q), chegando na velocidade w. Nunca volta: nenhuma das duas passa de três vezes a média. */
  function trecho(t, p, v, d, q, w, n, passo) {
    const m = 3 * (q - p) / d, a = prender(v, 0, m) * d, b = prender(w, 0, m) * d; for (let i = 1; i <= n; i++) { const u = i / n, u2 = u * u, u3 = u2 * u; passo(t + d * u, (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * a + (3 * u2 - 2 * u3) * q + (u3 - u2) * b); } return b / d;
  }
  /** Daqui a resta ms o trabalho acaba. emenda: por quantos ms o caminho de antes ainda vale: se a página ficar presa antes de o navegador receber este, os dois ainda são o mesmo, e nada pula. */
  function combinar(resta, emenda) {
    const t0 = agora(), t1 = t0 + emenda, ida = atual === 'ensaio' ? NO_FIM : IDA, nt = [], np = [], poe = (t, p) => { nt.push(t); np.push(p); }; for (let t = t0; t < t1; t += 50) poe(t, onde(t));
    const p = onde(t1), v = pressa(t1), d = Math.max(300, resta - emenda); poe(t1, p); let t2 = t1, w = v, q = p;
    if (p < ida - 0.02) { w = trecho(t1, p, v, d, ida, 1.6 * (ida - p) / d, Math.min(40, Math.ceil(d / 60)), poe); t2 = t1 + d; q = ida; }
    const k = Math.max(w, 4e-6) / Math.max(1e-4, TETO - q); if (q < TETO) for (let i = 1; i <= 24; i++) { const s = 60 * i * i; poe(t2 + s, TETO - (TETO - q) / (1 + k * s)); }      // atrasou: segue adiante, cada vez mais devagar
    fim = t2; mandar(nt, np);
  }

  // ---------- as peças que andam com ela ----------
  // barra: o que enche, da esquerda para a direita. mostra e volta: o par que descobre a figura de trás na mesma medida (uma corre para a direita e a outra desfaz a
  // corrida). ponta: o que anda na ponta dela. num: o número, em três colunas de algarismos que trocam na hora certa, também sem a página.
  const desliza = f => (nt, np) => { const d = nt[nt.length - 1] - nt[0]; return nt.map((t, i) => ({offset: (t - nt[0]) / d, transform: `translateX(${(f(np[i]) * 100).toFixed(3)}%)`})); };
  const FILEIRA = {c: n => (n > 99 ? 1 : 0), d: n => Math.floor(n / 10), u: n => n % 10}, LINHAS = {c: 2, d: 11, u: 10};      // a linha de cada coluna para o número n; a dezena vazia é a linha 0, e a do 100, a 10
  const algarismo = k => (nt, np) => {
    const d = nt[nt.length - 1] - nt[0], cem = p => Math.floor(p * 100 + 1e-6), lin = n => `translateY(${(-100 * FILEIRA[k](n) / LINHAS[k]).toFixed(3)}%)`, l = [{offset: 0, transform: lin(cem(np[0])), easing: 'step-end'}]; let n = cem(np[0]);
    for (let i = 1; i < nt.length; i++) while (cem(np[i]) > n) { n++; const u = prender((n / 100 - np[i - 1]) / Math.max(1e-9, np[i] - np[i - 1]), 0, 1), q = lin(n); if (q !== l[l.length - 1].transform) l.push({offset: prender((nt[i - 1] + (nt[i] - nt[i - 1]) * u - nt[0]) / d, 0, 1), transform: q, easing: 'step-end'}); }
    l.push({offset: 1, transform: l[l.length - 1].transform}); return l;
  };
  const PECAS = {barra: desliza(p => p - 1), mostra: desliza(p => p - 1), volta: desliza(p => 1 - p), ponta: desliza(p => p), c: algarismo('c'), d: algarismo('d'), u: algarismo('u')};
  /** Entrega o caminho ao navegador. O de antes só sai depois que este entra: não há um quadro sem nenhum dos dois. */
  function mandar(nt, np) {
    T = nt; P = np; const dura = nt[nt.length - 1] - nt[0]; if (fala) fala.setAttribute('aria-valuenow', Math.round(onde(agora()) * 100));
    for (const a of pecas) { const era = a.anda; if (!a.e.animate) { if (!reserva) reserva = setInterval(aMao, 40); continue; } const n = a.anda = a.e.animate(a.f(nt, np), {duration: Math.max(1, dura), fill: 'both'}); n.startTime = nt[0] + fuso; if (era) era.cancel(); }
  }
  /** Navegador antigo, sem element.animate: a página move, quando consegue. */
  function aMao() { const p = onde(agora()); for (const a of pecas) { const l = a.f([0, 1], [p, p]); a.e.style.transform = l[0].transform; } if (p >= 1) clearInterval(reserva); }

  // ---------- o que falta ----------
  /** Quantos ms ainda faltam: o resto desta etapa, pelo que ela já andou, e as seguintes, corrigidas pelo ritmo das que já foram. */
  function falta(t) {
    const i = ETAPAS.indexOf(atual), foi = t - marcas[atual], e = tempos[atual], daqui = quanto > 0.12 ? (foi / quanto - foi) * quanto + Math.max(0, e - foi) * (1 - quanto) : Math.max(e - foi, e * 0.2);
    let real = 0, previsto = 0; for (let j = 0; j < i; j++) if (marcas[ETAPAS[j]] !== undefined && marcas[ETAPAS[j + 1]] !== undefined) { real += marcas[ETAPAS[j + 1]] - marcas[ETAPAS[j]]; previsto += tempos[ETAPAS[j]]; }
    const ritmo = previsto > 400 ? prender(real / previsto, 0.3, 2.2) : 1; return daqui + ETAPAS.slice(i + 1).reduce((s, n) => s + tempos[n], 0) * (1 + (ritmo - 1) * 0.75);
  }
  function andou(etapa, k = 0) {
    const i = ETAPAS.indexOf(etapa); if (!tela || encheu || i < ETAPAS.indexOf(atual)) return false; const t = agora();
    const ultima = etapa !== atual && etapa === 'ensaio'; if (etapa !== atual) { for (let j = ETAPAS.indexOf(atual) + 1; j <= i; j++) marcas[ETAPAS[j]] = t; atual = etapa; quanto = 0; } quanto = Math.max(quanto, prender(k, 0, 1));
    const resta = falta(t), previsto = fim - t; if (!ultima && Math.abs(resta - previsto) < Math.max(160, previsto * 0.12)) return false; combinar(resta, resta < previsto ? 90 : 520); return true;      // mais depressa, já; mais devagar, só dali a meio segundo
  }
  function comecar(e, {repetida} = {}) {
    if (e.id === 'carga') guarda = 'galpao4d.carga'; let v = null; try { v = JSON.parse(localStorage.getItem(guarda)); } catch (x) { /* navegador sem memória */ } repete = repetida === undefined ? !!v : !!repetida; tempos = Object.assign({}, repete ? REPETIDA : PRIMEIRA);
    const vale = x => x > 20 && x < 30000, da1 = v && v.primeira || {}, lidos = v && v[repete ? 'repetida' : 'primeira'] || {}; for (const n of ETAPAS) if (vale(lidos[n])) tempos[n] = +lidos[n]; else if (repete && vale(da1[n])) tempos[n] = da1[n] * REPETIDA[n] / PRIMEIRA[n];      // ainda sem a repetida: vale o passo deste aparelho na primeira
    if (!tela) { tela = e; fala = e.querySelector('[role=progressbar]'); for (const x of tela.querySelectorAll('[data-carga]')) { const k = x.dataset.carga; if (LINHAS[k]) x.innerHTML = Array.from({length: LINHAS[k]}, (_, l) => `<i>${k === 'u' ? l : k === 'c' ? (l || '') : l ? l % 10 : ''}</i>`).join(''); pecas.push({e: x, f: PECAS[k], anda: null}); }
      for (const f of tela.querySelectorAll('img')) (f.decode ? f.decode() : Promise.resolve()).then(() => { f.classList.add('veio'); }, () => { /* a figura não chegou: ficam a barra e o número */ });
      marcas = {pagina: 0}; T = [0, agora()]; P = [0, 0.012]; atual = 'pagina'; if (window.requestAnimationFrame) requestAnimationFrame(contar); }      // a contagem começa quando a página começou a abrir
    if (document.hidden) sujo = true; if (document.addEventListener) document.addEventListener('visibilitychange', () => { if (document.hidden) sujo = true; });      // com a página escondida o tempo passa e o trabalho não: a conta não vale
    const t = agora(); combinar(Math.max(500, ETAPAS.reduce((s, n) => s + tempos[n], 0) - t), 0); if (e.id === 'carga') andou('arquivos');      // no galpão aberto sozinho, daqui para a frente é a vez dos arquivos dele
  }
  const encher = ms => (enchendo ? enchendo.then(() => false) : (enchendo = ateOFim(ms)));      // quem pede de novo espera o fim da primeira: a tela não sai com a barra no meio do caminho
  async function ateOFim(ms = 0) {
    const t = agora(), p = onde(t), d = Math.max(prender((1 - p) * 1000, 150, 520), Math.min(ms, 3000)), nt = [t], np = [p]; encheu = {t, por: atual};
    const w = 1.1 * (1 - p) / d; trecho(t, p, pressa(t), d, 1, w, 18, (a, b) => { nt.push(a); np.push(Math.min(1, b)); }); np[np.length - 1] = 1; nt.push(t + d + 60000); np.push(1); mandar(nt, np);
    if (document.hidden || !tela) return true; const a = pecas.find(x => x.anda); await Promise.race([new Promise(ok => { const ver = () => { if (agora() >= t + d && (!a || a.anda.currentTime >= d)) ok(); else requestAnimationFrame(ver); }; ver(); }), new Promise(ok => setTimeout(ok, d + 600))]);
    if (fala) fala.setAttribute('aria-valuenow', '100'); tela.classList.add('cheia'); await new Promise(ok => setTimeout(ok, CHEIA)); return true;
  }
  // ---------- o tique da tela ----------
  // O intervalo entre dois quadros seguidos, anotado do começo ao fim da carga, sem tomar tempo dela. O navegador chama de tique em tique: nenhum intervalo é menor que um
  // tique, e os que atrasaram são maiores. Por isso vale um dos mais curtos, e poucos bastam quando ele já é o de uma tela comum (60 por segundo) ou mais curto.
  const quadros = []; let passado = 0; const contar = t => { if (passado) quadros.push(t - passado); passado = t; const c = document.timeline && document.timeline.currentTime; if (typeof c === 'number') fuso = c - t; if (!encheu && quadros.length < 1200) requestAnimationFrame(contar); };
  function tique() { const l = quadros.filter(v => v > 5 && v < 45).sort((a, b) => a - b); const m = l[Math.floor(l.length * 0.12)] || 0; return l.length > 11 || (l.length > 3 && m < 17.5) ? m : 0; }
  /** Depois de cada carga que foi até o fim, os tempos deste aparelho se ajustam. */
  function aprender(tarde) {
    const acabou = encheu ? encheu.t : tarde ? agora() : 0; if (sujo || aprendeu || !acabou || (encheu ? encheu.por : atual) !== 'ensaio') return; aprendeu = true; const v = {}, k = repete ? 'repetida' : 'primeira'; let tudo = {}; try { tudo = JSON.parse(localStorage.getItem(guarda)) || {}; } catch (x) { /* navegador sem memória */ }
    ETAPAS.forEach((n, i) => { const de = marcas[n], ate = i + 1 < ETAPAS.length ? marcas[ETAPAS[i + 1]] : acabou; if (de !== undefined && ate > de) v[n] = Math.round(prender(tudo[k] ? tempos[n] * 0.4 + (ate - de) * 0.6 : ate - de, 40, 12000)); });      // a primeira conta deste aparelho vale inteira; as outras se misturam com ela
    try { tudo[k] = v; localStorage.setItem(guarda, JSON.stringify(tudo)); } catch (x) { /* navegador sem memória */ }
  }
  const soltar = () => { clearInterval(reserva); for (const a of pecas) if (a.anda) a.anda.cancel(); pecas = []; };
  const estragou = () => { sujo = true; }, curta = () => { for (const n of ETAPAS.slice(2)) tempos[n] = 0; sujo = true; andou('arquivos'); };
  return {comecar, andou, curta, encher, aprender, estragou, soltar, tique, onde: () => onde(agora()), agora: () => ({etapa: atual, k: quanto, p: onde(agora()), falta: Math.round(fim - agora()), marcas: Object.assign({}, marcas), tempos: Object.assign({}, tempos), repete}), caminho: () => ({T: T.slice(), P: P.slice()})};
})();
{
  const e = document.querySelector('#boot, #carga'); if (e) CARGA.comecar(e);           // já com a tela dela à vista, antes de qualquer outro arquivo
  // No painel, os dois maiores arquivos do galpão já vêm vindo por trás, sem passar na frente dos do painel: quando o quadro dele pedir, já estão guardados. Fica de fora quem vai
  // abrir o mapa simples (pelo endereço, ou porque o 4D pesou duas vezes hoje neste aparelho: ver js/painel/mapa4d.js), a réplica que uma cena mostra e quem economiza dados.
  const vem4D = () => { if (window.REPLICA || /[?&]mapa=2d(&|$)/.test(location.search) || (navigator.connection || {}).saveData) return false; try { const v = JSON.parse(localStorage.getItem('galpao4d.pesado')); return !(v && v.dia === new Date().toDateString() && v.vezes > 1); } catch (x) { return true; } };
  if (e && e.id === 'boot' && window.fetch && vem4D()) for (const a of ['galpao/lib/three.min.js?v=912bc7c1', 'galpao/js/modelos.js?v=5f80e5d6']) fetch(a, {priority: 'low'}).then(r => r.blob()).catch(() => {});
}
