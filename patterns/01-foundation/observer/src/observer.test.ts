import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  StockFeed,
  PriceTickerObserver,
  ChartObserver,
  AlertObserver,
  PortfolioObserver,
  FunctionalStockFeed,
  type StockObserver,
  type StockEvent,
} from './observer.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeEvent(overrides: Partial<StockEvent> = {}): StockEvent {
  return {
    symbol: 'AAPL',
    price: 185.00,
    previousPrice: 180.00,
    changePercent: 2.78,
    volume: 1_000_000,
    timestamp: new Date('2024-01-15T10:00:00Z'),
    ...overrides,
  };
}

// ─── Test Suite 1: Subject core behavior ─────────────────────────────────────

describe('StockFeed (Subject): observer registration', () => {
  let feed: StockFeed;

  beforeEach(() => {
    feed = new StockFeed();
  });

  it('starts with zero observers', () => {
    expect(feed.getObserverCount()).toBe(0);
  });

  it('increments observer count on subscribe', () => {
    const obs: StockObserver = { name: 'test', update: vi.fn() };
    feed.subscribe(obs);
    expect(feed.getObserverCount()).toBe(1);
  });

  it('decrements observer count on unsubscribe', () => {
    const obs: StockObserver = { name: 'test', update: vi.fn() };
    feed.subscribe(obs);
    feed.unsubscribe(obs);
    expect(feed.getObserverCount()).toBe(0);
  });

  it('does not add the same observer twice', () => {
    const obs: StockObserver = { name: 'test', update: vi.fn() };
    feed.subscribe(obs);
    feed.subscribe(obs);
    expect(feed.getObserverCount()).toBe(1);
  });

  it('gracefully handles unsubscribe of non-registered observer', () => {
    const obs: StockObserver = { name: 'ghost', update: vi.fn() };
    expect(() => feed.unsubscribe(obs)).not.toThrow();
  });
});

// ─── Test Suite 2: Notification broadcast ────────────────────────────────────

describe('StockFeed (Subject): notify() broadcasts to all observers', () => {
  it('calls update() on every registered observer', () => {
    const feed = new StockFeed();
    const obs1: StockObserver = { name: 'a', update: vi.fn() };
    const obs2: StockObserver = { name: 'b', update: vi.fn() };
    const obs3: StockObserver = { name: 'c', update: vi.fn() };

    feed.subscribe(obs1);
    feed.subscribe(obs2);
    feed.subscribe(obs3);

    const event = makeEvent();
    feed.notify(event);

    expect(obs1.update).toHaveBeenCalledTimes(1);
    expect(obs2.update).toHaveBeenCalledTimes(1);
    expect(obs3.update).toHaveBeenCalledTimes(1);
    expect(obs1.update).toHaveBeenCalledWith(event);
  });

  it('does not call update() on unsubscribed observers', () => {
    const feed = new StockFeed();
    const obs1: StockObserver = { name: 'a', update: vi.fn() };
    const obs2: StockObserver = { name: 'b', update: vi.fn() };

    feed.subscribe(obs1);
    feed.subscribe(obs2);
    feed.unsubscribe(obs1);

    feed.notify(makeEvent());

    expect(obs1.update).not.toHaveBeenCalled();
    expect(obs2.update).toHaveBeenCalledTimes(1);
  });

  it('does not call update() when there are no observers', () => {
    const feed = new StockFeed();
    // Should not throw
    expect(() => feed.notify(makeEvent())).not.toThrow();
  });
});

// ─── Test Suite 3: updatePrice() triggers correct event computation ───────────

describe('StockFeed: updatePrice() computes changePercent correctly', () => {
  it('computes positive changePercent on price increase', () => {
    const feed = new StockFeed();
    const updates: StockEvent[] = [];
    const obs: StockObserver = { name: 'recorder', update: (e) => updates.push(e) };
    feed.subscribe(obs);

    feed.updatePrice('AAPL', 180.00, 1_000_000);
    feed.updatePrice('AAPL', 189.00, 1_200_000);

    expect(updates.length).toBe(2);
    // Second tick: (189 - 180) / 180 * 100 = 5%
    expect(updates[1].changePercent).toBeCloseTo(5.0, 1);
    expect(updates[1].previousPrice).toBe(180.00);
    expect(updates[1].price).toBe(189.00);
  });

  it('computes negative changePercent on price decrease', () => {
    const feed = new StockFeed();
    const updates: StockEvent[] = [];
    feed.subscribe({ name: 'r', update: (e) => updates.push(e) });

    feed.updatePrice('TSLA', 250.00, 500_000);
    feed.updatePrice('TSLA', 245.00, 600_000);

    // (245 - 250) / 250 * 100 = -2%
    expect(updates[1].changePercent).toBeCloseTo(-2.0, 1);
  });

  it('first price tick sets previousPrice equal to current price (0% change)', () => {
    const feed = new StockFeed();
    const updates: StockEvent[] = [];
    feed.subscribe({ name: 'r', update: (e) => updates.push(e) });

    feed.updatePrice('MSFT', 400.00, 300_000);

    expect(updates[0].changePercent).toBe(0);
    expect(updates[0].previousPrice).toBe(400.00);
  });

  it('stores last price for subsequent delta calculation', () => {
    const feed = new StockFeed();
    feed.updatePrice('NVDA', 700.00, 1_000_000);

    const state = feed.getPrice('NVDA');
    expect(state?.price).toBe(700.00);
    expect(state?.symbol).toBe('NVDA');
  });
});

