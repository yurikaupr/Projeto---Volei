// Junta src/ em três arquivos prontos para usar: painel.html, placar.html e rever.html.  Uso: node montar.js
const fs = require('fs'), path = require('path');
const ler = f => fs.readFileSync(path.join(__dirname, 'src', f));
const fonte = `@font-face{font-family:"Placar";src:url(data:font/woff2;base64,${ler('fonte.woff2').toString('base64')}) format("woff2");font-weight:100 1000}`;
const b64 = f => ler(f).toString('base64');
const titans = [['700', '100 799'], ['900', '800 1000']].map(([p, faixa]) => `@font-face{font-family:"Titans";src:url(data:font/woff2;base64,${b64(`titans-${p}.woff2`)}) format("woff2");font-weight:${faixa}}`).join('\n');
const trocas = { '/*BOLA*/': ler('bola.svg').toString(), '/*LOGO-TORNEIO*/': `data:image/webp;base64,${b64('logo-torneio.webp')}`, '/*FONTE-TITANS*/': titans, '/*FONTE*/': fonte, '/*REGRAS*/': ler('regras.js').toString(), '/*NUVEM*/': ler('nuvem.js').toString(), '/*QR*/': ler('qrcode.js').toString(), '/*OBS*/': ler('obs.js').toString() };
for (const f of ['painel.html', 'placar.html', 'rever.html']) {
  let s = ler(f).toString();
  for (const [k, v] of Object.entries(trocas)) s = s.replace(k, () => v);
  s = s.replace('/*VERSAO*/', () => require('crypto').createHash('sha1').update(s).digest('hex').slice(0, 8));
  fs.writeFileSync(path.join(__dirname, f), s);
}
