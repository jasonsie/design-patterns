// Concrete Creator: AndroidCreator — creates FCM-backed notifications
// What makes this one different: uses Firebase Cloud Messaging (FCM) HTTP v1 API
// with OAuth2 service account auth, distinguishes notification vs. data messages.

import {
  Notification,
  NotificationCreator,
  NotificationPayload,
  NotificationResult,
  ValidationResult,
  PlatformConstraints,
  Platform,
  AndroidConfig,
} from '../types/index.js';

/**
 * AndroidNotification — ConcreteProduct for Android.
 *
 * Encapsulates FCM HTTP v1 API delivery:
 *   - POST to https://fcm.googleapis.com/v1/projects/{projectId}/messages:send
 *   - OAuth2 authentication via service account (preferred) or legacy server key
 *   - Message types: notification (shown by OS) vs data (app handles silently)
 *   - TTL expressed as duration string: "86400s" (not integer seconds like APNs)
 *   - Registration token: long opaque string from FirebaseMessaging.getInstance().getToken()
 *   - Supports topics (/topics/...) and device groups in addition to individual tokens
 */
class AndroidNotification implements Notification {
  readonly platform = Platform.Android;

  private static readonly MAX_PAYLOAD_BYTES = 4096;
  private static readonly MAX_TTL_SECONDS = 2419200; // 28 days (FCM limit)

  // FCM reserved data key prefixes that cannot be used by apps
  private static readonly RESERVED_PREFIXES = ['google.', 'gcm.', 'from', 'notification'];

  constructor(private readonly config: AndroidConfig) {}

  getPlatformConstraints(): PlatformConstraints {
    return {
      platform: Platform.Android,
      maxPayloadBytes: AndroidNotification.MAX_PAYLOAD_BYTES,
      maxTtlSeconds: AndroidNotification.MAX_TTL_SECONDS,
      supportsImages: true,
      supportsData: true,
    };
  }

  validate(payload: NotificationPayload): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (payload.data) {
      for (const key of Object.keys(payload.data)) {
        if (AndroidNotification.RESERVED_PREFIXES.some(prefix => key.startsWith(prefix) || key === prefix)) {
          errors.push(`FCM data key "${key}" uses a reserved prefix or name`);
        }
      }
    }

    if (payload.ttlSeconds !== undefined) {
      if (payload.ttlSeconds > AndroidNotification.MAX_TTL_SECONDS) {
        errors.push(
          `FCM TTL ${payload.ttlSeconds}s exceeds maximum ${AndroidNotification.MAX_TTL_SECONDS}s (28 days)`,
        );
      }
    }

    const estimatedSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');
    if (estimatedSize > AndroidNotification.MAX_PAYLOAD_BYTES) {
      errors.push(`FCM payload estimated at ${estimatedSize} bytes, exceeds 4KB limit`);
    }

    if (!payload.title && !payload.data) {
      warnings.push('FCM message has neither notification title nor data — may be ignored by app');
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  async send(registrationToken: string, payload: NotificationPayload): Promise<NotificationResult> {
    const validation = this.validate(payload);
    if (!validation.valid) {
      return {
        success: false,
        errorCode: 'FCM_VALIDATION_FAILED',
        errorMessage: validation.errors.join('; '),
        platform: Platform.Android,
        recipientToken: registrationToken,
      };
    }

    if (validation.warnings.length > 0) {
      console.log(`[Android/FCM] Warnings: ${validation.warnings.join(', ')}`);
    }

    console.log(`  [Android/FCM] → token: ${registrationToken.slice(0, 12)}...`);
    console.log(`  [Android/FCM]   project: ${this.config.projectId}`);
    console.log(`  [Android/FCM]   title: "${payload.title}"`);

    // Production implementation:
    // 1. Obtain OAuth2 access token from service account credentials
    //    (or use legacy Authorization: key={serverKey} header)
    // 2. POST https://fcm.googleapis.com/v1/projects/{projectId}/messages:send
    //    Body: {
    //      message: {
    //        token: registrationToken,
    //        notification: { title, body },   // shown by OS if app is in background
    //        data: payload.data,              // delivered to app regardless of state
    //        android: {
    //          ttl: `${ttlSeconds}s`,
    //          priority: HIGH or NORMAL,
    //          notification: { image, channel_id }
    //        }
    //      }
    //    }
    // 3. 200 OK with { name: "projects/*/messages/*" } = success
    //    UNREGISTERED / NOT_FOUND = stale token, remove from DB
    //    QUOTA_EXCEEDED = backoff

    return {
      success: true,
      messageId: `fcm-${this.config.projectId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      platform: Platform.Android,
      deliveredAt: new Date(),
      recipientToken: registrationToken,
    };
  }
}

/**
 * AndroidNotificationCreator — ConcreteCreator for Android.
 *
 * Overrides createNotification() to return an AndroidNotification.
 * All template methods (sendTo, broadcast, validatePayload) are inherited
 * from NotificationCreator — nothing is re-implemented here.
 */
export class AndroidNotificationCreator extends NotificationCreator {
  constructor(private readonly config: AndroidConfig) {
    super();
  }

  createNotification(): Notification {
    return new AndroidNotification(this.config);
  }
}
