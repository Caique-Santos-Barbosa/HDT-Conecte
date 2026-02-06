
import { db } from "../server/db";
import { configs, leads, templates, campaigns, campaignLogs } from "../shared/schema";

async function seed() {
  console.log("Seeding database...");

  // 1. Configs
  await db.insert(configs).values({
    method: 'smtp',
    senderEmail: 'marketing@example.com',
    senderName: 'Marketing Team',
    smtpPassword: 'password123', // Dummy
  }).onConflictDoNothing();

  // 2. Leads
  await db.insert(leads).values([
    { name: 'Alice Smith', email: 'alice@example.com', company: 'Tech Corp', tags: ['vip', 'feb-webinar'], status: 'active' },
    { name: 'Bob Jones', email: 'bob@example.com', company: 'Biz Inc', tags: ['prospect'], status: 'active' },
    { name: 'Charlie Day', email: 'charlie@example.com', company: 'Retail Co', tags: ['inactive'], status: 'inactive' },
  ]).onConflictDoNothing();

  // 3. Templates
  await db.insert(templates).values([
    {
      name: 'Welcome Email',
      subject: 'Welcome to our platform, {{name}}!',
      htmlContent: `
        <!DOCTYPE html>
        <html>
        <head><style>body { font-family: sans-serif; }</style></head>
        <body>
          <h1>Welcome, {{name}}!</h1>
          <p>We are glad to have you at {{company}}.</p>
          <p>Best,<br>The Team</p>
        </body>
        </html>
      `
    },
    {
      name: 'Monthly Newsletter',
      subject: 'February Updates',
      htmlContent: '<h1>News</h1><p>Here is what is happening...</p>'
    }
  ]).onConflictDoNothing();

  // 4. Campaigns
  const [template] = await db.select().from(templates).limit(1);
  if (template) {
    await db.insert(campaigns).values([
      {
        name: 'Onboarding Campaign',
        templateId: template.id,
        subject: 'Welcome Aboard',
        status: 'completed',
        totalLeads: 100,
        sentCount: 98,
        failedCount: 2,
        batchSize: 50,
        batchInterval: 30,
      },
      {
        name: 'Webinar Invite',
        templateId: template.id,
        subject: 'Join us live',
        status: 'draft',
        totalLeads: 0,
        sentCount: 0,
        failedCount: 0,
      }
    ]).onConflictDoNothing();
  }

  console.log("Seeding complete!");
}

seed().catch(console.error);
