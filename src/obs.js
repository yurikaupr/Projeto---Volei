/* Conversa com o OBS pelo servidor WebSocket que já vem nele (versão 28 em diante). */
class ConexaoOBS {
  constructor({ aoMudar, aoReceber, aoTrocar }) { this.aoTrocar = aoTrocar; this.aoMudar = aoMudar; this.aoReceber = aoReceber; this.pedidos = new Map(); this.n = 0; this.situacao = 'parado'; }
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
        const id = { rpcVersion: 1, eventSubscriptions: 1 | 16 }; /* avisos gerais e de transição */
        if (d.authentication) id.authentication = await this.assinar(d.authentication);
        if (ws === this.ws) ws.send(JSON.stringify({ op: 1, d: id }));
      } else if (op === 2) this.mudar('conectado');
      else if (op === 5 && d.eventType === 'CustomEvent' && d.eventData && d.eventData.placarVolei) {
        try { this.aoReceber(JSON.parse(d.eventData.placarVolei)); } catch (e) { console.error(e); }
      } else if (op === 5 && d.eventType === 'SceneTransitionStarted') {
        this.cenaAtual().then(nome => this.aoTrocar(nome, d.eventData.transitionName)).catch(e => console.error(e));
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
  paraTela(estado) { return this.evento('placar-volei', { json: JSON.stringify(estado) }); }
  evento(event_name, event_data) { return this.pedir('CallVendorRequest', { vendorName: 'obs-browser', requestType: 'emit_event', requestData: { event_name, event_data } }); }
  paraPaineis(msg) { return this.pedir('BroadcastCustomEvent', { eventData: { placarVolei: JSON.stringify(msg) } }); }

  async cenaAtual() { return (await this.pedir('GetCurrentProgramScene')).sceneName; }
  async item(cena, fonte) {
    try { return (await this.pedir('GetSceneItemId', { sceneName: cena, sourceName: fonte })).sceneItemId; }
    catch (e) { if (e.codigo === 600) return null; throw e; }
  }
  async mostrarItem(cena, id, sim) { await this.pedir('SetSceneItemEnabled', { sceneName: cena, sceneItemId: id, sceneItemEnabled: sim }); }
  async esconderFonte(cena, nome) { const id = await this.item(cena, nome); if (id !== null) await this.mostrarItem(cena, id, false); }

  /* Ocupa a tela toda. Refeito a cada montagem: se a resolução do OBS mudar, os itens antigos ficam deslocados. */
  async encaixar(cena, id) {
    const { baseWidth, baseHeight } = await this.pedir('GetVideoSettings');
    await this.pedir('SetSceneItemTransform', { sceneName: cena, sceneItemId: id, sceneItemTransform: {
      positionX: 0, positionY: 0, rotation: 0, alignment: 5, boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsAlignment: 0, boundsWidth: baseWidth, boundsHeight: baseHeight } });
  }

  /* Põe (ou conserta) uma fonte de navegador na cena, visível e ocupando a tela toda. */
  async criarFonte(cena, nome, ajustes) {
    const { inputs } = await this.pedir('GetInputList', { inputKind: 'browser_source' });
    let id;
    if (inputs.some(i => i.inputName === nome)) {
      await this.pedir('SetInputSettings', { inputName: nome, inputSettings: ajustes });
      /* Sem isto a fonte continuaria com a versão antiga da página. */
      await this.pedir('PressInputPropertiesButton', { inputName: nome, propertyName: 'refreshnocache' });
      id = await this.item(cena, nome) ?? (await this.pedir('CreateSceneItem', { sceneName: cena, sourceName: nome })).sceneItemId;
    } else id = (await this.pedir('CreateInput', { sceneName: cena, inputName: nome, inputKind: 'browser_source', inputSettings: ajustes })).sceneItemId;
    await this.encaixar(cena, id);
    await this.mostrarItem(cena, id, true);
  }

  /* O WebSocket não cria transições: a pessoa cria um Stinger com o nosso vídeo, e aqui o painel o acha pelo
     nome do arquivo e acerta o ponto de corte. Os ajustes só podem ser lidos e gravados na transição atual. */
  async acharLogo() {
    const { transitions, currentSceneTransitionName: antes } = await this.pedir('GetSceneTransitionList'); let achou = null;
    try {
      for (const t of transitions.filter(x => x.transitionKind === 'obs_stinger_transition')) {
        await this.pedir('SetCurrentSceneTransition', { transitionName: t.transitionName });
        const { transitionSettings: a } = await this.pedir('GetCurrentSceneTransition');
        if (!/transicao-(titans|geral)[^\\/]*\.webm$/i.test((a && a.path) || '')) continue;
        await this.pedir('SetCurrentSceneTransitionSettings', { transitionSettings: { tp_type: 0, transition_point: 750 } });
        achou = t.transitionName; break;
      }
    } finally { if (antes) await this.pedir('SetCurrentSceneTransition', { transitionName: antes }); }
    return achou;
  }
  /* Diz a cada cena do placar com que transição ela entra: a do logo ou o esmaecer. */
  async transicaoDasCenas(logo, comLogo, sempre) {
    const [{ scenes }, { transitions }] = await Promise.all([this.pedir('GetSceneList'), this.pedir('GetSceneTransitionList')]);
    if (logo && !transitions.some(t => t.transitionName === logo)) logo = null;
    const esmaecer = transitions.find(t => t.transitionKind === 'fade_transition'), nossas = scenes.filter(s => CENAS_OBS.some(([n]) => n === s.sceneName));
    for (const { sceneName } of nossas) {
      const t = logo && comLogo(sceneName) ? logo : esmaecer && esmaecer.transitionName;
      if (t) await this.pedir('SetSceneSceneTransitionOverride', { sceneName, transitionName: t, transitionDuration: 800 });
    }
    /* A transição atual do OBS vale para as outras cenas, como a da câmera e a do replay. */
    if (logo && sempre) await this.pedir('SetCurrentSceneTransition', { transitionName: logo });
    return nossas.length;
  }
  async soltarLogo(logo) {
    const { transitions, currentSceneTransitionName: atual } = await this.pedir('GetSceneTransitionList'), t = transitions.find(x => x.transitionKind === 'fade_transition');
    if (atual === logo && t) await this.pedir('SetCurrentSceneTransition', { transitionName: t.transitionName });
  }

  async tirarItem(cena, fonte) { const sceneItemId = await this.item(cena, fonte); if (sceneItemId !== null) await this.pedir('RemoveSceneItem', { sceneName: cena, sceneItemId }); }
  /* Cena auxiliar com a câmera desfocada, para ficar atrás da apresentação. O OBS não tem filtro de desfoque:
     encolher bastante a imagem e aumentar de novo, com o filtro de escala que já vem nele, dá o mesmo efeito. */
  async criarFundo(nome, base) {
    try { await this.pedir('CreateScene', { sceneName: nome }); } catch (e) { if (e.codigo !== 601) throw e; }
    const { sceneItems } = await this.pedir('GetSceneItemList', { sceneName: nome });
    for (const i of sceneItems) if (i.sourceName !== base) await this.pedir('RemoveSceneItem', { sceneName: nome, sceneItemId: i.sceneItemId });
    if (!sceneItems.some(i => i.sourceName === base)) await this.pedir('CreateSceneItem', { sceneName: nome, sourceName: base });
    await this.encaixar(nome, await this.item(nome, base));
  }
  /* Encolhe a imagem pela metade várias vezes e aumenta do mesmo jeito: cada passo a mais dobra o embaçado. Nível 0 tira tudo. */
  async desfocar(nome, nivel) {
    const { baseWidth: l, baseHeight: a } = await this.pedir('GetVideoSettings'), { filters } = await this.pedir('GetSourceFilterList', { sourceName: nome });
    const fundo = nivel ? nivel + 2 : 0, passos = [];
    for (let i = 1; i <= fundo; i++) passos.push(2 ** i);
    for (let i = fundo - 1; i >= 0; i--) passos.push(2 ** i);
    for (const [i, d] of passos.entries()) {
      const filterName = 'Desfoque ' + (i + 1), filterSettings = { resolution: `${Math.max(2, Math.round(l / d))}x${Math.max(2, Math.round(a / d))}`, sampling: 'bilinear' };
      if (filters.some(f => f.filterName === filterName)) await this.pedir('SetSourceFilterSettings', { sourceName: nome, filterName, filterSettings });
      else await this.pedir('CreateSourceFilter', { sourceName: nome, filterName, filterKind: 'scale_filter', filterSettings });
    }
    for (const { filterName } of filters) if (/^Desfoque \d+$/.test(filterName) && +filterName.slice(9) > passos.length) await this.pedir('RemoveSourceFilter', { sourceName: nome, filterName });
  }

  /* Cria uma cena com outra cena (a da câmera) por baixo. Se já existe, aproveita e não mexe na transição dela.
     O esmaecer de 0,8 s dá tempo de o bloco sair animado, mesmo que a transição do OBS seja um corte seco. */
  async criarCena(nome, base) {
    try {
      await this.pedir('CreateScene', { sceneName: nome });
      const { transitions } = await this.pedir('GetSceneTransitionList'), t = transitions.find(x => x.transitionKind === 'fade_transition');
      if (t) await this.pedir('SetSceneSceneTransitionOverride', { sceneName: nome, transitionName: t.transitionName, transitionDuration: 800 });
    } catch (e) { if (e.codigo !== 601) throw e; }
    const ja = await this.item(nome, base); if (ja !== null) return this.encaixar(nome, ja);
    const { sceneItemId } = await this.pedir('CreateSceneItem', { sceneName: nome, sourceName: base });
    await this.pedir('SetSceneItemIndex', { sceneName: nome, sceneItemId, sceneItemIndex: 0 });
    await this.encaixar(nome, sceneItemId);
  }
}
