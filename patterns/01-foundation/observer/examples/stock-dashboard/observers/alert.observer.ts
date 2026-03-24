// Concrete Observer: fires price-movement alerts when thresholds are crossed
// What makes this one different: stateful threshold logic with severity
// classification — info (<1%), warning (1-3%), critical (>3%).

import type { StockObserver, StockEvent, PriceAlert, AlertSeverity } from '../types/index.js';
import { formatChange } from '../utils/index.js';

export class AlertObserver implements StockObserver {
  readonly name = 'Alert System';

  private readonly alerts: PriceAlert[] = [];
  private readonly infoThreshold: number;
  private readonly warningThreshold: number;
  private readonly criticalThreshold: number;

  constructor(
    infoThreshold = 0.5,
    warningThreshold = 1.5,
    criticalThreshold = 3.0
  ) {
    this.infoThreshold = infoThreshold;
    this.warningThreshold = warningThreshold;
    this.criticalThreshold = criticalThreshold;
  }

  update(event: StockEvent): void {
    const absPct = Math.abs(event.changePercent);

    if (absPct < this.infoThreshold) {
      // Below lowest threshold — no alert
      return;
    }

    const severity = this.classifySeverity(absPct);
    const direction = event.changePercent > 0 ? 'surged' : 'dropped';
    const message =
      `${event.symbol} ${direction} ${formatChange(event.changePercent, event.changeDollars)}`;

    const alert: PriceAlert = {
      symbol: event.symbol,
      severity,
      message,
      price: event.price,
      changePercent: event.changePercent,
      timestamp: event.timestamp,
    };

    this.alerts.push(alert);

    const badge = this.severityBadge(severity);
    console.log(`  [Alert]    ${badge} ${message}`);
  }

  private classifySeverity(absPct: number): AlertSeverity {
    if (absPct >= this.criticalThreshold) return 'critical';
    if (absPct >= this.warningThreshold) return 'warning';
    return 'info';
  }

  private severityBadge(severity: AlertSeverity): string {
    switch (severity) {
      case 'critical': return '[CRITICAL]';
      case 'warning':  return '[WARNING] ';
      case 'info':     return '[INFO]    ';
    }
  }

  getAlerts(): ReadonlyArray<PriceAlert> {
    return this.alerts;
  }

  getAlertsBySeverity(severity: AlertSeverity): ReadonlyArray<PriceAlert> {
    return this.alerts.filter(a => a.severity === severity);
  }

  getTotalAlertCount(): number {
    return this.alerts.length;
  }
}
