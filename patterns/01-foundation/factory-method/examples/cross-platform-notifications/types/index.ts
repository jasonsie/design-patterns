/**
 * types/index.ts — Domain types for cross-platform notification system.
 *
 * All interfaces, enums, and value objects live here.
 * Zero implementation logic — pure type contracts only.
 */

// ─── Platform enum ────────────────────────────────────────────────────────────

export enum Platform {
  iOS = 'ios',
  Android = 'android',
  Web = 'web',
}

// ─── Notification Product interface ──────────────────────────────────────────

/**
 * Notification — the Product interface in Factory Method.
 *
 * Defines the contract all platform-specific notification implementations
 * must satisfy. The NotificationService (client) only depends on this —
 * it never references iOS/Android/Web concrete classes directly.
 */
export interface Notification {
  readonly platform: Platform;

  /**
   * Send the notification to a recipient device.
   * The token format differs per platform:
   *   iOS:     APNs device token (hex string, 64 chars)
   *   Android: FCM registration token (long opaque string)
   *   Web:     PushSubscription endpoint URL
   */
  send(recipientToken: string, payload: NotificationPayload): Promise<NotificationResult>;

  /**
   * Validate payload against platform-specific constraints before sending.
   * Returns a ValidationResult rather than throwing, to allow the service
   * layer to handle errors gracefully.
   */
  validate(payload: NotificationPayload): ValidationResult;

  /**
   * Return a human-readable description of platform-specific constraints.
   * Useful for developer tooling and error messages.
   */
  getPlatformConstraints(): PlatformConstraints;
}

// ─── NotificationCreator abstract class ──────────────────────────────────────

/**
 * NotificationCreator — the abstract Creator in Factory Method.
 *
 * Declared here in types/ so both creators/ and services/ can import it
 * without circular dependencies. The abstract class defines the factory
 * method and template methods; concrete subclasses live in creators/.
 *
 * Why abstract class (not interface)?
 *   Because the Creator provides default/template implementations of
 *   sendTo(), broadcast(), etc. that subclasses inherit. An interface
 *   cannot hold implementation — we need an abstract class.
 */
export abstract class NotificationCreator {
  /**
   * The Factory Method — the only method subclasses MUST implement.
   * All other methods in this class call createNotification() and work
   * with the Notification interface, never the concrete class.
   */
  abstract createNotification(): Notification;

  /**
   * Template method: sends to a single recipient.
   * Stable across all platforms — delegates creation to the factory method.
   */
  async sendTo(
    recipientToken: string,
    payload: NotificationPayload,
  ): Promise<NotificationResult> {
    const notification = this.createNotification();
    return notification.send(recipientToken, payload);
  }

  /**
   * Template method: broadcasts to multiple recipients.
   * Written once here; works for iOS, Android, and Web without modification.
   */
  async broadcast(
    recipientTokens: string[],
    payload: NotificationPayload,
  ): Promise<NotificationResult[]> {
    const notification = this.createNotification();
    return Promise.all(recipientTokens.map(token => notification.send(token, payload)));
  }

  /**
   * Template method: validates before sending.
   * Returns validation result without throwing.
   */
  validatePayload(payload: NotificationPayload): ValidationResult {
    return this.createNotification().validate(payload);
  }

  /**
   * Template method: returns platform constraints for tooling/logging.
   */
  getConstraints(): PlatformConstraints {
    return this.createNotification().getPlatformConstraints();
  }
}

// ─── Value objects ────────────────────────────────────────────────────────────

export interface NotificationPayload {
  /** Short title shown in the notification shade / banner */
  readonly title: string;
  /** Notification body text */
  readonly body: string;
  /**
   * Arbitrary key-value data passed to the app when the notification is tapped.
   * All values must be strings (FCM/APNs requirement).
   */
  readonly data?: Record<string, string>;
  /** URL of an image to show alongside the notification (platform support varies) */
  readonly imageUrl?: string;
  /**
   * Time-to-live in seconds. If the device is offline, the push server retains
   * the message for up to TTL seconds. Platform limits:
   *   APNs:    max 2592000 (30 days)
   *   FCM:     max 2419200 (28 days)
   *   Web Push: max depends on browser push service (Chrome: 4 weeks)
   */
  readonly ttlSeconds?: number;
  /** Channel ID (Android) / category (iOS) for notification grouping */
  readonly category?: string;
  /** Priority hint — affects delivery speed vs. battery consumption trade-off */
  readonly priority?: NotificationPriority;
}

export enum NotificationPriority {
  Low = 'low',
  Normal = 'normal',
  High = 'high',
}

export interface NotificationResult {
  readonly success: boolean;
  readonly messageId?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly platform: Platform;
  readonly deliveredAt?: Date;
  /** Original recipient token, useful for correlating bulk send results */
  readonly recipientToken: string;
}

export interface ValidationResult {
  readonly valid: boolean;
  readonly errors: string[];
  readonly warnings: string[];
}

export interface PlatformConstraints {
  readonly platform: Platform;
  /** Maximum payload size in bytes */
  readonly maxPayloadBytes: number;
  /** Maximum TTL in seconds */
  readonly maxTtlSeconds: number;
  /** Whether images are supported natively */
  readonly supportsImages: boolean;
  /** Whether arbitrary data key-value pairs are supported */
  readonly supportsData: boolean;
}

// ─── Configuration types ──────────────────────────────────────────────────────

export interface IOSConfig {
  readonly bundleId: string;
  readonly teamId: string;
  /** Path to the p8 private key file or the key content */
  readonly privateKey?: string;
  readonly keyId?: string;
}

export interface AndroidConfig {
  readonly projectId: string;
  readonly serverKey: string;
  readonly serviceAccountPath?: string;
}

export interface WebPushConfig {
  readonly vapidPublicKey: string;
  readonly vapidPrivateKey: string;
  /** Must be mailto: or https: URL identifying the sender */
  readonly vapidSubject: string;
}

export interface NotificationConfig {
  readonly ios: IOSConfig;
  readonly android: AndroidConfig;
  readonly web: WebPushConfig;
}
