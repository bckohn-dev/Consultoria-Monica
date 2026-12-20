# MCN · Perfil comercial Netlify

Este perfil fica inativo no fluxo normal. A compilação padrão continua no Dev e não aceita configuração pública comercial. As funções comerciais exigem o domínio https://mcnimobiliaria.com.br, o identificador compilado do site, contexto de produção e implantação publicada. O host alternativo Netlify não deve ser divulgado. Antes da troca, configurar o domínio principal, HTTPS e redirecionamento dos aliases públicos. Não redirecionar requisições administrativas com credenciais entre origens.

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
| Identidade dedicada | FIREBASE_ADMIN_PROJECT_ID e FIREBASE_EXPECTED_PROJECT_ID iguais a catalogo-imoveis. FIREBASE_ADMIN_CLIENT_EMAIL deve identificar a conta dedicada mcn-netlify-panel desse projeto. FIREBASE_ADMIN_PRIVATE_KEY somente no serviço autorizado. ADMIN_EMAILS com a lista mínima aprovada. |
| Ausentes | VERCEL_ENV, MCN_DEV_ORIGIN, CATALOG_PUBLISH_HOOK, CATALOG_SEED_SNAPSHOT e FIREBASE_STORAGE_BUCKET. Sem chaves administrativas no cliente. |

Verificar no plano ativo se o escopo de funções e o contexto exclusivo de produção estão disponíveis. Se o isolamento não for demonstrável, suspender a ativação. Não ampliar os escopos por conveniência. O painel usa o Admin SDK e precisa de autorização efetiva no IAM, além das regras de cliente. A aplicação verifica sessão revogada, e-mail confirmado e lista administrativa. A separação das coleções não é uma fronteira de permissões.

Com autorização de implantação separada, a compilação comercial usa o mesmo comando do ensaio sem --rehearse. Verificar o pacote netlify-commercial gerado e usar apenas public e functions com as dependências empacotadas. Nunca enviar o diretório do repositório ou material de recuperação. O gerador não executa deploy.

## Migração e validação

1. Registrar último deployment e DNS, plano, acessos, região e versão aprovada. Confirmar elegibilidade do destino de retorno. Congelar mudanças editoriais durante a sincronização e preservar os registros de e-mail.
2. Manter imoveis e a versão congelada da Vercel intactos. Mapear os registros autorizados para imoveis_netlify e a lixeira para imoveis_netlify_lixeira. Não copiar rascunhos ou dados privados para o manifesto público.
3. Reconstituir as variantes em mcn-images-v1. Validar bytes por hash, marcador de prontidão, capa, ordem, identificadores e galerias. Não importar links antigos com tokens. A publicação rejeita catálogo vazio, mais de 200 fotos distintas ou variantes ausentes. O controle de presença não substitui conferir hashes na migração.
4. Preparar separadamente a primeira versão aprovada em mcn-catalog-v1, chave published. Não há inicialização automática. Conferir aliases e compatibilidade das APIs antigas antes de apontar o domínio. O pacote atende o catálogo por JSON. Consumidores externos das APIs legadas exigem validação separada.
5. Validar HTTPS, login Google no domínio aprovado, sessão anônima, cadastro e arquivamento autorizados, publicação manual e retirada de foto após cache. Conferir 404, robots, sitemap XML, canonical, compartilhamento e exclusão da gestão dos buscadores. O cache público usa 30 segundos e a etiqueta mcn-public-catalog. A gestão usa no-store.
6. Se houver falha, congelar edições, restaurar a implantação e o DNS anteriores autorizados e verificar novamente antes de liberar o painel. Restaurar dados, fotos e manifesto separadamente se necessário. Preservar alterações feitas após a migração para conciliação.

A simulação não confirma IAM, autorização Google, disponibilidade de escopos, DNS, TLS, cobertura de cobrança ou execução das funções no novo projeto. Nenhum comando deste guia autoriza alterar a infraestrutura.
