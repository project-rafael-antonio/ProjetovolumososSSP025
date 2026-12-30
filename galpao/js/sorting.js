// Galpão 4D do volumoso · SORTING: o galpão vizinho, ainda vazio. Por enquanto existe só a casca dele, como no esboço da operação: a parede do fundo com as docas 4,
// 3 e 2 e o Recebimento, na doca 1; as paredes dos lados; a passagem para o volumoso, na frente, à esquerda; e um cone no meio, porque o projeto está em construção.
// As ruas, as marcações do chão e as gaiolas dele entram aqui quando forem levantadas, e as medidas certas também: mudam nas linhas de MEDIDAS, e o resto acompanha.
// Ele só passa a existir quando alguém vai até lá (V3.sorting.preparar): não pesa na carga nem na visão geral, e nenhuma conta do volumoso sabe dele.
'use strict';
V3.modulo('sorting', V3 => {
  const {M, CASA, cam} = V3, {telha, rodape, capa, docaEm, COR, ALT, ESP} = V3.predio, prender = THREE.MathUtils.clamp;
  // MEDIDAS. A frente dele fica na linha da frente do volumoso: a via que liga os dois sai reta de uma passagem e entra na outra. Os vãos vão de 0 a 1 na parede do fundo, da esquerda para a direita, como no esboço
  const LARG = 92, COMP = 60, X0 = CASA.X1 + 66, X1 = X0 + LARG, Z1 = CASA.Z1, Z0 = Z1 - COMP, PASSAGEM = 11, MEIO = {x: (X0 + X1) / 2, z: Z0 + COMP * 0.47};      // PASSAGEM: o vão da frente, por onde se vai para o volumoso
  const VAOS = [{nome: ['Doca 4'], de: 0.036, ate: 0.106, pano: 0.0195}, {nome: ['Doca 3'], de: 0.322, ate: 0.4}, {nome: ['Doca 2'], de: 0.416, ate: 0.494}, {nome: ['Recebimento', 'Doca 1'], de: 0.838, ate: 0.988}], em = u => X0 + u * LARG;      // pano: onde começa o pedaço de parede solto, entre a doca 4 e o canto
  let grupo = null, via = null, camada = null, placas = [], posto = '';      // via: a que liga os dois galpões; camada e placas: os nomes das docas, por cima da imagem; posto: onde elas estão agora

  function construir() {
    grupo = new THREE.Group(); grupo.name = 'sorting'; const poe = (m, f) => { const o = V3.avulsa(m, f, {sombra: false}); o.name = 'sorting'; grupo.add(o); return o; };      // sem sombra do sol: o mapa dela só cobre o volumoso. A do chão está pintada
    // ---------- as paredes, com a mesma telha do volumoso ----------
    poe(M.tinta, b => {
      const cheia = (a, c) => { if (c - a < 0.3) return; telha(b, a, c, 0, ALT, COR); rodape(b, a, c); capa(b, a, c, ALT); }, batente = x => { b.cubo('#2c313c', x, ALT / 2, -0.1, 0.46, ALT, 1.3, {b: 0.08}); };
      b.em(0, 0, Z0, 0, () => { let x = null; for (const v of VAOS) { if (x !== null) cheia(x, em(v.de)); if (v.pano) { cheia(em(v.pano), em(v.de)); batente(em(v.pano)); } batente(em(v.de)); batente(em(v.ate)); x = em(v.ate); } cheia(x, X1); });
      b.em(X0, 0, 0, Math.PI / 2, () => { cheia(-(Z1 - PASSAGEM), -Z0); batente(-(Z1 - PASSAGEM)); }); b.em(X1, 0, 0, -Math.PI / 2, () => { cheia(Z0, Z1); batente(Z1); });
      b.cubo('#4e535d', (X0 + X1) / 2, 0.1, Z1 + 0.35, LARG + 2.6, 0.46, 0.7); b.cubo('#d3d7da', (X0 + X1) / 2, 0.35, Z1 + 0.35, LARG + 2.6, 0.06, 0.7);
      b.cubo('#3a3f4c', (X0 + X1) / 2, -0.29, (Z0 + Z1) / 2, LARG + 2.6, 0.56, COMP + 2.4);
    });
    // o piso do lado de fora da passagem, da largura do vão, como nas do volumoso; e a via, que segue dali até o do volumoso, da largura dele
    const C = V3.PASSAGENS.corredor, fora = Z1 + 0.7, atras = C.z - C.larg / 2 - 0.9, de = CASA.X1 + 11.5, ate = X0 - 11.5; poe(M.fosco, b => b.cubo('#434853', X0 - 6, -0.12, (Z1 - PASSAGEM - 0.9 + fora) / 2, 11, 0.2, PASSAGEM + 1.6));
    via = poe(Object.assign(M.fosco.clone(), {transparent: true}), b => b.cubo('#434853', (de + ate) / 2, -0.12, (atras + fora) / 2, ate - de, 0.2, fora - atras));
    poe(M.tinta, b => { poe(M.metal, m => { for (const v of VAOS) { const a = em(v.de), c = em(v.ate); docaEm(b, m, a, c, Z0, a + 0.3, c - 0.3, Z0 + 0.6, Z0 + 3.6); } }); });      // as docas, iguais à 5: a pintura e o metal
    // ---------- o cone ----------
    const H = 9.4, perfil = (a, b) => V3.torno([[raio(a), a * H], [raio(b), b * H]], 48), raio = k => 2.15 - 1.72 * k, faixas = [[0.05, 0.3, '#ee6a1c'], [0.3, 0.46, '#f5f4ef'], [0.46, 0.64, '#ee6a1c'], [0.64, 0.78, '#f5f4ef'], [0.78, 0.985, '#ee6a1c']];
    poe(M.lustro, b => b.em(MEIO.x, 0, MEIO.z, 0.12, () => {
      b.laje('#20232b', 0, 0.3, 0, 6.6, 0.6, 6.6, {rc: 1.1, b: 0.16, nc: 8}); b.geo(V3.torno([[2.62, 0.6], [2.56, 0.78], [2.2, 0.86]], 48), '#2a2e38', V3.ZERO0);
      for (const [a, c, cor] of faixas) b.geo(perfil(a, c), cor, V3.ZERO0); b.geo(V3.torno([[raio(0.985), H * 0.985], [raio(0.985) - 0.04, H], [0.24, H + 0.01], [0.2, H - 0.12], [0, H - 0.4]], 48), '#c9520f', V3.ZERO0);
    }));
    // ---------- o chão: concreto liso, sem marcação nenhuma, com a sombra dos cantos, a do cone e o nome do projeto ----------
    const T = 2048, u = T / LARG, A = Math.round(COMP * u), X = x => (x - X0) * u, Z = z => (z - Z0) * u, rnd = V3.semente(23);
    const chao = V3.tela(T, A, g => {
      g.fillStyle = '#dcdce0'; g.fillRect(0, 0, T, A);
      for (let i = 0; i < 260; i++) { const cx = rnd() * T, cy = rnd() * A, r = (1 + rnd() * 5) * u, claro = rnd() < 0.45, a = 0.008 + rnd() * 0.018, q = g.createRadialGradient(cx, cy, 0, cx, cy, r); q.addColorStop(0, claro ? `rgba(255,255,255,${a * 1.7})` : `rgba(62,70,86,${a})`); q.addColorStop(1, 'rgba(120,120,130,0)'); g.fillStyle = q; g.fillRect(cx - r, cy - r, r * 2, r * 2); }
      g.fillStyle = 'rgba(70,78,96,.16)'; for (let x = LARG / 6; x < LARG - 1; x += LARG / 6) g.fillRect(x * u, 0, 1.6, A); for (let z = COMP / 4; z < COMP - 1; z += COMP / 4) g.fillRect(0, z * u, T, 1.6);      // as juntas do piso
      const canto = (x0, y0, w, h, dx, dy) => { const q = g.createLinearGradient(x0, y0, x0 + dx, y0 + dy); q.addColorStop(0, 'rgba(24,28,40,.36)'); q.addColorStop(0.35, 'rgba(24,28,40,.13)'); q.addColorStop(1, 'rgba(24,28,40,0)'); g.fillStyle = q; g.fillRect(Math.min(x0, x0 + w), y0, Math.abs(w), h); };
      canto(0, 0, T, 5 * u, 0, 5 * u); canto(T, 0, -4.4 * u, A, -4.4 * u, 0);
      const fim = Math.round(Z(Z1 - PASSAGEM + 0.8)), some = Math.round(7 * u); canto(0, 0, 4.4 * u, fim - some, 4.4 * u, 0); for (let i = 0; i < some; i++) { const k = 1 - i / some; g.globalAlpha = k * k * (3 - 2 * k); canto(0, fim - some + i, 4.4 * u, 1, 4.4 * u, 0); } g.globalAlpha = 1;      // onde a parede da esquerda acaba, a sombra dela se desfaz
      // a sombra do cone, na direção do sol do volumoso, e a mancha escura onde ele encosta
      g.save(); g.translate(X(MEIO.x), Z(MEIO.z)); const s = g.createLinearGradient(0, 0, 5.4 * u, -5.9 * u); s.addColorStop(0, 'rgba(24,28,44,.42)'); s.addColorStop(1, 'rgba(24,28,44,.1)'); g.filter = `blur(${0.32 * u}px)`; g.fillStyle = s; g.beginPath(); g.moveTo(-1.6 * u, -1.5 * u); g.lineTo(4.7 * u, -5.6 * u); g.lineTo(5.3 * u, -5 * u); g.lineTo(1.6 * u, 1.5 * u); g.closePath(); g.fill();
      g.filter = `blur(${0.5 * u}px)`; g.fillStyle = 'rgba(20,24,38,.5)'; V3.caixaR(g, -3.3 * u, -3.6 * u, 7 * u, 7 * u, 1.1 * u); g.fill(); g.restore();
      const escreve = (t, z, tam) => { V3.escrever(g, t, X(MEIO.x), Z(z), tam * u, '#27306f', {esp: 0.02}); }; escreve('PROJETO SORTING', MEIO.z + 11.6, 5.1); escreve('EM CONSTRUÇÃO', MEIO.z + 17.2, 5.1);
    }), geo = new THREE.PlaneGeometry(LARG + 1.4, COMP + 0.7), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (LARG + 1.4) - 0.7) / LARG, 1 - ((1 - uv.getY(i)) * (COMP + 0.7) - 0.7) / COMP);
    const piso = new THREE.Mesh(geo, V3.mat('#ffffff', {map: chao, roughness: 0.86, envMapIntensity: 0.6})); piso.rotation.x = -Math.PI / 2; piso.position.set((X0 + X1) / 2, 0, Z0 - 0.7 + (COMP + 0.7) / 2); piso.receiveShadow = true; piso.name = 'sorting'; grupo.add(piso);
    // ---------- os nomes das docas: uma placa em cima de cada vão ----------
    camada = document.createElement('div'); camada.className = 'docas'; placas = VAOS.map((v, i) => { const e = document.createElement('div'), t = document.createElement('span'); t.className = 'plate'; t.style.setProperty('--i', i); v.nome.forEach((n, k) => { if (k) t.append(document.createElement('br')); t.append(n); }); e.append(t); camada.append(e); return {e, t, x: em((v.de + v.ate) / 2), larg: 0}; }); document.body.append(camada);
    grupo.visible = false; V3.cena.add(grupo);
  }

  // As placas são da tela, como as do Lado A e do Lado B: pintadas na parede do fundo, ninguém lia no celular. Cada uma fica com o pé na porta de enrolar do vão dela e tem
  // o tamanho dele, com a letra entre MENOR e MAIOR pixels. Se duas se encostam (as das docas 3 e 2, na tela estreita), cada uma cede metade.
  const LETRA = 20, MENOR = 12, MAIOR = 30, P = new THREE.Vector3(), cai = (x, y, z) => { P.set(x, y, z).project(cam); return {x: (P.x + 1) / 2 * innerWidth, y: (1 - P.y) / 2 * innerHeight}; };      // LETRA: o tamanho dela em css/rotulos.css
  const beirada = () => { cam.updateMatrixWorld(); return cai(X0 - 1, 0, Z0).x / innerWidth; };      // onde a tela corta o galpão, para quem vem do volumoso: 1 é a borda da direita, e dali em diante ele está fora dela
  function acompanhar() {
    if (!grupo) return; const on = grupo.visible && V3.vistas.atual().tipo === 'sorting'; if (camada.classList.contains('on') !== on) { camada.classList.toggle('on', on); if (on) for (const p of placas) p.larg = p.t.offsetWidth; } if (!grupo.visible) return;
    const q = prender((1 - beirada()) * 4, 0, 1); via.material.opacity = q; via.visible = q > 0;      // a via aparece e se apaga junto com ele, na borda da tela: na visão geral do volumoso ela não existe
    const l = placas.map(p => cai(p.x, 7.3, Z0 + 0.5)), n = l.length - 1, k = prender((l[n].x - l[0].x) / (placas[n].x - placas[0].x) * 2.05, MENOR, MAIOR) / LETRA, agora = [k, l[0].x, l[0].y, l[n].x].map(v => v.toFixed(2)).join(); if (agora === posto) return; posto = agora; camada.style.setProperty('--k', k.toFixed(3));
    for (let volta = 0; volta < 3; volta++) for (let i = 1; i <= n; i++) { const falta = (placas[i - 1].larg + placas[i].larg) / 2 * k + 3 - (l[i].x - l[i - 1].x); if (falta > 0) { l[i - 1].x -= falta / 2; l[i].x += falta / 2; } }
    placas.forEach((p, i) => { p.e.style.transform = `translate(${l[i].x.toFixed(1)}px,${l[i].y.toFixed(1)}px)`; });
  }
  V3.animar(acompanhar, true, false, true);

  V3.sorting = {
    CASA: {X0, X1, Z0, Z1}, MEIO,
    /** Os vãos, da esquerda para a direita: o nome e de onde até onde vai cada um. */
    VAOS: VAOS.map(v => ({nome: v.nome.join(' '), x0: em(v.de), x1: em(v.ate)})),
    /** Os pontos que a vista dele tem de mostrar inteiros: o galpão, com o lugar das placas em cima das docas. */
    CASCO: [[X0 - 1, 0, Z0 - 1], [X1 + 1, 0, Z0 - 1], [X0 - 1, ALT + 6.4, Z0], [X1 + 1, ALT + 6.4, Z0], [X0 - 1, 0, Z1 + 0.8], [X1 + 1, 0, Z1 + 0.8], [X1 + 1, ALT + 0.2, Z1]],
    pronto: () => !!grupo,
    /** Monta o galpão, uma vez só, e manda tudo para a placa de vídeo antes de alguém ver. O painel chama quando a lista das vistas se abre: até a pessoa escolher, já está feito. */
    preparar() { if (grupo) return; construir(); grupo.visible = true; V3.fluidez.subir(); grupo.visible = false; },
    /** Ele ainda aparece na tela? Na volta para o volumoso, ele só sai de cena depois de sair da tela. */
    aVista() { return !!grupo && grupo.visible && beirada() < 1; },
    mostrar(on) { if (on) V3.sorting.preparar(); if (grupo && grupo.visible !== on) { grupo.visible = on; V3.fluidez.acordar(0.5); } },
  };
}, 72);
