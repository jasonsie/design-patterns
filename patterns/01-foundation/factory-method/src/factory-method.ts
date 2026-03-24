/**
 * Factory Method Pattern — Cross-Platform Notification Domain
 *
 * Intent (GoF): Define an interface for creating an object, but let subclasses
 * decide which class to instantiate. Factory Method lets a class defer
 * instantiation to subclasses.
 *
 * Scope: CLASS (not Object). This is critical: the pattern uses inheritance,
 * not composition. The abstract Creator class defines the factory method as an
 * abstract method that concrete subclasses override. The Creator's other methods
 * call the factory method — they are the "template" that defers object creation.
 *
 * TypeScript note vs. C++:
 *   In C++, the factory method is typically a virtual function returning a pointer
 *   to the Product base class. The Creator's other methods call it via virtual
 *   dispatch. In TypeScript, we use `abstract` classes and methods — the
 *   structural type system means any class with a matching shape satisfies the
 *   Product interface, even without explicit `implements`. However, we write
 *   explicit `implements` for clarity and to get compile-time checks. The key
 *   difference is that TypeScript's structural typing lets you test the Creator
 *   with a plain object that matches the Product interface — no class hierarchy
 *   required for test doubles.
 *
 * Participants:
 *   - Notification         : the Product interface
 *   - IOSNotification,
 *     AndroidNotification,
 *     WebNotification      : ConcreteProduct classes
 *   - NotificationCreator  : the abstract Creator (defines the factory method)
 *   - IOSCreator,
 *     AndroidCreator,
 *     WebCreator           : ConcreteCreator classes (override the factory method)
 */

// ─── Product interface ────────────────────────────────────────────────────────

/**
 * Notification — the Product interface.
 *
 * Every platform-specific notification must satisfy this contract.
 * The Creator's template methods (sendTo, schedule) only depend on this
 * interface — they never reference a concrete class.
 */
export interface Notification {
  /** The platform this notification targets */
  readonly platform: 'ios' | 'android' | 'web';

  /**
   * Deliver the notification to a recipient.
   * Each platform has a completely different delivery mechanism:
   *   iOS: APNs (Apple Push Notification service) — binary protocol, p8 JWT auth
   *   Android: FCM (Firebase Cloud Messaging) — HTTP v1 API, OAuth2
   *   Web: Web Push (RFC 8030) — VAPID keys, service worker registration
   */
  send(recipientToken: string, payload: NotificationPayload): Promise<NotificationResult>;

  /**
   * Validate that the payload is compatible with platform constraints.
   * iOS has a 4KB limit; FCM has different data/notification field requirements;
   * Web Push has content limits and TTL requirements.
   */
  validate(payload: NotificationPayload): ValidationResult;
}

export interface NotificationPayload {
  readonly title: string;
  readonly body: string;
  readonly data?: Record<string, string>;
  readonly imageUrl?: string;
  /** Time-to-live in seconds. Platform limits differ. */
  readonly ttlSeconds?: number;
  /** Notification category / channel for grouping */
  readonly category?: string;
}

export interface NotificationResult {
  readonly success: boolean;
  readonly messageId?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly platform: 'ios' | 'android' | 'web';
  readonly deliveredAt?: Date;
}

export interface ValidationResult {
  readonly valid: boolean;
  readonly errors: string[];
}

// ─── ConcreteProduct 1: iOS Notification ──────────────────────────────────────

/**
 * IOSNotification — ConcreteProduct.
 *
 * Implements APNs delivery. In production this calls the APNs HTTP/2 API
 * using a p8 private key and JWT authentication. iOS imposes a 4KB payload
 * limit and requires a device token from the app's registration callback.
 */
export class IOSNotification implements Notification {
  readonly platform = 'ios' as const;

  constructor(
    private readonly bundleId: string,
    private readonly teamId: string,
  ) {}

  validate(payload: NotificationPayload): ValidationResult {
    const errors: string[] = [];
    const jsonSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');

    if (jsonSize > 4096) {
      errors.push(`APNs payload exceeds 4KB limit (got ${jsonSize} bytes)`);
    }
    if (!payload.title || payload.title.length === 0) {
      errors.push('APNs requires a non-empty title');
    }
    if (payload.ttlSeconds !== undefined && payload.ttlSeconds > 2592000) {
      errors.push('APNs maximum TTL is 2592000 seconds (30 days)');
    }

    return { valid: errors.length === 0, errors };
  }

