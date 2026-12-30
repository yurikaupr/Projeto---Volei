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

## Replay

Precisa do painel conectado ao OBS e aberto durante a live.

1. Baixe o vídeo da transição em **Preparar > Montar o replay no OBS**, crie um Stinger com ele no OBS e deixe no ar a cena da câmera.
2. Clique em **Montar o replay**. O painel cria a cena "Vôlei 8: replay" (o jogo por baixo; por cima, escondidos, o vídeo do lance, o selo e a animação), liga o buffer de replay e põe a transição.
3. Feche e abra o OBS uma vez: ele só lê a opção do buffer quando abre. Daí em diante o painel liga o buffer sozinho.

Na aba **Replay**, **Mostrar replay agora** salva os últimos segundos, mostra em câmera lenta e volta para a cena de antes. Clicar na cena "Vôlei 8: replay" no OBS faz o mesmo. **Só guardar o lance**, ou o atalho "Salvar replay" do OBS, guarda para mostrar depois.

- A imagem da aba **Replay** mostra a câmera do OBS, o lance guardado ou o replay no ar, com uma ou duas fotos por segundo. Ela para quando essa parte do painel não está à vista.
- Para uma imagem fluida, escolha uma câmera em **Imagem da câmera neste painel**. O mais seguro é a **Câmera Virtual do OBS** (na engrenagem ao lado de Iniciar câmera virtual, escolha Cena e a cena da câmera); o painel a liga sozinho. Abrir a placa de captura direto só funciona se o Windows deixar dois programas usarem a placa. A câmera só fica aberta com a aba Replay à vista.
- **Zoom, velocidade e segundos** ficam ao lado da imagem e podem ser escolhidos antes do replay. Passe o mouse e clique na imagem para marcar o zoom, de 1x a 2x; ele vale para um replay só. A câmera chega ao OBS em 1080p e o zoom é um recorte: até 1,5x sobra uma imagem 720p; em 2x, 960 × 540. Mudar a velocidade com o replay no ar recomeça o lance.
- O OBS guarda o que foi ao ar, com o placar daquele momento. Com **Esconder o placar no replay** marcado (o padrão), o painel aproxima só o bastante para o placar sair da tela: 1,1x com a faixa da TV e cerca de 1,17x com a coluna dos últimos pontos ou com o resultado dos sets. Outros formatos de placar são mais altos e cortam mais. Este é o caminho normal. Para mostrar **só a câmera**, marque a opção no painel, instale o plugin [Source Record](https://obsproject.com/forum/resources/source-record.1285/), feche e abra o OBS e clique em **Montar o replay** de novo. O painel põe na cena da câmera o filtro "Vôlei: replay só da câmera" e deixa de usar o buffer do OBS. O plugin codifica a câmera à parte, o que pesa mais no PC. Para parar, desmarque a opção no painel e monte de novo. Com ele ligado, o OBS não deixa mudar a resolução nem os quadros por segundo; depois de mudar, feche e abra o OBS.
- O OBS precisa estar em até **60 FPS** (Configurações > Vídeo). Acima disso a placa de vídeo pula quadros e o lance demora ou não é salvo. **Montar o replay** já baixa para 60, se nada estiver transmitindo ou gravando.
- Depois de cada replay o buffer recomeça vazio, para um replay não aparecer dentro do outro.
- A animação do replay toca dentro da própria cena, com o mesmo arquivo do Stinger. Se o arquivo mudar de pasta, clique em **Montar o replay** de novo.
- Ao clicar na cena "Vôlei 8: replay" no OBS (ou usar um atalho para ela), o jogo continua no ar enquanto o lance é salvo; depois passam a animação e o replay, na mesma cena. O painel precisa estar aberto e conectado.
- Se o plugin não conseguir gravar a câmera, o painel tenta religar: primeiro igual, depois com o outro modo da placa Intel e, por último, com o processador e metade dos quadros por segundo.
- O vídeo do lance fica sem som; continua o som ao vivo.
- Os lances ficam gravados na pasta de gravações do OBS.
- Para não codificar o vídeo duas vezes, a gravação do OBS deve usar a mesma qualidade (ou o mesmo codificador) da transmissão.

## Durante o jogo

| Tecla | O que faz |
| --- | --- |
| ← e → | Ponto do time da esquerda ou da direita |
| Z | Desfaz a última ação no jogo |

- As teclas só funcionam com a janela do painel selecionada.
- A sequência se monta sozinha. Se um ponto foi para o time errado, abra **Corrigir placar** e clique nele.
- **Preparar > Visual do placar** troca formato (faixa como na TV, caixa com os sets, caixa, compacto, colunas), cores, posição, tamanho e cantos. Vale na hora no OBS, com os mesmos links.
- O painel tem quatro partes: **Jogo** (pontos e tempo), **Na live** (o que aparece, com prévia), **Replay** (câmera lenta e zoom) e **Preparar** (times, regras, visual, links). Quem abre pelo link de marcar vê só o **Jogo**.
- Há dois jeitos de controlar o que aparece. Com o **link único**, use os botões de **Na live**. Com **um link para cada bloco**, use o olho ao lado de cada fonte no OBS. Não misture os dois na mesma cena.
- `transicao-titans.webm` é a transição com a logo do 2º Torneio Titans (Stinger do OBS, corte em 750 ms). **Preparar > Conectar o painel ao OBS** explica como criá-la e escolhe em quais cenas ela entra. O desenho e o gerador ficam em `transicoes/` (`node transicoes/gerar.js`).
- **Preparar > Jogadores** guarda a lista de cada time. Antes do jogo, desmarque quem não veio e escolha quem começa em cada posição. A função (ponteiro, central...) aparece embaixo do nome. Na apresentação, cada camisa entra grande no meio da quadra e vai para o lugar, uma a cada 2,6 segundos; no fim entram técnico, líbero e reservas. Seis segundos depois de completa, ela se fecha sozinha e o painel volta para a cena só com a câmera; da apresentação se sai sem a transição da logo, e o segundo time também entra sem ela.
- **Preparar > Visual do placar > Logo do torneio** põe a logo num canto da tela durante o jogo. Vem desligada. A imagem é `src/logo-torneio.webp`.
- As posições seguem as transmissões da Superliga: placar embaixo no meio, pedido de tempo em cima dele do lado de quem pediu, sequência em coluna na esquerda e resultado dos sets embaixo na esquerda, sem o placar junto.
- Deixe o contador de tempo sempre ligado: ele só aparece quando um time pede tempo.
- Clicou no tempo errado? Enquanto não sai o próximo ponto, o painel mostra **Reiniciar contagem**, **Foi do outro time**, **Cancelar o pedido** e **Parar contagem**. Depois disso, corrija em **Corrigir placar > Digitar pontos, tempos e sets**.
- Quando os times trocarem de quadra, **Trocar lados** inverte só os botões. O painel pergunta no começo de cada set e no meio do set decisivo. A live não muda.
- Não deixe duas pessoas marcando pontos juntas: um dos pontos pode se perder.

## Mexer no código

Edite em `src/` e rode `node montar.js`. Testes das regras: `node --test testes/*.test.js`.
A fonte é a Sofia Sans Condensed (licença em `src/fonte-LICENCA.txt`).
