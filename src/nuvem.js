/* Liga painéis e telas em aparelhos diferentes pelo Firebase Realtime Database, usando só a API REST.
   O estado tem três partes independentes (jogo, config, tela), cada uma com sua revisão. Assim uma pessoa
   marca pontos no celular enquanto outra mexe no que aparece na live, sem uma apagar a outra. */
const BANCO = 'https://placar-de-volei-4b758-default-rtdb.firebaseio.com';
const PARTES = ['jogo', 'config', 'tela'];

function mesclar(atual, novo) {
  let m = atual;
  for (const k of PARTES) {
    const rev = novo && novo.revs && novo.revs[k] || 0;
    if (novo && novo[k] && rev > (m.revs[k] || 0)) m = { ...m, [k]: novo[k], revs: { ...m.revs, [k]: rev } };
  }
  return m;
}
const lerEndereco = () => Object.fromEntries(new URLSearchParams(location.hash.slice(1)));

class Nuvem {
  /* pegar: devolve o estado local. Sem ele (tela do OBS), a ligação só lê. */
  constructor({ banco = BANCO, sala, aoReceber, aoMudar = () => {}, pegar = null }) {
    this.raiz = `${banco}/salas/${sala}`; this.aoReceber = aoReceber; this.aoMudar = aoMudar; this.pegar = pegar;
    this.enviados = {}; this.desvio = 0; this.situacao = ''; this.pronta = false;
    this.ligar(); this.acertarRelogio();
    setInterval(() => { if (Date.now() - this.sinal > 50000) this.ligar(); }, 5000);
    addEventListener('online', () => this.ligar());
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - this.sinal > 35000) this.ligar(); });
  }
  agora() { return Date.now() + this.desvio; }
  mudar(s) { if (s !== this.situacao) { this.situacao = s; this.aoMudar(s); } }
  url(c) { return `${this.raiz}/${c}.json`; }

  ligar() {
    clearTimeout(this.timer); if (this.es) this.es.close();
    this.sinal = Date.now(); this.pronta = false;
    const es = this.es = new EventSource(this.url('estado'));
    const chegou = ev => {
      this.sinal = Date.now(); const { path, data } = JSON.parse(ev.data);
      const partes = path === '/' ? data || {} : { [path.slice(1)]: data };
      const novo = { revs: {} };
      for (const k of PARTES) if (typeof partes[k] === 'string') { const p = JSON.parse(partes[k]); novo[k] = p.v; novo.revs[k] = p.rev; this.enviados[k] = p.rev; }
      if (path === '/' && ev.type === 'put') for (const k of PARTES) if (!novo[k]) this.enviados[k] = 0;
      this.pronta = true; this.mudar('ligada'); this.aoReceber(novo); this.enviar();
    };
    es.addEventListener('put', chegou); es.addEventListener('patch', chegou);
    es.addEventListener('keep-alive', () => { this.sinal = Date.now(); });
    es.addEventListener('cancel', () => { es.close(); this.mudar('negada'); this.timer = setTimeout(() => this.ligar(), 10000); });
    es.onerror = async () => {
      if (es !== this.es) return;
      es.close(); this.pronta = false;
      const r = await fetch(this.url('estado')).catch(() => null);
      if (es !== this.es) return;
      this.mudar(r && (r.status === 401 || r.status === 403) ? 'negada' : 'caiu');
      this.timer = setTimeout(() => this.ligar(), 3000);
    };
  }
  /* Manda só as partes mais novas que as da nuvem. Se falhar, tenta de novo com o que houver de mais recente. */
  async enviar() {
    if (!this.pegar || !this.pronta || this.enviando) return;
    const e = this.pegar(), corpo = {}, revs = {};
    for (const k of PARTES) if ((e.revs[k] || 0) > (this.enviados[k] || 0)) { corpo[k] = JSON.stringify({ rev: e.revs[k], v: e[k] }); revs[k] = e.revs[k]; }
    if (!Object.keys(corpo).length) return;
    this.enviando = true; let ok = false;
    try { const r = await fetch(this.url('estado'), { method: 'PATCH', body: JSON.stringify(corpo), signal: AbortSignal.timeout(8000) }); ok = r.ok; if (r.status === 401) this.mudar('negada'); } catch {}
    this.enviando = false;
    if (ok) { for (const k in revs) this.enviados[k] = Math.max(this.enviados[k] || 0, revs[k]); this.mudar('ligada'); this.enviar(); }
    else { if (this.situacao !== 'negada') this.mudar('caiu'); setTimeout(() => this.enviar(), 1500); }
  }
  /* Celular e PC podem ter horas diferentes; a contagem do tempo usa a hora do servidor. */
  async acertarRelogio() {
    try {
      const t0 = Date.now(), r = await fetch(this.url('relogio'), { method: 'PUT', body: '{".sv":"timestamp"}' }), v = await r.json();
      if (typeof v === 'number') this.desvio = Math.round(v - (t0 + Date.now()) / 2);
    } catch {}
  }
}
