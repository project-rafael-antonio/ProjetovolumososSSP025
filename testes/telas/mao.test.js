// A mão no mapa, no computador e no tablet: a rodinha e a pinça ampliam no ponto debaixo delas, o arrasto (com qualquer botão, também o direito) leva a imagem junto com a mão, e nada
// gira nem inclina. No limite a imagem para macio, e o galpão não se perde de vista. Fora do início não há coluna de botões: ali é a mão, e o nome do lugar enquadra de novo.
// E a câmera andando pesa pouco: ela anda uma vez por quadro, a lista das gaiolas não vai inteira para a placa a cada um, e os rótulos vão numa folha com menos pontos.
//   node telas/mao.test.js              tudo · node telas/mao.test.js rato|dedos|limites|leve|coluna|planta: só uma parte
'use strict';
const {montar, criarVigia, esperar, qrDe} = require('./comum');
let ok = 0, falhas = 0; const so = process.argv[2], espera = ms => new Promise(ok => setTimeout(ok, ms));
const chk = (nome, cond, got) => { if (cond) ok++; else { falhas++; console.log('FALHA', nome, (JSON.stringify(got) || '').slice(0, 700)); } };
const DO_SOFTWARE = /GPU stall|GL Driver Message/, perto = (a, b, folga) => Math.hypot(...a.map((v, i) => v - b[i])) <= folga;
const COMPUTADOR = {viewport: {width: 1366, height: 768}, deviceScaleFactor: 1}, TABLET = {viewport: {width: 1445, height: 762}, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'dark'};

