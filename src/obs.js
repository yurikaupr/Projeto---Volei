/* Conversa com o OBS pelo servidor WebSocket que já vem nele (versão 28 em diante). */
const FILTRO_CAMERA = 'Vôlei: replay só da câmera';
class ConexaoOBS {
  constructor({ aoMudar, aoReceber, aoTrocar, aoChegar, aoAvisar = () => {} }) { this.aoChegar = aoChegar; this.aoAvisar = aoAvisar; this.aoTrocar = aoTrocar; this.aoMudar = aoMudar; this.aoReceber = aoReceber; this.pedidos = new Map(); this.n = 0; this.situacao = 'parado'; }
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
        const id = { rpcVersion: 1, eventSubscriptions: 1 | 16 | 64 | 256 | 512 }; /* avisos gerais, de transição, das saídas (replay), dos vídeos e dos plugins */
        if (d.authentication) id.authentication = await this.assinar(d.authentication);
        if (ws === this.ws) ws.send(JSON.stringify({ op: 1, d: id }));
      } else if (op === 2) this.mudar('conectado');
      else if (op === 5 && d.eventType === 'CustomEvent' && d.eventData && d.eventData.placarVolei) {
        try { this.aoReceber(JSON.parse(d.eventData.placarVolei)); } catch (e) { console.error(e); }
      } else if (op === 5 && d.eventType === 'SceneTransitionStarted') {
        this.cenaAtual().then(nome => this.aoTrocar(nome, d.eventData.transitionName)).catch(e => console.error(e));
      } else if (op === 5) {
        if (d.eventType === 'SceneTransitionEnded') this.cenaAtual().then(nome => this.aoChegar(nome)).catch(e => console.error(e));
        this.aoAvisar(d.eventType, d.eventData || {});
      }
      else if (op === 9) {
        const p = this.pedidos.get(d.requestId); if (p) { this.pedidos.delete(d.requestId); p.ok(d.results.map(r => r.responseData || {})); }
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
  /* Vários pedidos em ordem. Com { requestType: 'Sleep' } no meio, quem conta o tempo é o OBS: o navegador
     atrasa os relógios de uma aba escondida, e o painel costuma ficar atrás da janela do OBS. */
  lote(pedidos, haltOnFailure = false) {
    return new Promise((ok, falhar) => {
      if (this.situacao !== 'conectado') return falhar(new Error('O painel não está conectado ao OBS.'));
      const id = String(++this.n); this.pedidos.set(id, { ok, falhar });
      this.ws.send(JSON.stringify({ op: 8, d: { requestId: id, haltOnFailure, requests: pedidos } }));
    });
  }
  esperar(ms) { return this.lote([{ requestType: 'Sleep', requestData: { sleepMillis: ms } }]); }
  /* O estado vai como texto porque o OBS descarta nulos e listas simples dentro de objetos. */
  paraTela(estado) { return this.evento('placar-volei', { json: JSON.stringify(estado) }); }
  evento(event_name, event_data) { return this.pedir('CallVendorRequest', { vendorName: 'obs-browser', requestType: 'emit_event', requestData: { event_name, event_data } }); }
  paraPaineis(msg) { return this.pedir('BroadcastCustomEvent', { eventData: { placarVolei: JSON.stringify(msg) } }); }

  async irPara(cena) { await this.pedir('SetCurrentProgramScene', { sceneName: cena }); }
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
  async ajustesDe(nome) {
    for (let i = 0; i < 30; i++) {
      const t = await this.pedir('GetCurrentSceneTransition'); if (t.transitionName === nome) return t.transitionSettings;
      await this.esperar(50);
    }
    return null;
  }
  async acharStinger(arquivo, corte) {
    const { transitions, currentSceneTransitionName: antes } = await this.pedir('GetSceneTransitionList'); let achou = null;
    try {
      for (const t of transitions.filter(x => x.transitionKind === 'obs_stinger_transition')) {
        await this.pedir('SetCurrentSceneTransition', { transitionName: t.transitionName });
        /* O OBS responde antes de trocar de fato: sem conferir o nome, viriam os ajustes da transição anterior. */
        const a = await this.ajustesDe(t.transitionName);
        if (!arquivo.test((a && a.path) || '')) continue;
        await this.pedir('SetCurrentSceneTransitionSettings', { transitionSettings: { tp_type: 0, transition_point: corte } });
        this.arquivoStinger = a.path; achou = t.transitionName; break;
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
  /* ---------- replay ---------- */
  /* Liga o buffer de replay nas configurações do OBS. O OBS só lê essa opção quando abre. */
  async configurarBuffer(segundos) {
    const ver = async (parameterCategory, parameterName) => (await this.pedir('GetProfileParameter', { parameterCategory, parameterName })).parameterValue;
    const por = (parameterCategory, parameterName, v) => this.pedir('SetProfileParameter', { parameterCategory, parameterName, parameterValue: String(v) });
    /* O OBS joga fora trechos inteiros, de até uns 4 segundos: a folga garante que o lance pedido esteja sempre lá. */
    const folga = 5;
    const avancado = await ver('Output', 'Mode') === 'Advanced', parte = avancado ? 'AdvOut' : 'SimpleOutput';
    await por(parte, 'RecRB', true); await por(parte, 'RecRBTime', segundos + folga); await por(parte, 'RecRBSize', 256);
    /* Nestes dois modos de gravação o OBS não tem buffer de replay, e reabrir não resolve. */
    if (avancado ? await ver('AdvOut', 'RecType') === 'FFmpeg' : await ver('SimpleOutput', 'RecQuality') === 'Lossless') throw new Error(avancado ? 'No OBS, em Configurações > Saída > Gravação, troque o Tipo para Padrão: do jeito que está, o OBS não faz replay.' : 'No OBS, em Configurações > Saída, troque a Qualidade da gravação para "Igual à transmissão": em Sem perdas, o OBS não faz replay.');
    /* Gravação com qualidade própria obriga o PC a codificar o vídeo duas vezes durante a live. */
    return { pesado: avancado ? await ver('AdvOut', 'RecEncoder') !== 'none' : await ver('SimpleOutput', 'RecQuality') !== 'Stream' };
  }
  async fps() { const v = await this.pedir('GetVideoSettings'); return Math.round(v.fpsNumerator / v.fpsDenominator); }
  /* Acima de 60 quadros por segundo a placa de vídeo de um notebook não acompanha: ela pula quadros e o lance demora ou nem é salvo.
     O OBS só deixa mudar com tudo parado (live, gravação, câmera virtual e buffer). Devolve true se ficou em até 60. */
  async limitarFps() {
    if (await this.fps() <= 60) return true;
    await this.pararBuffer(); for (let i = 0; i < 30 && (await this.pedir('GetOutputList')).outputs.some(x => x.outputActive); i++) await this.esperar(100);
    try { await this.pedir('SetVideoSettings', { fpsNumerator: 60, fpsDenominator: 1 }); } catch (e) { if (e.codigo !== 500) throw e; }
    return await this.fps() <= 60;
  }
  /* 'ligado', 'ligando' (acabou de ligar, ainda sem lance guardado) ou 'falta' (precisa fechar e abrir o OBS). */
  async ligarBuffer() {
    try {
      if ((await this.pedir('GetReplayBufferStatus')).outputActive) return 'ligado';
      await this.pedir('StartReplayBuffer'); return 'ligando';
    } catch (e) { if (e.codigo === 604) return 'falta'; if (e.codigo === 500) return 'ligando'; /* já estava ligando */ throw e; }
  }
  async ultimoLance() { try { return (await this.pedir('GetLastReplayBufferReplay')).savedReplayPath || ''; } catch { return ''; } }
  /* A quantidade de segundos só vale quando o buffer liga de novo. */
  async religarBuffer() {
    /* Com o PC no limite, o buffer pode levar vários segundos para parar. Desistir antes o deixaria desligado até o próximo clique. */
    return this.religando ||= (async () => {
      const antes = await this.ligarBuffer(); if (antes !== 'ligado') return antes;
      await this.pedir('StopReplayBuffer');
      for (let i = 0; i < 300 && (await this.pedir('GetReplayBufferStatus')).outputActive; i++) await this.esperar(100);
      return this.ligarBuffer();
    })().finally(() => { this.religando = null; });
  }
  /* Replay só da câmera: o plugin Source Record guarda os últimos segundos da cena da câmera, sem o que passa por cima dela. */
  async temPlugin() { return (await this.pedir('GetSourceFilterKindList')).sourceFilterKinds.includes('source_record_filter'); }
  async filtroCamera(cena) {
    try { return await this.pedir('GetSourceFilter', { sourceName: cena, filterName: FILTRO_CAMERA }); } catch (e) { if (e.codigo === 600) return null; throw e; }
  }
  async guardarCamera(cena, segundos) {
    const { recordDirectory } = await this.pedir('GetRecordDirectory');
    const filterSettings = { record_mode: 0, stream_mode: 0, replay_buffer: true, replay_duration: segundos + 5, path: recordDirectory, replay_filename_formatting: 'Replay câmera %CCYY-%MM-%DD %hh-%mm-%ss',
      rate_control: 'CBR', bitrate: 10000, keyint_sec: 1 }; /* o padrão do plugin é imagem fraca e um quadro inteiro a cada 8 segundos, o que atrasa o pulo para o lance */
    if (await this.filtroCamera(cena)) await this.pedir('SetSourceFilterSettings', { sourceName: cena, filterName: FILTRO_CAMERA, filterSettings });
    else await this.pedir('CreateSourceFilter', { sourceName: cena, filterName: FILTRO_CAMERA, filterKind: 'source_record_filter', filterSettings });
    await this.pedir('SetSourceFilterEnabled', { sourceName: cena, filterName: FILTRO_CAMERA, filterEnabled: true });
  }
  /* O plugin responde "salvei" mesmo quando a gravação dele nem começou, e não tenta de novo sozinho. Quem conta a verdade é a lista de saídas do OBS. */
  async cameraGravando() { const s = (await this.pedir('GetOutputList')).outputs.find(x => x.outputName.includes(FILTRO_CAMERA)); return s ? s.outputActive : null; }
  async esperarCamera(ativa, ms) { for (let i = 0; i < ms / 250; i++) { if (await this.cameraGravando() === ativa) return true; await this.esperar(250); } return false; }
  async religarCamera(cena, mais = {}) {
    const por = filterSettings => this.pedir('SetSourceFilterSettings', { sourceName: cena, filterName: FILTRO_CAMERA, filterSettings });
    await por({ replay_buffer: false }); await this.esperarCamera(null, 3000); await this.esperar(300); await por({ replay_buffer: true, ...mais });
    return this.esperarCamera(true, 3000);
  }
  /* 'ligado', 'ligando' (estava parada e voltou agora) ou 'parado'. Se o codificador da transmissão não abre uma segunda vez,
     tenta a outra forma de usar a placa Intel e, por último, o processador, com metade dos quadros para pesar menos. */
  async garantirCamera(cena) {
    if (await this.cameraGravando()) return 'ligado';
    if (await this.esperarCamera(true, 3000)) return 'ligando';
    for (const mais of [{}, { encoder: 'obs_qsv11_soft_v2' }, { encoder: 'obs_x264', preset: 'ultrafast', frame_rate_divisor: 2 }]) if (await this.religarCamera(cena, mais)) return 'ligando';
    return 'parado';
  }
  async tirarFiltroCamera(cena) {
    if (!cena || !await this.filtroCamera(cena)) return;
    /* Para a gravação do plugin antes de tirar o filtro. */
    if (await this.cameraGravando() !== null) { await this.pedir('SetSourceFilterSettings', { sourceName: cena, filterName: FILTRO_CAMERA, filterSettings: { replay_buffer: false } }); await this.esperarCamera(null, 3000); }
    await this.pedir('RemoveSourceFilter', { sourceName: cena, filterName: FILTRO_CAMERA });
  }
  async salvarCamera(cena) {
    const { responseData: r } = await this.pedir('CallVendorRequest', { vendorName: 'source-record', requestType: 'replay_buffer_save', requestData: { source: cena, filter: FILTRO_CAMERA } });
    if (!r || !r.success) throw new Error('O plugin ainda não está guardando a câmera. Espere alguns segundos e tente de novo. Se continuar, feche e abra o OBS.');
  }
  /* Os dois ligados ao mesmo tempo só pesariam no PC. */
  async pararBuffer() {
    try { if ((await this.pedir('GetReplayBufferStatus')).outputActive) await this.pedir('StopReplayBuffer'); } catch (e) { if (e.codigo !== 604) throw e; }
  }
  /* A cena do replay: embaixo, a cena que já estava no ar, então ninguém percebe a troca enquanto o lance é salvo. Por cima,
     escondidos, o vídeo do lance, o selo e a animação, na ordem de `camadas`. */
  async criarBotao(nome, base) {
    try { await this.pedir('CreateScene', { sceneName: nome }); } catch (e) { if (e.codigo !== 601) throw e; }
    const { transitions } = await this.pedir('GetSceneTransitionList'), corte = transitions.find(t => t.transitionKind === 'cut_transition');
    if (corte) await this.pedir('SetSceneSceneTransitionOverride', { sceneName: nome, transitionName: corte.transitionName, transitionDuration: 50 });
    await this.espelhar(nome, base);
  }
  async empilhar(cena, camadas) {
    const { sceneItems } = await this.pedir('GetSceneItemList', { sceneName: cena });
    for (const c of camadas) { const i = sceneItems.find(x => x.sourceName === c); if (i) await this.pedir('SetSceneItemIndex', { sceneName: cena, sceneItemId: i.sceneItemId, sceneItemIndex: sceneItems.length - 1 }); }
  }
  /* Deixa à vista só a cena do jogo. Ela aparece antes de as outras camadas sumirem. */
  async espelhar(nome, cena) {
    if (await this.item(nome, cena) === null) {
      const { sceneItemId } = await this.pedir('CreateSceneItem', { sceneName: nome, sourceName: cena, sceneItemEnabled: false });
      await this.encaixar(nome, sceneItemId); await this.pedir('SetSceneItemIndex', { sceneName: nome, sceneItemId, sceneItemIndex: 0 });
    }
    const { sceneItems } = await this.pedir('GetSceneItemList', { sceneName: nome }), i = sceneItems.find(x => x.sourceName === cena);
    if (i.sceneItemTransform.cropRight) await this.recortarEspelho(nome, cena, false);
    await this.lote(sceneItems.sort((a, b) => (b.sourceName === cena) - (a.sourceName === cena)).map(i => ({ requestType: 'SetSceneItemEnabled', requestData: { sceneName: nome, sceneItemId: i.sceneItemId, sceneItemEnabled: i.sourceName === cena } })));
  }
  /* Com o vídeo por cima, ninguém vê o jogo embaixo, mas o OBS desenharia tudo do mesmo jeito. Esconder cortaria o som ao vivo:
     recortado em 2 x 2 pontos, ele segue tocando e quase não custa. */
  async recortarEspelho(nome, cena, sim) {
    const sceneItemId = await this.item(nome, cena); if (sceneItemId === null) return;
    const { baseWidth: W, baseHeight: H } = await this.pedir('GetVideoSettings');
    await this.pedir('SetSceneItemTransform', { sceneName: nome, sceneItemId, sceneItemTransform: { cropLeft: 0, cropTop: 0, cropRight: sim ? W - 2 : 0, cropBottom: sim ? H - 2 : 0, boundsWidth: sim ? 2 : W, boundsHeight: sim ? 2 : H } });
  }
  async espelhada(nome) { const { sceneItems } = await this.pedir('GetSceneItemList', { sceneName: nome }), i = sceneItems.find(x => x.sceneItemEnabled && x.sourceType === 'OBS_SOURCE_TYPE_SCENE'); return i ? i.sourceName : ''; }
  async tirarCena(nome) { const { scenes } = await this.pedir('GetSceneList'); if (scenes.some(s => s.sceneName === nome)) await this.pedir('RemoveScene', { sceneName: nome }); }
  /* As páginas do placar já abertas no OBS só pegam a versão nova assim. */
  async recarregarPaginas() {
    for (const { inputName } of (await this.pedir('GetInputList', { inputKind: 'browser_source' })).inputs) if (inputName.startsWith('Vôlei: ')) await this.pedir('PressInputPropertiesButton', { inputName, propertyName: 'refreshnocache' });
  }
  async criarVideo(cena, nome, mais = {}) {
    const { inputs } = await this.pedir('GetInputList', { inputKind: 'ffmpeg_source' }), ajustes = { is_local_file: true, looping: false, restart_on_activate: false, close_when_inactive: false, clear_on_media_end: false, hw_decode: true, ...mais };
    let id;
    if (inputs.some(i => i.inputName === nome)) {
      await this.pedir('SetInputSettings', { inputName: nome, inputSettings: ajustes });
      id = await this.item(cena, nome) ?? (await this.pedir('CreateSceneItem', { sceneName: cena, sourceName: nome })).sceneItemId;
    } else id = (await this.pedir('CreateInput', { sceneName: cena, inputName: nome, inputKind: 'ffmpeg_source', inputSettings: ajustes })).sceneItemId;
    /* O som em câmera lenta fica estranho: durante o replay continua o som ao vivo. */
    await this.pedir('SetInputMute', { inputName: nome, inputMuted: true });
    await this.encaixar(cena, id); await this.mostrarItem(cena, id, false);
    return id;
  }
  /* Abre o arquivo do lance e espera ficar pronto. Devolve a duração em ms, ou 0 se o OBS não conseguiu ler. */
  /* A cena de rever mostra a cena do replay inteira. Assim, clicar nela no meio de um replay não muda nada na tela. */
  async criarRever(nome, replay) {
    const { scenes } = await this.pedir('GetSceneList'); if (scenes.some(s => s.sceneName === nome)) return;
    await this.pedir('CreateScene', { sceneName: nome });
    const { transitions } = await this.pedir('GetSceneTransitionList'), corte = transitions.find(t => t.transitionKind === 'cut_transition');
    if (corte) await this.pedir('SetSceneSceneTransitionOverride', { sceneName: nome, transitionName: corte.transitionName, transitionDuration: 50 });
    await this.pedir('CreateSceneItem', { sceneName: nome, sourceName: replay });
  }
  async abrirVideo(nome, arquivo, velocidade) {
    await this.pedir('SetInputSettings', { inputName: nome, inputSettings: { local_file: arquivo, speed_percent: velocidade } });
    for (let i = 0; i < 20; i++) {
      const s = await this.pedir('GetMediaInputStatus', { inputName: nome });
      if (s.mediaDuration > 0) return s.mediaDuration;
      await this.esperar(100);
    }
    return 0;
  }

  async soltarLogo(logo) {
    const { transitions, currentSceneTransitionName: atual } = await this.pedir('GetSceneTransitionList'), t = transitions.find(x => x.transitionKind === 'fade_transition');
    if (atual === logo && t) await this.pedir('SetCurrentSceneTransition', { transitionName: t.transitionName });
  }

  /* Versões antigas do painel punham atrás da apresentação uma cena auxiliar, para o fundo desfocado. Põe a câmera no lugar dela e apaga a cena. */
  async tirarFundo(nome) {
    const { scenes } = await this.pedir('GetSceneList'); if (!scenes.some(s => s.sceneName === nome)) return;
    const { sceneItems } = await this.pedir('GetSceneItemList', { sceneName: nome }), base = sceneItems.length && sceneItems[0].sourceName;
    if (base) for (const { sceneName } of scenes) {
      const sceneItemId = sceneName === nome ? null : await this.item(sceneName, nome); if (sceneItemId === null) continue;
      await this.criarCena(sceneName, base); await this.pedir('RemoveSceneItem', { sceneName, sceneItemId }); /* apagar só a cena deixaria o item aqui */
    }
    await this.pedir('RemoveScene', { sceneName: nome });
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
