/**
 * Observer Pattern — Stock Price Dashboard Domain
 *
 * Intent (GoF): Define a one-to-many dependency between objects so that when
 * one object changes state, all its dependents are notified and updated
 * automatically.
 *
 * Participants:
 *   - StockSubject       : the Subject interface
 *   - StockObserver      : the Observer interface
 *   - StockFeed          : ConcreteSubject — maintains state and observer list
 *   - PriceTickerObserver,
 *     ChartObserver,
 *     AlertObserver,
 *     PortfolioObserver  : ConcreteObserver classes
 */

// ─── Domain Value Objects ─────────────────────────────────────────────────────

export interface StockPrice {
  readonly symbol: string;
  readonly price: number;        // Current price in USD cents
  readonly volume: number;       // Shares traded
  readonly lastUpdated: Date;
}

export interface StockEvent {
  readonly symbol: string;
  readonly price: number;
  readonly previousPrice: number;
  readonly changePercent: number; // e.g., +2.35 means +2.35%
  readonly volume: number;
  readonly timestamp: Date;
}

// ─── Observer Interface ───────────────────────────────────────────────────────

/**
 * StockObserver — the Observer interface.
 *
 * Every concrete observer must implement this contract.
 * The Subject calls update() without knowing what the observer will do with it.
 */
export interface StockObserver {
  /** Human-readable name used for logging */
  readonly name: string;

  /**
   * Called by the Subject when stock state changes.
   * Receives the full event payload (push model).
   */
  update(event: StockEvent): void;
}

// ─── Subject Interface ────────────────────────────────────────────────────────

/**
 * StockSubject — the Subject interface.
 *
 * Defines the minimal contract for managing observers.
 * ConcreteSubject extends this with domain-specific state.
 */
export interface StockSubject {
  subscribe(observer: StockObserver): void;
  unsubscribe(observer: StockObserver): void;
  notify(event: StockEvent): void;
}

// ─── Concrete Subject ─────────────────────────────────────────────────────────

/**
 * StockFeed — the ConcreteSubject.
 *
 * Responsibilities:
 *   1. Maintain a registry of observers
 *   2. Hold current stock prices (the state)
 *   3. Call notify() whenever state changes
 *
 * Critical: StockFeed imports NO concrete observer classes.
 * It depends only on the StockObserver interface.
 */
export class StockFeed implements StockSubject {
  // The observer registry — the heart of the Observer pattern
  private readonly observers: StockObserver[] = [];

  // Internal state: current prices indexed by symbol
  private readonly prices: Map<string, StockPrice> = new Map();

  subscribe(observer: StockObserver): void {
    if (this.observers.includes(observer)) {
      console.log(`  [StockFeed] Observer "${observer.name}" already subscribed — skipping`);
      return;
    }
    this.observers.push(observer);
    console.log(`  [StockFeed] + Subscribed: "${observer.name}" (total: ${this.observers.length})`);
  }

  unsubscribe(observer: StockObserver): void {
    const idx = this.observers.indexOf(observer);
    if (idx === -1) {
      console.log(`  [StockFeed] Observer "${observer.name}" not found — skipping`);
      return;
    }
    this.observers.splice(idx, 1);
    console.log(`  [StockFeed] - Unsubscribed: "${observer.name}" (total: ${this.observers.length})`);
  }

  /**
   * notify() — the broadcast.
   *
   * Iterates ALL registered observers and calls update() on each.
   * Order is subscription order. Each observer receives the same event.
   * Subject has no knowledge of what observers will do with it.
   */
  notify(event: StockEvent): void {
    // Snapshot the list to guard against subscription mutations during iteration
    const snapshot = [...this.observers];
    for (const observer of snapshot) {
      observer.update(event);
    }
  }

  /**
   * updatePrice() — the state mutation that triggers the broadcast.
   *
   * This is how the outside world pushes new market data into the feed.
   * Every call computes the delta and fires notify() automatically.
   */
  updatePrice(symbol: string, priceUsd: number, volume: number): void {
    const previous = this.prices.get(symbol);
    const previousPrice = previous?.price ?? priceUsd;
    const changePercent =
      previousPrice === 0
        ? 0
        : ((priceUsd - previousPrice) / previousPrice) * 100;

    const now = new Date();
    const price: StockPrice = { symbol, price: priceUsd, volume, lastUpdated: now };
    this.prices.set(symbol, price);

    const event: StockEvent = {
      symbol,
      price: priceUsd,
      previousPrice,
      changePercent,
      volume,
      timestamp: now,
    };

    // State updated — broadcast to all observers
    this.notify(event);
  }

  getPrice(symbol: string): StockPrice | undefined {
    return this.prices.get(symbol);
  }

  getObserverCount(): number {
    return this.observers.length;
  }
}

// ─── Concrete Observers ───────────────────────────────────────────────────────

/**
 * PriceTickerObserver — displays a running price with directional arrow.
 *
 * What makes this one different: formats price with direction indicator (▲/▼)
 * and tracks how many ticks it has received.
 */
export class PriceTickerObserver implements StockObserver {
  readonly name = 'Price Ticker';
  private tickCount = 0;