/** O painel aberto, com umas gaiolas na rua 3 do lado B e uma sobrando na sombra dela. */
async function abrir(extra, busca = '', doGalpao = '') {
  const {sujeira, aceitar, vigiar} = criarVigia(), d = await montar(vigiar, {atraso: 40, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}); for (let n = 1; n < 22; n++) d.noStage(n, n === 21 ? 'VE1' : 'VE' + n, qrDe('rua', 'B', 3));
  const pg = await d.abrir('mapa', 'computador', 'about:blank', extra); aceitar.set(pg, DO_SOFTWARE); pg.setDefaultTimeout(30000); if (doGalpao) await pg.addInitScript(mais => { if (/\/galpao\//.test(location.pathname)) history.replaceState(null, '', location.pathname + location.search + mais); }, doGalpao); await pg.goto(`${d.PAINEL}${busca}&rapido&semao`);
  if (/2d/.test(busca)) chk('a planta abre', await esperar(pg, () => document.body.classList.contains('ready') && S.cages.length === 21, null, 20000)); else {
    chk('o galpão abre', await esperar(pg, () => MAPA4D.vivo() && S.cages.length === 21, null, 90000), await pg.evaluate(() => MAPA4D.motivo));
    await pg.evaluate(() => {      // só as contas da câmera interessam aqui: sem desenhar, e com o tempo andando só quando o ensaio manda
      const w = document.querySelector('iframe').contentWindow, T = w.THREE, raio = new T.Raycaster(); window.V = w.V3; V.ren.render = () => {}; w.Math.random = () => 0.99; w.fila = []; w.requestAnimationFrame = f => { w.fila.push(f); return 1; }; setInterval(() => { V.quadros++; }, 200); w.avisos = []; for (const t of ['wheel', 'contextmenu', 'mousedown']) w.addEventListener(t, e => { w.avisos.push([t, e.button, e.defaultPrevented]); });
      /** Um por um, os quadros do galpão: a câmera chega, ou o embalo acaba. */
      window.quieto = async (s = 0.6) => { for (let i = 0; i < 60; i++) { await V.adiantar(0.2, 0.05); if (i > 2 && !V.voando()) break; } await V.adiantar(s, 0.05); return window.onde(); };
      /** Onde a câmera está, para onde olha (elevação e giro, em graus) e a lente. */
      window.onde = () => { V.cam.updateMatrixWorld(); const p = V.cam.position, r = p.clone().sub(V.ctl.target).normalize(), f = new T.Vector3(0, 0, -1).applyQuaternion(V.cam.quaternion); return {p: p.toArray(), rumo: [Math.asin(-f.y) * 57.2958, Math.atan2(-f.x, -f.z) * 57.2958, V.cam.fov], alvo: [Math.asin(r.y) * 57.2958, Math.atan2(r.x, r.z) * 57.2958], erros: V.erros}; };
      /** O ponto do galpão, na altura do meio das gaiolas, que está debaixo deste ponto da tela. */
      window.debaixo = (x, y) => { V.cam.updateMatrixWorld(); raio.setFromCamera(new T.Vector2(x / w.innerWidth * 2 - 1, 1 - y / w.innerHeight * 2), V.cam); const o = raio.ray.origin, d = raio.ray.direction, k = (1.4 - o.y) / d.y; return [o.x + d.x * k, o.z + d.z * k]; };
      /** Quanto vale, em metros, um ponto da tela no meio dela. */
      window.metro = () => { const a = debaixo(w.innerWidth / 2, w.innerHeight / 2), b = debaixo(w.innerWidth / 2 + 10, w.innerHeight / 2); return Math.hypot(a[0] - b[0], a[1] - b[1]) / 10; };
    });
  }
  const ver = (f, x) => pg.evaluate(f, x), ir = async ns => { await ver(ns => { go(ns); }, ns); await espera(120); return ver(() => quieto()); };
  return {pg, d, ver, ir, fim: async () => { chk('console limpo', !sujeira.length, sujeira.slice(0, 4)); await d.fechar(); }};
}
const LADO = {v: 'side', side: 'B'}, RUA = {v: 'rua', side: 'B', r: 3}, reto = (a, b) => perto([...a.rumo, ...a.alvo], [...b.rumo, ...b.alvo], 0.02);      // reto: não girou, não inclinou, não trocou de lente

// ================= o mouse =================
async function rato() {
  const {pg, ver, ir, fim} = await abrir(COMPUTADOR), avisos = () => ver(() => document.querySelector('iframe').contentWindow.avisos.splice(0)), longe = c => c.p[1] - 1.4;
  for (const [nome, ns] of [['início', {v: 'home'}], ['lado', LADO], ['rua', RUA]]) {
    let antes = await ir(ns), x = 780, y = 300, p = await ver(([x, y]) => debaixo(x, y), [x, y]), m = await ver(() => metro()); await avisos();
    // a rodinha: três dentes
    await pg.mouse.move(x, y); for (let i = 0; i < 3; i++) await pg.mouse.wheel(0, -100); let c = await ver(() => quieto()), q = await ver(([x, y]) => debaixo(x, y), [x, y]);
    chk(`${nome}: a rodinha amplia, no tanto certo (nenhum dente se perde)`, Math.abs(Math.log(longe(antes) / longe(c)) - 0.48) < 0.02, [longe(antes), longe(c)]); chk(`${nome}: o que estava debaixo da seta continua debaixo dela`, perto(p, q, m * 1.5), [p, q, m]); chk(`${nome}: ampliar não gira nem inclina`, reto(antes, c), [antes, c]);
    for (let i = 0; i < 3; i++) await pg.mouse.wheel(0, 100); c = await ver(() => quieto()); chk(`${nome}: girou de volta, tudo como antes`, perto(c.p, antes.p, m * 3) && reto(antes, c), [antes.p, c.p]);
    const l = await avisos(); chk(`${nome}: a página não rola com a rodinha`, l.length === 6 && l.every(a => a[0] === 'wheel' && a[2]), l);
    // o arrasto, com cada botão, e com Ctrl e Shift apertados
    for (const [como, botao, tecla] of [['esquerdo', 'left'], ['direito', 'right'], ['do meio', 'middle'], ['esquerdo com Ctrl', 'left', 'Control'], ['esquerdo com Shift', 'left', 'Shift'], ['direito com Ctrl', 'right', 'Control']]) {
      if (nome !== 'lado' && botao !== 'right') continue; antes = await ir(ns); await avisos(); await pg.mouse.move(700, 400); if (tecla) await pg.keyboard.down(tecla); await pg.mouse.down({button: botao}); await pg.mouse.move(712, 400); await ver(() => V.adiantar(0.05, 0.05)); p = await ver(() => debaixo(712, 400)); m = await ver(() => metro());
      for (const [x, y] of [[680, 392], [640, 380], [600, 366], [582, 360]]) { await pg.mouse.move(x, y); await espera(20); } await ver(() => V.adiantar(0.05, 0.05)); c = await ver(() => onde()); q = await ver(() => debaixo(582, 360)); await espera(120); await pg.mouse.up({button: botao}); if (tecla) await pg.keyboard.up(tecla);
      chk(`${nome}, botão ${como}: a imagem anda junto com a mão`, perto(p, q, m * 1.5) && !perto(antes.p, c.p, m * 60), [p, q, m, antes.p, c.p]); chk(`${nome}, botão ${como}: não gira nem inclina`, reto(antes, c) && reto(antes, await ver(() => quieto())), [antes, c]); chk(`${nome}, botão ${como}: não abre nada, nem o menu do navegador`, await ver(v => st.v === v, ns.v) && (await avisos()).every(a => a[2] || (a[0] === 'mousedown' && !a[1])), await ver(() => st));
    }
  }
  // o clique, sem arrastar: só o esquerdo abre
  await ir({v: 'home'}); const naRua = await ver(() => { const r = V.RUAS.find(r => r.lado === 'B' && r.n === 3), g = r.gaiolas.find(Boolean), v = new (document.querySelector('iframe').contentWindow.THREE).Vector3(g.x, 1, g.z).project(V.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
  await pg.mouse.click(...naRua, {button: 'right'}); await espera(300); chk('um clique com o botão direito não abre nada', await ver(() => st.v) === 'home', await ver(() => st)); await pg.mouse.click(...naRua); chk('e com o esquerdo, abre o lado', await esperar(pg, () => st.v === 'side', null, 3000));
  // o touchpad: dezenas de avisos pequenos, e a pinça, que chega como Ctrl + roda
  let antes = await ir(LADO), c; await pg.mouse.move(700, 350); for (let i = 0; i < 40; i++) await pg.mouse.wheel(0, -5); c = await ver(() => quieto()); chk('touchpad: quarenta avisos pequenos valem dois dentes', Math.abs(Math.log(longe(antes) / longe(c)) - 0.32) < 0.02 && reto(antes, c), [longe(antes), longe(c)]);
  antes = await ir(LADO); await avisos(); let p = await ver(() => debaixo(700, 350)); await pg.keyboard.down('Control'); for (let i = 0; i < 10; i++) await pg.mouse.wheel(0, -4); await pg.keyboard.up('Control'); c = await ver(() => quieto()); let q = await ver(() => debaixo(700, 350)), l = await avisos();
  chk('a pinça do touchpad amplia o mapa, e não a página', Math.abs(Math.log(longe(antes) / longe(c)) - 0.44) < 0.03 && reto(antes, c) && perto(p, q, 0.1) && l.length === 10 && l.every(a => a[2]) && await ver(() => visualViewport.scale === 1 && innerWidth === 1366), [longe(antes), longe(c), l]);
  antes = await ir(LADO); await pg.mouse.move(700, 350); await pg.mouse.wheel(0, -2400); c = await ver(() => quieto()); chk('uma roda de passo enorme não dá um salto: vale no máximo um dente e pouco', Math.abs(Math.log(longe(antes) / longe(c)) - 0.256) < 0.02, [longe(antes), longe(c)]);
  // a roda é lisa: de um quadro para o outro a câmera anda cada vez menos, sem parar e voltar
  antes = await ir(LADO); await pg.mouse.wheel(0, -100); const passos = await ver(async () => { const l = []; for (let i = 0; i < 20; i++) { await V.adiantar(1 / 60, 1 / 60); l.push(V.cam.position.y); } return l.slice(1).map((v, i) => l[i] - v); }); chk('o zoom freia aos poucos, sem ir e voltar', passos.every((v, i) => v > -1e-6 && (!i || v <= passos[i - 1] + 0.02)), passos.map(v => +v.toFixed(3)));
  // o embalo: soltou com a mão andando, a imagem para em uma fração de segundo
  antes = await ir(LADO); const m = await ver(() => metro()); await pg.mouse.move(800, 400); await pg.mouse.down({button: 'right'}); for (let i = 1; i <= 8; i++) { await pg.mouse.move(800 - i * 22, 400); await espera(12); } await pg.mouse.up({button: 'right'}); const solto = await ver(async () => { const a = onde().p[0]; await V.adiantar(0.4, 0.05); const b = onde().p[0]; await V.adiantar(0.6, 0.05); return [b - a, onde().p[0] - b]; });
  chk('soltou: a imagem ainda anda um pouquinho e para em menos de meio segundo', solto[0] < m * 260 && solto[0] > -m && Math.abs(solto[1]) < m * 0.6, [solto, m]); chk('sem erros no galpão', !(await ver(() => onde().erros)).length, await ver(() => onde().erros)); await fim();
}

// ================= os dedos =================
async function dedos() {
  const {pg, ver, ir, fim} = await abrir(TABLET), cdp = await pg.context().newCDPSession(pg), poe = (type, ...l) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: l.map(([x, y], id) => ({x, y, id}))}), anda = () => ver(() => V.adiantar(0.05, 0.05));
  for (const [nome, ns] of [['início', {v: 'home'}], ['lado', LADO], ['rua', RUA]]) {
    // um dedo
    let antes = await ir(ns); await poe('touchStart', [700, 400]); await poe('touchMove', [725, 400]); await poe('touchMove', [740, 400]); await espera(40); await anda(); let p = await ver(() => debaixo(740, 400)), m = await ver(() => metro()); for (const x of [720, 690, 650, 630]) { await poe('touchMove', [x, 400 - (740 - x) / 3]); await espera(20); } await poe('touchMove', [630, 400 - 110 / 3]); await espera(40); await anda();
    let c = await ver(() => onde()), q = await ver(y => debaixo(630, y), 400 - 110 / 3); chk(`${nome}: um dedo leva a imagem junto`, perto(p, q, m * 2) && !perto(antes.p, c.p, m * 40), [p, q, m]); chk(`${nome}: um dedo não gira nem inclina`, reto(antes, c), [antes, c]); await espera(120); await poe('touchEnd'); await ver(() => quieto());
    // dois dedos: ampliam no ponto entre eles, deslizam junto, e torcer a mão não gira nada
    antes = await ir(ns); await poe('touchStart', [660, 380]); await poe('touchStart', [660, 380], [780, 380]); await poe('touchMove', [650, 380], [790, 380]); await poe('touchMove', [645, 380], [795, 380]); await espera(40); await anda(); p = await ver(() => debaixo(720, 380)); const a = await ver(() => onde()); m = await ver(() => metro());
    for (const k of [0.25, 0.5, 0.75, 1, 1]) { await poe('touchMove', [645 - 25 * k, 380 - 60 * k], [795 + 95 * k, 380 + 120 * k]); await espera(20); } await espera(40); await anda(); c = await ver(() => onde()); q = await ver(() => debaixo(755, 410)); const abriu = Math.hypot(270, 180) / 150;
    chk(`${nome}: a pinça amplia o tanto que os dedos se abriram`, Math.abs((a.p[1] - 1.4) / (c.p[1] - 1.4) - abriu) < 0.04, [(a.p[1] - 1.4) / (c.p[1] - 1.4), abriu]); chk(`${nome}: o ponto entre os dedos continua entre eles`, perto(p, q, m * 2.5), [p, q, m]); chk(`${nome}: a pinça, mesmo torcida, não gira nem inclina`, reto(antes, c), [antes, c]);
    // saiu um dedo: o outro continua, sem pulo
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: [{x: 890, y: 500, id: 1}]}); await espera(30); const b = await ver(async () => { await V.adiantar(0.05, 0.05); return onde(); }); chk(`${nome}: tirou um dos dedos, e a imagem não pula`, perto(b.p, c.p, m * 3), [b.p, c.p]); await espera(120); await poe('touchEnd'); await ver(() => quieto()); chk(`${nome}: a pinça não abre nada`, await ver(v => st.v === v, ns.v), await ver(() => st));
  }
  // dois toques aproximam onde o dedo está
  const antes = await ir(LADO), chao = await ver(() => { const w = document.querySelector('iframe').contentWindow, r = new w.THREE.Raycaster(); for (let y = 700; y > 500; y -= 8) for (let x = 200; x < 1200; x += 20) { r.setFromCamera(new w.THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), V.cam); if (document.elementFromPoint(x, y).tagName === 'IFRAME' && !V.picaveis.some(q => r.intersectObjects(q.objetos, false).length)) return [x, y]; } return null; });
  if (chao) { for (let i = 0; i < 2; i++) { await poe('touchStart', chao); await espera(20); await poe('touchEnd'); await espera(60); } const c = await ver(() => quieto()); chk('dois toques aproximam 1,8 vez, sem abrir nada', Math.abs((antes.p[1] - 1.4) / (c.p[1] - 1.4) - 1.8) < 0.04 && reto(antes, c) && await ver(() => st.v === 'side'), [antes.p, c.p]); } await fim();
}

// ================= os limites =================
async function limites() {
  const {pg, ver, ir, fim} = await abrir(COMPUTADOR), roda = async (n, d) => { for (let i = 0; i < n; i++) { await pg.mouse.wheel(0, d); if (i % 4 === 3) await ver(() => V.adiantar(0.1, 0.05)); } return ver(() => quieto()); };
  /** Que parte do piso do galpão ainda se vê, de 0 a 1, e a caixa dele na tela, em relação à tela. */
  const vista = () => ver(() => { const w = document.querySelector('iframe').contentWindow, v = new w.THREE.Vector3(), C = V.CASA; let n = 0, xs = [], ys = []; for (let i = 0; i <= 12; i++) for (let k = 0; k <= 12; k++) { v.set(C.X0 + (C.X1 - C.X0) * i / 12, 0, C.Z0 + (C.Z1 - C.Z0) * k / 12).project(V.cam); xs.push(v.x); ys.push(v.y); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) n++; } return {parte: n / 169, larg: (Math.max(...xs) - Math.min(...xs)) / 2, alt: (Math.max(...ys) - Math.min(...ys)) / 2}; });
  for (const [nome, ns] of [['início', {v: 'home'}], ['rua', RUA]]) {
    const antes = await ir(ns); await pg.mouse.move(640, 380); let c = await roda(30, 120), v = await vista(); chk(`${nome}: afastar para no galpão inteiro na tela, e não numa figurinha`, v.larg > 0.5 && v.alt > 0.4 && v.parte > 0.6 && reto(antes, c), [v, c]);
    for (const [x, y] of [[1250, 380], [100, 380], [640, 700], [640, 90]]) { for (let k = 0; k < 3; k++) { await pg.mouse.move(640, 380); await pg.mouse.down({button: 'right'}); await pg.mouse.move(640 + (x - 640) / 2, 380 + (y - 380) / 2); await pg.mouse.move(x, y); await espera(90); await pg.mouse.up({button: 'right'}); } c = await ver(() => quieto()); v = await vista(); chk(`${nome}, de longe: por mais que se arraste, a maior parte do galpão continua à vista`, v.parte > 0.45 && reto(antes, c), [x, y, v]); }
    await ir(ns); await pg.mouse.move(640, 380); c = await roda(60, -120); chk(`${nome}: aproximar para antes das gaiolas`, c.p[1] > 5.4 && c.p[1] < 12 && reto(antes, c), c);
    for (const [x, y] of [[1250, 380], [100, 380], [640, 700], [640, 90]]) { for (let k = 0; k < 9; k++) { await pg.mouse.move(1280 - x > 640 ? 1150 : 200, 1080 - y > 700 ? 650 : 130); await pg.mouse.down(); await pg.mouse.move((x + 640) / 2, (y + 380) / 2); await pg.mouse.move(x, y); await espera(90); await pg.mouse.up(); await ver(() => V.adiantar(0.1, 0.05)); } c = await ver(() => quieto()); const dentro = await ver(() => { const [x, z] = debaixo(document.querySelector('iframe').contentWindow.innerWidth / 2, document.querySelector('iframe').contentWindow.innerHeight / 2), C = V.CASA; return x > C.X0 && x < C.X1 && z > C.Z0 && z < C.Z1; }); chk(`${nome}, de perto: o meio da tela nunca sai do galpão`, dentro && c.p[1] > 5.4 && reto(antes, c), [x, y, c]); }
  }
  // no limite ela resiste, passa um pouco e volta sozinha, sem tranco
  await ir(LADO); await pg.mouse.move(640, 380); await roda(30, 120); const la = (await ver(() => quieto())).p[0]; await pg.mouse.down({button: 'right'}); const l = []; for (let i = 1; i <= 24; i++) { await pg.mouse.move(640 + i * 25, 380); l.push(await ver(async () => { await V.adiantar(0.02, 0.02); return onde().p[0]; })); }
  const p = l.slice(1).map((v, i) => l[i] - v); chk('no limite a imagem resiste cada vez mais, sem parar de uma vez', p[2] > 0 && p[p.length - 1] < p[2] * 0.5 && p[p.length - 1] > -1e-6, p.map(v => +v.toFixed(2))); await espera(100); await pg.mouse.up({button: 'right'});
  const volta = await ver(async () => { const l = [onde().p[0]]; for (let i = 0; i < 40; i++) { await V.adiantar(1 / 60, 1 / 60); l.push(onde().p[0]); } return l; }), s = volta.slice(1).map((v, i) => v - volta[i]); chk('soltou: ela volta para dentro do limite, freando', volta[volta.length - 1] > volta[0] && s.every(v => v > -1e-6) && s[s.length - 1] < 0.02, [la, s.map(v => +v.toFixed(3))]); await fim();
}

