# MCN · Homologação do catálogo

## Entrega local sobre development d9c2f81

- [x] Adaptador isolado em scripts/netlify-dev, sem alterar o build padrão, o painel Vercel ou o lockfile.
- [x] Testar no Dev a consulta de usuários e leitura, criação, edição e arquivamento de um rascunho após a revisão de papéis. O rascunho ficou fora do catálogo publicado.
- [x] Extrair do armazenamento Dev uma imagem sintética arquivada e restaurar as três versões em destino local separado. Confirmar a integridade dos 15.806 bytes.
- [x] Validar o build de homologação com dados fictícios, testes do adaptador e do site.
- [ ] Revisar a proposta em PR próprio para development. Revalidar a versão integrada no Netlify Dev com sessão real. Substituir transformações textuais por interfaces explícitas antes de usar em produção.
- [x] Restaurar em armazenamento separado do Netlify Dev e comparar SHA-256 após releitura das três imagens e do marcador. A foto continuou indisponível ao público.
- [ ] Simular a recuperação conjunta do registro e da versão publicada. Definir retenção, limites por usuário e conferir consumo com fotos imobiliárias autorizadas.
- [ ] Revisar licenças dos binários redistribuídos, dependências externas à aplicação, franquias, credenciais e retorno à versão anterior antes de qualquer decisão de publicação.

O PR #24 continua independente deste lote. Reverter o commit do adaptador remove apenas as ferramentas locais. Para recuperar um catálogo, restaurar separadamente os arquivos, as referências e o manifesto da versão aprovada. Não publicar como efeito da recuperação.

## Revisão do PR de homologação

- A faixa de fotos usa mini.webp (até 160 px) apenas para endereços locais de mídia. A leitura exige presença na versão publicada. A rota administrativa thumb.webp continua indisponível ao público. As demais URLs mantêm o comportamento anterior.
- A prévia visual da Vercel é exclusiva de feature/netlify-dev-photos no ambiente preview. Usa três imóveis fictícios, desabilita login e painel e rejeita credenciais administrativas. O teste autenticado permanece no Netlify Dev. Remover a exceção de branch após concluir a avaliação do adaptador.
- Conferidos 302 testes do site e 18 do adaptador, build local e simulação da prévia. Antes de liberar, revisar os resultados remotos, o consumo de funções e a origem dos binários. O adaptador ainda altera código no build e depende dos contratos do painel.
- Reverter o commit desta revisão restaura as imagens completas na faixa e o requisito de credenciais na Vercel. A reversão do Netlify Dev requer restaurar o deploy anterior. Não há migração de dados.

## Integração explícita e instalação do adaptador

- [x] Separar serviços de publicação e mídia dos controles comuns de autorização, validação, limite e gravação. Compilar módulos estáticos sem editar fontes.
- [x] Fixar versões das ferramentas em scripts/netlify-dev e preparar as duas arquiteturas Linux com o mesmo lockfile. Seguir o README dessa pasta.
- [x] Validar 304 testes do site, 20 do adaptador, build padrão com dados locais, auditoria do adaptador e comparação de 32 saídas de duas compilações no mesmo ambiente.
- [ ] Antes de migrar a produção, rever licenças, retenção, permissões, custos e restauração completa. O teste de homologação não autoriza a migração.

Em caso de regressão, restaurar o último deploy válido do Dev e reverter o commit de integração via PR. Os objetos de mídia, os registros e a versão publicada têm recuperação independente.

## Homologação local sobre 41387e2

- [x] Ajuste automático de dimensões. No ensaio JPEG de qualidade 88, 26 fotos aceitas, 25 com hashes anteriores e uma recuperada em 1440 px. Nenhum original substituído.
- [x] Rotas locais da função Dev com nove detalhes, sitemap de 13 URLs e 404. Bloqueio de indexação preservado.
- [x] npm test -- --run com 304 testes, npm --prefix scripts/netlify-dev test com 25 testes, npm run build:fixture e npm --prefix scripts/netlify-dev run build com parâmetros fictícios.
- [ ] Revalidar pacote em Netlify Dev e medir funções após ativar o roteamento. Na versão remota anterior, nove capas somaram 566.180 bytes. Consulta sequencial ao JSON em 1083 ms sem cache e 11 a 12 ms com cache. Não são métricas de renderização.
- [ ] Separar configuração comercial, manter restrição de origem nas APIs, revisar permissões e custos. Validar metadados de compartilhamento por imóvel, canonical e indexação antes da troca. Preservar a Vercel e o manifesto aprovado para reversão.

## Homologação de compartilhamento e SEO no Netlify Dev

