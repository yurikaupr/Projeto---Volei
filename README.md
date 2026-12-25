# Placar de vôlei para OBS

- `painel.html`: onde se marcam os pontos e se escolhe o que aparece. Funciona no PC e no celular.
- `placar.html`: o que aparece na live. Entra no OBS como fonte Navegador.

## Preparar o Firebase (uma vez só)

O celular, o PC e o OBS conversam pelo Realtime Database do projeto `placar-de-volei-4b758`.

1. Abra <https://console.firebase.google.com/project/placar-de-volei-4b758/database/placar-de-volei-4b758-default-rtdb/rules>.
2. Troque o texto pelo conteúdo de `regras-firebase.json` e clique em **Publicar**.

A regra só libera quem tem o código do link.

## Primeira vez

1. Abra o `painel.html` publicado e salve nos favoritos: o endereço guarda o código da sua sala.
2. Clique em **OBS desligado** para ver os links.
3. No OBS, clique em **+** nas Fontes, escolha **Navegador**, cole um dos links e use 1920 x 1080. Pode ser um link para tudo ou um por elemento.
4. Quem vai marcar os pontos aponta a câmera do celular para o código que aparece na mesma janela.

## Reserva para queda de internet

No PC do OBS, abra **Ferramentas > Configurações do Servidor WebSocket**, marque **Ativar servidor WebSocket** e copie a senha em **Mostrar informações de conexão**. Cole a senha no painel e clique em **Conectar**. Assim o painel desse PC continua mudando o placar mesmo sem internet. O celular volta quando a internet voltar.

Também dá para baixar os dois arquivos em uma pasta e abrir o painel direto dela, sem internet nenhuma. Nesse modo só funciona no próprio PC do OBS.

## Durante o jogo

| Tecla | O que faz |
| --- | --- |
| ← e → | Ponto do time da esquerda ou da direita |
| Z | Desfaz a última ação no jogo |
| S | Mostra ou tira a sequência de pontos |
| P | Mostra ou tira as parciais |

- As teclas só funcionam com a janela do painel selecionada.
- A sequência se monta sozinha. Se um ponto foi para o time errado, clique nele em **Pontos deste set**.
- Quando os times trocarem de quadra, **Trocar lados no painel** inverte só os botões. A live não muda.
- Uma pessoa marca no celular enquanto outra escolhe o que aparece no PC, ao mesmo tempo. Só não deixe duas pessoas marcando pontos juntas: um dos pontos pode se perder.

## Mexer no código

Edite em `src/` e rode `node montar.js`. Testes das regras: `node --test testes/*.test.js`.
A fonte é a Sofia Sans Condensed (licença em `src/fonte-LICENCA.txt`).

## Transições de cena

Em `transicoes/` estão os vídeos para o OBS, com fundo transparente. No OBS, use uma transição do tipo **Stinger** com o ponto de transição em milissegundos:

| Arquivo | Ponto de transição |
| --- | --- |
| `transicao-geral.webm` | 750 ms |
| `transicao-replay.webm` | 850 ms |

Cores, texto e tempos ficam no começo do script de `transicoes/vinheta.html`. Para gerar os vídeos de novo: `node transicoes/gerar.js` (precisa de Playwright e ffmpeg). A fonte é a Barlow Condensed (licença em `transicoes/fonte-LICENCA.txt`).
