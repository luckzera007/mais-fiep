# +FIEP (Next.js)

Rede social educacional do Sistema FIEP. Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS.

## Rodar localmente
```bash
npm install
cp .env.example .env.local   # opcional em desenvolvimento
npm run dev                  # http://localhost:3000
```
Sem `DATABASE_URL`, os dados ficam em `data/db.json`. Crie contas em `/register`; para testar interações, use 2 contas (uma em aba anônima).

## Publicar (produção)

### Opção A — Vercel + PostgreSQL (recomendada)
1. Crie um banco PostgreSQL gratuito (Supabase, Neon, Vercel Postgres, Railway…) e copie a connection string.
2. Suba o projeto para o GitHub e importe na Vercel.
3. Em *Settings → Environment Variables* defina:
   - `AUTH_SECRET` — string aleatória de 32+ caracteres (`openssl rand -base64 48`). **Obrigatória.**
   - `DATABASE_URL` — a connection string (ex.: `postgres://...?sslmode=require`). **Obrigatória na Vercel**, pois o disco é somente leitura.
   - opcionais: `ADMIN_EMAILS`, `ALLOWED_EMAIL_DOMAIN` (veja `.env.example`).
4. Faça o deploy. A tabela `app_state` é criada sozinha no primeiro acesso.

### Opção B — Servidor próprio / Railway / Render com Docker
```bash
docker build -t mais-fiep .
docker run -p 3000:3000 -e AUTH_SECRET="$(openssl rand -base64 48)" -v fiep-data:/data mais-fiep
```
Sem `DATABASE_URL` os dados ficam no volume `/data` (faça backup dele). Com `DATABASE_URL` usa PostgreSQL.

## O que funciona
- Cadastro, login e logout (bcrypt, sessão JWT em cookie httpOnly), proteção de rotas, bloqueio após 5 tentativas de login erradas
- Feed (Para você, Seguindo, Comunidades, Acadêmico), publicar, curtir, comentar, excluir
- Explorar e pesquisa global (pessoas, comunidades, eventos, publicações)
- Comunidades (criar, entrar, sair, publicar dentro delas)
- Perfil público, seguir/deixar de seguir, editar perfil
- Mensagens diretas · Eventos (criar e participar)
- Administradores (`ADMIN_EMAILS`) podem excluir qualquer publicação
- Layout responsivo (menu inferior no celular) e tema claro/escuro automático

## Estrutura
- `src/app/actions.ts`: regras de negócio (server actions), todas com validação no servidor
- `src/lib/db.ts`: persistência (PostgreSQL ou arquivo JSON) com escrita serializada e atômica
- `src/lib/auth.ts`: sessão · `src/app/(app)/*`: páginas autenticadas · `src/components/*`: componentes
- `database/schema.sql`: modelo relacional completo para uma futura migração para tabelas normalizadas

## Limitações conhecidas
- O estado inteiro fica em um único documento JSON (arquivo ou linha JSONB): ótimo para centenas/poucos milhares de usuários; para escalar além disso, migre `db.ts` para tabelas usando `database/schema.sql`.
- O limite de tentativas de login é por instância (em memória).
- Não implementado: salas de aula e atividades, agenda em calendário, biblioteca, notificações, painel admin, upload de arquivos/imagens, recuperação de senha, onboarding, conquistas.
