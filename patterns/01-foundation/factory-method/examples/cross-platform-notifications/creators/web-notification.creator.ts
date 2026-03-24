// Concrete Creator: WebCreator — creates Web Push-backed notifications
// What makes this one different: uses W3C Web Push (RFC 8030) with VAPID
// authentication and service worker integration. Platform-agnostic standard
// supported by Chrome, Firefox, Edge, and Safari (iOS 16.4+).

import {
  Notification,
  NotificationCreator,
  NotificationPayload,
  NotificationResult,
  ValidationResult,
  PlatformConstraints,
  Platform,
  WebPushConfig,
} from '../types/index.js';

/**
 * WebNotification — ConcreteProduct for Web Push.
 *
 * Encapsulates Web Push (RFC 8030) delivery:
 *   - Recipient is a PushSubscription endpoint URL (from browser's pushManager.subscribe())
 *   - Payload encrypted using RFC 8291 content encoding (ECDH + AES-128-GCM)
 *   - VAPID (RFC 8292) provides sender authentication without server keys per-browser
 *   - Service worker receives the push event and displays the notification via
 *     self.registration.showNotification()
 *   - Works across all browsers that implement the Push API (W3C standard)
 *   - Does NOT work for native iOS/Android apps — use APNs/FCM for those
 *
 * The key difference from APNs/FCM:
 *   - Recipient token is not a short opaque string but a full HTTPS URL
 *   - No central server (Google/Apple) — you push directly to the browser's push service
 *   - The SAME code works for Chrome (Google's FCM), Firefox (Mozilla autopush),
 *     Edge (Microsoft WNS bridge), etc.
 */
class WebNotification implements Notification {
  readonly platform = Platform.Web;

  // Web Push effective payload limit after encryption overhead
  private static readonly MAX_PAYLOAD_BYTES = 3994;
  // 0 = best-effort immediate delivery; no upper limit by spec but browsers cap it
  private static readonly MAX_TTL_SECONDS = 2419200; // ~28 days, Chrome's limit

  constructor(private readonly config: WebPushConfig) {}

  getPlatformConstraints(): PlatformConstraints {
    return {
      platform: Platform.Web,
      maxPayloadBytes: WebNotification.MAX_PAYLOAD_BYTES,
      maxTtlSeconds: WebNotification.MAX_TTL_SECONDS,
      supportsImages: true, // via service worker showNotification({ image })
      supportsData: true,
    };
  }

  validate(payload: NotificationPayload): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const payloadBytes = Buffer.byteLength(JSON.stringify(payload), 'utf8');
    if (payloadBytes > WebNotification.MAX_PAYLOAD_BYTES) {
      errors.push(
        `Web Push payload ${payloadBytes} bytes exceeds ~3994 byte limit after encryption overhead`,
      );
    }

    if (payload.ttlSeconds !== undefined) {
      if (payload.ttlSeconds < 0) {
        errors.push('Web Push TTL must be >= 0');
      }
      if (payload.ttlSeconds === 0) {
        warnings.push(
          'Web Push TTL=0: deliver immediately or discard — no retry if device offline',
        );
      }
    }

    if (!this.config.vapidSubject.startsWith('mailto:') && !this.config.vapidSubject.startsWith('https://')) {
      errors.push('VAPID subject must start with mailto: or https://');
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  async send(subscriptionEndpoint: string, payload: NotificationPayload): Promise<NotificationResult> {
    const validation = this.validate(payload);
    if (!validation.valid) {
      return {
        success: false,
        errorCode: 'WEBPUSH_VALIDATION_FAILED',
        errorMessage: validation.errors.join('; '),
        platform: Platform.Web,
        recipientToken: subscriptionEndpoint,
      };
    }

    if (validation.warnings.length > 0) {
      console.log(`[Web/Push] Warnings: ${validation.warnings.join(', ')}`);
    }

    const endpointPreview = subscriptionEndpoint.length > 50
      ? subscriptionEndpoint.slice(0, 47) + '...'
      : subscriptionEndpoint;

    console.log(`  [Web/Push] → endpoint: ${endpointPreview}`);
    console.log(`  [Web/Push]   VAPID subject: ${this.config.vapidSubject}`);
    console.log(`  [Web/Push]   title: "${payload.title}"`);

    // Production implementation using web-push npm library:
    // 1. const subscription = JSON.parse(subscriptionJson)
    //    // PushSubscription shape: { endpoint, keys: { p256dh, auth } }
    // 2. await webpush.sendNotification(subscription, JSON.stringify(payload), {
    //      vapidDetails: {
    //        subject: config.vapidSubject,
    //        publicKey: config.vapidPublicKey,
    //        privateKey: config.vapidPrivateKey,
    //      },
    //      TTL: payload.ttlSeconds ?? 86400,
    //      urgency: 'normal', // 'very-low' | 'low' | 'normal' | 'high'
    //    })
    // 3. 201 Created = queued, 410 Gone = unsubscribed (remove from DB)
    //    404 Not Found = bad endpoint, 429 = rate limited

    return {
      success: true,
      messageId: `webpush-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      platform: Platform.Web,
      deliveredAt: new Date(),
      recipientToken: subscriptionEndpoint,
    };
  }
}

/**
 * WebNotificationCreator — ConcreteCreator for Web Push.
 *
 * Overrides createNotification() to return a WebNotification.
 * The VAPID keys and subject are injected once here and passed through
 * to each WebNotification instance on every createNotification() call.
 */
export class WebNotificationCreator extends NotificationCreator {
  constructor(private readonly config: WebPushConfig) {
    super();
  }

  createNotification(): Notification {
    return new WebNotification(this.config);
  }
}
