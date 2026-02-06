# Mail Marketing - Automação de Marketing por Email

## Overview
Sistema de automação de marketing por email com interface em Português do Brasil (PT-BR). Permite gerenciar contatos, modelos de email HTML, campanhas de envio em massa com controle de lotes, e configuração de provedores de email (SMTP e Microsoft Graph API).

## Recent Changes
- 2026-02-06: Tradução completa da interface para PT-BR
- 2026-02-06: Adição de funcionalidade de edição de campanhas (botão Editar em campanhas com status "rascunho")
- 2026-02-06: Hook `useUpdateCampaign` criado para suportar edição de campanhas
- 2026-02-06: Adição de data-testid em elementos interativos

## User Preferences
- Interface em Português do Brasil (PT-BR)
- Dark theme como padrão

## Project Architecture

### Stack
- **Frontend**: React + Vite + TypeScript + TanStack Query + Wouter (routing) + Tailwind CSS + shadcn/ui
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL (Neon) via Drizzle ORM
- **Shared**: Zod schemas + Drizzle schemas in `shared/schema.ts`, API route definitions in `shared/routes.ts`

### Structure
```
client/src/
  pages/         - Dashboard, Leads, Templates, Campaigns, CampaignDetail, Config
  components/    - Layout (sidebar navigation), UI components (shadcn)
  hooks/         - use-campaigns, use-leads, use-templates, use-config, use-dashboard
  lib/           - queryClient, utils
server/
  routes.ts      - Express API routes
  storage.ts     - Database storage interface (IStorage + DatabaseStorage)
shared/
  schema.ts      - Drizzle schemas + Zod insert schemas + types
  routes.ts      - API route definitions with Zod validation
```

### Key Features
1. **Painel (Dashboard)**: Visão geral com estatísticas e gráfico de desempenho
2. **Contatos (Leads)**: CRUD, importação CSV/XLSX/JSON, busca, tags
3. **Modelos de Email (Templates)**: CRUD, upload HTML, pré-visualização
4. **Campanhas**: Criar, editar (rascunho), iniciar, pausar, detalhes com logs de envio
5. **Configurações**: SMTP ou Microsoft Graph API, teste de conexão

### API Endpoints
- `GET/POST /api/config` - Configuração do provedor de email
- `POST /api/config/test` - Teste de conexão
- `GET/POST /api/leads` - Listar/criar contatos
- `PUT /api/leads/:id` - Atualizar contato
- `DELETE /api/leads/:id` - Excluir contato
- `POST /api/leads/bulk` - Ações em massa
- `POST /api/leads/import` - Importar arquivo
- `GET/POST /api/templates` - Listar/criar modelos
- `GET/DELETE /api/templates/:id` - Buscar/excluir modelo
- `GET/POST /api/campaigns` - Listar/criar campanhas
- `GET /api/campaigns/:id` - Detalhes com logs
- `PUT /api/campaigns/:id` - Editar campanha
- `POST /api/campaigns/:id/:action` - Ações (start/pause/cancel)
- `GET /api/dashboard/stats` - Estatísticas do painel