- [x] A foto detalhada da Estação Giovanni foi aceita sem redução manual no formulário de teste. A miniatura carregou com 160 px. Anexo retirado sem salvar imóvel ou republicar o catálogo. O envio pode deixar variantes privadas sem vínculo.
- [x] O XML retornou 13 endereços com títulos distintos, canonical e dados Open Graph e Twitter no HTML inicial. As nove imagens dos imóveis corresponderam ao manifesto e responderam a HEAD e GET em WebP. As demais páginas públicas usam a imagem padrão. Rota inexistente e imóvel ausente retornaram 404. Gestão e erros sem canonical ou imagem social. Noindex preservado.
- [x] Conferência no navegador da navegação do catálogo para Bios Santo Amaro e do painel autenticado com nove imóveis. A revisão do catálogo permaneceu 1797666152966. Nenhum link enviado a mensageiros ou buscadores.
- [x] npm test -- --run com 304 testes, npm --prefix scripts/netlify-dev test com 26 testes, npm run build:fixture e empacotamento Dev concluídos.
- [ ] Antes de migrar, validar compartilhamento no aplicativo de destino, domínio, indexação comercial, limites de consumo, permissões e reversão. A configuração de homologação permanece exclusiva do Dev.

## Preparação comercial offline sobre d15608f

- [x] Perfil de compilação comercial separado e inativo por padrão. Bloqueios de domínio, projeto, contexto e identidade. Coleções, armazenamento, cache e validação de mídia independentes.
- [x] 304 testes de aplicação e 30 do adaptador. Build de fixture e pacotes Dev e comercial com parâmetros fictícios. Conferência das quatro funções em Preview simulado e dos nove imóveis com 13 URLs.
- [x] Auditorias npm do projeto e do adaptador sem alertas conhecidos na consulta. Evidências de custos e permissões mantidas fora do repositório.
- [ ] Revisar o diff e homologar novamente o perfil Dev após a separação. Antes da ativação comercial, seguir scripts/netlify-dev/COMERCIAL.md. Não há autorização de publicação, criação de identidade ou troca de domínio nesta preparação.

## Revisão para development

- [x] Separação dos pacotes Dev e comercial e teste da recusa do site de homologação pelo perfil comercial. A compilação recusa opções desconhecidas e a prévia visual desta branch não recebe credenciais.
- [x] 305 testes da aplicação, 30 do adaptador, builds de fixture e Preview visual e ensaio comercial offline.
- [x] Novo deploy exclusivo do Netlify Dev. Login existente, nove miniaturas no painel, envio da imagem detalhada sem salvar, nove capas, galeria por teclado, 13 URLs com metadados e sitemap, sessão anônima 401, erros 404 e noindex. Nenhuma republicação de imóveis.
- [ ] Manter a ativação comercial em decisão separada, com identidade dedicada, revisão de cobrança, transferência validada de fotos, manifesto e reversão.

## Homologação comercial isolada no Spark

- [x] Separar identidade do Firebase comercial da Vercel e do Dev.
- [x] Conferir cópia pública de 9 imóveis e 26 fotos em três tamanhos no novo Netlify.
- [x] Substituir chave e validar localmente o acesso dedicado ao Spark.
- [x] Publicar verificação de sessão sem chave privada no servidor. Login validado no ensaio autenticado abaixo.
- [x] Registrar app Web e cadastrar domínio isolado no Authentication.
- [x] Homologar login por link de e-mail. Login Google segue desativado.
- [x] Importar os nove imóveis e conferir o resultado pelo serializador público.
- [x] Comparar catálogo após publicação manual autenticada.
- [x] Homologar o domínio temporário, revisar limites e ensaiar a reversão entre versões do site isolado. A troca de domínio segue pendente.

### Evidências da homologação sem chave

305 testes do site e 35 do adaptador passaram, com build de fixture e pacote comercial candidato. O painel respondeu 401 sem sessão e o Firestore negou leitura anônima das duas coleções com 403. O catálogo manteve 9 registros, 13 páginas verificadas e duas rotas 404. Esta primeira etapa não incluiu sessão real.

O modelo scripts/netlify-dev/spark.rules.example usa endereços fictícios. Os dois administradores verificados podem editar diretamente os rascunhos e excluir fora do fluxo de arquivamento do painel. O cache e a versão pública continuam separados. Para reverter, restaurar no Spark a regra anterior de negação total e no site isolado o deploy anterior à autenticação. Preservar dados e versões publicadas. A chave local da migração permanece independente da função e deve ser revisada para revogação.

### Ensaio integrado do painel Spark

O teste spark-flow.check.mjs compila a entrada do painel com Firebase e Netlify simulados em memória. Verifica a recusa de uma conta desativada, processamento real de JPEG sintético, miniatura, cadastro, edição, publicação, limite de frequência, arquivamento e preservação da versão publicada. Passaram 305 testes do site, 36 do adaptador e o build de fixture. Este ensaio não valida provedores, regras remotas nem sessões reais. A reversão consiste em retirar o teste e esta anotação, sem impacto nos dados.

### Acesso por link no candidato Spark

Apenas o pacote comercial usa o fluxo de link por e-mail. O painel pede o endereço novamente e retira os parâmetros de autenticação do histórico. O provedor de e-mail e senha também é habilitado pelo Firebase. O controle administrativo continua exigindo endereço verificado na lista autorizada. O limite gratuito é de cinco e-mails de login por dia. Passaram 305 testes do site, 36 do adaptador e o build candidato. Login real confirmado na etapa seguinte. Para reverter, restaurar o deploy anterior no site isolado e desativar o provedor somente no Spark novo.

