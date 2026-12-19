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
