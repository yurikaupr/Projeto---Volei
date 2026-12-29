// Uso: node --test testes/
const test = require('node:test'), assert = require('node:assert'), R = require('../src/regras.js');
const c = R.configPadrao();
const marcar = (j, s) => [...s].reduce((x, t) => R.ponto(x, t), j);
const set = (j, a, b) => R.encerrarSet(marcar(j, 'b'.repeat(b) + 'a'.repeat(a)), c);

test('set só acaba com 25 e dois de vantagem', () => {
  let j = marcar(R.novoJogo(), 'ab'.repeat(24));
  assert.equal(R.calcular(j, c).alerta, '');
  j = R.ponto(j, 'a'); assert.equal(R.calcular(j, c).alerta, 'Set point: Time A'); assert.equal(R.calcular(j, c).setGanho, null);
  j = R.ponto(j, 'a'); assert.equal(R.calcular(j, c).setGanho, 'a');
});
test('quinto set vai até 15 e fecha o jogo', () => {
  let j = R.novoJogo();
  j = set(j, 25, 20); j = R.encerrarSet(marcar(j, 'b'.repeat(25)), c); j = set(j, 25, 10); j = R.encerrarSet(marcar(j, 'b'.repeat(25)), c);
  assert.equal(R.calcular(j, c).alvo, 15);
  j = marcar(j, 'a'.repeat(14)); assert.equal(R.calcular(j, c).alerta, 'Match point: Time A');
  j = R.encerrarSet(R.ponto(j, 'a'), c);
  assert.equal(j.fim, true); const k = R.calcular(j, c);
  assert.deepEqual(k.sets, { a: 3, b: 2 }); assert.equal(k.alvo, 15); assert.equal(k.alerta, 'Vitória: Time A');
});
test('sequência numera os pontos de cada time e conta o embalo', () => {
  const k = R.calcular(marcar(R.novoJogo(), 'abbb'), c);
  assert.deepEqual(k.linha.map(x => x.t + x.v), ['a1', 'b1', 'b2', 'b3']); assert.deepEqual(k.embalo, { t: 'b', n: 3 });
});
test('corrigir, tirar e acertar pontos', () => {
  let j = R.trocarPonto(marcar(R.novoJogo(), 'aab'), 0);
  assert.deepEqual(R.calcular(j, c).pts, { a: 1, b: 2 });
  j = R.tirarPonto(j, 'a'); assert.deepEqual(R.calcular(j, c).pts, { a: 0, b: 2 });
  j = R.acertar(j, 10, 12); assert.deepEqual(R.calcular(j, c).pts, { a: 10, b: 12 });
  j = R.tirarPonto(j, 'a'); assert.equal(R.calcular(j, c).pts.a, 9);
});
test('tempos: limite por set, zera no set seguinte, some quando sai ponto', () => {
  let j = R.novoJogo();
  for (let i = 0; i < 3; i++) j = R.pedirTempo(j, 'a', c, 1000);
  assert.equal(j.tempos.a, 2); assert.equal(j.tempo.ate, 31000);
  j = R.ponto(j, 'a'); assert.equal(j.tempo, null);
  j = set(j, 24, 0); assert.equal(j.tempos.a, 0);
});
test('corrigir parcial pode reabrir ou encerrar o jogo', () => {
  let j = R.novoJogo(); for (let i = 0; i < 3; i++) j = set(j, 25, 3);
  assert.equal(j.fim, true); j = R.editarParcial(j, 2, 23, 25, c);
  assert.equal(j.fim, false); assert.deepEqual(R.calcular(j, c).pts, { a: 0, b: 0 });
});
test('cores próprias deixam o texto sempre legível', () => {
  for (const f of ['#000000', '#ffffff', '#808080', '#d6322b', '#ffd21f', '#1f5fd6', '#4b92db']) for (const d of ['#ffd21f', '#c8102e', '#0c2340']) {
    const p = R.paleta(f, d);
    for (const [x, y] of [['--giz', '--tinta'], ['--giz', '--tinta-2'], ['--cinza', '--tinta-2'], ['--ptsT', '--ptsF'], ['--realce', '--tinta']]) assert.ok(R.contraste(p[x], p[y]) >= 4.2, `${f} ${d} ${x}/${y} ${R.contraste(p[x], p[y])}`);
  }
});
test('corrigir pedido de tempo', () => {
  const j = R.pedirTempo(R.novoJogo(), 'a', c, 1000);
  assert.deepEqual(R.cancelarTempo(j).tempos, { a: 0, b: 0 }); assert.equal(R.cancelarTempo(j).tempo, null);
  const o = R.trocarTempo(j, c); assert.deepEqual(o.tempos, { a: 0, b: 1 }); assert.deepEqual(o.tempo, { t: 'b', ate: 31000 });
  assert.equal(R.reiniciarTempo(j, c, 9000).tempo.ate, 39000);
  assert.deepEqual(R.pararTempo(j).tempos, { a: 1, b: 0 });
  assert.equal(R.trocarTempo({ ...j, tempos: { a: 1, b: 2 } }, c).tempo.t, 'a');
});
test('corrigir depois do fim do jogo', () => {
  const c3 = { ...c, maxSets: 3 };
  let j = R.encerrarSet(marcar(R.novoJogo(), 'a'.repeat(25)), c3); j = R.encerrarSet(marcar(j, 'b'.repeat(21) + 'a'.repeat(25)), c3);
  assert.equal(j.fim, true);
  assert.deepEqual(R.calcular(R.editarParcial(j, 1, 25, 23, c3), c3).pts, { a: 25, b: 23 });
  assert.deepEqual(R.calcular(R.editarParcial(j, 0, 25, 9, c3), c3).pts, { a: 25, b: 21 });
  const r = R.reabrir(j); assert.equal(r.fim, false); assert.equal(r.parciais.length, 1);
  assert.equal(R.calcular(r, c3).setGanho, 'a'); assert.deepEqual(R.encerrarSet(r, c3), j);
  assert.equal(R.editarParcial(j, 1, 20, 25, c3).fim, false);
});
test('somar e tirar sets à mão', () => {
  const c3 = { ...c, maxSets: 3 }, n = j => R.calcular(j, c3).sets;
  let j = R.somarSet(marcar(R.novoJogo(), 'aab'), 'b', c3);
  assert.deepEqual(n(j), { a: 0, b: 1 }); assert.deepEqual(R.calcular(j, c3).pts, { a: 2, b: 1 });
  assert.deepEqual(n(R.tirarSet(j, 'b', c3)), { a: 0, b: 0 }); assert.equal(R.tirarSet(j, 'a', c3), j);
  const f = R.somarSet(j, 'b', c3); assert.equal(f.fim, true); assert.equal(R.somarSet(f, 'a', c3), f); assert.equal(R.calcular(f, c3).alerta, 'Vitória: Time B');
  assert.equal(R.tirarSet(f, 'b', c3).fim, false);
  const g = marcar(R.novoJogo(), 'a'.repeat(25)), h = R.somarSet(g, 'a', c3);
  assert.deepEqual(h.parciais, [{ a: 25, b: 0 }]); assert.deepEqual(R.calcular(h, c3).pts, { a: 0, b: 0 });
  assert.deepEqual(R.editarParcial(j, 0, 20, 25, c3).parciais, [{ a: 20, b: 25 }]);
});

