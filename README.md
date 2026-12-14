# Rumo

App web para registrar pedaladas, corridas e caminhadas com o GPS do celular e
gerar imagens para postar: transparências com os números e o desenho do
percurso, ou a sua foto com os dados por cima.

Funciona sem internet depois de aberto pela primeira vez. Os dados ficam só no
celular.

## O que já faz

- Grava distância, tempo de movimentação, tempo total, velocidade atual, média e
  máxima, ritmo (min/km), ganho de elevação e elevação máxima.
- **Pausa automática**: abaixo de ~2,5 km/h por 5 segundos pausa; ao voltar a se
  mover (acima de ~3,5 km/h) continua. Também tem pausa manual.
- **Saiu do app no meio do percurso?** O relógio não para. Ao voltar, o trecho
  sem GPS é estimado em linha reta e o app avisa quanto foi estimado.
- Se o app for fechado durante a gravação, ao abrir de novo a atividade continua.
- Mantém a tela acesa durante a gravação e tem o **modo bolso** (tela preta,
  gasta pouca bateria; toque duas vezes para sair).
- Importa arquivos **GPX** (de outro gravador ou relógio) e exporta GPX.
- Modelos de imagem 1080 × 1920 (Stories): dois transparentes e um com foto.

## Limitação no iPhone

Um app web não recebe GPS com a tela bloqueada ou com outro app aberto. Por isso
a tela fica acesa durante a gravação. Para gravar com a tela bloqueada, use um
gravador de GPS nativo e importe o GPX no Rumo, ou espere a versão nativa.

## Como publicar

É um site estático (HTML, CSS e JavaScript, sem etapa de build). O GPS só
funciona em endereço com **HTTPS**.

- **Netlify**: conecte o repositório, sem comando de build, pasta de publicação
  `/` (raiz).
- **GitHub Pages**: Settings → Pages → Branch `main`, pasta `/ (root)`. No plano
  gratuito o repositório precisa ser público.

Depois abra o endereço no celular e use **Compartilhar → Adicionar à Tela de
Início** (iPhone, no Safari) ou **Instalar app** (Android, no Chrome).

Ao publicar uma versão nova, aumente `VERSION` em `sw.js` para os celulares
baixarem a atualização.

## Testar no computador

```sh
python3 -m http.server 8000
```

e abra `http://localhost:8000`.

## Estrutura

| Arquivo | Função |
|---|---|
| `js/engine.js` | Cálculos: distância, tempos, pausa automática, elevação, trechos sem GPS |
| `js/tracker.js` | GPS ao vivo, tela acesa e salvamento do progresso |
| `js/templates.js` | Modelos de imagem para compartilhar |
| `js/gpx.js` | Importar e exportar GPX |
| `js/store.js` | Banco de dados local (IndexedDB) |
| `js/format.js` | Números, datas e tempos no padrão brasileiro |
| `js/app.js` | Telas e navegação |
| `sw.js` | Guarda o app para uso sem internet |

## Usar a sua arte nos modelos

Em `js/templates.js`, cada modelo é uma lista de camadas. Para usar uma arte
própria, salve o PNG da parte fixa em `templates/` e use uma camada
`{ type: 'image', src: 'templates/arquivo.png' }`, posicionando os números com
camadas `text` (campo `field`) e o percurso com uma camada `route`.

Identidade visual: logomarca em `brand/final/` (versão para fundo claro e versão branca para fundo escuro), verde da marca `#94DD36`.