  update(event: StockEvent): void {
    this.tickCount++;
    const direction = event.changePercent >= 0 ? '▲' : '▼';
    const sign = event.changePercent >= 0 ? '+' : '';
    console.log(
      `  [Ticker #${this.tickCount}] ${event.symbol}  ` +
      `$${event.price.toFixed(2)}  ` +
      `${direction} ${sign}${event.changePercent.toFixed(2)}%`
    );
  }

  getTickCount(): number {
    return this.tickCount;
  }
}

/**
 * ChartObserver — records price history for the line chart.
 *
 * What makes this one different: accumulates a time-series of price points
 * rather than reacting to each tick in isolation.
 */
export class ChartObserver implements StockObserver {
  readonly name = 'Line Chart';
  private readonly history: Array<{ price: number; time: Date }> = [];

  update(event: StockEvent): void {
    this.history.push({ price: event.price, time: event.timestamp });
    console.log(
      `  [Chart] ${event.symbol} data point added — ` +
      `series length: ${this.history.length}  ` +
      `(range: $${Math.min(...this.history.map(h => h.price)).toFixed(2)} – ` +
      `$${Math.max(...this.history.map(h => h.price)).toFixed(2)})`
    );
  }

  getHistory(): ReadonlyArray<{ price: number; time: Date }> {
    return this.history;
  }
}

/**
 * AlertObserver — fires alerts when price moves exceed a threshold.
 *
 * What makes this one different: stateful threshold logic. Only reacts
 * when the magnitude of the move exceeds the configured threshold.
 */
export class AlertObserver implements StockObserver {
  readonly name = 'Alert System';
  private readonly alertLog: string[] = [];

  constructor(private readonly thresholdPercent: number = 1.0) {}

  update(event: StockEvent): void {
    if (Math.abs(event.changePercent) >= this.thresholdPercent) {
      const direction = event.changePercent > 0 ? 'SURGED' : 'DROPPED';
      const msg =
        `ALERT: ${event.symbol} ${direction} ` +
        `${Math.abs(event.changePercent).toFixed(2)}% ` +
        `(threshold: ${this.thresholdPercent}%)`;
      this.alertLog.push(msg);
      console.log(`  [Alert] *** ${msg} ***`);
    } else {
      console.log(
        `  [Alert] ${event.symbol} move ${event.changePercent.toFixed(2)}% — ` +
        `below threshold (${this.thresholdPercent}%), no alert`
      );
    }
  }

  getAlertLog(): ReadonlyArray<string> {
    return this.alertLog;
  }
}

/**
 * PortfolioObserver — recalculates P&L when prices change.
 *
 * What makes this one different: holds a position (shares owned) and
 * computes unrealized gain/loss on each price tick.
 */
export class PortfolioObserver implements StockObserver {
  readonly name = 'Portfolio Summary';
  private unrealizedPnL = 0;

  constructor(
    private readonly symbol: string,
    private readonly sharesHeld: number,
    private readonly avgCostBasis: number  // price paid per share
  ) {}

  update(event: StockEvent): void {
    if (event.symbol !== this.symbol) return;

    this.unrealizedPnL = (event.price - this.avgCostBasis) * this.sharesHeld;
    const sign = this.unrealizedPnL >= 0 ? '+' : '';
    console.log(
      `  [Portfolio] ${this.symbol}  ` +
      `${this.sharesHeld} shares @ avg $${this.avgCostBasis.toFixed(2)}  ` +
      `→ P&L: ${sign}$${this.unrealizedPnL.toFixed(2)}`
    );
  }

  getUnrealizedPnL(): number {
    return this.unrealizedPnL;
  }
}

// ─── Functional Variant (EventEmitter-style) ──────────────────────────────────

/**
 * Functional Observer — the modern TypeScript/JS idiom.
 *
 * Instead of a class hierarchy, observers are plain functions (listeners).
 * The Subject is a typed event emitter. Each on() call returns an
 * unsubscribe function — the closure captures the reference, making
 * cleanup trivial and avoiding the need to hold observer references.
 *
 * This is how React hooks, RxJS, and DOM events work under the hood.
 */

type StockEventListener = (event: StockEvent) => void;

export class FunctionalStockFeed {
  // Map of symbol → set of listeners (per-symbol subscriptions)
  private readonly symbolListeners: Map<string, Set<StockEventListener>> = new Map();
  // Global listeners — receive all events regardless of symbol
  private readonly globalListeners: Set<StockEventListener> = new Set();
  private readonly prices: Map<string, StockPrice> = new Map();

  /**
   * Subscribe to a specific stock symbol.
   * Returns an unsubscribe function (closure pattern).
   */
  on(symbol: string, listener: StockEventListener): () => void {
    if (!this.symbolListeners.has(symbol)) {
      this.symbolListeners.set(symbol, new Set());
    }
    this.symbolListeners.get(symbol)!.add(listener);

    // Return the unsubscribe function — the caller controls the lifecycle
    return () => {
      this.symbolListeners.get(symbol)?.delete(listener);
    };
  }

