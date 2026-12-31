/* Regras do vôlei. Funções puras: recebem um jogo e devolvem outro, sem alterar o original. */
const Regras = (() => {
  /* O escudo antigo do Titans vinha pronto no painel. Quem ainda o tem guardado fica sem logo. */
  const escudoAntigo = l => !!l && l.length === 26839 && l.endsWith('nRPcCG3Z505J0s5q3ZIgAcXisMAAAAAA');
  const semEscudo = c => (c && c.times && ['a', 'b'].some(t => escudoAntigo(c.times[t].logo)) ? { ...c, times: Object.fromEntries(Object.entries(c.times).map(([t, x]) => [t, escudoAntigo(x.logo) ? { ...x, logo: '' } : x])) } : c);
  /* Função é uma só para todos, no masculino. Listas antigas ou coladas podem trazer "Ponta", "Levantadora"... */
  const FUNCOES = ['Levantador', 'Central', 'Ponteiro', 'Oposto', 'Líbero'];
  const TIPOS = [/^levantador[ae]?$/, /^central$/, /^pont(a|eir[oae])$/, /^opost[oae]$/, /^liber[oae]$/];
  const limpo = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const umaFuncao = s => FUNCOES[TIPOS.findIndex(t => t.test(limpo(s).split(/\s+/)[0]))] || '';
  const funcoesIguais = c => {
    if (!c || !c.times || !Object.values(c.times).some(t => (t.jogadores || []).some(x => x.funcao && !FUNCOES.includes(x.funcao)))) return c;
    return { ...c, times: Object.fromEntries(Object.entries(c.times).map(([k, t]) => [k, t.jogadores ? { ...t, jogadores: t.jogadores.map(x => (x.funcao ? { ...x, funcao: umaFuncao(x.funcao) || x.funcao } : x)) } : t])) };
  };
  /* As posições e as cores passaram a ser as da TV. Uma configuração salva antes disso é trazida para elas uma vez. */
  const comoNaTV = c => lugarNaTV(funcoesIguais(semEscudo(c)));
  const lugarNaTV = c => (!c || c.lugar === 2 ? c : c.lugar ? { ...c, tema: 'tv', lugar: 2 } : { ...c, tema: 'tv', formato: 'liga', posicao: 'cb', tamanho: 100, ladoSeq: 'esq', qtdSeq: Math.min(c.qtdSeq || 10, 10), lugar: 2 });
  const outro = t => (t === 'a' ? 'b' : 'a');
  const setVazio = () => ({ seq: [], base: { a: 0, b: 0 }, tempos: { a: 0, b: 0 }, tempo: null });
  const novoJogo = () => ({ parciais: [], fim: false, ...setVazio() });
  const configPadrao = () => ({
    times: {
      a: { nome: 'Time A', curto: '', cor: '#1f5fd6', txt: '#ffffff', logo: '' },
      b: { nome: 'Time B', curto: '', cor: '#d6322b', txt: '#ffffff', logo: '' },
    },
    evento: '', local: '', posicao: 'cb', formato: 'liga', tema: 'tv', cantos: 'retos', destaque: '#ffd21f', fundo: '#0c1424', tamanho: 100, ladoSeq: 'esq', qtdSeq: 10, lugar: 2, segSeq: 12, marca: 'nao', tamMarca: 180, ladoReplay: 'sd',
    maxSets: 5, pontosSet: 25, pontosTie: 15, temposPorSet: 2, segTempo: 30,
  });

  const precisa = c => Math.ceil(c.maxSets / 2);
  const alvo = (j, c) => (c.maxSets > 1 && j.parciais.length - (j.fim ? 1 : 0) === c.maxSets - 1 ? c.pontosTie : c.pontosSet);
  /* Set somado à mão não tem pontos conhecidos: guarda só quem venceu, em `v`. */
  const dono = s => s.v || (s.a > s.b ? 'a' : 'b');
  const sets = j => ({ a: j.parciais.filter(s => dono(s) === 'a').length, b: j.parciais.filter(s => dono(s) === 'b').length });
  const pontos = j => ({ a: j.base.a + j.seq.filter(t => t === 'a').length, b: j.base.b + j.seq.filter(t => t === 'b').length });
  const venceu = (p, t, max) => p[t] >= max && p[t] - p[outro(t)] >= 2;
  const nome = (c, t) => c.times[t].curto || c.times[t].nome;

  function calcular(j, c) {
    const pts = pontos(j), s = sets(j), max = alvo(j, c), n = { ...j.base };
    const linha = j.seq.map(t => ({ t, v: ++n[t] }));
    let embalo = null;
    if (j.seq.length) {
      const t = j.seq[j.seq.length - 1]; let k = 0;
      while (k < j.seq.length && j.seq[j.seq.length - 1 - k] === t) k++;
      if (k >= 3) embalo = { t, n: k };
    }
    const vencedor = ['a', 'b'].find(t => venceu(pts, t, max)) || null;
    /* aviso: o mesmo que o alerta, curto e com o lado, para a faixa em cima do placar */
    let alerta = '', aviso = null;
    if (j.fim) { const t = s.a > s.b ? 'a' : 'b'; alerta = `Vitória: ${nome(c, t)}`; aviso = { t, texto: 'Vitória' }; }
    else if (vencedor) { alerta = `Set: ${nome(c, vencedor)}`; aviso = { t: vencedor, texto: 'Fechou o set' }; }
    else for (const t of ['a', 'b']) {
      if (venceu({ ...pts, [t]: pts[t] + 1 }, t, max)) { const jogo = s[t] === precisa(c) - 1; alerta = `${jogo ? 'Match point' : 'Set point'}: ${nome(c, t)}`; aviso = { t, texto: jogo ? 'Ponto do jogo' : 'Ponto do set' }; }
    }
    return { pts, sets: s, linha, embalo, alerta, aviso, setGanho: j.fim ? null : vencedor, alvo: max };
  }

  const ponto = (j, t) => ({ ...j, seq: [...j.seq, t], tempo: null });
  function tirarPonto(j, t) {
    const i = j.seq.lastIndexOf(t);
    if (i >= 0) return { ...j, seq: j.seq.filter((_, k) => k !== i) };
    return j.base[t] > 0 ? { ...j, base: { ...j.base, [t]: j.base[t] - 1 } } : j;
  }
  const trocarPonto = (j, i) => ({ ...j, seq: j.seq.map((t, k) => (k === i ? outro(t) : t)) });
  const apagarPonto = (j, i) => ({ ...j, seq: j.seq.filter((_, k) => k !== i) });
  const acertar = (j, a, b) => ({ ...j, seq: [], base: { a, b } });
  function pedirTempo(j, t, c, agora) {
    if (j.tempos[t] >= c.temposPorSet) return j;
    return { ...j, tempos: { ...j.tempos, [t]: j.tempos[t] + 1 }, tempo: { t, ate: agora + c.segTempo * 1000 } };
  }
  /* Correções do pedido de tempo em andamento. */
  const reiniciarTempo = (j, c, agora) => (j.tempo ? { ...j, tempo: { ...j.tempo, ate: agora + c.segTempo * 1000 } } : j);
  const pararTempo = j => (j.tempo ? { ...j, tempo: null } : j);
  const cancelarTempo = j => (j.tempo ? { ...j, tempo: null, tempos: { ...j.tempos, [j.tempo.t]: Math.max(0, j.tempos[j.tempo.t] - 1) } } : j);
  function trocarTempo(j, c) {
    if (!j.tempo || j.tempos[outro(j.tempo.t)] >= c.temposPorSet) return j;
    const t = j.tempo.t, o = outro(t);
    return { ...j, tempo: { ...j.tempo, t: o }, tempos: { [t]: Math.max(0, j.tempos[t] - 1), [o]: j.tempos[o] + 1 } };
  }
  function encerrarSet(j, c) {
    const p = pontos(j);
    if (j.fim || p.a === p.b) return j;
    const n = { ...j, parciais: [...j.parciais, p], tempo: null }, s = sets(n);
    if (Math.max(s.a, s.b) >= precisa(c)) return { ...n, fim: true };
    return { ...n, ...setVazio() };
  }
  /* Ajuste manual dos sets. Os pontos do set atual não mudam, a não ser que o time já tenha fechado o set. */
  function somarSet(j, t, c) {
    const s = sets(j), p = pontos(j);
    if (j.fim || s[t] >= precisa(c)) return j;
    if (venceu(p, t, alvo(j, c))) return encerrarSet(j, c);
    if (s[t] + 1 < precisa(c)) return { ...j, parciais: [...j.parciais, { a: 0, b: 0, v: t }] };
    return p[t] > p[outro(t)] ? encerrarSet(j, c) : { ...j, ...setVazio(), parciais: [...j.parciais, { a: 0, b: 0, v: t }], fim: true };
  }
  function tirarSet(j, t, c) {
    const i = j.parciais.map(dono).lastIndexOf(t);
    if (i < 0) return j;
    const n = { ...j, parciais: j.parciais.filter((_, k) => k !== i) }, s = sets(n), fim = j.fim && Math.max(s.a, s.b) >= precisa(c);
    return { ...n, ...(j.fim && !fim && i < j.parciais.length - 1 ? setVazio() : {}), fim };
  }
  /* Volta para o último set, com os pontos que ele tinha, para corrigir depois do fim do jogo. */
  const reabrir = j => (j.fim ? { ...j, fim: false, parciais: j.parciais.slice(0, -1) } : j);
  function editarParcial(j, i, a, b, c) {
    const n = { ...j, parciais: j.parciais.map((s, k) => (k === i ? { a, b } : s)) }, s = sets(n);
    const fim = Math.max(s.a, s.b) >= precisa(c);
    const r = { ...n, ...(fim !== j.fim ? setVazio() : {}), fim };
    /* No fim do jogo, o placar grande repete o último set: os dois precisam continuar iguais. */
    if (fim && (!j.fim || i === n.parciais.length - 1)) return { ...r, seq: [], base: { ...n.parciais[n.parciais.length - 1] } };
    return r;
  }
  const mistura = (x, y, q) => '#' + [1, 3, 5].map(i => Math.round(parseInt(x.slice(i, i + 2), 16) * (1 - q) + parseInt(y.slice(i, i + 2), 16) * q).toString(16).padStart(2, '0')).join('');
  const luz = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
  const contraste = (x, y) => { const [m, n] = [luz(x), luz(y)].sort((p, q) => q - p); return (m + .05) / (n + .05); };
  /* Monta todas as cores do placar a partir de duas: fundo e destaque. O texto fica sempre legível. */
  function paleta(fundo, destaque) {
    const texto = corDoTexto(fundo), claro = mistura(fundo, texto, .12);
    return { '--tinta': fundo, '--tinta-2': contraste(claro, texto) >= 4.5 ? claro : fundo, '--linha': mistura(fundo, texto, .3), '--giz': texto, '--cinza': contraste(mistura(texto, fundo, .2), claro) >= 4.5 ? mistura(texto, fundo, .2) : texto,
      '--ptsF': texto, '--ptsT': contraste(fundo, texto) >= 4.5 ? fundo : corDoTexto(texto), '--realce': contraste(destaque, fundo) >= 4.5 ? destaque : texto };
  }
  /* Quem entra na apresentação: só quem veio. pos vai de 1 a 6; líbero é quem tem essa função. */
  function escalacao(time) {
    const veio = (time.jogadores || []).filter(x => !x.fora && (x.nome || x.num)), titulares = {};
    const liberos = veio.filter(x => x.funcao === 'Líbero').slice(0, 2);
    for (const x of veio) if (x.pos && !liberos.includes(x)) titulares[x.pos] = x;
    const reservas = veio.filter(x => !liberos.includes(x) && titulares[x.pos] !== x).sort((x, y) => (+x.num || 999) - (+y.num || 999));
    return { titulares, liberos, reservas, faltam: [1, 2, 3, 4, 5, 6].filter(p => !titulares[p]), semFuncao: Object.values(titulares).filter(x => !x.funcao) };
  }
  /* Tempos da apresentação, em ms: `cheia` é quando ela fica completa, `fecha` é quando começa a se fechar e `fim` é quando sumiu.
     Os números são os das animações .esc em placar.html. */
  function temposEscalacao(time) { const cheia = 2200 + 2600 * Object.keys(escalacao(time).titulares).length; return { cheia, fecha: cheia + 6000, fim: cheia + 7300 }; }
  /* Põe alguém numa posição. Se já havia outra pessoa ali, as duas trocam de lugar. */
  function escalar(jogadores, id, pos) {
    const antes = jogadores.find(x => x.id === id).pos || 0;
    return jogadores.map(x => (x.id === id ? { ...x, pos } : pos && x.pos === pos ? { ...x, pos: x.fora ? 0 : antes } : x));
  }
  /* Lista colada: uma pessoa por linha, como "7 Ana, ponta". Número e função podem faltar. */
  function lerLista(texto) {
    return texto.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const m = l.match(/^(?:n[ºo°.]*\s*)?(\d{1,2})?[\s.\-–:)]*(.*)$/i); let partes = m[2].split(/[,;\t]|\s[-–]\s/).map(s => s.trim()).filter(Boolean);
      const tec = m[2].match(/^t[ée]cnic[oa]\b[\s:,.\-–]*(.+)$/i); if (tec && !m[1]) return { tecnico: tec[1].trim().slice(0, 24) };
      /* Sem vírgula, a função é a última palavra: "7 Ana ponta". */
      if (partes.length === 1) { const p = partes[0].split(/\s+/); if (p.length > 1 && umaFuncao(p[p.length - 1])) partes = [p.slice(0, -1).join(' '), p[p.length - 1]]; }
      const f = partes.length > 1 && umaFuncao(partes[partes.length - 1]); if (f) partes.pop();
      return { num: m[1] || '', nome: partes.join(' ').slice(0, 24), funcao: f || '' };
    }).filter(x => x.nome || x.num || x.tecnico);
  }
  /* Preto ou branco por cima da cor do time, o que tiver mais contraste. */
  function corDoTexto(hex) {
    const l = luz(hex);
    return 1.05 / (l + .05) >= (l + .05) / .056 ? '#ffffff' : '#0c1424';
  }
  /* O formato colunas é alto demais para dividir a lateral com a sequência: ela vai para o outro lado. */
  const ladoDaSeq = c => { const p = c.posicao || 'cb'; return c.formato === 'colunas' && p[1] !== 'b' && p !== 'ce' ? (p[1] === 'd' ? 'esq' : 'dir') : c.ladoSeq === 'dir' ? 'dir' : 'esq'; };
  /* A parte da tela de 1920 x 1080 que cada bloco usa. O OBS soma cada página inteira à imagem 60 vezes por segundo, mesmo transparente:
     uma faixa do tamanho certo pesa bem menos. As folgas cobrem o aviso de set point, o pedido de tempo e as sombras. */
  const ALTURAS = { liga: 54, tv: 124, compacto: 100, colunas: 220 };
  const areaDoBloco = (so, c) => {
    const f = c.formato || 'liga', k = (c.tamanho || 100) / 100 * (f === 'liga' ? 1 : 1.2), cheia = { x: 0, y: 0, w: 1920, h: 1080 };
    const faixa = (h, emBaixo) => { h = Math.min(1080, Math.ceil(h / 2) * 2); return { x: 0, y: emBaixo ? 1080 - h : 0, w: 1920, h }; }, emBaixo = ['ie', 'id', 'cb'].includes(c.posicao || 'cb'), caixa = 48 + (ALTURAS[f] + 44) * k;
    if (so === 'placar') return faixa(caixa + 40, emBaixo);
    if (so === 'tempo') return faixa(caixa + 110, emBaixo);
    if (so === 'seq') return { ...cheia, x: ladoDaSeq(c) === 'dir' ? 1620 : 0, w: 300 };
    if (so === 'parciais') return faixa(200, true);
    if (so === 'marca') return (c.marca || 'nao') === 'nao' ? faixa(2, true) : faixa(48 + (c.tamMarca || 180) + 40, c.marca[0] === 'i');
    return cheia;
  };
  return { ladoDaSeq, areaDoBloco, FUNCOES, escalacao, temposEscalacao, escalar, lerLista, outro, novoJogo, configPadrao, comoNaTV, calcular, ponto, tirarPonto, trocarPonto, apagarPonto, acertar, pedirTempo, reiniciarTempo, pararTempo, cancelarTempo, trocarTempo, encerrarSet, dono, somarSet, tirarSet, reabrir, editarParcial, corDoTexto, contraste, paleta };
})();
if (typeof module !== 'undefined') module.exports = Regras;

/* As cenas que o painel cria no OBS e os blocos de cada uma. A tela usa a lista para saber quando sair. */
const CENAS_OBS = [
  ['Vôlei 1: abertura', ['abertura']],
  ['Vôlei 2: placar', ['placar', 'tempo', 'marca']],
  ['Vôlei 3: últimos pontos', ['placar', 'tempo', 'seq', 'marca']],
  ['Vôlei 4: resultado dos sets', ['parciais', 'marca']],
  ['Vôlei 5: só a câmera', ['marca']],
  ['Vôlei 6: apresentação do primeiro time', ['escA']],
  ['Vôlei 7: apresentação do segundo time', ['escB']],
];
/* A cena do replay fica fora da lista: ela tem o vídeo do lance, a transição própria e volta sozinha para o jogo. */
/* A primeira é a que a pessoa clica: mostra o jogo até o lance ficar pronto. A segunda é a do replay no ar, e quem a abre é o painel. */
const BOTAO_REPLAY = 'Vôlei 8: replay', CENA_REVER = 'Vôlei 9: rever o lance', REPLAY_ANTIGO = 'Vôlei: replay no ar (não clicar)';