  async send(deviceToken: string, payload: NotificationPayload): Promise<NotificationResult> {
    const validation = this.validate(payload);
    if (!validation.valid) {
      return {
        success: false,
        errorCode: 'VALIDATION_FAILED',
        errorMessage: validation.errors.join('; '),
        platform: this.platform,
      };
    }

    console.log(`[iOS/APNs] Sending to device ${deviceToken.slice(0, 8)}...`);
    console.log(`  Bundle: ${this.bundleId} | Team: ${this.teamId}`);
    console.log(`  Title: "${payload.title}" | Body: "${payload.body}"`);

    // In production: POST to https://api.push.apple.com/3/device/{device-token}
    // with Authorization: bearer {jwt}, apns-topic: {bundleId}, apns-push-type: alert
    return {
      success: true,
      messageId: `apns-${this.bundleId}-${Date.now()}`,
      platform: this.platform,
      deliveredAt: new Date(),
    };
  }
}

// ─── ConcreteProduct 2: Android Notification ──────────────────────────────────

/**
 * AndroidNotification — ConcreteProduct.
 *
 * Implements FCM (Firebase Cloud Messaging) delivery via HTTP v1 API.
 * FCM distinguishes "notification" messages (shown by the OS) from "data"
 * messages (handled by the app). TTL is configured differently from APNs.
 * Registration token format is a long opaque string from the FCM SDK.
 */
export class AndroidNotification implements Notification {
  readonly platform = 'android' as const;

  constructor(
    private readonly projectId: string,
    private readonly serverKey: string,
  ) {}

  validate(payload: NotificationPayload): ValidationResult {
    const errors: string[] = [];

    if (payload.data) {
      for (const [key, value] of Object.entries(payload.data)) {
        if (key.startsWith('google.') || key.startsWith('gcm.')) {
          errors.push(`Data key "${key}" uses reserved FCM prefix`);
        }
        if (typeof value !== 'string') {
          errors.push(`Data value for key "${key}" must be a string`);
        }
      }
    }
    if (payload.ttlSeconds !== undefined && payload.ttlSeconds > 2419200) {
      errors.push('FCM maximum TTL is 2419200 seconds (28 days)');
    }

    return { valid: errors.length === 0, errors };
  }

  async send(registrationToken: string, payload: NotificationPayload): Promise<NotificationResult> {
    const validation = this.validate(payload);
    if (!validation.valid) {
      return {
        success: false,
        errorCode: 'VALIDATION_FAILED',
        errorMessage: validation.errors.join('; '),
        platform: this.platform,
      };
    }

    console.log(`[Android/FCM] Sending to token ${registrationToken.slice(0, 8)}...`);
    console.log(`  Project: ${this.projectId}`);
    console.log(`  Title: "${payload.title}" | Body: "${payload.body}"`);

    // In production: POST to https://fcm.googleapis.com/v1/projects/{projectId}/messages:send
    // with Authorization: Bearer {oauth2_token}
    // Body: { message: { token, notification: { title, body }, data, android: { ttl } } }
    return {
      success: true,
      messageId: `fcm-${this.projectId}-${Date.now()}`,
      platform: this.platform,
      deliveredAt: new Date(),
    };
  }
}

// ─── ConcreteProduct 3: Web Push Notification ─────────────────────────────────

/**
 * WebNotification — ConcreteProduct.
 *
 * Implements Web Push (RFC 8030) via VAPID authentication.
 * Unlike APNs/FCM, Web Push is a W3C standard — any browser implementing
 * the Push API can receive messages. The service worker registration
 * endpoint URL (from PushSubscription.endpoint) is the recipient token.
 * Payload must be encrypted using the subscription's publicKey + auth keys.
 */
export class WebNotification implements Notification {
  readonly platform = 'web' as const;

  constructor(
    private readonly vapidPublicKey: string,
    private readonly vapidPrivateKey: string,
    private readonly vapidSubject: string, // mailto: or https: URL
  ) {}

