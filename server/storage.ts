
import { db } from "./db";
import {
  configs, leads, templates, campaigns, campaignLogs, leadForms,
  type Config, type InsertConfig,
  type Lead, type InsertLead,
  type Template, type InsertTemplate,
  type Campaign, type InsertCampaign,
  type CampaignLog,
  type LeadForm, type InsertLeadForm
} from "@shared/schema";
import { eq, desc, sql, inArray, and } from "drizzle-orm";

export interface IStorage {
  getConfig(): Promise<Config | undefined>;
  updateConfig(config: InsertConfig): Promise<Config>;

  getLeads(filters?: { search?: string; tag?: string; status?: string; page?: number; pageSize?: number }): Promise<{ data: Lead[]; total: number }>;
  getLead(id: number): Promise<Lead | undefined>;
  getAllTags(): Promise<string[]>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLead(id: number, lead: Partial<InsertLead>): Promise<Lead>;
  deleteLead(id: number): Promise<void>;
  bulkAction(ids: number[], action: 'delete' | 'tag' | 'status', value?: string): Promise<number>;
  bulkUpsertLeads(leadsData: InsertLead[], onProgress?: (processed: number, imported: number, duplicates: number) => void): Promise<{ imported: number; duplicates: number }>;

  getTemplates(): Promise<Template[]>;
  getTemplate(id: number): Promise<Template | undefined>;
  createTemplate(template: InsertTemplate): Promise<Template>;
  updateTemplate(id: number, updates: Partial<InsertTemplate>): Promise<Template>;
  deleteTemplate(id: number): Promise<void>;
  getTemplateUsage(id: number): Promise<number>;

  getCampaigns(): Promise<Campaign[]>;
  getCampaign(id: number): Promise<Campaign | undefined>;
  createCampaign(campaign: InsertCampaign): Promise<Campaign>;
  updateCampaign(id: number, updates: Partial<Campaign>): Promise<Campaign>;
  deleteCampaign(id: number): Promise<void>;
  deleteCampaignLogs(campaignId: number): Promise<void>;
  getCampaignLogs(campaignId: number): Promise<CampaignLog[]>;
  addCampaignLog(log: Omit<CampaignLog, "id">): Promise<void>;

  getLeadsForCampaign(tags?: string[]): Promise<Lead[]>;
  deleteAllLeads(): Promise<number>;
  deleteFailedCampaignLogs(campaignId: number): Promise<number>;
  getFailedLeadsForRetry(campaignId: number): Promise<{ email: string; leadId: number | null; attemptCount: number }[]>;

  getStats(): Promise<any>;
  getScheduledCampaigns(): Promise<Campaign[]>;