// ================= quanto pesa a câmera andando =================
async function leve() {
  const {pg, ver, ir, fim} = await abrir(Object.assign({}, TABLET, {deviceScaleFactor: 1.7717}), '', '&nivel=1');
  // num quadro comprido, de um aparelho lento, as pessoas andam em vários passos, e a câmera e os rótulos num só, com o tempo inteiro. A conta começa depois do último quadro de verdade, que ainda estava na fila do navegador
  const passos = await ver(async () => { const w = document.querySelector('iframe').contentWindow, r = {varios: [], um: []}; V.animar(dt => { r.varios.push(dt); }); V.animar(dt => { r.um.push(dt); }, false, false, true); let t = w.performance.now(); for (let i = 0; i < 40 && !w.fila.length; i++) await new Promise(ok => setTimeout(ok, 50)); r.varios.length = r.um.length = 0; for (let i = 0; i < 12; i++) { t += 200; const l = w.fila.splice(0); for (const f of l) f(t); } const soma = l => l.reduce((a, b) => a + b, 0); return {quadros: 12, varios: r.varios.length, um: r.um.length, tempo: [soma(r.varios), soma(r.um)]}; });
  chk('num quadro comprido a câmera anda uma vez só, com o tempo inteiro dele', passos.um === passos.quadros && passos.varios >= passos.quadros * 2 && Math.abs(passos.tempo[0] - passos.tempo[1]) < 1e-6, passos);
  // ampliando e reduzindo sem parar: quantas vezes a lista das gaiolas vai de novo, e se falta alguma na tela
  for (const [nome, ns] of [['início', {v: 'home'}], ['lado', LADO], ['rua', RUA]]) {
    await ir(ns); const r = await ver(async () => {
      const w = document.querySelector('iframe').contentWindow, GA = V.gaiolas, v = new w.THREE.Vector3(), lotes = []; V.cena.traverse(o => { if (o.isInstancedMesh && o.name === 'gaiola') lotes.push(o.instanceMatrix); }); const versao = () => lotes.reduce((a, m) => a + m.version, 0), r = {quadros: 0, foi: 0, faltou: []}; let era = versao();
      const olhar = () => { V.cam.updateMatrixWorld(); for (const g of GA.lista) if (g && g.s > 0.01 && !g.n) { v.set(g.x + g.dx, 1.4, g.z + g.dz).project(V.cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) r.faltou.push([r.quadros, g.i]); } };
      for (const p of [1, 1, -1, -1, -1, 1, 1, -1]) { V.vistas.aproximar(p); for (let i = 0; i < 24; i++) { await V.adiantar(1 / 60, 1 / 60); r.quadros++; const q = versao(); if (q !== era) { r.foi++; era = q; } olhar(); } }
      await V.adiantar(0.5, 0.05); const antes = GA.lista.map(g => g && g.n); V.nivelar(); await V.adiantar(0.2, 0.05); r.parada = GA.lista.filter((g, i) => g && antes[i] !== undefined && g.n !== antes[i]).length; return r;
    });
    chk(`${nome}: a lista das gaiolas vai inteira para a placa em poucos quadros`, r.foi < r.quadros * 0.36, r); chk(`${nome}: e nenhuma gaiola da tela fica de fora no caminho`, !r.faltou.length, r.faltou.slice(0, 5)); chk(`${nome}: parada a câmera, cada uma já está com a peça certa`, r.parada === 0, r);
  }
  // as folhas dos rótulos: rala com a câmera andando, exata com ela parada, e nenhuma troca de tamanho a cada vez que a mão encosta e solta
  await ver(() => { trocarRotas(); }); await ir(LADO); const folhas = () => ver(() => { const l = [...document.querySelector('iframe').contentDocument.querySelectorAll('.rotulos canvas')].filter(c => c.style.display !== 'none'); return l.map(c => +(c.width / parseFloat(c.style.width)).toFixed(2)); }), parada = await folhas();
  const mede = () => ver(async () => { const D = document.querySelector('iframe').contentDocument, l = [...D.querySelectorAll('.rotulos canvas')]; const o = new MutationObserver(() => {}); for (const c of l) o.observe(c, {attributes: true, attributeFilter: ['width', 'height']}); V.vistas.aproximar(0.2); await V.adiantar(1 / 30, 1 / 30); const andando = [...D.querySelectorAll('.rotulos canvas')].filter(c => c.style.display !== 'none').map(c => +(c.width / parseFloat(c.style.width)).toFixed(2)); let trocas = o.takeRecords().length; for (let i = 0; i < 6; i++) { await V.adiantar(1 / 30, 1 / 30); trocas += o.takeRecords().length; } await V.adiantar(1, 0.05); o.disconnect(); return {andando, trocas}; });
  await mede(); const m = await mede(), fim2 = await folhas(); chk('rótulos: com a câmera parada, a folha tem todos os pontos da tela', parada.length === 1 && Math.abs(parada[0] - 1.77) < 0.02 && fim2.length === 1 && Math.abs(fim2[0] - 1.77) < 0.02, [parada, fim2]); chk('rótulos: com ela andando, menos pontos', m.andando.length === 1 && m.andando[0] < 1.2, m); chk('rótulos: da segunda vez, a folha não muda de tamanho com a câmera andando', m.trocas === 0, m); await fim();
}

