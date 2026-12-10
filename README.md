# Rancho Grugel

Sistema web de reservas e gestão da Rancho Veraneio Pousada, feito com Next.js, TypeScript, Prisma e PostgreSQL.

## O que está incluído

- Painel responsivo com visão financeira restrita a Admin e Super Admin.
- Cadastro, edição, cancelamento, busca e filtros de hospedagens.
- Registro de pagamentos em parcelas, saldo e situação atualizados automaticamente.
- Geração de contratos PDF e Word com as cláusulas do modelo e cláusula 4.2 dinâmica.
- Calendário de disponibilidade com bloqueios recorrentes por dia da semana.
- Formulário público em /agendar e fila de aprovação.
- Gestão de contas e perfis, com proteção do Super Admin.

## Requisitos

- Node.js 20.9 ou superior.
- Um banco PostgreSQL.
- As variáveis DATABASE_URL, DIRECT_URL e AUTH_SECRET. Os dados do locador podem ser preenchidos no próprio painel.

## Rodar localmente

1. Copie o arquivo .env.example para .env e preencha as conexões PostgreSQL e o segredo de sessão. Para um banco local, DATABASE_URL e DIRECT_URL podem usar a mesma URL.
2. Instale as dependências com pnpm install.
3. Aplique as migrações com pnpm run db:migrate.
4. Crie a conta inicial com pnpm run db:seed.
5. Inicie o painel com pnpm run dev e abra http://localhost:3000.
6. Entre como Super Admin e acesse Configurações → Dados do contrato para cadastrar o responsável pela pousada. Os dados do locatário são editados na ficha de cada agendamento.

O primeiro acesso é o usuário wabney_santos com a senha informada em SUPER_ADMIN_PASSWORD. Se ela não for informada ao executar o seed pela primeira vez, a senha inicial será 12345678. Troque essa senha antes de usar o sistema com dados reais.

## Banco de dados

DATABASE_URL é usada pela aplicação. DIRECT_URL é usada pelo Prisma para aplicar migrações e deve apontar para a conexão direta do banco quando o provedor oferecer uma conexão agrupada ou pooler.

No Supabase, use a conexão de pool para DATABASE_URL e a conexão direta para DIRECT_URL. No Vercel, conecte uma integração PostgreSQL pelo Marketplace ou informe as URLs do provedor nas variáveis de ambiente do projeto.

## Publicar na Vercel

1. Envie esta pasta a um repositório Git e importe esse repositório na Vercel.
2. Crie ou conecte um PostgreSQL e configure DATABASE_URL, AUTH_SECRET, NEXTAUTH_URL e SUPER_ADMIN_PASSWORD nas variáveis de ambiente de produção. Se o provedor separar conexão direta e agrupada, configure DIRECT_URL com a URL direta; na integração Prisma Postgres da Vercel, DATABASE_URL já usa a conexão direta. Os dados do locador são cadastrados em Configurações → Dados do contrato.
3. Gere um segredo aleatório com pelo menos 32 bytes para AUTH_SECRET. Configure NEXTAUTH_URL com o domínio HTTPS da publicação.
4. Mantenha o comando de build da Vercel como pnpm run build. Em cada build de produção, o projeto aplica as migrações pendentes e cria o usuário inicial se ainda não existir. Configure uma senha forte em SUPER_ADMIN_PASSWORD antes do primeiro deploy de produção. O seed é idempotente e não altera a senha de uma conta existente. Builds de Preview não alteram o banco de produção.

Configure as mesmas variáveis em Preview somente se quiser que esses ambientes usem um banco separado. Evite apontar previews para o banco de produção.

## Regras de acesso

- Super Admin: conta inicial protegida, com acesso completo. Não pode ser excluída, desativada ou ter o perfil reduzido.
- Admin: acessa totais e relatórios financeiros e gerencia a equipe, exceto o Super Admin.
- Usuário comum: registra pagamentos e consulta valores da hospedagem individual. O sistema não envia totais, gráficos ou a lista consolidada de devedores ao seu painel.
- O formulário /agendar é público. Um pedido só se torna hospedagem confirmada depois da aprovação da equipe.

## Observações

- O seed cria a conta inicial somente se ela não existir e mantém o perfil Super Admin protegido.
- O contrato usa os dados da hospedagem, documentos e endereço do locatário, cláusulas do modelo e data do momento da geração. O Super Admin pode alterar os dados do locador em Configurações → Dados do contrato.
- Ao criar uma hospedagem com pagamento integral no ato, o sistema registra o valor total como recebido na data informada.
- A disponibilidade verifica os dias da semana configurados e períodos já reservados ou aguardando aprovação.

