/* Regras do vôlei. Funções puras: recebem um jogo e devolvem outro, sem alterar o original. */
const Regras = (() => {
  const outro = t => (t === 'a' ? 'b' : 'a');
  const setVazio = () => ({ seq: [], base: { a: 0, b: 0 }, primeiro: null, saqueManual: null, tempos: { a: 0, b: 0 }, tempo: null });
  const novoJogo = () => ({ parciais: [], fim: false, ...setVazio() });
  const configPadrao = () => ({
    times: {
      a: { nome: 'Time A', curto: '', cor: '#1f5fd6', txt: '#ffffff', logo: '' },
      b: { nome: 'Time B', curto: '', cor: '#d6322b', txt: '#ffffff', logo: '' },
    },
    evento: '', local: '', posicao: 'se', formato: 'tv', tema: 'titans', cantos: 'retos', destaque: '#ffd21f', fundo: '#0c1424', tamanho: 100, ladoSeq: 'dir', qtdSeq: 10, segSeq: 12,
    maxSets: 5, pontosSet: 25, pontosTie: 15, temposPorSet: 2, segTempo: 30,
  });

  const precisa = c => Math.ceil(c.maxSets / 2);
  const alvo = (j, c) => (c.maxSets > 1 && j.parciais.length - (j.fim ? 1 : 0) === c.maxSets - 1 ? c.pontosTie : c.pontosSet);
  const sets = j => ({ a: j.parciais.filter(s => s.a > s.b).length, b: j.parciais.filter(s => s.b > s.a).length });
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
    let alerta = '';
    if (j.fim) alerta = `Vitória: ${nome(c, s.a > s.b ? 'a' : 'b')}`;
    else if (vencedor) alerta = `Set: ${nome(c, vencedor)}`;
    else for (const t of ['a', 'b']) {
      if (venceu({ ...pts, [t]: pts[t] + 1 }, t, max)) alerta = `${s[t] === precisa(c) - 1 ? 'Match point' : 'Set point'}: ${nome(c, t)}`;
    }
    const saque = j.fim ? null : j.saqueManual || j.seq[j.seq.length - 1] || j.primeiro;
    return { pts, sets: s, linha, embalo, alerta, saque, setGanho: j.fim ? null : vencedor, alvo: max };
  }

  const ponto = (j, t) => ({ ...j, seq: [...j.seq, t], saqueManual: null, tempo: null });
  function tirarPonto(j, t) {
    const i = j.seq.lastIndexOf(t);
    if (i >= 0) return { ...j, seq: j.seq.filter((_, k) => k !== i), saqueManual: null };
    return j.base[t] > 0 ? { ...j, base: { ...j.base, [t]: j.base[t] - 1 } } : j;
  }
  const trocarPonto = (j, i) => ({ ...j, seq: j.seq.map((t, k) => (k === i ? outro(t) : t)), saqueManual: null });
  const apagarPonto = (j, i) => ({ ...j, seq: j.seq.filter((_, k) => k !== i), saqueManual: null });
  const acertar = (j, a, b) => ({ ...j, seq: [], base: { a, b }, saqueManual: calcSaque(j) });
  const calcSaque = j => j.saqueManual || j.seq[j.seq.length - 1] || j.primeiro;
  const sacar = (j, t) => (j.seq.length || j.base.a || j.base.b ? { ...j, saqueManual: t } : { ...j, primeiro: t, saqueManual: null });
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
    const decisivo = n.parciais.length === c.maxSets - 1;
    return { ...n, ...setVazio(), primeiro: j.primeiro && !decisivo ? outro(j.primeiro) : null };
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
  /* Preto ou branco por cima da cor do time, o que tiver mais contraste. */
  function corDoTexto(hex) {
    const l = luz(hex);
    return 1.05 / (l + .05) >= (l + .05) / .056 ? '#ffffff' : '#0c1424';
  }
  return { outro, novoJogo, configPadrao, calcular, ponto, tirarPonto, trocarPonto, apagarPonto, acertar, sacar, pedirTempo, reiniciarTempo, pararTempo, cancelarTempo, trocarTempo, encerrarSet, reabrir, editarParcial, corDoTexto, contraste, paleta };
})();
if (typeof module !== 'undefined') module.exports = Regras;