// ================= a coluna de botões só existe no início =================
const LUGARES = {lado: LADO, rua: RUA, XPT: {v: 'xpt', side: 'A'}, rota: {v: 'route', code: 'VE2'}, sombra: {v: 'som', code: ''}, 'falta expedir': {v: 'falta', side: '', de: ''}, 'falta expedir, um lado': {v: 'falta', side: 'B', de: ''}};
async function coluna() {
  for (const busca of ['', '&mapa=2d']) {
    const {pg, ver, ir, fim} = await abrir(COMPUTADOR, busca), mapa = busca ? 'planta' : '4D', tem = () => ver(() => { const e = $('.zoom'), r = e.getBoundingClientRect(); return !e.hidden && r.width > 40 && getComputedStyle(e).display !== 'none'; }), vai = async ns => { await ver(ns => { go(ns); }, ns); await espera(60); };
    LUGARES.sombra.code = await ver(() => ([...routes()].find(([, R]) => R.som.length) || [''])[0]); chk(`${mapa}: há uma rota com gaiola na sombra`, !!LUGARES.sombra.code);
    for (const [width, height] of [[1366, 768], [1445, 762], [820, 1180], [390, 844]]) {
      await pg.setViewportSize({width, height}); await vai({v: 'home'}); chk(`${mapa}, ${width} de largura: no início a coluna está lá`, await tem()); const espaco = await ver(() => insets().l); chk(`${mapa}, ${width}: e tem o lugar dela`, espaco === (width < 900 ? 16 : 76), espaco);
      await ver(() => { zVer.click(); }); for (const [nome, ns] of Object.entries(LUGARES)) {
        await vai(ns); chk(`${mapa}, ${width}, ${nome}: a coluna some, com a lista das vistas`, await ver(v => st.v === v, ns.v) && !(await tem()) && await ver(() => vst.hidden && zVer.getAttribute('aria-expanded') === 'false'), await ver(() => [st, $('.zoom').hidden])); const x = await ver(() => [insets().l, MAPA4D.naTela() ? MAPA4D.livre().x0 : insets().l]); chk(`${mapa}, ${width}, ${nome}: e o mapa usa o lugar dela`, x[0] === (width < 900 ? 16 : 20) && x[0] === x[1], x);
      }
    }
    // o Tab passa por tudo o que está na tela, e nunca por um botão da coluna
    await pg.setViewportSize({width: 1366, height: 768}); await vai(RUA); await espera(300); await ver(() => { document.activeElement.blur(); }); const foco = []; for (let i = 0; i < 40; i++) { await pg.keyboard.press('Tab'); foco.push(await ver(() => { const e = document.activeElement; return e.closest('.zoom') ? 'COLUNA' : e.id || e.className || e.tagName; })); } chk(`${mapa}: o Tab nunca chega à coluna escondida`, foco.includes('bBack') && !foco.includes('COLUNA'), foco);
    // o nome do lugar, no alto, enquadra de novo: era o papel do botão de enquadrar
    if (!busca) {
      await vai(RUA); const certo = await ver(() => quieto()); await ver(() => { st.volta = {v: 'falta', side: 'B', de: ''}; }); await pg.mouse.move(700, 400); await pg.mouse.down({button: 'right'}); await pg.mouse.move(560, 330, {steps: 5}); await pg.mouse.up({button: 'right'}); await pg.mouse.wheel(0, -300); const fora = await ver(() => quieto()); await pg.click('#crumbs .crumb:last-of-type'); await espera(100); const c = await ver(() => quieto(1));
      chk('tocar no nome do lugar devolve a câmera ao enquadramento dele', !perto(fora.p, certo.p, 1) && perto(c.p, certo.p, 0.02) && reto(certo, c), [certo.p, fora.p, c.p]); chk('sem perder o caminho de volta', await ver(() => st.v === 'rua' && st.volta && st.volta.v === 'falta'), await ver(() => st));
      await pg.click('#crumbs .crumb:first-of-type'); chk('e tocar no lugar de cima continua levando até ele', await esperar(pg, () => st.v === 'side' && !st.r, null, 2000), await ver(() => st));
    } else { await vai(LADO); await espera(900); const certo = await ver(() => [s, tx, ty]); await pg.mouse.move(700, 400); await pg.mouse.wheel(0, -400); const fora = await ver(() => [s, tx, ty]); await pg.click('#crumbs .crumb:last-of-type'); await espera(900); const c = await ver(() => [s, tx, ty]); chk('na planta também: o nome do lugar enquadra de novo', !perto(certo, fora, 1) && perto(certo, c, 0.5), [certo, fora, c]); }
    await vai({v: 'home'}); chk(`${mapa}: de volta ao início, a coluna volta`, await tem()); if (!busca) await ver(() => quieto(0.2)); await fim();
  }
}

