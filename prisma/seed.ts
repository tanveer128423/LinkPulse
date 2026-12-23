import { PrismaClient, LinkCategory } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

async function main() {
  const demoEmail = "demo@linkpulse.app";
  const passwordHash = await bcrypt.hash("DemoPass123!", 10);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      email: demoEmail,
      name: "Alex Morgan",
      passwordHash,
    },
  });

  const existingCount = await prisma.shortLink.count({
    where: { userId: user.id },
  });

  if (existingCount > 0) {
    console.log(`Seed skipped: ${existingCount} links already exist for ${demoEmail}.`);
    return;
  }

  const samples: Array<{
    shortCode: string;
    originalUrl: string;
    title: string;
    category: LinkCategory;
    visitCount: number;
    expiresAt: Date | null;
    createdAt: Date;
    recentClicks: number;
  }> = [
    {
      shortCode: "q1Lnch1",
      originalUrl: "https://example.com/campaigns/q1-product-launch?utm_source=linkedin&utm_medium=social",
      title: "Q1 Product Launch Page",
      category: LinkCategory.CAMPAIGN,
      visitCount: 2410,
      expiresAt: daysFromNow(3),
      createdAt: daysFromNow(-21),
      recentClicks: 42,
    },
    {
      shortCode: "apiDocs",
      originalUrl: "https://example.com/docs/getting-started/quickstart-guide",
      title: "Developer Quickstart Docs",
      category: LinkCategory.DOCUMENTATION,
      visitCount: 1185,
      expiresAt: null,
      createdAt: daysFromNow(-45),
      recentClicks: 28,
    },
    {
      shortCode: "webnr26",
      originalUrl: "https://example.com/events/growth-marketing-webinar-registration",
      title: "Growth Webinar Signup",
      category: LinkCategory.MARKETING,
      visitCount: 842,
      expiresAt: daysFromNow(5),
      createdAt: daysFromNow(-12),
      recentClicks: 19,
    },
    {
      shortCode: "twThrd9",
      originalUrl: "https://example.com/blog/how-we-scaled-link-attribution",
      title: "Engineering Blog Thread",
      category: LinkCategory.SOCIAL,
      visitCount: 396,
      expiresAt: null,
      createdAt: daysFromNow(-9),
      recentClicks: 7,
    },
    {
      shortCode: "prcg26a",
      originalUrl: "https://example.com/pricing?plan=team&ref=email",
      title: "Team Pricing Newsletter",
      category: LinkCategory.MARKETING,
      visitCount: 214,
      expiresAt: daysFromNow(18),
      createdAt: daysFromNow(-15),
      recentClicks: 4,
    },
    {
      shortCode: "flshSl2",
      originalUrl: "https://example.com/promotions/spring-flash-sale",
      title: "Spring Flash Sale",
      category: LinkCategory.CAMPAIGN,
      visitCount: 530,
      expiresAt: daysFromNow(-4),
      createdAt: daysFromNow(-30),
      recentClicks: 0,
    },
    {
      shortCode: "betaInv",
      originalUrl: "https://example.com/beta/early-access-signup",
      title: "Closed Beta Invite",
      category: LinkCategory.CAMPAIGN,
      visitCount: 94,
      expiresAt: daysFromNow(-11),
      createdAt: daysFromNow(-40),
      recentClicks: 0,
    },
    {
      shortCode: "socBio1",
      originalUrl: "https://example.com/social/instagram-link-in-bio",
      title: "Instagram Bio Hub",
      category: LinkCategory.SOCIAL,
      visitCount: 0,
      expiresAt: null,
      createdAt: daysFromNow(-3),
      recentClicks: 0,
    },
    {
      shortCode: "sdkV2rl",
      originalUrl: "https://example.com/docs/sdk/v2-migration-checklist",
      title: "SDK v2 Migration Guide",
      category: LinkCategory.DOCUMENTATION,
      visitCount: 0,
      expiresAt: daysFromNow(6),
      createdAt: daysFromNow(-2),
      recentClicks: 0,
    },
    {
      shortCode: "partnr9",
      originalUrl: "https://example.com/partners/co-marketing-kit",
      title: "Partner Co-Marketing Kit",
      category: LinkCategory.OTHER,
      visitCount: 0,
      expiresAt: daysFromNow(30),
      createdAt: daysFromNow(-1),
      recentClicks: 0,
    },
  ];

  const referrers = ["linkedin.com", "x.com", "slack.com", "google.com", null];

  for (const item of samples) {
    const link = await prisma.shortLink.create({
      data: {
        userId: user.id,
        shortCode: item.shortCode,
        originalUrl: item.originalUrl,
        title: item.title,
        category: item.category,
        visitCount: item.visitCount,
        expiresAt: item.expiresAt,
        createdAt: item.createdAt,
        lastVisitedAt: item.recentClicks > 0 ? hoursAgo(2) : item.visitCount > 0 ? daysFromNow(-5) : null,
      },
    });

    if (item.recentClicks > 0) {
      await prisma.clickEvent.createMany({
        data: Array.from({ length: item.recentClicks }, (_, idx) => ({
          linkId: link.id,
          visitedAt: hoursAgo(Math.max(1, (idx * 3) % 150)),
          referrerDomain: referrers[idx % referrers.length] ?? null,
        })),
      });
    }
  }

  console.log(`Seeded demo account (${demoEmail} / DemoPass123!) with ${samples.length} links.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
