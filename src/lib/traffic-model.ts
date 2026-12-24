export type TrafficBin = { visits: number; links: number };

export interface TrafficSegment {
  links: number;
  visitedLinks: number;
  visits: number;
  total: number;
  minimum: number;
}

// Exact one-dimensional k-means clustering over a visit-frequency histogram.
// A sorted optimal 2-cluster partition has a single boundary; weighted prefix sums
// maximize between-cluster variance without expanding rows per click event.
export function segmentTraffic(histogram: TrafficBin[]): TrafficSegment | null {
  const bins = [...histogram]
    .filter((bin) => bin.links > 0 && bin.visits > 0)
    .sort((a, b) => a.visits - b.visits);

  const count = bins.reduce((sum, b) => sum + b.links, 0);
  const total = bins.reduce((sum, b) => sum + b.links * b.visits, 0);

  if (count < 5 || bins.length < 2 || total < 20) {
    return null;
  }

  let leftCount = 0;
  let leftSum = 0;
  let bestScore = -1;
  let best: (TrafficSegment & { low: number; high: number }) | null = null;

  for (const bin of bins.slice(0, -1)) {
    leftCount += bin.links;
    leftSum += bin.visits * bin.links;
    const rightCount = count - leftCount;
    const lowMean = leftSum / leftCount;
    const highMean = (total - leftSum) / rightCount;
    const score = leftCount * rightCount * (highMean - lowMean) ** 2;

    if (score > bestScore) {
      bestScore = score;
      best = {
        links: rightCount,
        visitedLinks: count,
        visits: total - leftSum,
        total,
        minimum: bin.visits + 1,
        low: lowMean,
        high: highMean,
      };
    }
  }

  if (!best || best.high < 2 * best.low) {
    return null;
  }

  return {
    links: best.links,
    visitedLinks: best.visitedLinks,
    visits: best.visits,
    total: best.total,
    minimum: best.minimum,
  };
}
