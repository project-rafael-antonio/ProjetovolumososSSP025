// Galpão 4D do volumoso · VISTAS: de onde se vê o galpão. É por aqui que o painel, os botões e as cenas pedem a câmera:
//   await V3.vistas.ir({tipo: 'rua', lado: 'B', rua: 3})      true quando a câmera chegou, false se foi interrompida; {ja: true}: sem voo
//   (preso: true: nenhum gesto interrompe o voo)   V3.vistas.aproximar(1 ou -1)   V3.vistas.parar()   V3.vistas.atual()   await V3.vistas.abertura()
//   V3.vistas.sair()   no painel: acaba o passeio e a câmera volta ao ponto exato de onde saiu (js/app.js)
// Vistas: {tipo: 'geral' | 'planta' | 'ruas' | 'passeio' | 'sorting'} | {tipo: 'lado' | 'xpt', lado: 'A'} | {tipo: 'rua', lado: 'B', rua: 3} | {tipo: 'pontos', pontos: [[x, z], …]}
// Toda vista cabe inteira na parte livre da tela: a que o painel, os botões e a réplica do sistema não cobrem. Se essa parte muda, ou a janela
// muda de tamanho, a vista se encaixa de novo sozinha, menos quando a pessoa já mexeu na câmera.
'use strict';
V3.modulo('vistas', V3 => {
  const {px, pz, CASA, cam, ctl, calmo, GAIOLA} = V3, M3 = THREE.MathUtils, RAD = Math.PI / 180, EX = px(1496.5), $ = s => document.querySelector(s);

  // ===================== a parte livre da tela =====================
  V3.tampa = {direita: 0, embaixo: 0};                                 // quantos pixels a réplica do sistema cobre (cenas/replica.js)
  /** O que sobra da tela, em pixels: {x0, y0, x1, y1}. */
  V3.livre = () => {
    if (V3.cfg.painel) { const a = V3.areaLivre(); return {x0: a.x0, y0: a.y0, x1: a.x1 - V3.tampa.direita, y1: a.y1 - V3.tampa.embaixo}; }      // as barras desta página não existem lá
    if (document.body.classList.contains('filme')) return {x0: 0, y0: 0, x1: innerWidth - V3.tampa.direita, y1: innerHeight - V3.tampa.embaixo};      // no passeio as barras da página somem
    const a = V3.areaLivre(), t = $('.topo').getBoundingClientRect(), b = $('.baixo').getBoundingClientRect(), y0 = t.height ? t.bottom + 8 : a.y0, y1 = b.height ? b.top - 8 : a.y1, cabe = y1 - y0 > innerHeight * 0.35;
    return {x0: a.x0, y0: cabe ? y0 : a.y0, x1: a.x1 - V3.tampa.direita, y1: (cabe ? y1 : a.y1) - V3.tampa.embaixo};
  };
  let sobra = '', olhou = -1e9;
  function medirTela() {                                               // mudou: o centro da imagem vai para o meio do que sobra, e a legenda das cenas também
    const r = V3.livre(), W = innerWidth, H = innerHeight, agora = [r.x0, r.y0, r.x1, r.y1, W, H].map(Math.round).join(); if (agora === sobra) return; const antes = sobra; sobra = agora;
    V3.espaco((W - r.x1 - r.x0) / W, (H - r.y1 - r.y0) / H); const s = document.documentElement.style; s.setProperty('--meio', (r.x0 + r.x1) / 2 + 'px'); s.setProperty('--larg', r.x1 - r.x0 + 'px'); s.setProperty('--chao', H - r.y1 + 'px');
    if (antes && !mexeu) encaixarDeNovo();
  }

  // ===================== enquadrar =====================
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), ALTO = new THREE.Vector3(0, 1, 0), direcao = (el, giro) => new THREE.Vector3(Math.sin(giro) * Math.cos(el), Math.sin(el), Math.cos(giro) * Math.cos(el));
  /** Onde a câmera fica para estes pontos caberem inteiros na parte livre, vistos da direção pedida (elevação e giro). Conta exata: {p, a, longe}. */
  function encaixar(pontos, el, giro, fov, folga = 0.05) {
    const r = V3.livre(), m = Math.tan(fov * RAD / 2) / innerHeight * (1 - folga), hx = (r.x1 - r.x0) * m, hy = (r.y1 - r.y0) * m, z = direcao(el, giro); X.crossVectors(ALTO, z).normalize(); Y.crossVectors(z, X);
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; const q = new THREE.Vector3(); for (const c of pontos) { q.set(...c); const x = q.dot(X), y = q.dot(Y), f = q.dot(z); a0 = Math.min(a0, x - hx * f); a1 = Math.max(a1, x + hx * f); b0 = Math.min(b0, y - hy * f); b1 = Math.max(b1, y + hy * f); }
    const longe = Math.max((a1 - a0) / hx, (b1 - b0) / hy) / 2, p = q.set(0, 0, 0).addScaledVector(X, (a0 + a1) / 2).addScaledVector(Y, (b0 + b1) / 2).addScaledVector(z, longe).toArray(), k = p[1] / z.y; return {p, a: [p[0] - z.x * k, 0, p[2] - z.z * k], longe, fov};      // o alvo é o piso, na mesma linha de visão
  }
  const caixa = (x0, z0, x1, z1, y1 = 3.2) => [x0, x1].flatMap(x => [z0, z1].flatMap(z => [0, y1].map(y => [x, y, z]))), CASCO = [[px(92), 11.4, CASA.Z0], [px(380), 11.4, CASA.Z0], ...caixa(CASA.X0 - 1, CASA.Z0 - 1, CASA.X1 + 1, pz(1470), 7.1), ...caixa(CASA.X0 - 1.4, CASA.Z0, CASA.X1 + 1.4, CASA.Z1 + 0.8, 0.4)];      // as paredes acabam nos portões vermelhos: na frente só há o piso
  const aspecto = () => { const r = V3.livre(); return (r.x1 - r.x0) / (r.y1 - r.y0); }, GW = GAIOLA.w / 2, GD = GAIOLA.d / 2;
  /** A caixa que cobre estes lugares de gaiola, com a gaiola inteira e um respiro. menor: o tamanho mínimo, para um lugar só não ficar colado na câmera. */
  function envolver(l, ar = 0.9, menor = 0) { const x = l.map(p => p[0]), z = l.map(p => p[1]), cx = (Math.min(...x) + Math.max(...x)) / 2, cz = (Math.min(...z) + Math.max(...z)) / 2, dx = Math.max(menor, Math.max(...x) - cx + GW + ar), dz = Math.max(menor * 0.6, Math.max(...z) - cz + GD + ar); return caixa(cx - dx, cz - dz, cx + dx, cz + dz, 3.9); }
  const lugares = r => ['r', 'i', 's'].flatMap(a => V3.gaiolas.lugares(r, a).map((_, k) => V3.gaiolas.lugar(r, a, k))).map(c => [c.x, c.z]);
  const doXpt = lado => V3.gaiolas.lugares({lado, n: 0}, 'x').map((v, k) => v && V3.gaiolas.lugar({lado, n: 0}, 'x', k)).filter(Boolean).map(c => [c.x, c.z]);
  /** Uma fileira comprida, de frente; em tela estreita e alta, ao longo dela, vista do corredor: assim as gaiolas ficam maiores. */
  function comprida(pontos, s) { const de = encaixar(pontos, 50 * RAD, s * 0.1, 32), ao = encaixar(pontos, 46 * RAD, s * 1.36, 32); return ao.longe < de.longe * 0.72 ? ao : de; }

  /** Um lado inteiro, o mais perto que der: a câmera desce até onde uma fileira ainda não esconde a de trás. Em tela estreita quem manda é a largura, e descer não adianta. */
  function deLado(pontos, giro) { let m = null; for (let el = 50; el >= 38; el -= 2) { const l = encaixar(pontos, el * RAD, giro, 32, 0.015); if (m && l.longe > m.longe * 0.99) break; m = l; } return m; }

  // as vistas dos botões da página do galpão: {tudo} mostra o galpão inteiro; as outras são um lugar bom, que recua em tela estreita
  const FIXAS = {
    geral: {tudo: A => 40 + 13 * M3.clamp((1.9 - A) / 1.1, 0, 1) - 6 * M3.clamp((A - 1.9) / 0.7, 0, 1), giro: 0.03, fov: 30},                 // A = largura ÷ altura do que sobra da tela
    planta: {tudo: () => 46.4, giro: 0, fov: 10},                                                         // a mesma inclinação do desenho
    sorting: {tudo: A => 38 + 13 * M3.clamp((1.9 - A) / 1.1, 0, 1), giro: 0, fov: 30, vizinho: true},      // o galpão ao lado, ainda vazio (js/sorting.js)
    B: {p: [px(560), 27, pz(1620)], a: [px(1130), 0, pz(745)]},
    A: {p: [px(1690), 26, pz(1660)], a: [px(1895), 0, pz(800)]},
    esteira: {p: [EX - 9.5, 14.5, pz(1690)], a: [EX - 0.4, 0, pz(960)]},
    big: {p: [px(690), 21, pz(1250)], a: [px(300), 0, pz(640)]},
    flow: {p: [px(1440), 15, pz(640)], a: [px(1560), 1, pz(180)]},
  };
  /** Onde a câmera fica: o nome de uma vista da página, {p, a, fov} ou uma vista do contrato (ver o começo do arquivo). */
  function lugar(v) {
    const V = FIXAS[v] || FIXAS[v.tipo] || v;
    if (V.tudo) return encaixar(V.vizinho ? V3.sorting.CASCO : CASCO, V.tudo(aspecto()) * RAD, V.giro, V.fov, 0.02);
    if (V.p) { const A = aspecto(), f = A >= 1.45 ? 1 : A >= 1 ? 1.14 : A >= 0.7 ? 1.3 : 1.5; return {p: V.p.map((q, i) => V.a[i] + (q - V.a[i]) * f), a: V.a, fov: V.fov}; }
    const s = V.lado === 'A' ? 1 : -1, r = V.tipo === 'rua' && V3.RUAS.find(r => r.lado === V.lado && r.n === V.rua);
    if (r) return comprida(envolver(lugares(r), 0.7), s);
    if (V.tipo === 'xpt') { const h = V3.G.xpt[V.lado].head; return comprida(envolver([...doXpt(V.lado), [V3.X((h[0] + h[2]) / 2), V3.Z((h[1] + h[3]) / 2)]], 0.7), s); }      // com a placa dele, no chão: sem ela, a palavra ficava atrás dos botões do zoom
    if (V.tipo === 'lado') return deLado(envolver([...V3.RUAS.filter(r => r.lado === V.lado).flatMap(lugares), ...(V.xpt ? doXpt(V.lado) : [])], 0.35), s * 0.12);
    if (V.tipo === 'ruas') return encaixar(envolver([...V3.RUAS.flatMap(lugares), ...(V.xpt ? ['B', 'A'].flatMap(doXpt) : [])], 0.6), (40 + 22 * M3.clamp((1.5 - aspecto()) / 0.9, 0, 1)) * RAD, 0, 10, 0.015);      // só as ruas e as sombras dos dois lados (e o XPT, se xpt: true), o maior possível
    if (V.tipo === 'pontos' && V.pontos.length) return encaixar(envolver(V.pontos, 1.6, 7), 50 * RAD, 0.12, 32);
    return lugar('geral');
  }

  // ===================== o voo =====================
  // A câmera voa por sete números: o ponto para onde olha (x, y, z), o tamanho do que se vê (em logaritmo), a elevação, o giro e a lente. Sai na
  // velocidade em que já estava, acelera e freia; se o caminho é longo, sobe um pouco no meio.
  const fovDe = v => v || (cam.aspect < 1 ? 52 : innerWidth < 760 ? 46 : 38), meia = f => Math.tan(f * RAD / 2), D = new THREE.Vector3(); let voo = null, q = null, vel = null, mexeu = false, atual = {tipo: 'geral'}, pedido = null, zoom = 0, firme = false, rodou = -1e9;      // firme: este voo devolve a tela a um lugar certo, e nenhum gesto o interrompe; rodou: a última volta da roda que não valeu
  const numeros = (p, a, fov) => { D.subVectors(p, a); const d = D.length() || 1; return [a.x, a.y, a.z, Math.log(d * meia(fov)), Math.asin(M3.clamp(D.y / d, -1, 1)), Math.atan2(D.x, D.z), meia(fov)]; };
  const chegar = ok => { firme = false; if (pedido) { const f = pedido; pedido = null; f(ok); } }, soltar = () => { voo = null; vel = null; zoom = 0; chegar(false); };
  /** Leva a câmera de onde está até p, olhando para a. ms: quanto dura (sem isso, conforme a distância; até 1, já chega). */
  function voar(p, a, ms, fov) {
    const de = numeros(cam.position, ctl.target, cam.fov), ate = numeros(new THREE.Vector3(...p), new THREE.Vector3(...a), fovDe(fov)), gira = Math.atan2(Math.sin(ate[5] - de[5]), Math.cos(ate[5] - de[5])), anda = Math.hypot(ate[0] - de[0], ate[2] - de[2]), perto = Math.exp(Math.min(de[3], ate[3])); ate[5] = de[5] + gira; zoom = 0;
    ms = calmo ? 1 : ms || M3.clamp(620 + 330 * Math.log2(1 + anda / perto) + 420 * Math.abs(ate[3] - de[3]) + 420 * Math.abs(gira), 700, 2600); voo = {de, ate, t0: V3.agora(), s: ms / 1000, sobe: Math.min(0.55, Math.max(0, anda / perto - 1.5) * 0.12), lente: fov || null, v: vel && voo ? vel.map(v => v * ms / 1000) : null}; if (ms <= 1) passoDoVoo(voo.t0 + 10, 0);
  }
  /** Uma linha só que passa por todos os pontos (t, y), sem quina nem tranco, e sai e chega parada: spline cúbica. */
  function linha(t, y) {
    const n = t.length - 1, h = t.slice(1).map((v, i) => v - t[i]), s = h.map((v, i) => (y[i + 1] - y[i]) / v), b = [], d = [], M = [];
    for (let i = 0; i <= n; i++) { b[i] = 2 * ((h[i - 1] || 0) + (h[i] || 0)); d[i] = 6 * ((i < n ? s[i] : 0) - (i ? s[i - 1] : 0)); if (i) { const m = h[i - 1] / b[i - 1]; b[i] -= m * h[i - 1]; d[i] -= m * d[i - 1]; } }
    for (let i = n; i >= 0; i--) M[i] = (d[i] - (i < n ? h[i] * M[i + 1] : 0)) / b[i];
    return v => { let i = 0; while (i < n - 1 && v > t[i + 1]) i++; const p = t[i + 1] - v, q = v - t[i], H = h[i]; return (M[i] * p * p * p + M[i + 1] * q * q * q) / (6 * H) + (y[i] / H - M[i] * H / 6) * p + (y[i + 1] / H - M[i + 1] * H / 6) * q; };
  }
  function tracar(paradas) {
    const A = aspecto(), f = A >= 1.45 ? 1 : A >= 1 ? 1.14 : A >= 0.7 ? 1.3 : 1.5; let lente = null;
    const l = paradas.map(([, ...v]) => { if (v.length > 1) return [v[0], v[1], v[2], Math.log(v[3] * f * meia(v[6])), v[4] * RAD, v[5] * RAD, meia(v[6])]; const q = lugar(v[0]); lente = q.fov || null; return numeros(new THREE.Vector3(...q.p), new THREE.Vector3(...q.a), fovDe(q.fov)); });
    const t = paradas.map(v => v[0]), s = t[t.length - 1]; return {linhas: l[0].map((_, i) => linha(t, l.map(v => v[i]))), s, sobe: 0, lente};
  }
  /** Um voo só por várias paradas, sem cortar nem frear no meio. Cada uma: [segundo, x, y, z, distância, elevação, giro, lente], em graus, com x, y e z
   *  de onde ela olha; ou [segundo, vista]. espera: segundos parado na primeira. */
  V3.filmarPor = (paradas, espera = 0) => {
    chegar(false); atual = {tipo: 'cena'}; mexeu = false; zoom = 0; voo = Object.assign(tracar(paradas), {t0: V3.agora() + espera * 1000}); passoDoVoo(V3.agora(), 0); return true;
  };
  /** O mesmo voo, sem voar: devolve quem põe a câmera no ponto k dele, de 0 a 1. Para o ensaio atrás da tela de carregamento (js/app.js). */
  V3.ensaiarVoo = paradas => { const l = tracar(paradas); return k => { const q = l.linhas.map(f => f(k * l.s)); ctl.target.set(q[0], q[1], q[2]); pousar(q, 0); }; };
  /** Os sete números viram a câmera. */
  function pousar(q, sobe) { const m = Math.max(0.01, q[6]); cam.fov = Math.atan(m) * 2 / RAD; cam.position.copy(ctl.target).addScaledVector(direcao(M3.clamp(q[4], -1.5, 1.5), q[5]), Math.exp(q[3] + sobe) / m); cam.updateProjectionMatrix(); cam.lookAt(ctl.target); }
  V3.voando = () => !!voo; V3.firme = () => firme;
  /** Um voo avulso, para um lugar que não é uma das vistas. */
  V3.voar = (...o) => { chegar(false); atual = {tipo: 'solta'}; voar(...o); };
  function passoDoVoo(agora, dt) {
    if (!voo) return; const k = M3.clamp((agora - voo.t0) / 1000 / voo.s, 0, 1), e = k * k * k * (10 - 15 * k + 6 * k * k), h = k * (1 - k * k * (6 - 8 * k + 3 * k * k)), antes = q; q = voo.linhas ? voo.linhas.map(f => f(k * voo.s)) : voo.de.map((v, i) => v + (voo.ate[i] - v) * e + (voo.v ? voo.v[i] * h : 0));
    vel = antes && dt > 0 ? q.map((v, i) => (v - antes[i]) / dt) : null; ctl.target.set(q[0], q[1], q[2]); pousar(q, voo.sobe * Math.sin(Math.PI * k) ** 2); V3.lente = k >= 1 ? voo.lente : cam.fov; if (k >= 1) { voo = null; q = vel = null; chegar(true); }
  }
  function encaixarDeNovo() { if (V3.travado || !encaixavel(atual)) return; const l = lugar(atual); voar(l.p, l.a, voo ? Math.max(500, (voo.t0 - V3.agora()) + voo.s * 1000) : 600, l.fov); }
  const encaixavel = v => !['passeio', 'cena', 'solta'].includes(v.tipo);
  V3.naMao = () => mexeu;                                              // quem está olhando está com a câmera na mão?
  /** Quem está olhando pegou a câmera: o voo para, e a vista não se encaixa mais sozinha. */
  V3.mexeram = () => { soltar(); if (mexeu) return; mexeu = true; V3.ponte.saiu(); };

  // ===================== o que o painel, os botões e as cenas chamam =====================
  const MAIS = ['ruas', 'lado', 'xpt', 'rua', 'pontos', 'passeio'];      // as vistas que não estão em FIXAS
  V3.vistas = {
    ir(v, {ja, ms, preso} = {}) {
      if (v.tipo && !FIXAS[v.tipo] && !MAIS.includes(v.tipo)) v = {tipo: 'geral'};      // vista que não existe (de um endereço antigo): a visão geral
      V3.cenas.parar('abertura'); chegar(false); if (v.tipo === 'sorting') V3.sorting.mostrar(true); atual = v; mexeu = false; if (v.tipo === 'passeio') { V3.irPara('passeio'); atual = v; }
      else { const l = lugar(v); voar(l.p, l.a, ja ? 1 : ms, l.fov); firme = !!preso && !!voo; } return new Promise(ok => { pedido = ok; if (!voo) chegar(true); });
    },
    aproximar(passo) { if (V3.cenas.tocando('abertura')) V3.vistas.parar(); if (voo && !firme) soltar(); V3.fluidez.mexer(); if (!mexeu) { mexeu = true; V3.ponte.saiu(); } zoom = M3.clamp(zoom + Math.log(1.35) * passo, -1.6, 1.6); mira = solta = null; },
    /** O voo do drone, que termina na visão geral (cenas/abertura.js). Quem pede pouco movimento no aparelho já começa nela. */
    abertura() { const voa = V3.cenas.tocar('abertura'), geral = () => V3.vistas.ir({tipo: 'geral'}, {ja: true}); if (!voa) V3.ponte.filme(false); return voa ? voa.then(ate => ate && geral()) : geral(); },      // sem voo, as barras do painel entram já
    /** Abertura: vai depressa para o fim, no embalo em que estava. Passeio: para. Voo comum: fica onde está. */
    parar() { if (V3.cenas.tocando('abertura')) { V3.vistas.ir({tipo: 'geral'}, {ms: 650, preso: true}); return; } V3.pararPasseio(); soltar(); },
    atual: () => atual,
    lugar,
    /** O ponto exato onde a câmera está agora, e a volta para ele. */
    guardar: () => ({p: cam.position.toArray(), a: ctl.target.toArray(), fov: V3.lente, vista: atual, naMao: mexeu}),
    voltar(g, ms) { chegar(false); atual = g.vista; mexeu = g.naMao; voar(g.p, g.a, ms, g.fov); firme = !!voo; return new Promise(ok => { pedido = ok; if (!voo) chegar(true); }); },
  };
  /** A câmera de uma cena. */
  V3.filmar = (p, a, seg, fov) => { chegar(false); atual = {tipo: 'cena'}; mexeu = false; const l = lugar({p, a}); voar(l.p, l.a, seg * 1000, fov); return true; };

  // ===================== a mão no mapa, no painel: deslizar, ampliar e reduzir =====================
  // Um dedo, a caneta ou qualquer botão do mouse deslizam a imagem: o ponto do galpão debaixo deles continua debaixo deles. Dois dedos ampliam e reduzem no ponto entre
  // eles, e deslizam junto. A rodinha, e a pinça do touchpad, ampliam e reduzem no ponto debaixo da seta; dois toques aproximam. Nada gira nem inclina: o ângulo é o da
  // vista. Perto demais das gaiolas, longe demais ou para fora do galpão, a imagem resiste e para macio. Soltou, ela para numa fração de segundo.
  // Tudo anda pela hora da tela, e não pela conta dos quadros: num aparelho lento, a imagem anda o mesmo tanto.
  const PEGA = 1.4, BAIXO = 6.2, PERTO = 7, LISO = 13, VOLTA = 12, EMBALO = {mouse: 0.06, touch: 0.09, pen: 0.09}, MOLE = {l: 0.16, x: 0.05};      // PEGA: a altura em que a mão pega o galpão, entre o piso e o alto das gaiolas; BAIXO: a câmera nunca desce mais que isto; PERTO: o mais perto que se chega; LISO e VOLTA: a pressa da roda e a da volta para dentro do limite; EMBALO: por quantos segundos a imagem ainda anda depois de solta; MOLE: até quanto o limite cede, no zoom (em logaritmo) e para os lados (vezes a distância: é o mesmo tanto da tela, de perto e de longe)
  const raio = new THREE.Raycaster(), ptr = new THREE.Vector2(), rumo = new THREE.Vector3(), olho = new THREE.Vector3(), dedos = new Map(), prender = M3.clamp, ln = Math.log;      // rumo: do que se vê até a câmera; olho: onde ela ficou; dedos: id → {x, y: agora, ax, ay: no quadro anterior, x0, y0: onde encostou, tipo, l: os últimos pontos}
  let no = null, lim = null, bruto = null, arrasta = false, solta = null, mira = null, tocou = null;      // no: {x, z, l}: o ponto que a câmera olha, na altura PEGA, e a distância até ele, em logaritmo; bruto: onde estaria se não houvesse limite, com a mão no mapa; solta: o embalo; mira: o ponto da tela em que a roda amplia (null: o meio); tocou: o toque de há pouco
  /** Onde a linha de visão deste ponto da tela encontra a altura PEGA, com a câmera em olho: [x, z]. */
  function noPlano(x, y) { ptr.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); raio.setFromCamera(ptr, cam); const d = raio.ray.direction, k = (PEGA - olho.y) / Math.min(d.y, -0.08); return [olho.x + d.x * k, olho.z + d.z * k]; }
  /** Lê onde a câmera está e até onde ela pode ir neste ângulo: de perto, sem entrar nas gaiolas; de longe, o galpão inteiro e só um pouco mais. O ponto que ela olha fica
   *  dentro do galpão e, quanto mais longe, mais perto do meio dele: com ele inteiro na tela, ainda desliza, mas a maior parte continua à vista. Uma vista que já nasceu fora do limite não é puxada de volta. */
  function lerCamera() {
    cam.updateMatrixWorld(); olho.copy(cam.position); rumo.subVectors(olho, ctl.target).normalize(); rumo.y = Math.max(0.12, rumo.y); const L = Math.max(0.5, (olho.y - PEGA) / rumo.y); no = {x: olho.x - rumo.x * L, z: olho.z - rumo.z * L, l: ln(L), fora: false};
    const tudo = encaixar(atual.tipo === 'sorting' ? V3.sorting.CASCO : CASCO, Math.asin(prender(rumo.y, 0.3, 1)), Math.atan2(rumo.x, rumo.z), cam.fov, 0.02), longe = Math.max(8, (tudo.p[1] - PEGA) / rumo.y) * 1.06, k = PEGA / Math.max(0.3, rumo.y);
    lim = {perto: Math.min(no.l, ln(Math.max((BAIXO - PEGA) / rumo.y, PERTO * meia(38) / meia(cam.fov)))), longe: Math.max(no.l, ln(longe)), L: longe, x: tudo.a[0] + rumo.x * k, z: tudo.a[2] + rumo.z * k, fx: 0, fz: 0}; const f = faixa(no.l); lim.fx = Math.max(0, f[0] - no.x, no.x - f[1]); lim.fz = Math.max(0, f[2] - no.z, no.z - f[3]);
  }
  function faixa(l) { const CASA = atual.tipo === 'sorting' ? V3.sorting.CASA : V3.CASA, t = prender((1 - Math.exp(l) / lim.L) / 0.72, 0, 1), de = (a, b) => a + (b - a) * t; return [de(lim.x - 14, CASA.X0 + 5) - lim.fx, de(lim.x + 14, CASA.X1 - 5) + lim.fx, de(lim.z - 9, CASA.Z0 + 6) - lim.fz, de(lim.z + 9, CASA.Z1 - 6) + lim.fz]; }
  const passou = (v, a, b) => (v < a ? v - a : v > b ? v - b : 0);
  /** Passou do limite, cada tanto a mais rende menos, até D. E a volta da conta: quanto a mão andou para dar nisto. */
  const mole = (v, a, b, D) => { const o = passou(v, a, b); return o ? prender(v, a, b) + Math.sign(o) * D * (1 - 1 / (Math.abs(o) * 0.55 / D + 1)) : v; }, duro = (v, a, b, D) => { const o = passou(v, a, b); return o ? prender(v, a, b) + Math.sign(o) * D / 0.55 * (1 / (1 - Math.min(0.95, Math.abs(o) / D)) - 1) : v; };
  /** Vai mexer: a imagem já se prepara para andar, e o voo e o passeio param. */
  function pegar() { if (V3.noPasseio()) V3.pararPasseio(); if (voo || !mexeu) V3.mexeram(); V3.fluidez.mexer(); }      // só na primeira vez: mexeram() zera o que falta do zoom, e uma roda depressa perdia quase tudo o que mandava
  const levada = () => !no || olho.distanceToSquared(cam.position) > 1e-6;      // um voo ou uma vista levou a câmera para outro lugar
  function porCamera() { const L = Math.exp(no.l); olho.set(no.x + rumo.x * L, PEGA + rumo.y * L, no.z + rumo.z * L); cam.position.copy(olho); const k = olho.y / rumo.y; ctl.target.set(olho.x - rumo.x * k, 0, olho.z - rumo.z * k); cam.updateMatrixWorld(); }
  /** O que a mão, a roda e o embalo fizeram desde o quadro anterior. */
  function andarComAMao(dt) {
    const l = [...dedos.values()]; if (voo) { no = bruto = solta = null; if (!firme) zoom = 0; for (const d of l) { d.ax = d.x; d.ay = d.y; } return; }      // no voo que ninguém interrompe, o + e o − esperam ele chegar
    const pega = arrasta && l.length > 0; if (!pega && !solta && !zoom && !(no && no.fora)) { no = null; return; }
    if (levada()) { lerCamera(); bruto = null; }
    if (pega) {
      if (!bruto) { const f = faixa(no.l), D = MOLE.x * Math.exp(no.l); bruto = {x: duro(no.x, f[0], f[1], D), z: duro(no.z, f[2], f[3], D), l: duro(no.l, lim.perto, lim.longe, MOLE.l)}; }
      const [p, q = p] = l, A = noPlano((p.ax + q.ax) / 2, (p.ay + q.ay) / 2), c = {x: no.x, z: no.z};
      if (q !== p) { bruto.l += ln(prender(Math.max(24, Math.hypot(p.ax - q.ax, p.ay - q.ay)) / Math.max(24, Math.hypot(p.x - q.x, p.y - q.y)), 0.25, 4)); const era = no.l; no.l = mole(bruto.l, lim.perto, lim.longe, MOLE.l); const s = Math.exp(no.l - era), L = Math.exp(no.l); c.x = A[0] + (no.x - A[0]) * s; c.z = A[1] + (no.z - A[1]) * s; olho.set(c.x + rumo.x * L, PEGA + rumo.y * L, c.z + rumo.z * L); }
      const P = noPlano((p.x + q.x) / 2, (p.y + q.y) / 2), f = faixa(no.l), D = MOLE.x * Math.exp(no.l); bruto.x += c.x - no.x + A[0] - P[0]; bruto.z += c.z - no.z + A[1] - P[1]; no.x = mole(bruto.x, f[0], f[1], D); no.z = mole(bruto.z, f[2], f[3], D); no.fora = true; for (const d of l) { d.ax = d.x; d.ay = d.y; } porCamera(); return;
    }
    bruto = null;
    if (zoom) {
      zoom = no.l - prender(no.l - zoom, lim.perto, lim.longe); const anda = calmo || Math.abs(zoom) < 0.002 ? zoom : zoom * (1 - Math.exp(-dt * LISO)), A = mira ? noPlano(mira.x, mira.y) : [no.x, no.z], s = Math.exp(-anda); zoom -= anda; no.l -= anda; no.x = A[0] + (no.x - A[0]) * s; no.z = A[1] + (no.z - A[1]) * s; const f = faixa(no.l); no.x = prender(no.x, f[0], f[1]); no.z = prender(no.z, f[2], f[3]);
    }
    if (solta) { const k = 1 - Math.exp(-dt / solta.dura); no.x += solta.x * solta.dura * k; no.z += solta.z * solta.dura * k; solta.x *= 1 - k; solta.z *= 1 - k; if (calmo || Math.hypot(solta.x, solta.z) * solta.dura < Math.exp(no.l) * 0.0004) solta = null; }
    const f = faixa(no.l), k = calmo ? 1 : 1 - Math.exp(-dt * VOLTA); no.fora = false; for (const [e, a, b, junto] of [['l', lim.perto, lim.longe, 2e-4], ['x', f[0], f[1], 2e-3], ['z', f[2], f[3], 2e-3]]) { const o = passou(no[e], a, b); if (!o) continue; if (Math.abs(o) < junto) no[e] -= o; else { no[e] -= o * k; no.fora = true; if (solta && e !== 'l') solta[e] = 0; } } porCamera();      // o que passou do limite volta sozinho
  }
  if (V3.cfg.painel) {
    const cv = V3.ren.domElement, folga = d => (d.tipo === 'mouse' ? 7 : 13), daqui = q => { q.ax = q.x; q.ay = q.y; }; ctl.enableDamping = false; ctl.dispose();      // o OrbitControls não ouve mais nada: dele fica só o olhar para o alvo
    cv.addEventListener('pointerdown', e => {
      const mouse = e.pointerType === 'mouse'; if (mouse && e.button) e.preventDefault(); if (!ctl.enabled || firme || dedos.size > 1 || (mouse && dedos.size)) return; if (arrasta) andarComAMao(0); dedos.set(e.pointerId, {x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, x0: e.clientX, y0: e.clientY, tipo: e.pointerType, l: []}); solta = null; zoom = 0;
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* o dedo já saiu */ } if (dedos.size === 2) for (const d of dedos.values()) { daqui(d); d.x0 = d.x; d.y0 = d.y; }
    });
    cv.addEventListener('pointermove', e => {
      const d = dedos.get(e.pointerId); if (!d) return; if (d.tipo === 'mouse' && !e.buttons) { largou(e); return; } d.x = e.clientX; d.y = e.clientY; d.l.push([e.timeStamp, d.x, d.y]); if (d.l.length > 12) d.l.shift();
      const h = Math.hypot(d.x - d.x0, d.y - d.y0), f = dedos.size > 1 ? 4 : folga(d); if (arrasta) V3.fluidez.mexer(); else if (h >= f) { arrasta = true; dedos.forEach(daqui); d.ax = d.x0 + (d.x - d.x0) * f / h; d.ay = d.y0 + (d.y - d.y0) * f / h; pegar(); if (d.tipo === 'mouse') cv.style.cursor = 'grabbing'; }      // a folga do tremor não vira um pulo, e o que passou dela já conta: num aparelho ocupado, um arrasto ligeiro chega num aviso só
    });
    const largou = e => {      // andarComAMao(0): o que a mão ainda andou desde o último quadro não se perde
      const d = dedos.get(e.pointerId); if (!d) return; if (arrasta) andarComAMao(0); dedos.delete(e.pointerId); if (dedos.size) { for (const q of dedos.values()) { daqui(q); q.l = []; } return; }      // saiu um dos dois dedos: o outro continua deslizando, sem pulo
      const andava = arrasta, t = e.timeStamp; arrasta = false; bruto = null; if (d.tipo === 'mouse') cv.style.cursor = '';
      if (!andava) { const dois = e.type === 'pointerup' && d.tipo !== 'mouse' && tocou && t - tocou.t < 330 && Math.hypot(d.x - tocou.x, d.y - tocou.y) < 28; tocou = dois || e.type !== 'pointerup' ? null : {t, x: d.x, y: d.y}; if (dois) aproximarNo(d); return; }
      const fim = d.l[d.l.length - 1], ini = fim && d.l.find(p => fim[0] - p[0] < 110); if (e.type !== 'pointerup' || levada() || !ini || ini === fim || t - fim[0] > 60) return;      // parou a mão antes de soltar: não há embalo
      const s = Math.max(8, fim[0] - ini[0]) / 1000, vx = (fim[1] - ini[1]) / s, vy = (fim[2] - ini[2]) / s, v = Math.hypot(vx, vy); if (v < 140) return; const q = Math.min(1, 2400 / v) * 0.01, a = noPlano(d.x, d.y), b = noPlano(d.x + vx * q, d.y + vy * q); solta = {x: (a[0] - b[0]) * 100, z: (a[1] - b[1]) * 100, dura: EMBALO[d.tipo] || 0.09};
    };
    cv.addEventListener('pointerup', largou); cv.addEventListener('pointercancel', largou); addEventListener('blur', () => { dedos.clear(); arrasta = false; bruto = null; cv.style.cursor = ''; });
    cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('mousedown', e => { if (e.button) e.preventDefault(); });      // nem o menu do navegador, nem a rolagem do botão do meio
    // A roda de passos grandes manda um aviso de 100 ou 120 por dente; o touchpad, dezenas de avisos pequenos; e a pinça dele chega como Ctrl + roda, com números bem menores.
    cv.addEventListener('wheel', e => {
      e.preventDefault(); const t = e.timeStamp; if (firme || V3.descansando() || t - rodou < 200) { rodou = t; return; }      // a roda que pulou a abertura ou acordou o standby manda dezenas de avisos seguidos: nenhum deles mexe no mapa
      if (arrasta) return; pegar(); mira = {x: e.clientX, y: e.clientY}; solta = null; const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode ? 400 : 1); zoom = prender(zoom - (e.ctrlKey ? prender(d, -24, 24) * 0.011 : prender(d, -160, 160) * 0.0016), -1.6, 1.6);
    }, {passive: false});
    // Dois cliques, ou dois toques. Só com a câmera parada: se o primeiro abriu um lado ou uma rua, ela já está indo para lá, e o segundo não atrapalha
    const aproximarNo = p => { if (voo || firme || V3.noPasseio()) return; pegar(); mira = {x: p.x, y: p.y}; zoom += ln(1.8); }; cv.addEventListener('dblclick', e => aproximarNo(e));
  }
  addEventListener('resize', () => { olhou = -1e9; });
  V3.animar((dt, t, agora) => { if (agora - olhou > 140) { olhou = agora; medirTela(); } passoDoVoo(agora, dt); andarComAMao(dt); V3.sorting.mostrar(atual.tipo === 'sorting' || ((!!voo || mexeu) && V3.sorting.aVista())); }, false, false, true);      // o galpão vizinho só existe na tela para quem está indo, lá, ou voltando
  medirTela();
}, 74);