  /**
   * Subscribe to ALL stock events (global feed).
   * Returns an unsubscribe function.
   */
  onAny(listener: StockEventListener): () => void {
    this.globalListeners.add(listener);
    return () => {
      this.globalListeners.delete(listener);
    };
  }

  updatePrice(symbol: string, priceUsd: number, volume: number): void {
    const previous = this.prices.get(symbol);
    const previousPrice = previous?.price ?? priceUsd;
    const changePercent =
      previousPrice === 0 ? 0 : ((priceUsd - previousPrice) / previousPrice) * 100;

    const now = new Date();
    this.prices.set(symbol, { symbol, price: priceUsd, volume, lastUpdated: now });

    const event: StockEvent = {
      symbol,
      price: priceUsd,
      previousPrice,
      changePercent,
      volume,
      timestamp: now,
    };

    // Notify symbol-specific listeners
    this.symbolListeners.get(symbol)?.forEach(fn => fn(event));

    // Notify global listeners
    this.globalListeners.forEach(fn => fn(event));
  }
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

function separator(label: string): void {
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`  ${label}`);
  console.log('─'.repeat(60));
}

async function main(): Promise<void> {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║   Observer Pattern — Stock Dashboard Demo               ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  // ── OOP Variant ─────────────────────────────────────────────────────────────
  separator('OOP Variant: StockFeed + concrete observers');

  const feed = new StockFeed();

  const ticker = new PriceTickerObserver();
  const chart = new ChartObserver();
  const alert = new AlertObserver(1.5);       // Alert on ≥1.5% moves
  const portfolio = new PortfolioObserver('AAPL', 100, 180.00); // 100 shares @ $180

  feed.subscribe(ticker);
  feed.subscribe(chart);
  feed.subscribe(alert);
  feed.subscribe(portfolio);

  separator('Tick 1: AAPL opens at $182.50 (+1.39% from $180)');
  feed.updatePrice('AAPL', 182.50, 1_200_000);

  separator('Tick 2: AAPL dips to $181.00 (-0.82%)');
  feed.updatePrice('AAPL', 181.00, 800_000);

  separator('Tick 3: AAPL jumps to $186.00 (+2.76%) — triggers alert');
  feed.updatePrice('AAPL', 186.00, 3_500_000);

  separator('Unsubscribe chart — it no longer needs AAPL data');
  feed.unsubscribe(chart);

  separator('Tick 4: AAPL settles at $185.50 (-0.27%) — chart receives nothing');
  feed.updatePrice('AAPL', 185.50, 900_000);

  console.log(`\n  Alert log: ${alert.getAlertLog().length} alert(s) fired`);
  alert.getAlertLog().forEach(a => console.log(`    - ${a}`));
  console.log(`  Chart history: ${chart.getHistory().length} data points (stopped at tick 3)`);
  console.log(`  Ticker received: ${ticker.getTickCount()} tick(s)`);
  console.log(`  Portfolio unrealized P&L: $${portfolio.getUnrealizedPnL().toFixed(2)}`);

  // ── Functional Variant ───────────────────────────────────────────────────────
  separator('Functional Variant: closures + unsubscribe functions');

  const functionalFeed = new FunctionalStockFeed();

  // Subscribe with plain functions — no classes needed
  const unsubTicker = functionalFeed.on('TSLA', (e) => {
    console.log(`  [fn:ticker] TSLA $${e.price.toFixed(2)} (${e.changePercent.toFixed(2)}%)`);
  });

  const unsubAlert = functionalFeed.onAny((e) => {
    if (Math.abs(e.changePercent) > 2) {
      console.log(`  [fn:alert] Big move on ${e.symbol}: ${e.changePercent.toFixed(2)}%`);
    }
  });

  functionalFeed.updatePrice('TSLA', 245.00, 500_000);
  functionalFeed.updatePrice('TSLA', 250.50, 750_000); // +2.24% → triggers alert
  functionalFeed.updatePrice('AAPL', 187.00, 400_000); // TSLA ticker won't fire

  console.log('\n  → Unsubscribing TSLA ticker...');
  unsubTicker();

  functionalFeed.updatePrice('TSLA', 248.00, 300_000); // Ticker won't fire
  console.log('  (TSLA ticker silenced — only global alert listener remains)');

  unsubAlert();
  functionalFeed.updatePrice('TSLA', 235.00, 900_000); // Nothing fires
  console.log('  (All listeners unsubscribed — no output above)');

  separator('Key takeaways');
  console.log(`
  OOP variant:
    - 4 concrete observers subscribed to 1 subject
    - Each reacts independently: ticker formats, chart records, alert guards, portfolio calculates
    - StockFeed code NEVER changed when new observer types were added
    - Unsubscribe removes an observer cleanly at runtime

  Functional variant:
    - Listeners are plain functions — no classes, no implements
    - on() returns an unsubscribe closure — lifecycle managed at the call site
    - per-symbol and global subscriptions supported naturally
    - Pattern identical to EventEmitter, addEventListener, and RxJS.subscribe()
  `);
}

main().catch(console.error);
