# HDT Conecte - Plataforma de Comunicação Inteligente

## Overview
Sistema de automação de marketing por email com interface em Português do Brasil (PT-BR). Permite gerenciar leads, modelos de email HTML, campanhas de envio em massa com controle de lotes, e configuração de provedores de email (SMTP e Microsoft Graph API). Envio real via nodemailer.

## Recent Changes
- 2026-02-06: Autenticação Replit Auth - login com Google/GitHub/email, primeiro usuário vira admin automaticamente, campo role (admin/user) em users table
- 2026-02-06: Controle de acesso por roles - middleware isAdmin para rotas de configuração, menu "Configurações" visível apenas para admin no sidebar
- 2026-02-06: Landing page de login - tela de boas-vindas com branding HDT Conecte para usuários não autenticados
- 2026-02-06: Sidebar com info do usuário - avatar, nome, role e botão de logout no menu lateral
- 2026-02-06: Agendamento de campanhas - ação 'schedule' com data/hora de início, scheduler backend (15s interval), contagem regressiva ao vivo na UI, cancelamento retorna ao rascunho
- 2026-02-06: Todas as rotas API protegidas com isAuthenticated (exceto formulários públicos /f/:slug)
- 2026-02-06: Hospedagem interna de imagens para emails - conversão automática de imagens base64 para URLs hospedadas no envio de campanhas (corrige renderização no Gmail que bloqueia data URIs). Endpoint GET /api/email-images/:filename para servir imagens, POST /api/email-images/upload para upload. Módulo server/image-utils.ts com detecção automática de base URL (REPLIT_DEPLOYMENT_URL, REPLIT_DEV_DOMAIN, APP_BASE_URL)
- 2026-02-06: Rebranding para "HDT Conecte - Plataforma de Comunicação Inteligente" + renomeação de "Contatos" para "Leads" em toda interface + Title Case automático para nomes (import, create, update) + correção do formulário de edição de leads (form.reset com dados do lead) + busca debounced na página de leads
- 2026-02-06: Deduplicação automática de emails duplicados no arquivo antes de importação em batch (evita erro PostgreSQL ON CONFLICT)
- 2026-02-06: Barra de progresso dinâmica na importação de leads - streaming SSE em tempo real com contador (00001 de 10000), porcentagem, tempo estimado, contagem de novos/atualizados, e resultado final (sucesso/falha com erros detalhados). Dialog de importação redesenhado com fases visuais (uploading → parsing → validating → importing → completed/error)
- 2026-02-06: Sistema preparado para 10k emails - connection pooling SMTP (pool:true, maxConnections:5), método getLeadsForCampaign sem paginação para o worker, suporte a múltiplas tags na campanha, cleanup automático do transporter, endpoint DELETE /api/leads/all para limpar base
- 2026-02-06: Campos extras nos contatos (Cidade, Estado, CPF/CNPJ) + importador melhorado com mapeamento de TAG, NOME_COMPLETO, PRIMEIRO_NOME+SOBRENOME, CIDADE, ESTADO, CPF_CNPJ, upsert por email, merge de tags + endpoint GET /api/leads/csv-template para download de modelo CSV
- 2026-02-06: Editor Visual de Templates de Email - editor de blocos para emails: cabeçalho, texto, imagem, botão CTA, divisor, espaçador, colunas, rodapé. Preview ao vivo, geração de HTML email-safe com inline styles. Galeria de templates pré-definidos (Newsletter, Promocional, Boas-vindas, Evento, Texto Simples, Em Branco)
- 2026-02-06: Editor Visual de Formulários - editor estilo Elementor com personalização completa: cores de fundo/texto/inputs, upload de imagens/GIFs, logo/banner, tamanho de fontes, arredondamento, preview ao vivo
- 2026-02-06: Edição de Formulários de Captura - dialog de edição para propriedades básicas (nome, tag, campos, evento)
- 2026-02-06: Captura de Leads - formulários de inscrição públicos com landing page, campos configuráveis, tag automática nos contatos capturados, upsert de leads existentes
- 2026-02-06: Preheader truncado com line-clamp na pré-visualização de templates (evita overflow com textos longos)
- 2026-02-06: Preview renderizado nos cards de templates (iframe em miniatura substitui código HTML cru)
- 2026-02-06: Campo preheader nos templates (texto de pré-visualização da caixa de entrada)
- 2026-02-06: Seção de variáveis de substituição no editor de templates ({{name}}, {{email}}, {{company}}) com botão copiar
- 2026-02-06: Barra de progresso dinâmica nas campanhas com polling automático (3s) quando em andamento
- 2026-02-06: Seletor dinâmico de tags na criação de campanha (mostra tags existentes dos contatos)
- 2026-02-06: API GET /api/leads/tags para listar tags únicas dos contatos
- 2026-02-06: Envio SMTP real com nodemailer (SMTP relay + Microsoft Graph API OAuth)
- 2026-02-06: Gestão completa de contatos: edição inline, gerenciamento de tags (criar/remover), filtros por tag
- 2026-02-06: Exclusão de campanhas com deleção em cascata dos logs associados
- 2026-02-06: Exclusão de templates com verificação FK - previne exclusão se template está em uso
- 2026-02-06: Dashboard mostrando apenas dados reais (daily stats via SQL GROUP BY, sem mockups)
- 2026-02-06: Configuração SMTP completa: host, porta, secure toggle, senha
- 2026-02-06: Campaign worker para envio em lotes com controle de status
- 2026-02-06: Tradução completa da interface para PT-BR