  validate(payload: NotificationPayload): ValidationResult {
    const errors: string[] = [];
    const payloadStr = JSON.stringify(payload);

    // Web Push payload limit after encryption overhead is approximately 3994 bytes
    if (Buffer.byteLength(payloadStr, 'utf8') > 3994) {
      errors.push('Web Push payload exceeds ~3994 byte limit after encryption');
    }
    if (payload.ttlSeconds !== undefined && payload.ttlSeconds < 0) {
      errors.push('Web Push TTL must be >= 0 (0 = deliver immediately or discard)');
    }

    return { valid: errors.length === 0, errors };
  }

  async send(subscriptionEndpoint: string, payload: NotificationPayload): Promise<NotificationResult> {
    const validation = this.validate(payload);
    if (!validation.valid) {
      return {
        success: false,
        errorCode: 'VALIDATION_FAILED',
        errorMessage: validation.errors.join('; '),
        platform: this.platform,
      };
    }

    console.log(`[Web/Push] Sending to endpoint ${subscriptionEndpoint.slice(0, 40)}...`);
    console.log(`  VAPID subject: ${this.vapidSubject}`);
    console.log(`  Title: "${payload.title}" | Body: "${payload.body}"`);

    // In production: encrypt payload using web-push library (RFC 8291 content encoding),
    // POST to subscriptionEndpoint with VAPID Authorization header,
    // TTL and Urgency headers per RFC 8030
    return {
      success: true,
      messageId: `webpush-${Date.now()}`,
      platform: this.platform,
      deliveredAt: new Date(),
    };
  }
}

// ─── Abstract Creator ─────────────────────────────────────────────────────────

/**
 * NotificationCreator — the abstract Creator.
 *
 * This is the heart of Factory Method: the abstract class that defines the
 * factory method `createNotification()` and template methods that use it.
 *
 * KEY INSIGHT: The Creator is NOT just a factory. It provides business logic
 * (sendTo, broadcast, scheduleFor) that depends on the Product interface.
 * The factory method is a "hook" that subclasses override to supply the
 * right product variant. The Creator's template methods don't know which
 * concrete Notification they're working with — they only know the interface.
 *
 * This is the CLASS scope distinction: the relationship is through inheritance
 * (subclassing the Creator), not composition (injecting a factory object).
 * Compare to Abstract Factory, which uses composition (object scope).
 *
 * Template Method connection:
 *   `sendTo()` is a Template Method. `createNotification()` is the abstract
 *   step it defers to subclasses. Factory Method is conceptually a special
 *   case of Template Method where the deferred step is object creation.
 */
export abstract class NotificationCreator {
  /**
   * The Factory Method.
   *
   * Subclasses MUST override this to return the appropriate ConcreteProduct.
   * The Creator's template methods call this, but they treat the result
   * only as a `Notification` — they never downcast or check the platform.
   */
  abstract createNotification(): Notification;

  /**
   * Template method: sends to a single recipient.
   *
   * Calls the factory method to get a Notification, then uses it.
   * This method is "stable" — it never changes when new platforms are added.
   * New platforms require only a new ConcreteCreator subclass.
   */
  async sendTo(
    recipientToken: string,
    payload: NotificationPayload,
  ): Promise<NotificationResult> {
    const notification = this.createNotification(); // factory method call
    console.log(`\n[Creator] Sending notification via ${notification.platform} platform`);
    return notification.send(recipientToken, payload);
  }

  /**
   * Template method: broadcasts to multiple recipients.
   *
   * Reuses `createNotification()` — all recipients on this creator's
   * platform get the same notification type. This logic is written once
   * in the abstract Creator and works for every platform without modification.
   */
  async broadcast(
    recipientTokens: string[],
    payload: NotificationPayload,
  ): Promise<NotificationResult[]> {
    const notification = this.createNotification(); // one instance, many sends
    console.log(`\n[Creator] Broadcasting to ${recipientTokens.length} ${notification.platform} recipients`);

    return Promise.all(
      recipientTokens.map(token => notification.send(token, payload))
    );
  }

