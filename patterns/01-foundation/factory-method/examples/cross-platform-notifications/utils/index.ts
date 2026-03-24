/**
 * utils/index.ts — Pure helper functions for the notification domain.
 *
 * No pattern classes here — only formatting, detection, and validation helpers.
 */

import type { NotificationPayload, NotificationResult, Platform } from '../types/index.js';
import { NotificationPriority } from '../types/index.js';

// ─── Platform detection ───────────────────────────────────────────────────────

/**
 * Detect the likely platform from a recipient token string.
 *
 * In production you'd store platform alongside the token in your DB.
 * This heuristic is for demo/testing purposes only.
 */
export function detectPlatformFromToken(token: string): Platform | null {
  // APNs device tokens: 64-char hex strings
  if (/^[0-9a-f]{64}$/i.test(token)) {
    // Dynamic import to avoid circular dependency
    return 'ios' as Platform;
  }

  // Web Push: subscription endpoint URLs
  if (token.startsWith('https://fcm.googleapis.com/fcm/send/') ||
      token.startsWith('https://updates.push.services.mozilla.com/') ||
      token.startsWith('https://notify.windows.com/')) {
    return 'web' as Platform;
  }

  // FCM registration tokens: long strings (152+ chars), no fixed format
  if (token.length > 100 && !token.startsWith('https://')) {
    return 'android' as Platform;
  }

  return null;
}

// ─── Payload formatting ───────────────────────────────────────────────────────

/**
 * Format a notification payload for display in logs or admin UIs.
 */
export function formatPayloadSummary(payload: NotificationPayload): string {
  const parts: string[] = [
    `title: "${payload.title}"`,
    `body: "${payload.body.slice(0, 50)}${payload.body.length > 50 ? '...' : ''}"`,
  ];

  if (payload.data && Object.keys(payload.data).length > 0) {
    parts.push(`data: {${Object.keys(payload.data).join(', ')}}`);
  }
  if (payload.ttlSeconds !== undefined) {
    parts.push(`ttl: ${formatDuration(payload.ttlSeconds)}`);
  }
  if (payload.priority) {
    parts.push(`priority: ${payload.priority}`);
  }

  return parts.join(' | ');
}

/**
 * Format a duration in seconds as a human-readable string.
 */
export function formatDuration(seconds: number): string {
  if (seconds === 0) return 'immediate (TTL=0)';
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86400)}d`;
}

/**
 * Format a NotificationResult for log output.
 */
export function formatResult(result: NotificationResult): string {
  if (result.success) {
    return `✓ [${result.platform}] msgId=${result.messageId} token=...${result.recipientToken.slice(-8)}`;
  }
  return `✗ [${result.platform}] err=${result.errorCode}: ${result.errorMessage} token=...${result.recipientToken.slice(-8)}`;
}

// ─── Payload builders ─────────────────────────────────────────────────────────

/**
 * Build a standard "order shipped" notification payload.
 * Demonstrates how notification content is platform-agnostic —
 * the same payload object works for iOS, Android, and Web.
 */
export function buildOrderShippedPayload(orderId: string, estimatedDelivery: string): NotificationPayload {
  return {
    title: 'Your order has shipped!',
    body: `Order #${orderId} is on its way. Expected: ${estimatedDelivery}.`,
    data: {
      orderId,
      action: 'open_tracking',
      screen: 'order_detail',
    },
    ttlSeconds: 86400, // 1 day
    category: 'order_updates',
    priority: NotificationPriority.Normal,
  };
}

/**
 * Build a "flash sale" notification payload with high priority.
 */
export function buildFlashSalePayload(saleId: string, discountPercent: number): NotificationPayload {
  return {
    title: `Flash Sale: ${discountPercent}% off!`,
    body: 'Limited time offer. Tap to shop now.',
    data: {
      saleId,
      action: 'open_sale',
      discountPercent: String(discountPercent),
    },
    ttlSeconds: 3600, // 1 hour — flash sale shouldn't notify users after it ends
    category: 'promotions',
    priority: NotificationPriority.High,
  };
}

// ─── Result aggregation ───────────────────────────────────────────────────────

/**
 * Summarize an array of NotificationResults into a stats object.
 * Useful for logging bulk send outcomes.
 */
export function summarizeResults(results: NotificationResult[]): {
  total: number;
  succeeded: number;
  failed: number;
  byPlatform: Partial<Record<Platform, { succeeded: number; failed: number }>>;
} {
  const byPlatform: Partial<Record<Platform, { succeeded: number; failed: number }>> = {};

  for (const result of results) {
    const platform = result.platform;
    if (!byPlatform[platform]) {
      byPlatform[platform] = { succeeded: 0, failed: 0 };
    }
    if (result.success) {
      byPlatform[platform]!.succeeded++;
    } else {
      byPlatform[platform]!.failed++;
    }
  }

  return {
    total: results.length,
    succeeded: results.filter(r => r.success).length,
    failed: results.filter(r => !r.success).length,
    byPlatform,
  };
}

/**
 * Calculate the byte size of a payload as it would be encoded for sending.
 */
export function getPayloadSizeBytes(payload: NotificationPayload): number {
  return Buffer.byteLength(JSON.stringify(payload), 'utf8');
}