### Homologação autenticada do painel Spark em 21/12/2026

O painel carregou os nove imóveis com a sessão por e-mail. Novo imóvel focou o campo de nome. O cadastro com JPEG sintético e a edição do nome e preço mantiveram a revisão pública 1797764373610. A publicação manual 1797849716515 expôs o registro temporário com seus dados editados e três variantes WebP. Os nove registros existentes permaneceram iguais.

A exclusão salvou o rascunho e preservou a versão pública até a segunda publicação. A revisão 1797849837842 restaurou os nove registros originais em igualdade profunda, incluindo a ordem. Sitemap com 13 páginas. Página de teste e três imagens retornaram 404. Sessão anônima retornou 401. A exclusão preserva material privado de recuperação. Não foi exercitada a restauração pela lixeira. A reversão deste registro documental não muda dados. O domínio comercial e a produção não fizeram parte do ensaio.

### Lixeira, consumo e reversão em homologação · 21/12/2026

A recuperação do cadastro fictício foi verificada com sessão real. Após recarregar, o painel manteve nome, preço, áreas e miniatura WebP. O controle de duplicação ficou desabilitado para o registro ativo. O teste voltou à lixeira sem publicação. Revisão 1797849837842 preservada, nove imóveis iguais ao backup, 13 páginas no sitemap e 404 para a rota e as três variantes temporárias. O teste anterior que não cobriu restauração foi complementado por este ensaio.

As auditorias npm da raiz e do adaptador não apontaram vulnerabilidades conhecidas. Passaram 305 testes do site e 36 do adaptador, incluindo restauração, conflito e preservação do manifesto. Build de fixture e pacote comercial candidato concluídos. Equipe Free com um proprietário e sem cota excedida. Cinco variáveis no contexto principal do site isolado, sem chave administrativa. Sem Git conectado, domínio personalizado ou aliases.

O relatório mensal detalhado da equipe mostrou 58,5 MB de transferência, aproximadamente 1,1 mil chamadas de funções e zero minutos de build. O resumo indicou 0 KB, portanto usar o relatório detalhado para acompanhar o consumo. Nas últimas 24 horas o Firestore Spark exibiu 28 leituras, 9 gravações e nenhuma medição de exclusões. Os gráficos podem atrasar. Não estimar o mês de produção por essa amostra.

A versão com lixeira foi revertida para a versão de login e reativada no site isolado. O arquivo JS mudou e retornou ao original. A API administrativa retornou 401 sem sessão nos três estados. DNS e produção não foram alterados. Antes de uma mudança comercial, revisar a revogação da identidade de migração e os acessos diretos ao banco, a cota de links por e-mail e o plano de contingência da Vercel.

O PR de integração Spark usa a prévia visual da Vercel somente em feature/netlify-spark. Essa prévia usa dados fictícios e bloqueia credenciais administrativas. A development mantém a configuração Dev. Reverter a inclusão da branch desativa a prévia visual específica.

## Retorno ao catálogo · base 9e33bc1

- [x] Restaurar filtros, ordenação e espaço dos cartões ao voltar pelo navegador ou pelo link dos detalhes. Usar rolagem instantânea na restauração.
- [x] Validar 309 testes da aplicação, 36 do adaptador Netlify e build:fixture.
- [x] Vercel · Ignored Build Step salvo como Only build pre-production. Previews mantidos. Para reverter com autorização, restaurar Automatic em Build and Deployment e salvar. Preservar DNS e implantação anterior.
- [ ] Antes da publicação, validar cliques rápidos em navegador com fotos reais e regenerar os pacotes comercial e de contingência após integrar a correção.
- [x] Carrossel B com setas de 20 px em controles marfim de 44 px. Suítes repetidas com a nova apresentação.

## Homologação dinâmica do painel Dev

- [x] Cadastro, edição, persistência, cancelamento, exclusão de teste e isolamento do catálogo em 1410172. Nove imóveis ativos ao final. Lixeira visual exclusiva do perfil comercial.
- [x] Incluir /catalogo/ no retorno dos detalhes pelo link do painel e no teste de regressão. Repetir npm test -- --run, testes de scripts/netlify-dev, build:fixture e homologação antes de integrar. Retorno Dev disponível em 6b277cc514dda2acbb54ccdc. Não promover o pacote anterior.
- [x] 310 testes da aplicação, 36 do adaptador e build:fixture aprovados após o ajuste.

## PR #28 · Prévia visual Vercel

- A primeira compilação recusou a ausência de credenciais Dev. Usar a prévia fictícia sem painel apenas para fix/catalog-back-navigation no contexto preview. Validar a recusa de configurações administrativas e de branches semelhantes. Reverter a inclusão na lista ao desativar a prévia. A homologação dinâmica permanece no Netlify Dev em a3c9c69.
