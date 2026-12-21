# MCN · Perfil comercial Netlify

Este perfil fica inativo no fluxo normal. A compilação padrão continua no Dev e não aceita configuração pública comercial. Com --commercial sem --candidate, as funções exigem o domínio https://mcnimobiliaria.com.br, o identificador compilado do site, contexto de produção e implantação publicada. O host alternativo Netlify não deve ser divulgado. Antes da troca, configurar o domínio principal, HTTPS e redirecionamento dos aliases públicos. Não redirecionar requisições administrativas com credenciais entre origens.

## Homologação isolada

Usar --commercial --candidate no projeto separado, com MCN_PUBLIC_ORIGIN igual a https://mcn-catalogo-sp-24bck.netlify.app. Esse modo bloqueia o domínio principal e envia noindex. O contexto production do Netlify se refere apenas ao site separado. Não vincular Git, domínio próprio ou credenciais antigas. O perfil comercial exige o Firebase Spark separado e Storage desativado. Validar a origem, o ID do site e a regra de negação direta antes de importar documentos.

## Ensaio local

Com Node 24 e as dependências Linux já preparadas conforme o README, executar na raiz:

    npm --prefix scripts/netlify-dev test
    node scripts/netlify-dev/auto-build.mjs --commercial --rehearse

O pacote netlify-offline usa identificador e configuração fictícios. Seu arquivo Netlify bloqueia o build convencional. Nunca publicar esse pacote. Não configurar segredos durante o ensaio.

## Configuração para uma futura autorização

Usar um projeto comercial novo, exclusivo, sem conexão Git, builds de terceiros ou previews automáticos. Confirmar plano gratuito e limites compartilhados. Manter o projeto Dev separado e verificar o controle de acesso da equipe. Produzir o pacote localmente, fora de pastas públicas. Não usar variáveis de equipe ou credenciais de serviço para compilar.

| Local | Configuração |
| --- | --- |
| Compilação local | MCN_COMMERCIAL_SITE_ID com o UUID confirmado do novo site. MCN_WEB com os campos públicos projectId, authDomain, apiKey, appId e messagingSenderId do app web autorizado. Conferir o vínculo do app no Firebase. |
| Funções do site comercial | MCN_RELEASE igual a commercial, MCN_PUBLIC_ORIGIN igual a https://mcnimobiliaria.com.br e FIREBASE_STORAGE_ENABLED igual a false. SITE_ID vem da plataforma. |
| Sessão | FIREBASE_EXPECTED_PROJECT_ID igual a mcn-catalogo-sp-24bck. ADMIN_EMAILS somente com os dois endereços aprovados. Recusar credenciais administrativas e GOOGLE_APPLICATION_CREDENTIALS. |
| Ausentes | VERCEL_ENV, MCN_DEV_ORIGIN, CATALOG_PUBLISH_HOOK, CATALOG_SEED_SNAPSHOT e FIREBASE_STORAGE_BUCKET. Sem chaves administrativas no cliente. |

O servidor verifica assinatura, validade, provedor, conta ativa, e-mail confirmado e revogação. O Firestore aplica as regras do usuário por token, sem IAM do servidor. Manter os mesmos dois endereços nas regras e na lista do painel. Acesso direto autorizado pelos dois administradores permite editar rascunhos fora do painel. A publicação usa somente a função autenticada. Não inserir chave de serviço nos escopos do Netlify.

Com autorização de implantação separada, a compilação comercial usa o mesmo comando do ensaio sem --rehearse. Verificar o pacote netlify-commercial gerado e usar apenas public e functions com as dependências empacotadas. Nunca enviar o diretório do repositório ou material de recuperação. O gerador não executa deploy.

## Migração e validação

1. Registrar último deployment e DNS, plano, acessos, região e versão aprovada. Confirmar elegibilidade do destino de retorno. Congelar mudanças editoriais durante a sincronização e preservar os registros de e-mail.
2. Manter imoveis e a versão congelada da Vercel intactos. Mapear os registros autorizados para imoveis_netlify e a lixeira para imoveis_netlify_lixeira. Não copiar rascunhos ou dados privados para o manifesto público.
3. Reconstituir as variantes em mcn-images-v1. Validar bytes por hash, marcador de prontidão, capa, ordem, identificadores e galerias. Não importar links antigos com tokens. A publicação rejeita catálogo vazio, mais de 200 fotos distintas ou variantes ausentes. O controle de presença não substitui conferir hashes na migração.
4. Preparar separadamente a primeira versão aprovada em mcn-catalog-v1, chave published. Não há inicialização automática. Conferir aliases e compatibilidade das APIs antigas antes de apontar o domínio. O pacote atende o catálogo por JSON. Consumidores externos das APIs legadas exigem validação separada.
5. Validar HTTPS, login Google no domínio aprovado, sessão anônima, cadastro e arquivamento autorizados, publicação manual e retirada de foto após cache. Conferir 404, robots, sitemap XML, canonical, compartilhamento e exclusão da gestão dos buscadores. O cache público usa 30 segundos e a etiqueta mcn-public-catalog. A gestão usa no-store.
6. Se houver falha, congelar edições, restaurar a implantação e o DNS anteriores autorizados e verificar novamente antes de liberar o painel. Restaurar dados, fotos e manifesto separadamente se necessário. Preservar alterações feitas após a migração para conciliação.

A simulação não confirma IAM, autorização Google, disponibilidade de escopos, DNS, TLS, cobertura de cobrança ou execução das funções no novo projeto. Nenhum comando deste guia autoriza alterar a infraestrutura.

## Recuperação e reversão

Abrir a lixeira sob demanda consulta no máximo 20 cópias recentes, em ordem de exclusão. A ação exige autorização, valida o documento e as referências das fotos e cria um rascunho somente se o identificador estiver livre. A cópia continua arquivada. Conferir o conteúdo antes de publicar manualmente. A operação restaura os campos do formulário, sem repor o horário de edição anterior. Cópias antigas fora da lista exigem recuperação assistida. A lixeira não substitui backup independente. As regras permitem exclusão direta pelos dois administradores fora do fluxo do painel.

1. Suspender alterações editoriais. Registrar domínio, projeto, versão ativa, versão anterior pronta, revisão do manifesto, cópia do banco, fotos e DNS antes de qualquer troca. Conferir que o destino de retorno segue disponível e autorizado para o uso comercial.
2. Para falha apenas de código, selecionar a implantação anterior pronta no mesmo site. Confirmar a versão ativa, o arquivo JS, o retorno 401 da sessão anônima, a contagem, a revisão e o conteúdo do catálogo. Em homologação, reativar a versão atual e repetir a comparação. Não restaurar o banco por causa de uma falha de código.
3. Se o manifesto ou fotos foram afetados, conferir cópias e hashes antes de restaurar as variantes e os marcadores. Reconciliar novas edições, validar os rascunhos e só então autorizar nova publicação. Conferir o resultado após o cache. Nunca sobrescrever uma revisão mais recente sem revisão humana.
4. Se for preciso retornar ao provedor anterior após uma futura migração, confirmar autorização específica, HTTPS, compatibilidade de dados e registros DNS originais. Preservar MX e TXT. Conferir o domínio raiz e aliases, rotas, imagens e acesso antes de reabrir edições. O ensaio de homologação não valida a troca real de DNS.
