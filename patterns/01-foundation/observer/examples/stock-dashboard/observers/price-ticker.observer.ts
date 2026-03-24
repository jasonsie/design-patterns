// Concrete Observer: displays a scrolling price ticker with directional arrows
// What makes this one different: formats each tick as a human-readable price
// line with direction indicator (▲/▼) and tracks cumulative tick count.

import type { StockObserver, StockEvent } from '../types/index.js';
import { formatPrice, formatChange, directionArrow } from '../utils/index.js';

export class PriceTickerObserver implements StockObserver {
  readonly name = 'Price Ticker';

  private tickCount = 0;
  private lastPrices: Map<string, number> = new Map();

  update(event: StockEvent): void {
    this.tickCount++;
    this.lastPrices.set(event.symbol, event.price);

    const arrow = directionArrow(event.direction);
    const change = formatChange(event.changePercent, event.changeDollars);

    console.log(
      `  [Ticker #${String(this.tickCount).padStart(2, '0')}]  ` +
      `${event.symbol.padEnd(5)}  ${arrow}  ` +
      `${formatPrice(event.price).padStart(10)}  ${change}`
    );
  }

  getTickCount(): number {
    return this.tickCount;
  }

  getLastPrice(symbol: string): number | undefined {
    return this.lastPrices.get(symbol);
  }
}
