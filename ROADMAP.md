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