test('configuração antiga vai uma vez para as posições da TV e mantém os times', () => {
  const antiga = { ...R.configPadrao(), formato: 'tv', posicao: 'se', tamanho: 140, tema: 'noite' }; delete antiga.lugar; antiga.times.a.nome = 'Titans';
  const k = R.comoNaTV(antiga); assert.deepEqual([k.formato, k.posicao, k.tamanho, k.ladoSeq, k.tema, k.times.a.nome], ['liga', 'cb', 100, 'esq', 'tv', 'Titans']);
  const escolhida = { ...k, posicao: 'se' }; assert.equal(R.comoNaTV(escolhida), escolhida);
});

test('apresentação usa só quem veio, e a escalação troca posições', () => {
  const j = (id, pos, extra = {}) => ({ id, num: String(id), nome: 'J' + id, funcao: '', pos, ...extra });
  let l = [j(1, 1), j(2, 2), j(3, 0, { funcao: 'Líbero' }), j(12, 0), j(7, 0), j(5, 3, { fora: true })];
  let e = R.escalacao({ jogadores: l });
  assert.deepEqual([e.titulares[1].id, e.titulares[2].id, e.liberos.map(x => x.id), e.reservas.map(x => x.id), e.faltam], [1, 2, [3], [7, 12], [3, 4, 5, 6]]);
  assert.deepEqual(R.escalacao({ jogadores: [j(1, 1, { funcao: 'Ponta' }), j(2, 2)] }).semFuncao.map(x => x.id), [2]);
  l = R.escalar(l, 1, 2); assert.deepEqual([l[0].pos, l[1].pos], [2, 1]);
  l = R.escalar(l, 7, 3); assert.deepEqual([l[4].pos, l[5].pos], [3, 0]);
  assert.deepEqual(R.escalacao({}).reservas, []);
});
test('lista colada vira jogadores', () => {
  assert.deepEqual(R.lerLista('7 Ana Paula, ponta\n\n10 - Bia - líbero\nCarla\nnº 3 Duda'), [{ num: '7', nome: 'Ana Paula', funcao: 'Ponteiro' }, { num: '10', nome: 'Bia', funcao: 'Líbero' }, { num: '', nome: 'Carla', funcao: '' }, { num: '3', nome: 'Duda', funcao: '' }]);
});

