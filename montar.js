// Junta src/ em dois arquivos prontos para usar: painel.html e placar.html.  Uso: node montar.js
const fs = require('fs'), path = require('path');
const ler = f => fs.readFileSync(path.join(__dirname, 'src', f));
const fonte = `@font-face{font-family:"Placar";src:url(data:font/woff2;base64,${ler('fonte.woff2').toString('base64')}) format("woff2");font-weight:100 1000}`;
const trocas = { '/*FONTE*/': fonte, '/*REGRAS*/': ler('regras.js').toString(), '/*NUVEM*/': ler('nuvem.js').toString(), '/*QR*/': ler('qrcode.js').toString(), '/*OBS*/': ler('obs.js').toString() };
for (const f of ['painel.html', 'placar.html']) {
  let s = ler(f).toString();
  for (const [k, v] of Object.entries(trocas)) s = s.replace(k, () => v);
  fs.writeFileSync(path.join(__dirname, f), s);
}
