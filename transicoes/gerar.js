// Gera transicao-*.webm a partir de vinheta.html.  Uso: node gerar.js [geral|replay]   Precisa de playwright e ffmpeg.
const { chromium } = require('playwright'), { spawn } = require('child_process'), { once } = require('events'), path = require('path');
(async () => {
  const nav = await chromium.launch(), pag = await nav.newPage();
  pag.on('pageerror', e => { throw e; });
  // Aberta como arquivo, a página não deixa ler o canvas depois de desenhar a logo.
  await pag.route('http://vinheta.local/**', r => r.fulfill({ path: path.join(__dirname, path.basename(new URL(r.request().url()).pathname)) }));
  await pag.goto('http://vinheta.local/vinheta.html');
  await pag.evaluate(() => pronto.then(() => 0));
  const nomes = process.argv[2] ? [process.argv[2]] : await pag.evaluate(() => Object.keys(VINHETAS));
  for (const nome of nomes) {
    const n = await pag.evaluate(x => total(x), nome), corte = await pag.evaluate(x => VINHETAS[x].corte, nome);
    // Metade da medida da tela: o OBS amplia, e em 1080p a leitura do vídeo fazia o notebook da live perder uns 25 quadros por replay.
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1920x1080', '-r', '60', '-i', '-',
      '-vf', 'scale=960:540:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuva420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-c:v', 'libvpx-vp9', '-crf', '18', '-b:v', '0', '-auto-alt-ref', '0', '-row-mt', '1', '-g', '30', path.join(__dirname, `transicao-${nome}.webm`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    const fim = once(ff, 'close');
    for (let i = 0; i < n; i++) {
      const b = Buffer.from(await pag.evaluate(([x, k]) => exportar(x, k), [nome, i]), 'base64');
      if (!ff.stdin.write(b)) await once(ff.stdin, 'drain');
    }
    ff.stdin.end();
    if ((await fim)[0]) throw new Error('ffmpeg falhou');
    console.log(`transicao-${nome}.webm: ${n} quadros, ponto de transição ${Math.round(corte * 1000)} ms`);
  }
  await nav.close();
})();
