// ─── Domain Types ─────────────────────────────────────────────────────────────
// Pure type/interface declarations only — zero implementation logic.

export type TickDirection = 'up' | 'down' | 'flat';

export type AlertSeverity = 'info' | 'warning' | 'critical';

/**
 * StockPrice — the Subject's internal state for a single symbol.
 */
export interface StockPrice {
  readonly symbol: string;
  /** Price in USD */
  readonly price: number;
  readonly volume: number;
  readonly lastUpdated: Date;
}

/**
 * StockEvent — the notification payload delivered to every observer.
 *
 * Uses the "push" model: the Subject sends everything the observers
 * might need so they don't have to query the Subject back.
 */
export interface StockEvent {
  readonly symbol: string;
  readonly price: number;
  readonly previousPrice: number;
  /** Percentage change: positive = gain, negative = loss */
  readonly changePercent: number;
  /** Absolute dollar change */
  readonly changeDollars: number;
  readonly volume: number;
  readonly timestamp: Date;
  readonly direction: TickDirection;
}

/**
 * StockObserver — the contract every concrete observer must implement.
 *
 * The Subject depends ONLY on this interface — never on concrete classes.
 * Adding a new observer = adding a new class. Zero changes to StockFeed.
 */
export interface StockObserver {
  /** Identifier used in logs and dashboards */
  readonly name: string;

  /**
   * Called by the Subject after every state change.
   * The observer receives the complete event; it decides what to use.
   */
  update(event: StockEvent): void;
}

/**
 * StockSubject — the Subject interface.
 *
 * Concrete Subject (StockFeedService) implements this and holds the observer list.
 */
export interface StockSubject {
  subscribe(observer: StockObserver): void;
  unsubscribe(observer: StockObserver): void;
  notify(event: StockEvent): void;
}

/**
 * PortfolioPosition — data used by the portfolio observer.
 */
export interface PortfolioPosition {
  readonly symbol: string;
  readonly sharesHeld: number;
  readonly avgCostBasis: number;
}

/**
 * PriceAlert — data structure representing a fired alert.
 */
export interface PriceAlert {
  readonly symbol: string;
  readonly severity: AlertSeverity;
  readonly message: string;
  readonly price: number;
  readonly changePercent: number;
  readonly timestamp: Date;
}