  getLeadForms(): Promise<LeadForm[]>;
  getLeadForm(id: number): Promise<LeadForm | undefined>;
  getLeadFormBySlug(slug: string): Promise<LeadForm | undefined>;
  createLeadForm(form: InsertLeadForm): Promise<LeadForm>;
  updateLeadForm(id: number, updates: Partial<InsertLeadForm>): Promise<LeadForm>;
  deleteLeadForm(id: number): Promise<void>;
  incrementFormSubmissions(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getConfig(): Promise<Config | undefined> {
    const [config] = await db.select().from(configs).limit(1);
    return config;
  }

  async updateConfig(insertConfig: InsertConfig): Promise<Config> {
    const existing = await this.getConfig();
    if (existing) {
      const [updated] = await db.update(configs)
        .set({ ...insertConfig, updatedAt: new Date() })
        .where(eq(configs.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(configs).values(insertConfig).returning();
      return created;
    }
  }

  async getLeads(filters?: { search?: string; tag?: string; status?: string; page?: number; pageSize?: number }): Promise<{ data: Lead[]; total: number }> {
    const conditions = [];

    if (filters?.search) {
      conditions.push(sql`(
        ${leads.name} ILIKE ${`%${filters.search}%`} OR 
        ${leads.email} ILIKE ${`%${filters.search}%`} OR
        ${leads.company} ILIKE ${`%${filters.search}%`} OR
        ${leads.city} ILIKE ${`%${filters.search}%`} OR
        ${leads.state} ILIKE ${`%${filters.search}%`} OR
        ${leads.document} ILIKE ${`%${filters.search}%`}
      )`);
    }

    if (filters?.tag) {
      conditions.push(sql`${filters.tag} = ANY(${leads.tags})`);
    }

    if (filters?.status) {
      conditions.push(eq(leads.status, filters.status));
    }

    const whereClause = conditions.length > 0 ? sql.join(conditions, sql` AND `) : undefined;

    let countQuery = db.select({ count: sql<number>`count(*)` }).from(leads);
    if (whereClause) {
      // @ts-ignore
      countQuery = countQuery.where(whereClause);
    }
    const [countResult] = await countQuery;
    const total = Number(countResult.count);

    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 50;
    const offset = (page - 1) * pageSize;

    let dataQuery = db.select().from(leads);
    if (whereClause) {
      // @ts-ignore
      dataQuery = dataQuery.where(whereClause);
    }
    const data = await dataQuery.orderBy(desc(leads.importedAt)).limit(pageSize).offset(offset);

    return { data, total };
  }

  async getLeadsForCampaign(tags?: string[]): Promise<Lead[]> {
    const conditions = [eq(leads.status, 'active' as any)];

    if (tags && tags.length > 0) {
      const tagConditions = tags.map(tag => sql`${tag} = ANY(${leads.tags})`);
      conditions.push(sql`(${sql.join(tagConditions, sql` OR `)})`);
    }

    const whereClause = sql.join(conditions, sql` AND `);
    return await db.select().from(leads).where(whereClause);
  }

  async deleteAllLeads(): Promise<number> {
    await db.execute(sql`DELETE FROM campaign_logs`);
    const result = await db.execute(sql`DELETE FROM leads`);
    return Number(result.rowCount || 0);
  }

  async getAllTags(): Promise<string[]> {
    const result = await db.execute(
      sql`SELECT DISTINCT unnest(tags) as tag FROM leads WHERE tags IS NOT NULL ORDER BY tag`
    );
    return (result.rows as { tag: string }[]).map(r => r.tag);
  }

  async getLead(id: number): Promise<Lead | undefined> {
    const [lead] = await db.select().from(leads).where(eq(leads.id, id));
    return lead;
  }

  async createLead(insertLead: InsertLead): Promise<Lead> {
    const [lead] = await db.insert(leads)
      .values(insertLead)
      .onConflictDoUpdate({
        target: leads.email,
        set: insertLead,
      })
      .returning();
    return lead;
  }

  async updateLead(id: number, updates: Partial<InsertLead>): Promise<Lead> {
    const [updated] = await db.update(leads)
      .set(updates)
      .where(eq(leads.id, id))
      .returning();
    return updated;
  }

  async deleteLead(id: number): Promise<void> {
    await db.delete(leads).where(eq(leads.id, id));
  }

  async bulkAction(ids: number[], action: 'delete' | 'tag' | 'status', value?: string): Promise<number> {
    if (ids.length === 0) return 0;

    if (action === 'delete') {
      const result = await db.delete(leads).where(inArray(leads.id, ids)).returning();
      return result.length;
    }

    if (action === 'status' && value) {
      const result = await db.update(leads)
        .set({ status: value })
        .where(inArray(leads.id, ids))
        .returning();
      return result.length;
    }

    if (action === 'tag' && value) {
      await db.execute(
        sql`UPDATE leads SET tags = array_append(tags, ${value}) 
            WHERE id = ANY(${ids}) AND (tags IS NULL OR NOT (${value} = ANY(tags)))`
      );
      return ids.length;
    }

    return 0;
  }

  async bulkUpsertLeads(leadsData: InsertLead[], onProgress?: (processed: number, imported: number, duplicates: number) => void): Promise<{ imported: number; duplicates: number }> {
    if (leadsData.length === 0) return { imported: 0, duplicates: 0 };

    const seen = new Map<string, InsertLead>();
    for (const lead of leadsData) {
      const key = lead.email.toLowerCase().trim();
      const existing = seen.get(key);
      if (existing) {
        seen.set(key, {
          ...existing,
          name: lead.name || existing.name,
          company: lead.company || existing.company,
          phone: lead.phone || existing.phone,
          city: lead.city || existing.city,
          state: lead.state || existing.state,
          document: lead.document || existing.document,
          tags: [...new Set([...(existing.tags || []), ...(lead.tags || [])])],
        });
      } else {
        seen.set(key, lead);
      }
    }
    const dedupedLeads = Array.from(seen.values());
    const originalCount = leadsData.length;
    const fileduplicates = originalCount - dedupedLeads.length;

    const BATCH_SIZE = 500;
    let totalImported = 0;
    let totalDuplicates = 0;

    for (let i = 0; i < dedupedLeads.length; i += BATCH_SIZE) {
      const batch = dedupedLeads.slice(i, i + BATCH_SIZE);

      const emails = batch.map(l => l.email.toLowerCase().trim());
      const existingCount = await db.select({ count: sql<number>`count(*)` })
        .from(leads)
        .where(sql`LOWER(email) = ANY(${sql`ARRAY[${sql.join(emails.map(e => sql`${e}`), sql`, `)}]`}::text[])`);
      const dupsInBatch = Number(existingCount[0]?.count || 0);

      await db.insert(leads)
        .values(batch)
        .onConflictDoUpdate({
          target: leads.email,
          set: {
            name: sql`COALESCE(NULLIF(EXCLUDED.name, ''), leads.name)`,
            company: sql`COALESCE(NULLIF(EXCLUDED.company, ''), leads.company)`,
            phone: sql`COALESCE(NULLIF(EXCLUDED.phone, ''), leads.phone)`,
            city: sql`COALESCE(NULLIF(EXCLUDED.city, ''), leads.city)`,
            state: sql`COALESCE(NULLIF(EXCLUDED.state, ''), leads.state)`,
            document: sql`COALESCE(NULLIF(EXCLUDED.document, ''), leads.document)`,
            tags: sql`(
              SELECT ARRAY(SELECT DISTINCT unnest FROM unnest(
                COALESCE(leads.tags, ARRAY[]::text[]) || COALESCE(EXCLUDED.tags, ARRAY[]::text[])
              ) WHERE unnest IS NOT NULL)
            )`,
            status: sql`EXCLUDED.status`,
          },
        });

      totalDuplicates += dupsInBatch;
      totalImported += batch.length - dupsInBatch;

      if (onProgress) {
        onProgress(Math.min(i + batch.length, dedupedLeads.length), totalImported, totalDuplicates + fileduplicates);
      }
    }

    return { imported: totalImported, duplicates: totalDuplicates + fileduplicates };
  }

  async getTemplates(): Promise<Template[]> {
    return await db.select().from(templates).orderBy(desc(templates.createdAt));
  }

  async getTemplate(id: number): Promise<Template | undefined> {
    const [template] = await db.select().from(templates).where(eq(templates.id, id));
    return template;
  }

  async createTemplate(insertTemplate: InsertTemplate): Promise<Template> {
    const [template] = await db.insert(templates).values(insertTemplate).returning();
    return template;
  }

  async updateTemplate(id: number, updates: Partial<InsertTemplate>): Promise<Template> {
    const [updated] = await db.update(templates)
      .set(updates)
      .where(eq(templates.id, id))
      .returning();
    return updated;
  }

  async deleteTemplate(id: number): Promise<void> {
    await db.delete(templates).where(eq(templates.id, id));
  }

  async getTemplateUsage(id: number): Promise<number> {
    const [result] = await db.select({ count: sql<number>`count(*)` })
      .from(campaigns)
      .where(eq(campaigns.templateId, id));
    return Number(result.count);
  }

  async getCampaigns(): Promise<Campaign[]> {
    return await db.select().from(campaigns).orderBy(desc(campaigns.createdAt));
  }

  async getCampaign(id: number): Promise<Campaign | undefined> {
    const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, id));
    return campaign;
  }

  async createCampaign(insertCampaign: InsertCampaign): Promise<Campaign> {
    const [campaign] = await db.insert(campaigns).values(insertCampaign).returning();
    return campaign;
  }

  async updateCampaign(id: number, updates: Partial<Campaign>): Promise<Campaign> {
    const [updated] = await db.update(campaigns)
      .set(updates)
      .where(eq(campaigns.id, id))
      .returning();
    return updated;
  }

  async deleteCampaign(id: number): Promise<void> {
    await db.delete(campaigns).where(eq(campaigns.id, id));
  }

  async deleteCampaignLogs(campaignId: number): Promise<void> {
    await db.delete(campaignLogs).where(eq(campaignLogs.campaignId, campaignId));
  }

  async getCampaignLogs(campaignId: number): Promise<CampaignLog[]> {
    return await db.select()
      .from(campaignLogs)
      .where(eq(campaignLogs.campaignId, campaignId))
      .orderBy(desc(campaignLogs.sentAt));
  }

  async addCampaignLog(log: Omit<CampaignLog, "id">): Promise<void> {
    const existing = await db.select()
      .from(campaignLogs)
      .where(and(
        eq(campaignLogs.campaignId, log.campaignId),
        eq(campaignLogs.email, log.email),
        eq(campaignLogs.status, 'sent')
      ))
      .limit(1);

    const alreadySent = existing.length > 0;

    await db.insert(campaignLogs).values(log);

    if (log.status === 'sent' && !alreadySent) {
      await db.execute(sql`UPDATE campaigns SET sent_count = sent_count + 1 WHERE id = ${log.campaignId}`);
    } else if (log.status === 'failed' && !alreadySent) {
      await db.execute(sql`UPDATE campaigns SET failed_count = failed_count + 1 WHERE id = ${log.campaignId}`);
    }
  }

  async deleteFailedCampaignLogs(campaignId: number): Promise<number> {
    const result = await db.execute(
      sql`DELETE FROM campaign_logs WHERE campaign_id = ${campaignId} AND status = 'failed'`
    );
    const deletedCount = Number(result.rowCount || 0);
    await db.execute(
      sql`UPDATE campaigns SET failed_count = 0 WHERE id = ${campaignId}`
    );
    return deletedCount;
  }

  async getFailedLeadsForRetry(campaignId: number): Promise<{ email: string; leadId: number | null; attemptCount: number }[]> {
    const result = await db.execute(
      sql`SELECT email, lead_id, MAX(attempt_count) as max_attempts 
          FROM campaign_logs 
          WHERE campaign_id = ${campaignId} AND status = 'failed'
          GROUP BY email, lead_id`
    );
    return (result.rows as any[]).map(r => ({
      email: r.email,
      leadId: r.lead_id,
      attemptCount: Number(r.max_attempts || 1),
    }));
  }

  async getScheduledCampaigns(): Promise<Campaign[]> {
    return await db.select().from(campaigns)
      .where(sql`${campaigns.status} = 'scheduled' AND ${campaigns.scheduledFor} IS NOT NULL AND ${campaigns.scheduledFor} <= NOW()`);
  }

  async getLeadForms(): Promise<LeadForm[]> {
    return await db.select().from(leadForms).orderBy(desc(leadForms.createdAt));
  }

  async getLeadForm(id: number): Promise<LeadForm | undefined> {
    const [form] = await db.select().from(leadForms).where(eq(leadForms.id, id));
    return form;
  }

  async getLeadFormBySlug(slug: string): Promise<LeadForm | undefined> {
    const [form] = await db.select().from(leadForms).where(eq(leadForms.slug, slug));
    return form;
  }

  async createLeadForm(insertForm: InsertLeadForm): Promise<LeadForm> {
    const [form] = await db.insert(leadForms).values(insertForm as any).returning();
    return form;
  }

  async updateLeadForm(id: number, updates: Partial<InsertLeadForm>): Promise<LeadForm> {
    const [updated] = await db.update(leadForms)
      .set(updates as any)
      .where(eq(leadForms.id, id))
      .returning();
    return updated;
  }

  async deleteLeadForm(id: number): Promise<void> {
    await db.delete(leadForms).where(eq(leadForms.id, id));
  }

  async incrementFormSubmissions(id: number): Promise<void> {
    await db.execute(sql`UPDATE lead_forms SET submissions = submissions + 1 WHERE id = ${id}`);
  }

  async getStats(): Promise<any> {
    const [leadStats] = await db.select({ count: sql<number>`count(*)` }).from(leads);
    const [templateStats] = await db.select({ count: sql<number>`count(*)` }).from(templates);
    const [campaignStats] = await db.select({ count: sql<number>`count(*)` }).from(campaigns).where(eq(campaigns.status, 'running'));
    const [sentStats] = await db.select({ total: sql<number>`sum(sent_count)` }).from(campaigns);

    const dailyStatsResult = await db.execute(
      sql`SELECT DATE(sent_at) as date, COUNT(*) as sent 
          FROM campaign_logs 
          WHERE status = 'sent' AND sent_at IS NOT NULL 
          GROUP BY DATE(sent_at) 
          ORDER BY DATE(sent_at) DESC 
          LIMIT 30`
    );

    const dailyStats = (dailyStatsResult.rows || []).map((row: any) => ({
      date: row.date ? new Date(row.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '',
      sent: Number(row.sent),
    })).reverse();

    return {
      totalLeads: Number(leadStats.count),
      totalTemplates: Number(templateStats.count),
      activeCampaigns: Number(campaignStats.count),
      totalSent: Number(sentStats.total || 0),
      dailyStats,
    };
  }
}

export const storage = new DatabaseStorage();
