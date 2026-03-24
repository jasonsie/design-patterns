// Concrete Creator: IOSCreator — creates APNs-backed notifications
// What makes this one different: uses Apple Push Notification service (APNs)
// with p8 JWT authentication, 4KB payload limit, device token format.

import {
  Notification,
  NotificationCreator,
  NotificationPayload,
  NotificationResult,
  ValidationResult,
  PlatformConstraints,
  Platform,
  IOSConfig,
} from '../types/index.js';

/**
 * IOSNotification — ConcreteProduct for iOS.
 *
 * Encapsulates APNs-specific delivery logic:
 *   - HTTP/2 connection to api.push.apple.com (production) or api.sandbox.push.apple.com
 *   - JWT authentication using p8 private key (teamId + keyId + bundleId)
 *   - Required headers: apns-topic, apns-push-type, apns-expiration, apns-priority
 *   - Payload limit: 4096 bytes (hard limit enforced by APNs)
 *   - Device token: 64-character hex string from app's didRegisterForRemoteNotificationsWithDeviceToken
 */
class IOSNotification implements Notification {
  readonly platform = Platform.iOS;

  private static readonly MAX_PAYLOAD_BYTES = 4096;
  private static readonly MAX_TTL_SECONDS = 2592000; // 30 days

  constructor(private readonly config: IOSConfig) {}

  getPlatformConstraints(): PlatformConstraints {
    return {
      platform: Platform.iOS,
      maxPayloadBytes: IOSNotification.MAX_PAYLOAD_BYTES,
      maxTtlSeconds: IOSNotification.MAX_TTL_SECONDS,
      supportsImages: true,
      supportsData: true,
    };
  }

  validate(payload: NotificationPayload): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const payloadBytes = Buffer.byteLength(JSON.stringify(payload), 'utf8');
    if (payloadBytes > IOSNotification.MAX_PAYLOAD_BYTES) {
      errors.push(
        `APNs payload exceeds 4KB limit: ${payloadBytes} bytes (max ${IOSNotification.MAX_PAYLOAD_BYTES})`,
      );
    }

    if (!payload.title || payload.title.trim().length === 0) {
      errors.push('APNs requires a non-empty title for alert notifications');
    }

    if (payload.ttlSeconds !== undefined) {
      if (payload.ttlSeconds > IOSNotification.MAX_TTL_SECONDS) {
        errors.push(
          `APNs TTL ${payload.ttlSeconds}s exceeds maximum ${IOSNotification.MAX_TTL_SECONDS}s (30 days)`,
        );
      }
      if (payload.ttlSeconds === 0) {
        warnings.push('APNs TTL=0 means deliver immediately or discard — no retry');
      }
    }

    if (payload.imageUrl && !payload.imageUrl.startsWith('https://')) {
      warnings.push('APNs rich media requires HTTPS image URLs');
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  async send(deviceToken: string, payload: NotificationPayload): Promise<NotificationResult> {
    const validation = this.validate(payload);
    if (!validation.valid) {
      return {
        success: false,
        errorCode: 'APNS_VALIDATION_FAILED',
        errorMessage: validation.errors.join('; '),
        platform: Platform.iOS,
        recipientToken: deviceToken,
      };
    }

    if (validation.warnings.length > 0) {
      console.log(`[iOS/APNs] Warnings: ${validation.warnings.join(', ')}`);
    }

    console.log(`  [iOS/APNs] → device token: ${deviceToken.slice(0, 12)}...`);
    console.log(`  [iOS/APNs]   bundle: ${this.config.bundleId}, team: ${this.config.teamId}`);
    console.log(`  [iOS/APNs]   title: "${payload.title}"`);

    // Production implementation:
    // 1. Generate JWT: { alg: "ES256", kid: keyId } / { iss: teamId, iat: now }
    //    Signed with p8 private key (ES256)
    // 2. POST https://api.push.apple.com/3/device/{deviceToken}
    //    Headers: authorization: bearer {jwt}
    //             apns-topic: {bundleId}
    //             apns-push-type: alert
    //             apns-expiration: {now + ttlSeconds}
    //             apns-priority: 10 (high) or 5 (normal)
    // 3. 200 OK = success, 400/410 = bad token, 429 = rate limited

    return {
      success: true,
      messageId: `apns-${this.config.bundleId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      platform: Platform.iOS,
      deliveredAt: new Date(),
      recipientToken: deviceToken,
    };
  }
}

/**
 * IOSNotificationCreator — ConcreteCreator for iOS.
 *
 * Overrides createNotification() to return an IOSNotification.
 * Holds the iOS-specific configuration and passes it to the product.
 *
 * Business logic (sendTo, broadcast, validatePayload) is inherited from
 * NotificationCreator — it doesn't need to be re-implemented here.
 */
export class IOSNotificationCreator extends NotificationCreator {
  constructor(private readonly config: IOSConfig) {
    super();
  }

  createNotification(): Notification {
    return new IOSNotification(this.config);
  }
}
