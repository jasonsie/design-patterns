/**
 * StockFeedService — the ConcreteSubject.
 *
 * Responsibilities:
 *   1. Maintain the registered observer list
 *   2. Hold current stock prices (the Subject's state)
 *   3. Compute event deltas and call notify() on every price update
 *
 * What the Subject does NOT know:
 *   - What any observer does with the event
 *   - How many observers are registered at any given time
 *   - Whether observers are charts, tickers, alerts, or anything else
 *
 * This class imports only from types/ — never from observers/.
 * That import direction guarantees zero coupling to concrete observers.
 */

import type {
  StockSubject,
  StockObserver,
  StockEvent,
  StockPrice,
  TickDirection,
} from '../types/index.js';

export class StockFeedService implements StockSubject {
  // The observer registry — the heart of the pattern
  private readonly observers: StockObserver[] = [];

  // Internal state: current prices indexed by symbol
  private readonly prices: Map<string, StockPrice> = new Map();

  // ── Observer Management ────────────────────────────────────────────────────

  subscribe(observer: StockObserver): void {
    if (this.observers.includes(observer)) {
      return; // Idempotent — same observer cannot be double-registered
    }
    this.observers.push(observer);
    console.log(
      `  [StockFeed] + Subscribed: "${observer.name}"  ` +
      `(${this.observers.length} observer${this.observers.length === 1 ? '' : 's'} active)`
    );
  }

  unsubscribe(observer: StockObserver): void {
    const idx = this.observers.indexOf(observer);
    if (idx === -1) return;
    this.observers.splice(idx, 1);
    console.log(
      `  [StockFeed] - Unsubscribed: "${observer.name}"  ` +
      `(${this.observers.length} observer${this.observers.length === 1 ? '' : 's'} active)`
    );
  }

  /**
   * notify() — the broadcast loop.
   *
   * Snapshots the observer list before iterating to guard against mutations
   * that occur if an observer calls subscribe/unsubscribe during its update().
   */
  notify(event: StockEvent): void {
    const snapshot = [...this.observers];
    for (const observer of snapshot) {
      observer.update(event);
    }
  }

  // ── State Mutation (triggers notification) ─────────────────────────────────

  /**
   * updatePrice() — the primary state mutation method.
   *
   * Computes the full event delta from current state and the new price,
   * stores the new state, then broadcasts via notify().
   *
   * Every call to this method causes ALL registered observers to be notified.
   * The order of notification is the order of subscription.
   */
  updatePrice(symbol: string, priceUsd: number, volume: number): void {
    const previous = this.prices.get(symbol);
    const previousPrice = previous?.price ?? priceUsd;

    const changeDollars = priceUsd - previousPrice;
    const changePercent =
      previousPrice === 0
        ? 0
        : (changeDollars / previousPrice) * 100;

    const direction: TickDirection =
      changeDollars > 0 ? 'up' : changeDollars < 0 ? 'down' : 'flat';

    const now = new Date();
    const newState: StockPrice = {
      symbol,
      price: priceUsd,
      volume,
      lastUpdated: now,
    };
    this.prices.set(symbol, newState);

    const event: StockEvent = {
      symbol,
      price: priceUsd,
      previousPrice,
      changePercent,
      changeDollars,
      volume,
      timestamp: now,
      direction,
    };

    // State is updated — now broadcast to all observers
    this.notify(event);
  }

  // ── State Queries (read-only) ──────────────────────────────────────────────

  getPrice(symbol: string): Readonly<StockPrice> | undefined {
    return this.prices.get(symbol);
  }

  getAllPrices(): ReadonlyMap<string, StockPrice> {
    return this.prices;
  }

  getObserverCount(): number {
    return this.observers.length;
  }

  getObserverNames(): string[] {
    return this.observers.map(o => o.name);
  }
}
