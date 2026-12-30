// Painel · o corredor das vagas em perspectiva, visto de uma ponta, como no desenho da operação: uma caixa por vaga na beira do corredor, o nome da vaga
// pintado no chão ao lado dela, as linhas amarelas, os guarda-corpos e, onde existe, a parede em frente, em que as próximas ondas esperam na altura da vaga.
// Não é o Galpão 4D: são planos do próprio navegador, girados com CSS, sem WebGL. Quem move a câmera é a placa de vídeo. Aqui só se desenha; o que cada
// caixa diz e o que acontece no toque está em js/painel/corredor.js.
// As medidas são em unidades do chão: 150 é a largura de uma vaga. x vai para a direita, y vem do fundo para perto de quem olha, z sobe.
'use strict';
const CENA = (() => {
  const PASSO = 150, FUNDO = 126, ALTO = 24, FOLGA = 22, LADO = 1500, ALEM = 420, AQUEM = 900, MURO = {alto: 300, largo: 22}, GUARDA = 84, RAD = Math.PI / 180;
  // cx: a largura da caixa · via: o corredor dos puxadores · espera: o chão entre ele e a parede, com lugar para duas caixas (na tela estreita, uma) · nome: o que se vê do nome da vaga
  const LARGA = {cx: 178, via: 226, espera: 396, nome: 250, cabem: 2}, ESTREITA = {cx: 168, via: 104, espera: 186, nome: 74, cabem: 1};
  let chegou = 0, raiz, mundo, piso, sombras, P, M, cols, n, L, F = 1, TW = 0, TH = 0, livre = 0, cam = null, alvo = 0, anda = null, tam = '';      // TW × TH: o tamanho da cena, guardado: perguntar ao navegador no meio de uma mudança faz ele refazer a conta da página toda
  const caixas = new Map(), faixas = new Map();      // chave da onda → a caixa dela · vaga → {e: a faixa dela no chão, i: a linha, lado}
  const el = (classe, estilo, dentro = '') => { const e = document.createElement('div'); e.className = classe; e.style.cssText = estilo; e.innerHTML = dentro; return e; };

  // ---------- a câmera ----------
  // {t: a inclinação, em graus (0: olhando reto para baixo), x, y, z: o lugar dela}. F é a distância focal, em pontos da tela.
  const mira = c => `translateZ(${F}px) rotateX(${c.t}deg) translate3d(${-c.x}px,${-c.y}px,${-c.z}px)`;
  /** Como a linha y do chão aparece na tela. s: a escala dela; v: a altura, a partir do meio e para baixo. */
  const corta = (c, y) => { const d = c.y - y, co = Math.cos(c.t * RAD), se = Math.sin(c.t * RAD), longe = c.z * co + d * se; return {s: F / longe, v: F * (c.z * se - d * co) / longe}; };
  /** Quanto o ponto do chão que aparece na altura v da tela está à frente da câmera, para cada unidade de altura dela. */
  const adiante = (t, v) => Math.tan(t * RAD - Math.atan(v / F));
  const meio = i => (i + 0.5) * PASSO, linhaDe = v => meio(faixas.get(v).i);
  /** O que tem de caber na largura, em unidades: da parede (ou do nome da vaga, do outro lado) até o nome da vaga. */
  function larguras() { const b = M.via / 2, vaga = b + FOLGA + M.cx + M.nome, muro = b + M.espera + MURO.largo + (M === LARGA ? 46 : 14); return [P.esq ? -vaga : P.parede === 'esq' ? -muro : -b, P.dir ? vaga : P.parede === 'dir' ? muro : b]; }
  /** Quanto da altura está à vista: na tela estreita, a ficha cobre o pé do corredor. */
  const vista = () => Math.min(livre || TH, TH);
  /** O corredor inteiro na tela, da primeira vaga à última. */
  function geral() {
    const w = TW, h = TH, t = n > 12 ? 43 : 41, [a, b] = larguras(), g = P.grades || [], coberto = h - vista(), topo = (g.some(x => /topo$/.test(x)) ? 40 : 18) + h * 0.02, pe = (g.some(x => /pe$/.test(x)) ? 40 : 16) + coberto;
    let c; for (let sobra = 0; sobra < 40; sobra++) {      // se não couber na largura, a câmera sobe um pouco mais
      const k = sobra * PASSO * 0.25, perto = adiante(t, h / 2 - pe), fundo = adiante(t, topo - h / 2), z = (L + 2 * k) / (fundo - perto); c = {t, z, y: L + k + z * perto, x: (a + b) / 2 + (P.parede === 'esq' ? 34 : P.parede === 'dir' ? -34 : 0)};
      const s = corta(c, L).s; if (Math.max(b - c.x, c.x - a) * s <= w / 2 - 10) break;
    } return c;
  }
  /** Perto de uma vaga: ela um pouco abaixo do meio do que está à vista, com as vizinhas em volta. */
  function perto(v) {
    const G = geral(), w = TW, h = TH, q0 = vista(), t = 40, v0 = q0 / 2 - h / 2 + q0 * 0.07, q = Math.cos(t * RAD) + adiante(t, v0) * Math.sin(t * RAD), alto = Math.min(Math.max(q0 * 0.21, 104), 168), [a, b] = larguras();
    const z = Math.min(Math.max(PASSO * F / (alto * q * q), (b - a) * F / ((w - 76) * q)), G.z), c = {t, z, y: linhaDe(v) + z * adiante(t, v0), x: (a + b) / 2}; return c;
  }
  /** Até onde dá para andar pelo corredor, sem sair dele. */
  const limite = c => { const d = c.z * adiante(c.t, vista() - TH / 2 - 16), y = Math.min(Math.max(c.y, Math.min(5 * PASSO, L) + d), Math.max(L + d, geral().y)); return Object.assign({}, c, {y}); };
  function agora() { if (!anda) return cam; const p = anda.a.effect ? anda.a.effect.getComputedTiming().progress : 1, k = p === null ? 1 : p, m = {}; for (const e of ['t', 'x', 'y', 'z']) m[e] = anda.de[e] + (anda.ate[e] - anda.de[e]) * k; return m; }
  function por(c) { cam = c; mundo.style.transform = mira(c); }
  /** Leva a câmera até c. ms: 0 vai direto. O texto das caixas já se arruma para o lugar aonde ela vai. */
  function mover(c, ms, curva = 'cubic-bezier(.45,0,.15,1)', espera = 0) {
    const de = agora(); if (anda) { anda.a.onfinish = null; anda.a.cancel(); anda = null; } if (raiz.classList.contains('perto') !== !!alvo) { raiz.classList.toggle('perto', !!alvo); chegou = performance.now(); } por(c); arrumar(c); if (!ms || RM || !de) return;
    const a = mundo.animate([{transform: mira(de)}, {transform: mira(c)}], {duration: ms, easing: curva, delay: espera, fill: 'backwards'}); anda = {a, de, ate: c}; a.onfinish = () => { if (anda && anda.a === a) anda = null; };
  }

  /** O que está escrito é composto em pontos da tela, para a distância em que cada faixa vai ficar, e desfaz o achatamento da perspectiva: perto ou longe, a letra sai nítida e na proporção certa.
   *  data-n: quanto cabe na caixa. 4: tudo, com o Finalizar; 3: sem botão nenhum; 2: a onda e a rota; 1: só a rota. O número de gaiolas aparece sempre. */
  function arrumar(c) {
    const m = [...Array(n).keys()].map(i => { const y = meio(i), s = corta(c, y).s, k = (corta(c, y + 1).v - corta(c, y - 1).v) / 2 / s, alto = FUNDO * k * s; return {s, k, alto, largo: M.cx * s, nivel: alto >= 54 ? 4 : alto >= 41 ? 3 : alto >= 31 ? 2 : 1}; });
    // só as linhas que vão aparecer, e só quando a conta muda: escrever de novo em todas, a cada bip, faria o navegador refazer o corredor inteiro
    const topo = c.y - c.z * adiante(c.t, -TH / 2) - PASSO, pe = c.y - c.z * adiante(c.t, TH / 2) + PASSO, some = i => (i + 1) * PASSO < topo || i * PASSO > pe;
    const poe = (x, i, f, breve) => { const q = m[i], k = `${q.nivel} ${q.s.toFixed(3)} ${q.k.toFixed(3)} ${f || ''}${breve ? ' breve' : ''}`; if (x.conta === k || (x.conta && some(i))) return; x.conta = k; x.e.dataset.n = q.nivel; const s = x.e.style; s.setProperty('--s', q.s.toFixed(4)); s.setProperty('--k', q.k.toFixed(4)); s.setProperty('--al', q.alto.toFixed(1)); s.setProperty('--la', q.largo.toFixed(1)); if (f) { s.setProperty('--f', f); x.e.toggleAttribute('data-breve', !!breve); } };
    for (const f of faixas.values()) poe(f, f.i);
    for (const x of caixas.values()) {      // --f: a letra da rota, do maior tamanho que cabe ao lado da conta. Rota comprida demais para a caixa: ela sai abreviada
      const i = faixas.get(x.v).i, q = m[i], fundo = q.nivel === 1, num = 0.6 + 0.5 * x.algarismos, circulo = fundo ? Math.max(15, q.alto * 0.6, num * Math.max(10.5, q.alto * 0.46)) : Math.max(16, q.alto * 0.34, num * Math.max(11, q.alto * 0.25)), cabe = q.largo * 0.835 - circulo - Math.max(2, q.alto * 0.07), letra = n => Math.min(q.alto * (fundo ? 0.74 : q.nivel === 2 ? 0.52 : 0.4), cabe / (n * 0.46)), breve = x.letras[1] < x.letras[0] && letra(x.letras[0]) < 12.5; poe(x, i, letra(x.letras[breve ? 1 : 0]).toFixed(1), breve);
    }
  }

  // ---------- o cenário ----------
  const DE_FRENTE = (x, y, h) => `matrix3d(1,0,0,0,0,0,-1,0,0,1,0,0,${x},${y},${h},1)`, LESTE = (x, y, h) => `matrix3d(0,-1,0,0,0,0,-1,0,1,0,0,0,${x},${y},${h},1)`, OESTE = (x, y, h) => `matrix3d(0,1,0,0,0,0,-1,0,-1,0,0,0,${x},${y},${h},1)`;
  function guarda(x, y, w) {      // um guarda-corpo de tubo amarelo, em pé, com a sombra dele no chão
    const k = Math.max(2, Math.round(w / 112)), passo = (w - 12) / k;
    mundo.append(el('guarda', `width:${w}px;height:${GUARDA}px;transform:${DE_FRENTE(x, y, GUARDA)}`, `<svg viewBox="0 0 ${w} ${GUARDA}" width="${w}" height="${GUARDA}" aria-hidden="true"><g fill="none" stroke-linecap="round"><path stroke="var(--tinta2)" stroke-width="13" d="M6 9H${w - 6}M6 44H${w - 6}${Array.from({length: k + 1}, (_, i) => `M${6 + i * passo} 9V${GUARDA - 3}`).join('')}"/><path stroke="var(--tinta)" stroke-width="8" d="M6 7H${w - 6}M6 42H${w - 6}${Array.from({length: k + 1}, (_, i) => `M${5 + i * passo} 8V${GUARDA - 4}`).join('')}"/></g></svg>`));
    piso.append(el('sguarda', `left:${LADO + x}px;width:${w}px;top:${ALEM + y - 4}px`));
  }
  /** Monta o corredor dentro de r: o chão com as faixas, a parede e os guarda-corpos. As caixas vêm depois, em pintar. */
  function montar(r, planta) {
    raiz = r; P = planta; M = estreita() ? ESTREITA : LARGA; tam = ''; cols = [P.esq && ['esq', deAte(P.esq)], P.dir && ['dir', deAte(P.dir)]].filter(Boolean); n = Math.max(...cols.map(c => c[1].length)); L = n * PASSO; caixas.clear(); faixas.clear(); cam = anda = null; alvo = 0;
    raiz.innerHTML = ''; mundo = el('mundo', `--cx:${M.cx}px`); raiz.append(mundo); piso = el('piso', `width:${LADO * 2}px;height:${ALEM + L + AQUEM}px;transform:translate3d(${-LADO}px,${-ALEM}px,0)`); mundo.append(piso);
    piso.append(el('via', `left:${LADO - M.via / 2}px;width:${M.via}px`, P.setas ? Array.from({length: Math.ceil(n / 3)}, (_, i) => `<i style="top:${ALEM + PASSO * (i * 3 + 1.1)}px"></i>`).join('') : ''));
    const fora = M.via / 2 + FOLGA - 8;
    for (const [lado, vs] of cols) vs.forEach((v, i) => {
      const e = el(`fx ${lado}`, `${lado === 'dir' ? 'left' : 'right'}:${LADO + fora}px;width:${LADO - fora}px;top:${ALEM + i * PASSO}px;height:${PASSO}px`, `<i class="risco"></i>${i === vs.length - 1 ? '<i class="risco pe"></i>' : ''}<button type="button" class="lugar"><span></span></button><span class="nome" aria-hidden="true"><span><i>Vaga </i>${v}</span></span>`);
      e.dataset.faixa = v; piso.append(e); faixas.set(v, {e, i, lado});
    });
    if (P.parede) {
      const e = P.parede === 'esq', x = (e ? -1 : 1) * (M.via / 2 + M.espera), y0 = -ALEM, c = L + ALEM + 46; mundo.append(el('muro face', `width:${c}px;height:${MURO.alto}px;transform:${e ? LESTE(x, y0 + c, MURO.alto) : OESTE(x, y0, MURO.alto)}`), el('muro capa', `width:${MURO.largo}px;height:${c}px;transform:translate3d(${e ? x - MURO.largo : x}px,${y0}px,${MURO.alto}px)`), el('muro ponta', `width:${MURO.largo}px;height:${MURO.alto}px;transform:${DE_FRENTE(e ? x - MURO.largo : x, y0 + c, MURO.alto)}`));
      piso.append(el('smuro', `left:${LADO + (e ? x : x - 210)}px;top:${ALEM + y0}px;height:${c}px;background:linear-gradient(${e ? 90 : -90}deg,var(--breu),transparent)`));
    }
    for (const g of P.grades || []) { const [onde, ponta] = g.split('-'), w = M === LARGA ? 900 : 420; guarda(onde === 'meio' ? -M.via / 2 - 4 : onde === 'dir' ? M.via / 2 + FOLGA : -M.via / 2 - FOLGA - w, ponta === 'topo' ? -20 : L + 20, onde === 'meio' ? M.via + 8 : w); }
    sombras = el('sombras', `left:${LADO}px;top:${ALEM}px`); piso.append(sombras); raiz.dataset.corredor = `${cols[0][1][0]}`; medir();
  }

  // ---------- as caixas ----------
  /** Onde a caixa fica. lugar 0: na vaga; 1: esperando, a próxima a entrar; 2: encostada na parede, atrás dela. Sozinha, a que espera fica encostada na parede. */
  function lugar(v, onde) {
    const f = faixas.get(v), d = f.lado === 'dir', y = f.i * PASSO + (PASSO - FUNDO) / 2 + 2; if (!onde) return [d ? M.via / 2 + FOLGA : -M.via / 2 - FOLGA - M.cx, y];
    const dentro = onde === 2 || M.cabem === 1 ? M.espera - M.cx - 10 : 14; return [d ? -M.via / 2 - dentro - M.cx : M.via / 2 + dentro, y];
  }
  const em = ([x, y], z = 0) => `translate3d(${x}px,${y}px,${z}px)`, noChao = ([x, y]) => `translate(${x}px,${y}px)`;
  /** A caixa e a sombra dela, que fica pintada no chão, juntas. quadros: [ponto, altura, instante]. */
  function anima(x, quadros, como, depois) {
    for (const e of [x.e, x.s]) for (const a of e.getAnimations()) { a.onfinish = null; a.cancel(); } x.voa = true; x.e.classList.add('voa'); x.s.animate(quadros.map(([p, , offset]) => ({transform: noChao(p), offset})), como);
    x.e.animate(quadros.map(([p, z, offset]) => ({transform: em(p, z), offset})), como).onfinish = () => { x.voa = false; x.e.classList.remove('voa'); if (depois) depois(); };
  }
  /** Uma caixa nova sobe do chão; a que muda de lugar atravessa o corredor; a que acabou sai para o lado do veículo; a que foi tirada desce. */
  function surge(x) { if (RM) return; x.e.animate([{transform: em(x.p, -ALTO - 6)}, {transform: em(x.p, 26), offset: 0.62}, {transform: em(x.p)}], {duration: 460, easing: 'cubic-bezier(.3,.7,.3,1)'}); x.s.animate([{opacity: 0}, {opacity: 1}], {duration: 460}); }
  /** Onde a caixa está neste instante, também no meio de uma travessia: quem desfaz na hora a vê voltar dali, e não dar um pulo. */
  function aqui(x, p) { if (!x.voa) return p; const m = new DOMMatrix(getComputedStyle(x.e).transform); return [m.m41, m.m42]; }
  function atravessa(x, de) { if (!RM) anima(x, [[de, 0, 0], [[(de[0] + x.p[0]) / 2, x.p[1]], 46, 0.5], [x.p, 0, 1]], {duration: 760, easing: 'cubic-bezier(.5,0,.2,1)'}); }
  function parte(x, foi) {
    const e = x.e, some = () => { e.remove(); x.s.remove(); }; e.classList.add('indo'); e.inert = true; for (const b of e.querySelectorAll('[data-f]')) { delete b.dataset.f; delete b.dataset.fim; } if (RM) { some(); return; } const d = faixas.get(x.v).lado === 'dir' ? 1 : -1;
    const longe = TW / corta(cam, linhaDe(x.v)).s;      // sem mexer na transparência: com ela o navegador achata a caixa, que perde os lados
    if (!foi) x.s.animate([{opacity: 1}, {opacity: 0}], {duration: 300, fill: 'forwards'}); anima(x, foi ? [[x.p, 0, 0], [[x.p[0] + d * longe, x.p[1]], 0, 1]] : [[x.p, 0, 0], [x.p, -ALTO - 6, 1]], {duration: foi ? 560 : 260, easing: foi ? 'cubic-bezier(.45,0,.85,.55)' : 'ease-in', fill: 'forwards'}, some);
  }
  /** lista: as caixas que tem de haver, [{k: a chave, v: a vaga, onde, cls, dentro}]. livres: vaga → o que está escrito no lugar vazio dela. foi(k): essa onda acabou (e não: foi tirada). calado: sem animar nada. */
  function pintar(lista, livres, foi, calado) {
    const tem = new Set(lista.map(q => q.k)); for (const [k, x] of caixas) if (!tem.has(k)) { caixas.delete(k); if (calado) { x.e.remove(); x.s.remove(); } else parte(x, foi(k)); }
    const novas = document.createDocumentFragment(), sobem = [];
    for (const q of lista) {
      let x = caixas.get(q.k); const p = lugar(q.v, q.onde), nova = !x;
      if (nova) { const e = el('caixa', '', '<i class="ld o"></i><i class="ld l"></i><i class="fr"></i><div class="tp"><div class="tx"></div></div>'), s = el('sb', ''); e.dataset.cx = q.k; novas.append(e); sombras.append(s); caixas.set(q.k, x = {e, s, v: q.v, p, tx: e.querySelector('.tx')}); }
      const de = nova || calado ? x.p : aqui(x, x.p), mudou = x.p[0] !== p[0] || x.p[1] !== p[1], cls = `caixa ${p[0] + M.cx / 2 > 0 ? 'dd' : 'de'} ${q.cls}`; x.p = p; if (nova || mudou) { x.e.style.transform = em(p); x.s.style.transform = noChao(p); } if (x.cls !== cls) { x.cls = cls; x.e.className = cls + (x.voa ? ' voa' : ''); } x.e.dataset.v = q.v; x.e.dataset.onde = q.onde; x.letras = [q.rota, breveDa(q.rota)].map(r => Math.max(3, r.length)); x.algarismos = String(q.n).length; if (x.dentro !== q.dentro) { x.dentro = q.dentro; x.tx.innerHTML = q.dentro; }
      if (nova) sobem.push(x); else if (!calado && mudou) atravessa(x, de);
    }
    mundo.append(novas); if (!calado) for (const x of sobem) surge(x);
    for (const [v, f] of faixas) { const o = livres.get(v), b = f.e.querySelector('.lugar'); f.e.classList.toggle('ocupada', !o); if (o) { b.dataset.f = `vg${v}`; b.dataset.vg = v; b.dataset.onda = o.onda || ''; b.setAttribute('aria-label', o.fala); if (b.dataset.t !== o.dentro) { b.dataset.t = o.dentro; b.firstChild.innerHTML = o.dentro; } } else { delete b.dataset.f; delete b.dataset.vg; } f.e.classList.toggle('sel', !!(o && o.sel)); f.e.classList.toggle('aberta', lista.some(q => q.v === v && q.sel) || !!(o && o.sel)); }
    // o tracejado que liga a caixa da vaga à que espera por ela
    const liga = new Map(); for (const q of lista) if (q.onde) { const x = caixas.get(q.k).p[0], a = liga.get(q.v); liga.set(q.v, a ? [Math.min(a[0], x), Math.max(a[1], x)] : [x, x]); }
    for (const [v, f] of faixas) { let i = f.e.querySelector('.liga'); const a = liga.get(v); if (!a) { if (i) i.remove(); continue; } if (!i) { i = document.createElement('i'); i.className = 'liga'; f.e.prepend(i); } const b = M.via / 2 + FOLGA, d = f.lado === 'dir', ate = d ? -(a[1] + M.cx) : a[0]; i.style.cssText = `${d ? 'right' : 'left'}:calc(100% - 6px);width:${b + ate - 8}px`; }
    if (cam) arrumar(cam);
  }

  // ---------- quem olha ----------
  const medida = () => `${TW}x${TH} ${livre}`;
  /** O tamanho da tela mudou: refaz a conta da câmera, sem animar. */
  function medir() {
    if (!raiz) return; if (!TW) { TW = raiz.clientWidth; TH = raiz.clientHeight; } if (!TW) return; const k = medida(); if (k === tam && cam) return; tam = k; F = TH * 1.62; raiz.style.perspective = F + 'px'; mover(alvo ? perto(alvo) : geral(), 0);
  }
  /** A câmera vai até a vaga v; 0: volta a mostrar o corredor inteiro. */
  function ir(v, ms = 620) { if (!cam || !faixas.size || (v && !faixas.has(v))) return; alvo = v; tam = medida(); mover(v ? perto(v) : geral(), ms); }
  /** A apresentação do corredor: a câmera entra por ele, rente ao chão, sobe e para onde se vê tudo. É um movimento só: as caixas já estão nos lugares.
   *  espera: daqui a quantos milissegundos ela começa. Tudo já fica combinado agora: na hora de andar, quem trabalha é só a placa de vídeo. */
  function entrar(espera = 0) { if (RM || !cam) return; const c = cam; anda = null; cam = {t: 73, x: c.x * 0.4, y: L + 610, z: 250}; mover(c, 1300, 'cubic-bezier(.4,0,.12,1)', espera); }
  /** Uma gaiola acabou de chegar nesta vaga: a caixa dela dá um pulinho e acende. */
  function acender(v) { if (RM) return; for (const x of caixas.values()) if (x.v === v && x.e.dataset.onde === '0') { x.e.animate([{transform: em(x.p)}, {transform: em(x.p, 30), offset: 0.4}, {transform: em(x.p)}], {duration: 480, easing: 'ease-out'}); const a = el('aro', `left:${LADO + x.p[0]}px;top:${ALEM + x.p[1]}px`); piso.append(a); a.animate([{opacity: 0.9, transform: 'scale(1)'}, {opacity: 0, transform: 'scale(1.34,1.5)'}], {duration: 900, iterations: 2, easing: 'ease-out'}).onfinish = () => a.remove(); } }

  // andar pelo corredor: arrastar com o dedo ou com qualquer botão do mouse, ou girar a rodinha. O ponto do chão que se pegou fica embaixo do dedo
  let pega = null, arrastou = 0;
  const altura = e => e.clientY - pega.topo - TH / 2;
  function ligar(r) {
    const solta = e => { if (!pega || e.pointerId !== pega.id) return; const q = pega; pega = null; if (!q.vai) return; arrastou = performance.now(); const s = corta(cam, cam.y - cam.z * adiante(cam.t, 0)).s, v = performance.now() - q.t > 90 ? 0 : q.v; mover(limite(Object.assign({}, cam, {y: cam.y - v * 210 / s})), Math.abs(v) > 0.05 ? 520 : 0, 'cubic-bezier(.15,.75,.3,1)'); };
    r.addEventListener('pointerdown', e => { if (cam && !pega) pega = {id: e.pointerId, topo: raiz.getBoundingClientRect().top, y0: e.clientY, chao: 0, v: 0, t: performance.now(), y: e.clientY, vai: false}; });
    r.addEventListener('pointermove', e => {
      if (!pega || e.pointerId !== pega.id) return; if (!e.buttons) { solta(e); return; } if (!pega.vai) { if (Math.abs(e.clientY - pega.y0) < 9) return; pega.vai = true; const c = agora(); mover(c, 0); pega.chao = c.y - c.z * adiante(c.t, altura(e)); try { r.setPointerCapture(e.pointerId); } catch (_) { /* o dedo já saiu */ } }
      const t = performance.now(); pega.v = 0.7 * pega.v + 0.3 * (e.clientY - pega.y) / Math.max(1, t - pega.t); pega.y = e.clientY; pega.t = t; por(limite(Object.assign({}, cam, {y: pega.chao + cam.z * adiante(cam.t, altura(e))})));
    });
    r.addEventListener('pointerup', solta); r.addEventListener('pointercancel', solta); r.addEventListener('contextmenu', e => e.preventDefault());
    r.addEventListener('click', e => { if (performance.now() - arrastou < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
    r.addEventListener('focusin', e => {      // com o teclado, numa caixa que está fora do quadro: o corredor anda até ela
      const q = e.target.closest('[data-v],[data-faixa]'); if (!cam || !q || !e.target.matches(':focus-visible')) return; const y = linhaDe(+(q.dataset.v || q.dataset.faixa)), c = anda ? anda.ate : cam, v = corta(c, y).v + TH / 2, b = alvo ? 50 : 14; if (v < b || v > vista() - b) mover(limite(Object.assign({}, c, {y: y + c.z * adiante(c.t, vista() / 2 - TH / 2)})), 320);
    });
    r.addEventListener('wheel', e => { if (!cam) return; e.preventDefault(); const c = anda ? anda.ate : cam, k = e.deltaMode === 1 ? 30 : 1; mover(limite(Object.assign({}, c, {y: c.y + Math.max(-240, Math.min(240, e.deltaY * k)) * 1.5})), 260, 'cubic-bezier(.2,.7,.3,1)'); }, {passive: false});
    new ResizeObserver(([e]) => { TW = Math.round(e.contentRect.width); TH = Math.round(e.contentRect.height); if (!TW || !raiz || raiz !== r || !P) return; if (M && (M === ESTREITA) !== estreita()) drawVagas(true); else medir(); }).observe(r);
  }
  return {montar, pintar, ir, entrar, acender, medir, ligar, coberto: px => { livre = px; }, tem: k => caixas.has(k), alvo: () => alvo, desde: () => chegou, andando: () => !!anda || !!pega, camera: () => cam, limpar() { if (raiz) raiz.innerHTML = ''; caixas.clear(); faixas.clear(); cam = anda = null; alvo = 0; }};
})();