test('lista colada aceita função sem vírgula, feminino e técnico', () => {
  assert.deepEqual(R.lerLista('7 Ana ponta\n11 Fabi, levantadora\nTécnico: Marcos Silva\n4 Ponta\n9 João Pedro'), [{ num: '7', nome: 'Ana', funcao: 'Ponteiro' }, { num: '11', nome: 'Fabi', funcao: 'Levantador' }, { tecnico: 'Marcos Silva' }, { num: '4', nome: 'Ponta', funcao: '' }, { num: '9', nome: 'João Pedro', funcao: '' }]);
});

test('o escudo antigo do Titans, guardado de antes, sai; o logo que a pessoa pôs fica', () => {
  const velho = 'data:image/webp;base64,'.padEnd(26839 - 32, 'A') + 'nRPcCG3Z505J0s5q3ZIgAcXisMAAAAAA', c = R.configPadrao();
  c.times.a.logo = velho; c.times.b.logo = 'data:image/webp;base64,AAAA';
  const k = R.comoNaTV(c); assert.deepEqual([k.times.a.logo, k.times.b.logo, k.times.a.nome], ['', 'data:image/webp;base64,AAAA', 'Time A']);
});

test('função salva no feminino ou como Ponta vira uma só, no masculino', () => {
  const c = R.configPadrao(); c.times.a.jogadores = ['Ponta', 'Oposta', 'Levantadora', 'Central', 'Líbero', '', 'ponteira'].map((funcao, id) => ({ id, funcao }));
  assert.deepEqual(R.comoNaTV(c).times.a.jogadores.map(x => x.funcao), ['Ponteiro', 'Oposto', 'Levantador', 'Central', 'Líbero', '', 'Ponteiro']);
  assert.deepEqual(R.FUNCOES, ['Levantador', 'Central', 'Ponteiro', 'Oposto', 'Líbero']);
});

test('a apresentação fecha 6 s depois de completa', () => {
  const time = { jogadores: [1, 2, 3, 4, 5, 6].map(id => ({ id, num: String(id), nome: 'J' + id, funcao: '', pos: id })) };
  assert.deepEqual(R.temposEscalacao(time), { cheia: 17800, fecha: 23800, fim: 25100 });
});
