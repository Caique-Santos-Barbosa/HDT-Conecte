
import { z } from 'zod';
import { 
  insertConfigSchema, 
  insertLeadSchema, 
  insertTemplateSchema, 
  insertCampaignSchema,
  insertLeadFormSchema,
  configs, leads, templates, campaigns, campaignLogs, leadForms
} from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  // === CONFIGS ===
  config: {
    get: {
      method: 'GET' as const,
      path: '/api/config',
      responses: {
        200: z.custom<typeof configs.$inferSelect>(),
        404: z.null(), // No config set yet
      }
    },
    update: {
      method: 'POST' as const,
      path: '/api/config',
      input: insertConfigSchema,
      responses: {
        200: z.custom<typeof configs.$inferSelect>(),
        400: errorSchemas.validation,
      }
    },
    test: {
      method: 'POST' as const,
      path: '/api/config/test',
      responses: {
        200: z.object({ success: z.boolean(), message: z.string() }),
        400: errorSchemas.validation,
        500: errorSchemas.internal,
      }
    }
  },

  // === LEADS ===
  leads: {
    list: {
      method: 'GET' as const,
      path: '/api/leads',
      input: z.object({
        search: z.string().optional(),
        tag: z.string().optional(),
        status: z.string().optional(),
        page: z.coerce.number().optional(),
        pageSize: z.coerce.number().optional(),
      }).optional(),
      responses: {
        200: z.object({
          data: z.array(z.custom<typeof leads.$inferSelect>()),
          total: z.number(),
          page: z.number(),
          pageSize: z.number(),
        }),
      }
    },
    create: {
      method: 'POST' as const,
      path: '/api/leads',
      input: insertLeadSchema,
      responses: {
        201: z.custom<typeof leads.$inferSelect>(),
        400: errorSchemas.validation,
      }
    },
    update: {
      method: 'PUT' as const,
      path: '/api/leads/:id',
      input: insertLeadSchema.partial(),
      responses: {
        200: z.custom<typeof leads.$inferSelect>(),
        404: errorSchemas.notFound,
      }
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/leads/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      }
    },
    bulk: {
      method: 'POST' as const,
      path: '/api/leads/bulk',
      input: z.object({
        ids: z.array(z.number()),
        action: z.enum(['delete', 'tag', 'status']),
        value: z.string().optional(),
      }),
      responses: {
        200: z.object({ count: z.number() }),
      }
    },
    // File import endpoint logic is handled via multer/form-data, 
    // but we define the response structure here
    import: {
      method: 'POST' as const,
      path: '/api/leads/import',
      // input: FormData (handled in implementation)
      responses: {
        200: z.object({ imported: z.number(), duplicates: z.number(), errors: z.array(z.string()) }),
      }
    },
    tags: {
      method: 'GET' as const,
      path: '/api/leads/tags',
      responses: {
        200: z.array(z.string()),
      }
    },
    count: {
      method: 'GET' as const,
      path: '/api/leads/count',
      input: z.object({
        tags: z.string().optional(),
      }).optional(),
      responses: {
        200: z.object({ count: z.number() }),
        500: errorSchemas.internal,
      }
    }
  },

  // === TEMPLATES ===
  templates: {
    list: {
      method: 'GET' as const,
      path: '/api/templates',
      responses: {
        200: z.array(z.custom<typeof templates.$inferSelect>()),
      }
    },
    create: {
      method: 'POST' as const,
      path: '/api/templates',
      input: insertTemplateSchema,
      responses: {
        201: z.custom<typeof templates.$inferSelect>(),
      }
    },
    get: {
      method: 'GET' as const,
      path: '/api/templates/:id',
      responses: {
        200: z.custom<typeof templates.$inferSelect>(),
        404: errorSchemas.notFound,
      }
    },
    update: {
      method: 'PUT' as const,
      path: '/api/templates/:id',
      input: insertTemplateSchema.partial(),
      responses: {
        200: z.custom<typeof templates.$inferSelect>(),
      }
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/templates/:id',
      responses: {
        204: z.void(),
      }
    }
  },

  // === CAMPAIGNS ===
  campaigns: {
    list: {
      method: 'GET' as const,
      path: '/api/campaigns',
      responses: {
        200: z.array(z.custom<typeof campaigns.$inferSelect>()),
      }
    },
    create: {
      method: 'POST' as const,
      path: '/api/campaigns',
      input: insertCampaignSchema,
      responses: {
        201: z.custom<typeof campaigns.$inferSelect>(),
      }
    },
    get: {
      method: 'GET' as const,
      path: '/api/campaigns/:id',
      responses: {
        200: z.object({
          campaign: z.custom<typeof campaigns.$inferSelect>(),
          logs: z.array(z.custom<typeof campaignLogs.$inferSelect>()),
        }),
        404: errorSchemas.notFound,
      }
    },
    update: {
      method: 'PUT' as const,
      path: '/api/campaigns/:id',
      input: insertCampaignSchema.partial(),
      responses: {
        200: z.custom<typeof campaigns.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      }
    },
    action: {
      method: 'POST' as const,
      path: '/api/campaigns/:id/:action', // action: start, pause, cancel
      responses: {
        200: z.custom<typeof campaigns.$inferSelect>(),
      }
    }
  },

  // === LEAD FORMS ===
  leadForms: {
    list: {
      method: 'GET' as const,
      path: '/api/lead-forms',
      responses: {
        200: z.array(z.custom<typeof leadForms.$inferSelect>()),
      }
    },
    create: {
      method: 'POST' as const,
      path: '/api/lead-forms',
      input: insertLeadFormSchema,
      responses: {
        201: z.custom<typeof leadForms.$inferSelect>(),
      }
    },
    get: {
      method: 'GET' as const,
      path: '/api/lead-forms/:id',
      responses: {
        200: z.custom<typeof leadForms.$inferSelect>(),
        404: errorSchemas.notFound,
      }
    },
    update: {
      method: 'PUT' as const,
      path: '/api/lead-forms/:id',
      input: insertLeadFormSchema.partial(),
      responses: {
        200: z.custom<typeof leadForms.$inferSelect>(),
      }
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/lead-forms/:id',
      responses: {
        204: z.void(),
      }
    },
    publicGet: {
      method: 'GET' as const,
      path: '/api/f/:slug',
      responses: {
        200: z.custom<typeof leadForms.$inferSelect>(),
        404: errorSchemas.notFound,
      }
    },
    publicSubmit: {
      method: 'POST' as const,
      path: '/api/f/:slug',
      input: z.object({
        name: z.string().optional(),
        email: z.string().email(),
        phone: z.string().optional(),
        company: z.string().optional(),
        howFound: z.string().optional(),
      }),
      responses: {
        201: z.object({ success: z.boolean(), message: z.string() }),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      }
    },
  },

  // === DASHBOARD ===
  dashboard: {
    stats: {
      method: 'GET' as const,
      path: '/api/dashboard/stats',
      responses: {
        200: z.object({
          totalLeads: z.number(),
          totalTemplates: z.number(),
          activeCampaigns: z.number(),
          totalSent: z.number(),
          dailyStats: z.array(z.object({ date: z.string(), sent: z.number() })),
        }),
      }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
