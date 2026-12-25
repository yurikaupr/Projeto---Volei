/* Conversa com o OBS pelo servidor WebSocket que já vem nele (versão 28 em diante). */
class ConexaoOBS {
  constructor({ aoMudar, aoReceber }) { this.aoMudar = aoMudar; this.aoReceber = aoReceber; this.pedidos = new Map(); this.n = 0; this.situacao = 'parado'; }
  mudar(s) { this.situacao = s; this.aoMudar(s); }
  conectar(endereco, senha) {
    this.desconectar(); this.endereco = endereco; this.senha = senha; this.abrir();
  }
  desconectar() {
    clearTimeout(this.timer); const w = this.ws; this.ws = null; if (w) w.close(); this.limpar(); this.mudar('parado');
  }
  limpar() { for (const p of this.pedidos.values()) p.falhar(new Error('A conexão com o OBS caiu.')); this.pedidos.clear(); }
  abrir() {
    let ws; this.mudar('conectando');
    try { ws = new WebSocket(this.endereco); } catch { this.mudar('endereco'); return; }
    this.ws = ws;
    ws.onmessage = async ev => {
      const { op, d } = JSON.parse(ev.data);
      if (op === 0) {
        const id = { rpcVersion: 1, eventSubscriptions: 1 };
        if (d.authentication) id.authentication = await this.assinar(d.authentication);
        if (ws === this.ws) ws.send(JSON.stringify({ op: 1, d: id }));
      } else if (op === 2) this.mudar('conectado');
      else if (op === 5 && d.eventType === 'CustomEvent' && d.eventData && d.eventData.placarVolei) {
        try { this.aoReceber(JSON.parse(d.eventData.placarVolei)); } catch (e) { console.error(e); }
      } else if (op === 7) {
        const p = this.pedidos.get(d.requestId); if (!p) return; this.pedidos.delete(d.requestId);
        if (d.requestStatus.result) p.ok(d.responseData || {});
        else p.falhar(Object.assign(new Error(d.requestStatus.comment || 'O OBS recusou o pedido.'), { codigo: d.requestStatus.code }));
      }
    };
    ws.onclose = ev => {
      if (ws !== this.ws) return;
      this.ws = null; this.limpar();
      if (ev.code === 4009) return this.mudar('senha');
      this.mudar('fechado'); this.timer = setTimeout(() => this.abrir(), 3000);
    };
  }
  async assinar({ challenge, salt }) {
    const h = async s => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))));
    return h(await h(this.senha + salt) + challenge);
  }
  pedir(tipo, dados = {}) {
    return new Promise((ok, falhar) => {
      if (this.situacao !== 'conectado') return falhar(new Error('O painel não está conectado ao OBS.'));
      const id = String(++this.n); this.pedidos.set(id, { ok, falhar });
      this.ws.send(JSON.stringify({ op: 6, d: { requestType: tipo, requestId: id, requestData: dados } }));
    });
  }
  /* O estado vai como texto porque o OBS descarta nulos e listas simples dentro de objetos. */
  paraTela(estado) {
    return this.pedir('CallVendorRequest', { vendorName: 'obs-browser', requestType: 'emit_event', requestData: { event_name: 'placar-volei', event_data: { json: JSON.stringify(estado) } } });
  }
  paraPaineis(msg) { return this.pedir('BroadcastCustomEvent', { eventData: { placarVolei: JSON.stringify(msg) } }); }

  /* Cria (ou conserta) uma fonte de navegador na cena atual, ocupando a tela toda. */
  async criarFonte(nome, ajustes, visivel = true) {
    const { sceneName: cena } = await this.pedir('GetCurrentProgramScene');
    const { inputs } = await this.pedir('GetInputList', { inputKind: 'browser_source' });
    let item;
    if (inputs.some(i => i.inputName === nome)) {
      await this.pedir('SetInputSettings', { inputName: nome, inputSettings: ajustes });
      try { item = (await this.pedir('GetSceneItemId', { sceneName: cena, sourceName: nome })).sceneItemId; }
      catch { item = (await this.pedir('CreateSceneItem', { sceneName: cena, sourceName: nome })).sceneItemId; }
    } else item = (await this.pedir('CreateInput', { sceneName: cena, inputName: nome, inputKind: 'browser_source', inputSettings: ajustes, sceneItemEnabled: visivel })).sceneItemId;
    const { baseWidth, baseHeight } = await this.pedir('GetVideoSettings');
    await this.pedir('SetSceneItemTransform', { sceneName: cena, sceneItemId: item, sceneItemTransform: {
      positionX: 0, positionY: 0, rotation: 0, alignment: 5, boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsAlignment: 0, boundsWidth: baseWidth, boundsHeight: baseHeight } });
    return cena;
  }
}
