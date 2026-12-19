# Netlify Dev

Esta ferramenta gera uma saída local para o projeto isolado de homologação. Nenhum comando abaixo publica o site. Não usar a saída como diretório de produção.

## Pré-requisitos

Na raiz, usar a instalação do lockfile com npm ci --ignore-scripts. O laboratório foi conferido com Node 24, Netlify CLI 27.31.0, @netlify/blobs 11.1.14, @netlify/cache 4.2.4 e sharp 0.35.6. Essas ferramentas ficam fora das dependências do site. As versões abaixo devem ser preparadas em diretórios confiáveis, sem arquivos pessoais.

- MCN_CLI_MODULES aponta para o node_modules das ferramentas com Sharp nativo e os pacotes Netlify.
- MCN_SHARP_X64 e MCN_SHARP_ARM64 apontam para as raízes que contêm node_modules com Sharp e libvips para Linux glibc de cada arquitetura.
- MCN_WEB contém JSON público do aplicativo Firebase Dev com projectId, authDomain, apiKey, appId e messagingSenderId. Nunca usar uma chave de serviço nessa variável.

Rodar na raiz com Node 24.

```
node --test scripts/netlify-dev/*.check.mjs
node scripts/netlify-dev/auto-build.mjs
npm test -- --run
npm run build:fixture
```

O gerador informa a pasta temporária dentro de node_modules. Somente public contém arquivos para o navegador. functions, processor e os módulos do servidor ficam fora da árvore pública. O empacotador prepara o processador no primeiro uso. Revalidar cada transformação do Vue e da API se o código-base mudar. Os testes de Node são separados dos testes Vitest.

## Recuperar uma foto

1. Obter o identificador de 64 caracteres da URL registrada na cópia do imóvel. Confirmar o ambiente e a autorização. Preservar o arquivo original em acervo privado separado.
2. Exportar os objetos v1/<id>/thumb.webp, card.webp e full.webp do mesmo diretório. Guardar fora do repositório. As versões WebP não recuperam o original da câmera.
3. Chamar restorePhoto(id, {thumb, card, full}, destino, sharp) com buffers e um armazenamento separado com leitura consistente e gravação condicional. A função verifica limites, SHA-256 concatenado na ordem indicada e decodificação. Relê cada arquivo antes de gravar ready/<id>. Em caso de falha, conferir arquivos parciais e repetir em destino limpo se houver conflito. Nunca substituir arquivos divergentes.
4. Conferir a miniatura com login e a ausência de acesso público. Vincular a URL retornada apenas ao rascunho recuperado. A publicação é uma ação separada. Ao retirar uma imagem, conferir a rota após os 30 segundos de cache.

As três fotos de exemplo medidas localmente consumiram 67.810, 49.242 e 116.974 bytes somando as variantes. O máximo por imagem é 345.000 bytes. Vinte fotos por imóvel podem ocupar 6,9 MB antes de backups e versões antigas. Medir separadamente tráfego, execuções das funções e operações de armazenamento. A amostra não estima uma fatura.
