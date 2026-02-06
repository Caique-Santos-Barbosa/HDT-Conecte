
import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

export * from "./models/auth";

// === TABLE DEFINITIONS ===

// 1. Configurações (Microsoft 365 Credentials)
export const configs = pgTable("configs", {
  id: serial("id").primaryKey(),
  method: text("method").notNull().default("graph"), // 'smtp' | 'graph'
  userName: text("user_name"),
  senderEmail: text("sender_email").notNull(),
  senderName: text("sender_name").notNull(),
  // SMTP fields
  smtpHost: text("smtp_host"),
  smtpPort: integer("smtp_port"),
  smtpSecure: boolean("smtp_secure").default(true),
  smtpPassword: text("smtp_password"),
  // Graph API fields
  graphTenantId: text("graph_tenant_id"),
  graphClientId: text("graph_client_id"),
  graphClientSecret: text("graph_client_secret"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 2. Leads (Contatos)
export const leads = pgTable("leads", {
  id: serial("id").primaryKey(),
  name: text("name"),
  email: text("email").notNull().unique(),
  company: text("company"),
  phone: text("phone"),
  city: text("city"),
  state: text("state"),
  document: text("document"),
  source: text("source"),
  tags: text("tags").array(),
  status: text("status").notNull().default("active"),
  importedAt: timestamp("imported_at").defaultNow(),
});

// 3. Templates (Email HTML)
export interface EmailBlock {
  id: string;
  type: 'header' | 'text' | 'image' | 'button' | 'divider' | 'spacer' | 'columns' | 'footer';
  props: Record<string, any>;
}

export interface EmailDesign {
  global: {
    backgroundColor: string;
    contentWidth: number;
    fontFamily: string;
    contentBgColor: string;
  };
  blocks: EmailBlock[];
}

export const templates = pgTable("templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  subject: text("subject").notNull(),
  preheader: text("preheader"),
  buttonLink: text("button_link"),
  htmlContent: text("html_content").notNull(),
  design: jsonb("design").$type<EmailDesign | null>().default(null),
  createdAt: timestamp("created_at").defaultNow(),
});

// 4. Campanhas (Campaigns)
export const campaigns = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  templateId: integer("template_id").references(() => templates.id).notNull(),
  subject: text("subject").notNull(),
  senderName: text("sender_name"), // Override default if needed
  status: text("status").notNull().default("draft"), // 'draft' | 'running' | 'paused' | 'completed' | 'failed'
  
  // Selection criteria (snapshot of filter used)
  targetTags: text("target_tags").array(),
  
  // Stats
  totalLeads: integer("total_leads").default(0),
  sentCount: integer("sent_count").default(0),
  failedCount: integer("failed_count").default(0),
  
  // Throttling config
  batchSize: integer("batch_size").default(30),
  batchInterval: integer("batch_interval").default(60), // seconds
  
  sentBy: text("sent_by"),
  
  scheduledFor: timestamp("scheduled_for"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 5. Envios (Logs)
export const campaignLogs = pgTable("campaign_logs", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").references(() => campaigns.id).notNull(),
  leadId: integer("lead_id").references(() => leads.id),
  email: text("email").notNull(), // Snapshot of email address
  status: text("status").notNull(), // 'pending' | 'sent' | 'failed'
  errorMsg: text("error_msg"),
  sentAt: timestamp("sent_at"),
  attemptCount: integer("attempt_count").default(0),
});

// Form Design Type (used in leadForms.design jsonb)
export interface FormDesign {
  page?: {
    backgroundColor?: string;
    backgroundImage?: string;
    fontFamily?: string;
  };
  header?: {
    show?: boolean;
    logoImage?: string;
    bannerImage?: string;
    bannerHeight?: number;
    backgroundColor?: string;
    align?: string;
  };
  title?: {
    text?: string;
    color?: string;
    fontSize?: number;
    fontWeight?: string;
    textAlign?: string;
  };
  subtitle?: {
    text?: string;
    color?: string;
    fontSize?: number;
  };
  formCard?: {
    backgroundColor?: string;
    borderColor?: string;
    borderRadius?: number;
    padding?: number;
    labelColor?: string;
    inputBg?: string;
    inputBorder?: string;
    inputTextColor?: string;
    inputRadius?: number;
  };
  button?: {
    text?: string;
    bgColor?: string;
    textColor?: string;
    borderRadius?: number;
    fontSize?: number;
  };
  footer?: {
    show?: boolean;
    text?: string;
    color?: string;
  };
}

// 6. Formulários de Captura de Leads
export const leadForms = pgTable("lead_forms", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  eventTitle: text("event_title"),
  eventDate: text("event_date"),
  eventDetails: text("event_details"),
  tag: text("tag").notNull(),
  fields: jsonb("fields").notNull().$type<string[]>().default(["name", "email"]),
  customHtml: text("custom_html"),
  accentColor: text("accent_color").default("#cc2020"),
  design: jsonb("design").$type<FormDesign | null>().default(null),
  active: boolean("active").notNull().default(true),
  submissions: integer("submissions").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// === RELATIONS ===
export const campaignsRelations = relations(campaigns, ({ one, many }) => ({
  template: one(templates, {
    fields: [campaigns.templateId],
    references: [templates.id],
  }),
  logs: many(campaignLogs),
}));

export const logsRelations = relations(campaignLogs, ({ one }) => ({
  campaign: one(campaigns, {
    fields: [campaignLogs.campaignId],
    references: [campaigns.id],
  }),
  lead: one(leads, {
    fields: [campaignLogs.leadId],
    references: [leads.id],
  }),
}));


// === SCHEMAS ===

export const insertConfigSchema = createInsertSchema(configs).omit({ id: true, updatedAt: true });
export const insertLeadSchema = createInsertSchema(leads).omit({ id: true, importedAt: true });
export const insertTemplateSchema = createInsertSchema(templates).omit({ id: true, createdAt: true });
export const insertCampaignSchema = createInsertSchema(campaigns).omit({ 
  id: true, 
  createdAt: true,
  sentCount: true,
  failedCount: true
});

export const insertLeadFormSchema = createInsertSchema(leadForms).omit({ 
  id: true, 
  createdAt: true,
  submissions: true
});

// === EXPLICIT TYPES ===

export type Config = typeof configs.$inferSelect;
export type InsertConfig = z.infer<typeof insertConfigSchema>;

export type Lead = typeof leads.$inferSelect;
export type InsertLead = z.infer<typeof insertLeadSchema>;

export type Template = typeof templates.$inferSelect;
export type InsertTemplate = z.infer<typeof insertTemplateSchema>;

export type Campaign = typeof campaigns.$inferSelect;
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;

export type CampaignLog = typeof campaignLogs.$inferSelect;

export type LeadForm = typeof leadForms.$inferSelect;
export type InsertLeadForm = z.infer<typeof insertLeadFormSchema>;

// Request Types
export type CreateLeadRequest = InsertLead;
export type UpdateLeadRequest = Partial<InsertLead>;
export type BulkActionRequest = { ids: number[], action: 'delete' | 'tag' | 'status', value?: string };

export type CreateCampaignRequest = InsertCampaign;
export type UpdateCampaignRequest = Partial<InsertCampaign>;

export type TestConnectionRequest = { email: string }; // Send test email to this address

// Response Types
export type LeadsListResponse = Lead[];
export type CampaignStats = {
  total: number;
  sent: number;
  failed: number;
  progress: number;
};

// WebSocket Events
export const WS_EVENTS = {
  CAMPAIGN_UPDATE: 'campaign_update', // Progress updates
  IMPORT_PROGRESS: 'import_progress',
} as const;
