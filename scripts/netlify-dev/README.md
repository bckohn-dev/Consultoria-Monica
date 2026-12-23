# Netlify Dev

O perfil padrão desta ferramenta gera uma saída local para o projeto isolado de homologação. Nenhum comando abaixo publica o site. Não usar a saída como diretório de produção.

## Instalação e compilação

Usar Node 24 e npm 11 (validados com 24.20.0 e 11.5.1). A raiz fixa as dependências da aplicação, do Vue e do Vite. O segundo lockfile fixa Sharp, esbuild, Netlify CLI, Blobs e Cache e suas dependências. Os overrides de glob, minimatch e tar ficam restritos a essa pasta. Revalidar compatibilidade, empacotamento e auditoria ao atualizar a CLI.

Na raiz do repositório, instalar sem scripts de terceiros. O preparo Linux usa o mesmo lockfile com a seleção de plataforma do npm para baixar Sharp e libvips glibc nas arquiteturas x64 e arm64. Não depende de pastas externas ou de uma CLI global.

```
npm ci --ignore-scripts
npm --prefix scripts/netlify-dev ci --ignore-scripts
npm --prefix scripts/netlify-dev run prepare:linux
npm --prefix scripts/netlify-dev test
npm --prefix scripts/netlify-dev audit
npm test -- --run
npm run build:fixture
```

Fornecer MCN_WEB no ambiente do processo apenas para a compilação Dev. Usar o JSON público do aplicativo Firebase Dev com projectId, authDomain, apiKey, appId e messagingSenderId. Nunca fornecer uma conta de serviço nessa variável.

```
npm --prefix scripts/netlify-dev run build
```

O gerador informa a pasta temporária na raiz de node_modules. Somente public contém arquivos do navegador. A CLI local fica em scripts/netlify-dev/node_modules/.bin. Para homologar, verificar primeiro conta, plano e destino isolado e executar a CLI nessa pasta temporária com public e functions como diretórios explícitos. Não publicar a pasta inteira ou usar o projeto de produção.

## Integração

O Vite seleciona o modo netlify-dev e a configuração pública Dev. O painel usa o módulo de miniaturas privadas. A função administrativa Dev valida a origem e seleciona coleção, mídia e publicação antes de delegar ao controlador compartilhado. A Vercel mantém a entrada própria. Não há alteração de fontes durante a compilação. O JSON do processador contém apenas bibliotecas empacotadas e é carregado no servidor. Testar o upload real sempre que mudar o pacote nativo ou o runtime.

## Recuperar uma foto

1. Obter o identificador de 64 caracteres da URL registrada na cópia do imóvel. Confirmar o ambiente e a autorização. Preservar o arquivo original em acervo privado separado.
2. Exportar os objetos v1/<id>/thumb.webp, card.webp e full.webp do mesmo diretório. Guardar fora do repositório. As versões WebP não recuperam o original da câmera.
3. Chamar restorePhoto(id, {thumb, card, full}, destino, sharp) com buffers e um armazenamento separado com leitura consistente e gravação condicional. A função verifica limites, SHA-256 concatenado na ordem indicada e decodificação. Relê cada arquivo antes de gravar ready/<id>. Em caso de falha, conferir arquivos parciais e repetir em destino limpo se houver conflito. Nunca substituir arquivos divergentes.
4. Conferir a miniatura com login e a ausência de acesso público. Vincular a URL retornada apenas ao rascunho recuperado. A publicação é uma ação separada. Ao retirar uma imagem, conferir a rota após os 30 segundos de cache.

As três fotos de exemplo medidas localmente consumiram 67.810, 49.242 e 116.974 bytes somando as variantes. O máximo por imagem é 345.000 bytes. Vinte fotos por imóvel podem ocupar 6,9 MB antes de backups e versões antigas. Medir separadamente tráfego, execuções das funções e operações de armazenamento. A amostra não estima uma fatura.

## Fotos e rotas do catálogo Dev

O processador mantém os limites de 15.000, 80.000 e 250.000 bytes para miniatura, cartão e ampliação. Quando as quatro qualidades iniciais falham, apenas a variante afetada tenta 80%, 60% e 40% do lado disponível. Cada tentativa parte do JPEG recebido. Se o limite continuar excedido, o upload falha antes de gravar.

A função pages lê apenas o manifesto publicado no armazenamento de homologação. Detalhes válidos usam a aplicação Dev, itens ausentes recebem 404 e indisponibilidade do manifesto recebe 503. O sitemap de teste usa o domínio Dev e mantém noindex. O cache de respostas públicas segue a etiqueta de publicação e o prazo de 30 segundos. Uma solicitação sem cache de detalhe ou sitemap adiciona uma execução e uma consulta ao armazenamento. Não consulta o Firestore. Não usar este pacote em produção.

Antes de implantar em Dev, gerar o pacote com a configuração pública correta. Nunca publicar a compilação de teste com fixture-only. Conferir catálogo com e sem barra final, entrada e painel, 404, sitemap, galeria, remoção e nova publicação. Se houver regressão, reativar o pacote Dev anterior. O manifesto e os arquivos devem ser recuperados separadamente se tiverem mudado.

O perfil comercial separado e o ensaio offline estão em [COMERCIAL.md](COMERCIAL.md). Nenhuma configuração do Dev deve ser promovida diretamente.
