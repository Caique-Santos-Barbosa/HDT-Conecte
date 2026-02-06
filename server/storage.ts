
import { db } from "./db";
import { 
  configs, leads, templates, campaigns, campaignLogs,
  type Config, type InsertConfig,
  type Lead, type InsertLead,
  type Template, type InsertTemplate,
  type Campaign, type InsertCampaign,
  type CampaignLog
} from "@shared/schema";
import { eq, desc, sql, inArray } from "drizzle-orm";

export interface IStorage {
  // Config
  getConfig(): Promise<Config | undefined>;
  updateConfig(config: InsertConfig): Promise<Config>;
  
  // Leads
  getLeads(filters?: { search?: string; tag?: string; status?: string }): Promise<Lead[]>;
  getLead(id: number): Promise<Lead | undefined>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLead(id: number, lead: Partial<InsertLead>): Promise<Lead>;
  deleteLead(id: number): Promise<void>;
  bulkAction(ids: number[], action: 'delete' | 'tag' | 'status', value?: string): Promise<number>;
  
  // Templates
  getTemplates(): Promise<Template[]>;
  getTemplate(id: number): Promise<Template | undefined>;
  createTemplate(template: InsertTemplate): Promise<Template>;
  deleteTemplate(id: number): Promise<void>;
  
  // Campaigns
  getCampaigns(): Promise<Campaign[]>;
  getCampaign(id: number): Promise<Campaign | undefined>;
  createCampaign(campaign: InsertCampaign): Promise<Campaign>;
  updateCampaign(id: number, updates: Partial<InsertCampaign>): Promise<Campaign>;
  getCampaignLogs(campaignId: number): Promise<CampaignLog[]>;
  addCampaignLog(log: Omit<CampaignLog, "id">): Promise<void>;
  
  // Dashboard
  getStats(): Promise<any>;
}

export class DatabaseStorage implements IStorage {
  // === CONFIG ===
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

  // === LEADS ===
  async getLeads(filters?: { search?: string; tag?: string; status?: string }): Promise<Lead[]> {
    let query = db.select().from(leads);
    const conditions = [];

    if (filters?.search) {
      conditions.push(sql`(
        ${leads.name} ILIKE ${`%${filters.search}%`} OR 
        ${leads.email} ILIKE ${`%${filters.search}%`} OR
        ${leads.company} ILIKE ${`%${filters.search}%`}
      )`);
    }
    
    if (filters?.tag) {
       // Check if tag is in the array
       conditions.push(sql`${filters.tag} = ANY(${leads.tags})`);
    }
    
    if (filters?.status) {
      conditions.push(eq(leads.status, filters.status));
    }

    if (conditions.length > 0) {
      // @ts-ignore
      query = query.where(sql.join(conditions, sql` AND `));
    }
    
    return await query.orderBy(desc(leads.importedAt));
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
        set: insertLead, // Update if exists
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
      // Append tag to array using array_append, distinct to avoid dupes
      // Note: This is a bit complex in raw sql, simplier to read-update-write but slow for bulk.
      // We'll do a raw query for efficiency.
      // Drizzle specific:
      await db.execute(
        sql`UPDATE leads SET tags = array_append(tags, ${value}) 
            WHERE id IN ${ids} AND NOT (${value} = ANY(tags))`
      );
      return ids.length;
    }
    
    return 0;
  }

  // === TEMPLATES ===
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

  async deleteTemplate(id: number): Promise<void> {
    await db.delete(templates).where(eq(templates.id, id));
  }

  // === CAMPAIGNS ===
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

  async updateCampaign(id: number, updates: Partial<InsertCampaign>): Promise<Campaign> {
    const [updated] = await db.update(campaigns)
      .set(updates)
      .where(eq(campaigns.id, id))
      .returning();
    return updated;
  }
  
  async getCampaignLogs(campaignId: number): Promise<CampaignLog[]> {
    return await db.select()
      .from(campaignLogs)
      .where(eq(campaignLogs.campaignId, campaignId))
      .orderBy(desc(campaignLogs.sentAt));
  }
  
  async addCampaignLog(log: Omit<CampaignLog, "id">): Promise<void> {
    await db.insert(campaignLogs).values(log);
    
    // Update aggregate stats on campaign
    if (log.status === 'sent') {
      await db.execute(sql`UPDATE campaigns SET sent_count = sent_count + 1 WHERE id = ${log.campaignId}`);
    } else if (log.status === 'failed') {
      await db.execute(sql`UPDATE campaigns SET failed_count = failed_count + 1 WHERE id = ${log.campaignId}`);
    }
  }

  async getStats(): Promise<any> {
    const [leadStats] = await db.select({ count: sql<number>`count(*)` }).from(leads);
    const [templateStats] = await db.select({ count: sql<number>`count(*)` }).from(templates);
    const [campaignStats] = await db.select({ count: sql<number>`count(*)` }).from(campaigns).where(eq(campaigns.status, 'running'));
    
    // Total sent (sum of all campaigns sent_count)
    const [sentStats] = await db.select({ total: sql<number>`sum(sent_count)` }).from(campaigns);

    return {
      totalLeads: Number(leadStats.count),
      totalTemplates: Number(templateStats.count),
      activeCampaigns: Number(campaignStats.count),
      totalSent: Number(sentStats.total || 0),
      dailyStats: [], // Implement if needed with group by date
    };
  }
}

export const storage = new DatabaseStorage();