## User Preferences
- Interface em Português do Brasil (PT-BR)
- Dark theme como padrão
- Funcionalidade SMTP real (não mockup)
- Dados reais no dashboard (sem dados fictícios)

## Project Architecture

### Stack
- **Frontend**: React + Vite + TypeScript + TanStack Query + Wouter (routing) + Tailwind CSS + shadcn/ui
- **Backend**: Express.js + TypeScript + nodemailer (SMTP)
- **Database**: PostgreSQL (Neon) via Drizzle ORM
- **Shared**: Zod schemas + Drizzle schemas in `shared/schema.ts`, API route definitions in `shared/routes.ts`

### Structure
```
client/src/
  pages/         - Dashboard, Leads, Templates, TemplateEditor, Campaigns, CampaignDetail, Config, LeadForms, FormEditor, PublicForm
  components/    - Layout (sidebar navigation), UI components (shadcn)
  hooks/         - use-campaigns, use-leads, use-templates, use-config, use-dashboard
  lib/           - queryClient, utils
server/
  routes.ts      - Express API routes
  storage.ts     - Database storage interface (IStorage + DatabaseStorage)
  email.ts       - Email transporter management (SMTP + Graph API)
  campaign-worker.ts - Campaign batch sending worker
shared/
  schema.ts      - Drizzle schemas + Zod insert schemas + types
  routes.ts      - API route definitions with Zod validation
```

### Key Features
1. **Painel (Dashboard)**: Visão geral com estatísticas reais e gráfico de desempenho
2. **Contatos (Leads)**: CRUD, edição com dialog, tags (criar/remover), filtros por tag, importação CSV/XLSX/JSON, busca
3. **Modelos de Email (Templates)**: CRUD, upload HTML, pré-visualização, proteção FK na exclusão
4. **Campanhas**: Criar, editar (rascunho), iniciar, pausar, excluir (cascata), detalhes com logs
5. **Configurações**: SMTP (host, porta, secure, senha) ou Microsoft Graph API (tenant, client, secret), teste de conexão
6. **Envio Real**: nodemailer com worker para envio em lotes, controle de intervalo
7. **Captura de Leads**: Formulários de inscrição públicos com landing page, campos configuráveis, tag automática nos contatos capturados, upsert de leads existentes

### API Endpoints
- `GET/POST /api/config` - Configuração do provedor de email
- `POST /api/config/test` - Teste de conexão
- `GET/POST /api/leads` - Listar/criar contatos
- `PUT /api/leads/:id` - Atualizar contato
- `DELETE /api/leads/:id` - Excluir contato
- `POST /api/leads/bulk` - Ações em massa
- `POST /api/leads/import` - Importar arquivo
- `GET/POST /api/templates` - Listar/criar modelos
- `GET/DELETE /api/templates/:id` - Buscar/excluir modelo (com verificação FK)
- `GET/POST /api/campaigns` - Listar/criar campanhas
- `GET /api/campaigns/:id` - Detalhes com logs
- `PUT /api/campaigns/:id` - Editar campanha
- `DELETE /api/campaigns/:id` - Excluir campanha (cascata)
- `POST /api/campaigns/:id/:action` - Ações (start/pause/cancel)
- `GET /api/dashboard/stats` - Estatísticas reais do painel
- `GET/POST /api/lead-forms` - Listar/criar formulários de captura
- `GET/PUT/DELETE /api/lead-forms/:id` - Buscar/atualizar/excluir formulário
- `GET /api/f/:slug` - Dados públicos do formulário
- `POST /api/f/:slug` - Submissão pública de inscrição (upsert lead + tag)