// ─── Test Suite 4: PriceTickerObserver ───────────────────────────────────────

describe('PriceTickerObserver', () => {
  it('increments tick count on each update', () => {
    const ticker = new PriceTickerObserver();
    expect(ticker.getTickCount()).toBe(0);

    ticker.update(makeEvent({ changePercent: 1.5 }));
    ticker.update(makeEvent({ changePercent: -0.5 }));

    expect(ticker.getTickCount()).toBe(2);
  });
});

// ─── Test Suite 5: ChartObserver ─────────────────────────────────────────────

describe('ChartObserver', () => {
  it('accumulates history entries on each update', () => {
    const chart = new ChartObserver();
    expect(chart.getHistory().length).toBe(0);

    chart.update(makeEvent({ price: 180.00 }));
    chart.update(makeEvent({ price: 182.50 }));
    chart.update(makeEvent({ price: 185.00 }));

    expect(chart.getHistory().length).toBe(3);
    expect(chart.getHistory()[0].price).toBe(180.00);
    expect(chart.getHistory()[2].price).toBe(185.00);
  });

  it('history is readonly (no external mutation)', () => {
    const chart = new ChartObserver();
    chart.update(makeEvent({ price: 180.00 }));

    const history = chart.getHistory();
    // TypeScript typing enforces readonly — we verify the array reference is stable
    expect(history).toBe(chart.getHistory());
  });
});

// ─── Test Suite 6: AlertObserver ─────────────────────────────────────────────

describe('AlertObserver', () => {
  it('fires alert when changePercent exceeds threshold', () => {
    const alert = new AlertObserver(1.0);
    alert.update(makeEvent({ changePercent: 2.5, symbol: 'AAPL' }));

    expect(alert.getAlertLog().length).toBe(1);
    expect(alert.getAlertLog()[0]).toContain('AAPL');
  });

  it('does not fire alert when changePercent is below threshold', () => {
    const alert = new AlertObserver(2.0);
    alert.update(makeEvent({ changePercent: 1.5 }));

    expect(alert.getAlertLog().length).toBe(0);
  });

  it('fires alert on negative moves that exceed threshold magnitude', () => {
    const alert = new AlertObserver(1.0);
    alert.update(makeEvent({ changePercent: -3.0, symbol: 'META' }));

    expect(alert.getAlertLog().length).toBe(1);
    expect(alert.getAlertLog()[0]).toContain('DROPPED');
  });

  it('fires alert on exactly the threshold value (boundary)', () => {
    const alert = new AlertObserver(1.0);
    alert.update(makeEvent({ changePercent: 1.0 }));

    expect(alert.getAlertLog().length).toBe(1);
  });
});

// ─── Test Suite 7: PortfolioObserver ─────────────────────────────────────────

describe('PortfolioObserver', () => {
  it('calculates positive P&L when price exceeds cost basis', () => {
    const portfolio = new PortfolioObserver('AAPL', 100, 180.00);
    portfolio.update(makeEvent({ symbol: 'AAPL', price: 185.00 }));

    // (185 - 180) * 100 = +500
    expect(portfolio.getUnrealizedPnL()).toBeCloseTo(500.00, 2);
  });

  it('calculates negative P&L when price is below cost basis', () => {
    const portfolio = new PortfolioObserver('AAPL', 50, 190.00);
    portfolio.update(makeEvent({ symbol: 'AAPL', price: 185.00 }));

    // (185 - 190) * 50 = -250
    expect(portfolio.getUnrealizedPnL()).toBeCloseTo(-250.00, 2);
  });

  it('ignores events for different symbols', () => {
    const portfolio = new PortfolioObserver('AAPL', 100, 180.00);
    portfolio.update(makeEvent({ symbol: 'TSLA', price: 250.00 }));

    // P&L should remain 0 — TSLA event was ignored
    expect(portfolio.getUnrealizedPnL()).toBe(0);
  });
});

