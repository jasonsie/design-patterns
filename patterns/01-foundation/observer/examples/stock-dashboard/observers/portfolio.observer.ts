// Concrete Observer: recalculates unrealized P&L for the portfolio summary widget
// What makes this one different: holds multiple positions and recalculates the
// full portfolio value + unrealized gain/loss on every relevant price tick.

import type { StockObserver, StockEvent, PortfolioPosition } from '../types/index.js';
import { formatPrice } from '../utils/index.js';

interface PositionState extends PortfolioPosition {
  currentPrice: number;
  unrealizedPnL: number;
  unrealizedPnLPct: number;
}

export class PortfolioObserver implements StockObserver {
  readonly name = 'Portfolio Summary';

  private readonly positions: Map<string, PositionState> = new Map();

  constructor(positions: PortfolioPosition[]) {
    for (const pos of positions) {
      this.positions.set(pos.symbol, {
        ...pos,
        currentPrice: pos.avgCostBasis,
        unrealizedPnL: 0,
        unrealizedPnLPct: 0,
      });
    }
  }

  update(event: StockEvent): void {
    const position = this.positions.get(event.symbol);
    if (!position) return; // Symbol not in portfolio — ignore

    position.currentPrice = event.price;
    position.unrealizedPnL = (event.price - position.avgCostBasis) * position.sharesHeld;
    position.unrealizedPnLPct =
      ((event.price - position.avgCostBasis) / position.avgCostBasis) * 100;

    const pnlSign = position.unrealizedPnL >= 0 ? '+' : '';
    console.log(
      `  [Portfolio] ${event.symbol.padEnd(5)}  ` +
      `${position.sharesHeld} shares  ` +
      `cost ${formatPrice(position.avgCostBasis)}  →  ` +
      `now ${formatPrice(event.price)}  ` +
      `P&L: ${pnlSign}${formatPrice(Math.abs(position.unrealizedPnL))} ` +
      `(${pnlSign}${position.unrealizedPnLPct.toFixed(2)}%)`
    );
  }

  getTotalUnrealizedPnL(): number {
    let total = 0;
    for (const pos of this.positions.values()) {
      total += pos.unrealizedPnL;
    }
    return total;
  }

  getTotalPortfolioValue(): number {
    let total = 0;
    for (const pos of this.positions.values()) {
      total += pos.currentPrice * pos.sharesHeld;
    }
    return total;
  }

  getPosition(symbol: string): Readonly<PositionState> | undefined {
    return this.positions.get(symbol);
  }
}
