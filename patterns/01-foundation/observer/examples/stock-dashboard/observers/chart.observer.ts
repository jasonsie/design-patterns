// Concrete Observer: accumulates a time-series for the line chart widget
// What makes this one different: stores a rolling price history per symbol
// and computes running min/max for the chart's Y-axis scaling.

import type { StockObserver, StockEvent } from '../types/index.js';
import { formatPrice, formatTimestamp } from '../utils/index.js';

interface DataPoint {
  readonly price: number;
  readonly timestamp: Date;
}

export class ChartObserver implements StockObserver {
  readonly name = 'Line Chart';

  private readonly seriesData: Map<string, DataPoint[]> = new Map();
  private readonly maxPoints: number;

  constructor(maxPoints = 100) {
    this.maxPoints = maxPoints;
  }

  update(event: StockEvent): void {
    if (!this.seriesData.has(event.symbol)) {
      this.seriesData.set(event.symbol, []);
    }

    const series = this.seriesData.get(event.symbol)!;
    series.push({ price: event.price, timestamp: event.timestamp });

    // Rolling window — keeps memory bounded
    if (series.length > this.maxPoints) {
      series.shift();
    }

    const prices = series.map(d => d.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);

    console.log(
      `  [Chart]    ${event.symbol.padEnd(5)}  ` +
      `data point @ ${formatTimestamp(event.timestamp)}  ` +
      `${formatPrice(event.price).padStart(10)}  ` +
      `(range: ${formatPrice(min)} – ${formatPrice(max)}, ` +
      `${series.length} pts)`
    );
  }

  getSeries(symbol: string): ReadonlyArray<DataPoint> {
    return this.seriesData.get(symbol) ?? [];
  }

  getSeriesLength(symbol: string): number {
    return this.seriesData.get(symbol)?.length ?? 0;
  }
}
