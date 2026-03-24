// Problem: When prices update, all dashboard widgets must refresh — but the price feed shouldn't know about widgets

/**
 * Observer Pattern — Real-World Example
 * Domain: Real-Time Stock Dashboard
 *
 * Run: npx tsx patterns/observer/examples/stock-dashboard/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * Problem: what breaks without Observer
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   class StockFeed {
 *     updatePrice(symbol: string, price: number) {
 *       // Direct calls — tightly coupled to every widget:
 *       this.priceTicker.refresh(symbol, price);
 *       this.lineChart.addDataPoint(symbol, price);
 *       this.alertSystem.check(symbol, price);
 *       this.portfolioWidget.recalculate(symbol, price);
 *       // Need to add a news feed widget? Modify this class.
 *       // Need to remove the alert widget? Modify this class.
 *       // Testing StockFeed now requires instantiating ALL widgets.
 *     }
 *   }
 *
 * Every UI widget is a hard dependency of the feed. The feed grows with
 * every new widget. You cannot test or deploy them independently.
 * The feed class violates the Open/Closed Principle at every widget addition.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * Solution: Observer pattern
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * The feed knows ONLY about the StockObserver interface.
 * Widgets register themselves — the feed never references them directly.
 * Adding a new widget = adding a new class + one subscribe() call.
 * Zero lines in StockFeedService change.
 */

import { StockFeedService } from './services/index.js';
import {
  PriceTickerObserver,
  ChartObserver,
  AlertObserver,
  PortfolioObserver,
} from './observers/index.js';
import { separator, formatPrice, formatVolume } from './utils/index.js';

// ─── Main Demo ────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║   Observer Pattern — Real-Time Stock Dashboard Demo           ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝');

  // ── Setup: create the Subject and all observers ────────────────────────────

  const feed = new StockFeedService();

  const ticker    = new PriceTickerObserver();
  const chart     = new ChartObserver(50);
  const alertSys  = new AlertObserver(0.5, 1.5, 3.0);
  const portfolio = new PortfolioObserver([
    { symbol: 'AAPL', sharesHeld: 100, avgCostBasis: 180.00 },
    { symbol: 'NVDA', sharesHeld:  20, avgCostBasis: 650.00 },
  ]);

  // ── Scene 1: Subscribe all four observers ─────────────────────────────────

  separator('Scene 1: Subscribe all 4 dashboard widgets to the stock feed');

  feed.subscribe(ticker);
  feed.subscribe(chart);
  feed.subscribe(alertSys);
  feed.subscribe(portfolio);

  console.log(`\n  Active observers: ${feed.getObserverNames().join(', ')}`);

  // ── Scene 2: AAPL opens — all four widgets update ─────────────────────────

  separator('Scene 2: AAPL opens at $182.50 (first tick — 0% change, no alert)');

  feed.updatePrice('AAPL', 182.50, 1_200_000);

  // ── Scene 3: Small move — info alert only ─────────────────────────────────

  separator('Scene 3: AAPL ticks up to $183.20 (+0.38%) — below warning threshold');

  feed.updatePrice('AAPL', 183.20, 950_000);

  // ── Scene 4: Warning-level move ───────────────────────────────────────────

  separator('Scene 4: AAPL jumps to $185.50 (+1.25%) — WARNING alert fires');

  feed.updatePrice('AAPL', 185.50, 2_800_000);

  // ── Scene 5: Critical-level move ──────────────────────────────────────────

  separator('Scene 5: AAPL surges to $192.00 (+3.50%) — CRITICAL alert fires');

  feed.updatePrice('AAPL', 192.00, 5_400_000);

  // ── Scene 6: NVDA enters the feed ─────────────────────────────────────────

  separator('Scene 6: NVDA enters — all subscribers receive it (ticker, chart, alert, portfolio)');

  feed.updatePrice('NVDA', 700.00, 800_000);
  feed.updatePrice('NVDA', 718.00, 1_100_000);  // +2.57% → warning

  // ── Scene 7: Unsubscribe chart mid-session ────────────────────────────────

  separator('Scene 7: Chart widget is removed from the dashboard at runtime');

  feed.unsubscribe(chart);
  console.log(`\n  Active observers: ${feed.getObserverNames().join(', ')}`);

  separator('Scene 8: AAPL update — chart no longer receives ticks (3 observers only)');

  feed.updatePrice('AAPL', 190.00, 1_600_000);  // -1.04% → info alert

  // ── Scene 9: Open/Closed demo — add a brand-new observer type ─────────────

  separator('Scene 9: Open/Closed — add a NEW observer type post-launch');

  /**
   * VolumeWatcherObserver — brand new widget, added after the feed was written.
   * The StockFeedService class is NOT modified. Zero lines change in the service.
   */
  class VolumeWatcherObserver {
    readonly name = 'Volume Watcher';
    private highVolumeEvents: Array<{ symbol: string; volume: number }> = [];

    update(event: { symbol: string; volume: number }): void {
      if (event.volume > 3_000_000) {
        this.highVolumeEvents.push({ symbol: event.symbol, volume: event.volume });
        console.log(
          `  [Volume]    HIGH VOLUME on ${event.symbol}: ` +
          `${formatVolume(event.volume)} shares traded`
        );
      }
    }

    getHighVolumeCount(): number {
      return this.highVolumeEvents.length;
    }
  }

  const volumeWatcher = new VolumeWatcherObserver();
  feed.subscribe(volumeWatcher);

  console.log(`\n  VolumeWatcher subscribed — StockFeedService code: UNCHANGED`);
  console.log(`  Active observers: ${feed.getObserverNames().join(', ')}`);

  feed.updatePrice('AAPL', 195.00, 6_200_000);  // High volume → volume watcher fires

  // ── Scene 10: Summary ─────────────────────────────────────────────────────

  separator('Summary — what Observer achieved');

  const totalPnL = portfolio.getTotalUnrealizedPnL();
  const portfolioValue = portfolio.getTotalPortfolioValue();
  const pnlSign = totalPnL >= 0 ? '+' : '';

  console.log(`
  StockFeedService was written ONCE and never modified.
  4 observer types were plugged in via subscribe().
  1 observer was removed at runtime via unsubscribe().
  1 new observer type was added post-launch — zero lines in the service changed.

  Feed statistics:
    Active observers:    ${feed.getObserverCount()}
    Ticker ticks:        ${ticker.getTickCount()}
    Chart AAPL points:   ${chart.getSeriesLength('AAPL')} (stopped recording after scene 7)
    Total alerts fired:  ${alertSys.getTotalAlertCount()}
      - Info:            ${alertSys.getAlertsBySeverity('info').length}
      - Warning:         ${alertSys.getAlertsBySeverity('warning').length}
      - Critical:        ${alertSys.getAlertsBySeverity('critical').length}
    Volume high alerts:  ${volumeWatcher.getHighVolumeCount()}

  Portfolio (AAPL × 100 + NVDA × 20):
    Current value:       ${formatPrice(portfolioValue)}
    Unrealized P&L:      ${pnlSign}${formatPrice(Math.abs(totalPnL))}

  Pattern benefit:
    To add a 5th widget — write one class, call subscribe().
    To remove a widget   — call unsubscribe().
    StockFeedService: never changes.
  `);
}

main().catch(console.error);