  /**
   * Template method: validates before sending — returns errors without throwing.
   *
   * Business logic reused across all platforms via the Product interface.
   */
  validatePayload(payload: NotificationPayload): ValidationResult {
    const notification = this.createNotification();
    return notification.validate(payload);
  }
}

// ─── ConcreteCreator 1: iOS Creator ───────────────────────────────────────────

/**
 * IOSCreator — ConcreteCreator.
 *
 * Overrides the factory method to instantiate IOSNotification.
 * The Creator holds the platform-specific configuration (bundleId, teamId)
 * and passes it to the product at creation time.
 */
export class IOSCreator extends NotificationCreator {
  constructor(
    private readonly bundleId: string,
    private readonly teamId: string,
  ) {
    super();
  }

  createNotification(): Notification {
    return new IOSNotification(this.bundleId, this.teamId);
  }
}

// ─── ConcreteCreator 2: Android Creator ───────────────────────────────────────

/**
 * AndroidCreator — ConcreteCreator.
 *
 * Overrides the factory method to instantiate AndroidNotification.
 */
export class AndroidCreator extends NotificationCreator {
  constructor(
    private readonly projectId: string,
    private readonly serverKey: string,
  ) {
    super();
  }

  createNotification(): Notification {
    return new AndroidNotification(this.projectId, this.serverKey);
  }
}

// ─── ConcreteCreator 3: Web Creator ───────────────────────────────────────────

/**
 * WebCreator — ConcreteCreator.
 *
 * Overrides the factory method to instantiate WebNotification.
 */
export class WebCreator extends NotificationCreator {
  constructor(
    private readonly vapidPublicKey: string,
    private readonly vapidPrivateKey: string,
    private readonly vapidSubject: string,
  ) {
    super();
  }

  createNotification(): Notification {
    return new WebNotification(this.vapidPublicKey, this.vapidPrivateKey, this.vapidSubject);
  }
}

// ─── Creator Registry (parameterized factory method variant) ──────────────────

/**
 * Parameterized Factory Method variant.
 *
 * GoF describes a variant where the factory method takes a parameter to
 * select which product to create. Here we use a creator registry keyed by
 * platform string. This is useful when the platform is determined at runtime
 * (e.g., from a user's device type stored in a database).
 *
 * Note: in TypeScript this maps cleanly to a Map<string, () => NotificationCreator>
 * — a registry of factory functions. The "factory method" is now a lookup
 * plus invocation, not an abstract class method.
 */
export type PlatformKey = 'ios' | 'android' | 'web';

export type CreatorConfig = {
  ios: { bundleId: string; teamId: string };
  android: { projectId: string; serverKey: string };
  web: { vapidPublicKey: string; vapidPrivateKey: string; vapidSubject: string };
};

