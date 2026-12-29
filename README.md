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
3. No OBS, clique em **+** nas Fontes, escolha **Navegador**, cole o link único e use 1920 x 1080. Todos os blocos já ficam no lugar.
4. Quem vai marcar os pontos aponta a câmera do celular para o código em **Preparar > Marcar pontos pelo celular**.

## Conectar o painel ao OBS (opcional)

Serve para o painel montar as fontes ou as cenas no OBS e para o placar continuar mudando sem internet.

No PC do OBS, abra **Ferramentas > Configurações do Servidor WebSocket**, marque **Ativar servidor WebSocket** e copie a senha em **Mostrar informações de conexão**. Cole a senha em **Preparar > Conectar o painel ao OBS** e clique em **Conectar**. Assim o painel desse PC continua mudando o placar mesmo sem internet. O celular volta quando a internet voltar.

Depois de conectar, **Uma cena para cada bloco** cria sete cenas (abertura, placar, últimos pontos, resultado dos sets, só a câmera e a apresentação de cada time), com a cena da câmera por baixo. Cada bloco entra e sai animado na troca de cena. Deixe a cena da câmera no ar antes de clicar.

Também dá para baixar os dois arquivos em uma pasta e abrir o painel direto dela, sem internet nenhuma. Nesse modo só funciona no próprio PC do OBS.

## Durante o jogo

| Tecla | O que faz |
| --- | --- |
| ← e → | Ponto do time da esquerda ou da direita |
| Z | Desfaz a última ação no jogo |

- As teclas só funcionam com a janela do painel selecionada.
- A sequência se monta sozinha. Se um ponto foi para o time errado, abra **Corrigir placar** e clique nele.
- **Preparar > Visual do placar** troca formato (faixa como na TV, caixa com os sets, caixa, compacto, colunas), cores, posição, tamanho e cantos. Vale na hora no OBS, com os mesmos links.
- O painel tem três partes: **Jogo** (pontos e tempo), **Na live** (o que aparece, com prévia) e **Preparar** (times, regras, visual, links). Quem abre pelo link de marcar vê só o **Jogo**.
- Há dois jeitos de controlar o que aparece. Com o **link único**, use os botões de **Na live**. Com **um link para cada bloco**, use o olho ao lado de cada fonte no OBS. Não misture os dois na mesma cena.
- `transicao-titans.webm` é a transição com a logo do 2º Torneio Titans (Stinger do OBS, corte em 750 ms). **Preparar > Conectar o painel ao OBS** explica como criá-la e escolhe em quais cenas ela entra. O desenho e o gerador ficam em `transicoes/` (`node transicoes/gerar.js`).
- **Preparar > Jogadores** guarda a lista de cada time. Antes do jogo, desmarque quem não veio e escolha quem começa em cada posição. A função (ponteiro, central...) aparece embaixo do nome. Na apresentação, cada camisa entra grande no meio da quadra e vai para o lugar, uma a cada 2,6 segundos; no fim entram técnico, líbero e reservas. Seis segundos depois de completa, ela se fecha sozinha e o painel volta para a cena só com a câmera; da apresentação se sai sem a transição da logo, e o segundo time também entra sem ela. Nas cenas criadas pelo painel, a câmera aparece atrás pela cena "Vôlei: fundo desfocado"; para embaçar ou escurecer, ponha filtros nessa cena no OBS.
- **Preparar > Visual do placar > Logo do torneio** põe a logo num canto da tela durante o jogo. Vem desligada. A imagem é `src/logo-torneio.webp`.
- As posições seguem as transmissões da Superliga: placar embaixo no meio, pedido de tempo em cima dele do lado de quem pediu, sequência em coluna na esquerda e resultado dos sets embaixo na esquerda, sem o placar junto.
- Deixe o contador de tempo sempre ligado: ele só aparece quando um time pede tempo.
- Clicou no tempo errado? Enquanto não sai o próximo ponto, o painel mostra **Reiniciar contagem**, **Foi do outro time**, **Cancelar o pedido** e **Parar contagem**. Depois disso, corrija em **Corrigir placar > Digitar pontos, tempos e sets**.
- Quando os times trocarem de quadra, **Trocar lados** inverte só os botões. O painel pergunta no começo de cada set e no meio do set decisivo. A live não muda.
- Não deixe duas pessoas marcando pontos juntas: um dos pontos pode se perder.

## Mexer no código

Edite em `src/` e rode `node montar.js`. Testes das regras: `node --test testes/*.test.js`.
A fonte é a Sofia Sans Condensed (licença em `src/fonte-LICENCA.txt`).