// ================= a planta de reserva =================
async function planta() {
  const {pg, ver, fim} = await abrir(COMPUTADOR, '&mapa=2d'); await ver(() => { go({v: 'side', side: 'B'}); }); await espera(1000); await ver(() => { window.avisos = []; for (const t of ['contextmenu', 'mousedown', 'wheel']) addEventListener(t, e => { avisos.push([t, e.button, e.defaultPrevented]); }); });
  for (const botao of ['left', 'right', 'middle']) {
    const a = await ver(() => [s, tx, ty]); await pg.mouse.move(600, 400); await pg.mouse.down({button: botao}); await pg.mouse.move(640, 420, {steps: 3}); await pg.mouse.move(660, 430, {steps: 3}); await pg.mouse.up({button: botao}); const b = await ver(() => [s, tx, ty]);
    chk(`planta: o botão ${botao} desliza a imagem junto com a mão`, a[0] === b[0] && Math.abs(b[1] - a[1] - 60) < 9 && Math.abs(b[2] - a[2] - 30) < 6, [a, b]); chk(`planta: o botão ${botao} não abre nada`, await ver(() => st.v === 'side' && !st.r), await ver(() => st)); await pg.mouse.move(600, 400); await pg.mouse.down({button: botao}); await pg.mouse.move(540, 370, {steps: 4}); await pg.mouse.up({button: botao});
  }
  const l = await ver(() => avisos.filter(a => a[0] === 'contextmenu' || a[1] === 1)); chk('planta: nem o menu do navegador, nem a rolagem do botão do meio', l.some(a => a[0] === 'contextmenu') && l.every(a => a[2]), l); await fim();
}

(async () => { const P = {rato, dedos, limites, leve, coluna, planta}; for (const [k, f] of Object.entries(P)) if (!so || so === k) await f(); console.log(falhas ? `mão no mapa: FALHAS: ${falhas}` : 'mão no mapa: tudo certo', '· verificações ok:', ok); process.exit(falhas ? 1 : 0); })().catch(e => { console.log('ERRO', e.stack); process.exit(1); });