// ─── Test Suite 8: Integration — full subscribe/notify/unsubscribe cycle ─────

describe('Observer pattern integration: StockFeed + multiple observers', () => {
  it('all subscribed observers receive the same event object', () => {
    const feed = new StockFeed();
    const received: StockEvent[] = [];

    const obs1: StockObserver = { name: 'a', update: (e) => received.push(e) };
    const obs2: StockObserver = { name: 'b', update: (e) => received.push(e) };

    feed.subscribe(obs1);
    feed.subscribe(obs2);
    feed.updatePrice('AAPL', 185.00, 1_000_000);

    expect(received.length).toBe(2);
    // Both received the exact same event reference (or equal data)
    expect(received[0].symbol).toBe('AAPL');
    expect(received[1].symbol).toBe('AAPL');
    expect(received[0].price).toBe(received[1].price);
  });

  it('demonstrates extensibility: new observer type works without modifying StockFeed', () => {
    const feed = new StockFeed();

    // NEW concrete observer — added post-hoc, StockFeed code unchanged
    const volumeLog: Array<{ symbol: string; volume: number }> = [];
    class VolumeWatcherObserver implements StockObserver {
      readonly name = 'Volume Watcher';
      update(event: StockEvent): void {
        if (event.volume > 2_000_000) {
          volumeLog.push({ symbol: event.symbol, volume: event.volume });
        }
      }
    }

    feed.subscribe(new VolumeWatcherObserver());
    feed.updatePrice('AAPL', 185.00, 1_000_000);  // below threshold
    feed.updatePrice('AAPL', 187.00, 3_000_000);  // above threshold

    expect(volumeLog.length).toBe(1);
    expect(volumeLog[0].symbol).toBe('AAPL');
    expect(volumeLog[0].volume).toBe(3_000_000);
  });
});

// ─── Test Suite 9: Functional variant ────────────────────────────────────────

describe('FunctionalStockFeed', () => {
  it('calls symbol-specific listener on matching symbol update', () => {
    const feed = new FunctionalStockFeed();
    const listener = vi.fn();

    feed.on('TSLA', listener);
    feed.updatePrice('TSLA', 245.00, 500_000);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].symbol).toBe('TSLA');
  });

  it('does not call symbol listener for a different symbol', () => {
    const feed = new FunctionalStockFeed();
    const listener = vi.fn();

    feed.on('TSLA', listener);
    feed.updatePrice('AAPL', 185.00, 400_000);

    expect(listener).not.toHaveBeenCalled();
  });

  it('returned unsubscribe function stops notifications', () => {
    const feed = new FunctionalStockFeed();
    const listener = vi.fn();

    const unsub = feed.on('TSLA', listener);
    feed.updatePrice('TSLA', 245.00, 500_000);
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    feed.updatePrice('TSLA', 250.00, 600_000);
    expect(listener).toHaveBeenCalledTimes(1); // still 1 — not called again
  });

  it('onAny global listener receives all symbol events', () => {
    const feed = new FunctionalStockFeed();
    const globalListener = vi.fn();

    feed.onAny(globalListener);
    feed.updatePrice('AAPL', 185.00, 400_000);
    feed.updatePrice('TSLA', 250.00, 300_000);
    feed.updatePrice('NVDA', 700.00, 200_000);

    expect(globalListener).toHaveBeenCalledTimes(3);
  });

  it('unsubscribing global listener stops it from receiving updates', () => {
    const feed = new FunctionalStockFeed();
    const globalListener = vi.fn();

    const unsub = feed.onAny(globalListener);
    feed.updatePrice('AAPL', 185.00, 400_000);
    unsub();
    feed.updatePrice('AAPL', 187.00, 500_000);

    expect(globalListener).toHaveBeenCalledTimes(1);
  });

  it('multiple listeners on the same symbol all receive updates', () => {
    const feed = new FunctionalStockFeed();
    const l1 = vi.fn();
    const l2 = vi.fn();

    feed.on('MSFT', l1);
    feed.on('MSFT', l2);
    feed.updatePrice('MSFT', 400.00, 300_000);

    expect(l1).toHaveBeenCalledTimes(1);
    expect(l2).toHaveBeenCalledTimes(1);
  });
});
