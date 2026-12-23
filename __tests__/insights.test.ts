import { describe, expect, it } from "vitest";
import { buildInsightItems } from "@/services/insights.service";

describe("buildInsightItems", () => {
  it("handles empty workspace without NaN or division by zero", () => {
    const items = buildInsightItems({
      totalUrls: 0,
      neverOpenedCount: 0,
      expiringWithin7Days: 0,
      topLink: null,
      weeklyTotalClicks: 0,
      topThreeWeeklyClicks: 0,
      topThreeWeeklyLinkCount: 0,
    });

    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe("getting-started");
  });

  it("computes accurate percentages and actionable queries for populated data", () => {
    const items = buildInsightItems({
      totalUrls: 10,
      neverOpenedCount: 4,
      expiringWithin7Days: 3,
      topLink: { title: "Launch Page", shortCode: "lnch123", visitCount: 2400 },
      weeklyTotalClicks: 100,
      topThreeWeeklyClicks: 82,
      topThreeWeeklyLinkCount: 3,
    });

    const traffic = items.find((i) => i.id === "weekly-concentration");
    const expiring = items.find((i) => i.id === "expiring-soon");
    const top = items.find((i) => i.id === "top-link");
    const unused = items.find((i) => i.id === "never-opened");

    expect(traffic?.metric).toBe("82%");
    expect(traffic?.actionLabel).toBe("View all-time top");
    expect(expiring?.metric).toBe("3");
    expect(expiring?.actionQuery?.expiringSoon).toBe(true);
    expect(top?.metric).toBe("2,400");
    expect(unused?.metric).toBe("40%");
    expect(unused?.severity).toBe("warning");
  });

  it("handles links that exist but have zero visits gracefully", () => {
    const items = buildInsightItems({
      totalUrls: 5,
      neverOpenedCount: 5,
      expiringWithin7Days: 0,
      topLink: { title: null, shortCode: "abc1234", visitCount: 0 },
      weeklyTotalClicks: 0,
      topThreeWeeklyClicks: 0,
      topThreeWeeklyLinkCount: 0,
    });

    const traffic = items.find((i) => i.id === "weekly-concentration");
    const unused = items.find((i) => i.id === "never-opened");
    expect(traffic?.metric).toBe("0");
    expect(unused?.metric).toBe("100%");
  });
});
