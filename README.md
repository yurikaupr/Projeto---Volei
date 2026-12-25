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
2. Em **Preparar > Colocar o placar no OBS** estão os links.
3. No OBS, clique em **+** nas Fontes, escolha **Navegador**, cole um dos links e use 1920 x 1080. Pode ser um link para tudo ou um por elemento.
4. Quem vai marcar os pontos aponta a câmera do celular para o código em **Preparar > Marcar pontos pelo celular**.

## Reserva para queda de internet

No PC do OBS, abra **Ferramentas > Configurações do Servidor WebSocket**, marque **Ativar servidor WebSocket** e copie a senha em **Mostrar informações de conexão**. Cole a senha em **Preparar > Funcionar sem internet** e clique em **Conectar**. Assim o painel desse PC continua mudando o placar mesmo sem internet. O celular volta quando a internet voltar.

Também dá para baixar os dois arquivos em uma pasta e abrir o painel direto dela, sem internet nenhuma. Nesse modo só funciona no próprio PC do OBS.

## Durante o jogo

| Tecla | O que faz |
| --- | --- |
| ← e → | Ponto do time da esquerda ou da direita |
| Z | Desfaz a última ação no jogo |
| S | Mostra ou tira os últimos pontos |
| P | Mostra ou tira o resultado dos sets |

- As teclas só funcionam com a janela do painel selecionada.
- A sequência se monta sozinha. Se um ponto foi para o time errado, abra **Corrigir placar** e clique nele.
- **Preparar > Visual do placar** troca formato (TV, caixa, barra, compacto, colunas), cores, posição, tamanho e cantos. Vale na hora no OBS, com os mesmos links.
- O painel tem três partes: **Jogo** (pontos, tempo e saque), **Na live** (o que aparece) e **Preparar** (times, regras, visual, links). Quem abre pelo link de marcar vê só o **Jogo**.
- O contador de tempo é separado do placar: tem link e botão próprios, e entra sozinho quando um time pede tempo.
- Clicou no tempo errado? Enquanto não sai o próximo ponto, o painel mostra **Reiniciar contagem**, **Foi do outro time**, **Cancelar o pedido** e **Parar contagem**. Depois disso, corrija em **Corrigir placar > Digitar pontos, tempos e sets**.
- Quando os times trocarem de quadra, **Trocar lados** inverte só os botões. O painel pergunta no começo de cada set e no meio do set decisivo. A live não muda.
- Uma pessoa marca no celular enquanto outra escolhe o que aparece no PC, ao mesmo tempo. Só não deixe duas pessoas marcando pontos juntas: um dos pontos pode se perder.

## Mexer no código

Edite em `src/` e rode `node montar.js`. Testes das regras: `node --test testes/*.test.js`.
A fonte é a Sofia Sans Condensed (licença em `src/fonte-LICENCA.txt`).