export function createCreatorForPlatform(
  platform: PlatformKey,
  config: CreatorConfig,
): NotificationCreator {
  switch (platform) {
    case 'ios':
      return new IOSCreator(config.ios.bundleId, config.ios.teamId);
    case 'android':
      return new AndroidCreator(config.android.projectId, config.android.serverKey);
    case 'web':
      return new WebCreator(
        config.web.vapidPublicKey,
        config.web.vapidPrivateKey,
        config.web.vapidSubject,
      );
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Factory Method — TypeScript-idiomatic alternative.
 *
 * In TypeScript, since the "factory method" pattern is about deferring
 * object creation, a higher-order function achieves the same effect without
 * requiring inheritance. The "creator" becomes a closure that captures config
 * and returns a Notification when called.
 *
 * This is appropriate for simple cases. The class-based approach (above)
 * is better when:
 *   1. The Creator has multiple template methods sharing factory output
 *   2. You need to subclass the Creator to add state or override behavior
 *   3. The GoF "Creator does work via the Product" pattern matters
 *
 * The functional variant collapses when the Creator's template methods
 * reference each other or hold mutable state.
 */
export type NotificationFactory = () => Notification;

export function makeIOSFactory(bundleId: string, teamId: string): NotificationFactory {
  return () => new IOSNotification(bundleId, teamId);
}

export function makeAndroidFactory(projectId: string, serverKey: string): NotificationFactory {
  return () => new AndroidNotification(projectId, serverKey);
}

export function makeWebFactory(
  vapidPublicKey: string,
  vapidPrivateKey: string,
  vapidSubject: string,
): NotificationFactory {
  return () => new WebNotification(vapidPublicKey, vapidPrivateKey, vapidSubject);
}

/**
 * FunctionalNotificationCreator — uses a factory function instead of an
 * abstract method. Demonstrates how TypeScript's first-class functions
 * express the pattern's core idea without inheritance.
 */
export class FunctionalNotificationCreator {
  constructor(private readonly factory: NotificationFactory) {}

  async sendTo(token: string, payload: NotificationPayload): Promise<NotificationResult> {
    const notification = this.factory(); // factory function call
    return notification.send(token, payload);
  }
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  Factory Method Pattern Demo — Cross-Platform Notifications');
  console.log('═══════════════════════════════════════════════════════════════');

  const payload: NotificationPayload = {
    title: 'Your order has shipped!',
    body: 'Order #12345 is on its way. Expected delivery: tomorrow.',
    data: { orderId: '12345', action: 'open_tracking' },
    ttlSeconds: 86400,
  };

  const config: CreatorConfig = {
    ios: { bundleId: 'com.myapp.store', teamId: 'TEAM123' },
    android: { projectId: 'myapp-prod', serverKey: 'server-key-xyz' },
    web: {
      vapidPublicKey: 'BNcR...public',
      vapidPrivateKey: 'private-key',
      vapidSubject: 'mailto:push@myapp.com',
    },
  };

  // ── OOP Variant: abstract Creator subclasses ──────────────────────────────

  console.log('\n── OOP Variant (abstract Creator subclasses) ────────────────────');

  // Each Creator knows how to create its platform's notification.
  // The business code (sendTo) is written once in the abstract Creator.
  const creators: NotificationCreator[] = [
    new IOSCreator(config.ios.bundleId, config.ios.teamId),
    new AndroidCreator(config.android.projectId, config.android.serverKey),
    new WebCreator(
      config.web.vapidPublicKey,
      config.web.vapidPrivateKey,
      config.web.vapidSubject,
    ),
  ];

  // sendTo is called identically for every platform — the factory method
  // inside each Creator handles the platform-specific instantiation.
  for (const creator of creators) {
    const result = await creator.sendTo('device-token-abc123', payload);
    console.log(`  → result: success=${result.success}, messageId=${result.messageId}`);
  }

  // ── Parameterized variant: select creator at runtime ─────────────────────

  console.log('\n── Parameterized Factory Method (runtime platform selection) ────');
  const platforms: PlatformKey[] = ['ios', 'android', 'web'];
  for (const platform of platforms) {
    const creator = createCreatorForPlatform(platform, config);
    const result = await creator.sendTo('token-xyz', payload);
    console.log(`  Platform: ${platform} → success=${result.success}`);
  }

  // ── Broadcast: template method reuse ─────────────────────────────────────

  console.log('\n── Broadcast (template method reuse) ───────────────────────────');
  const iosCreator = new IOSCreator(config.ios.bundleId, config.ios.teamId);
  const results = await iosCreator.broadcast(
    ['device-aaa', 'device-bbb', 'device-ccc'],
    payload,
  );
  console.log(`  Broadcast sent to ${results.length} devices, all success: ${results.every(r => r.success)}`);

  // ── Functional variant ────────────────────────────────────────────────────

  console.log('\n── Functional Variant (factory function, no inheritance) ────────');
  const webFactory = makeWebFactory(
    config.web.vapidPublicKey,
    config.web.vapidPrivateKey,
    config.web.vapidSubject,
  );
  const fnCreator = new FunctionalNotificationCreator(webFactory);
  const fnResult = await fnCreator.sendTo('https://fcm.googleapis.com/...', payload);
  console.log(`  Functional result: success=${fnResult.success}, platform=${fnResult.platform}`);

  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('  Key observation: sendTo() / broadcast() / validatePayload()');
  console.log('  are written once in NotificationCreator and work for ALL');
  console.log('  platforms. Only createNotification() differs per subclass.');
  console.log('═══════════════════════════════════════════════════════════════');
}

demo().catch(console.error);
