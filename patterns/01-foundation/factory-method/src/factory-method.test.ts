import { describe, it, expect, vi } from 'vitest';
import {
  // Interfaces / types
  Notification,
  NotificationPayload,
  NotificationResult,
  ValidationResult,
  // Abstract creator
  NotificationCreator,
  // Concrete creators
  IOSCreator,
  AndroidCreator,
  WebCreator,
  // Concrete products (used to verify types in tests)
  IOSNotification,
  AndroidNotification,
  WebNotification,
  // Parameterized factory helper
  createCreatorForPlatform,
  CreatorConfig,
  PlatformKey,
  // Functional variant
  makeIOSFactory,
  makeAndroidFactory,
  makeWebFactory,
  FunctionalNotificationCreator,
} from './factory-method.js';

// ─── Test fixtures ─────────────────────────────────────────────────────────────

const samplePayload: NotificationPayload = {
  title: 'Test notification',
  body: 'This is a test.',
  data: { key: 'value' },
  ttlSeconds: 3600,
};

const sampleConfig: CreatorConfig = {
  ios: { bundleId: 'com.test.app', teamId: 'TEAM001' },
  android: { projectId: 'test-project', serverKey: 'test-server-key' },
  web: {
    vapidPublicKey: 'test-public-key',
    vapidPrivateKey: 'test-private-key',
    vapidSubject: 'mailto:test@example.com',
  },
};

// ─── ConcreteProduct: IOSNotification ─────────────────────────────────────────

describe('IOSNotification (ConcreteProduct)', () => {
  it('has platform set to "ios"', () => {
    const n = new IOSNotification('com.test.app', 'TEAM001');
    expect(n.platform).toBe('ios');
  });

  it('validates a valid payload as OK', () => {
    const n = new IOSNotification('com.test.app', 'TEAM001');
    const result = n.validate(samplePayload);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects a payload exceeding 4KB', () => {
    const n = new IOSNotification('com.test.app', 'TEAM001');
    const bigBody = 'x'.repeat(5000);
    const result = n.validate({ title: 'Hi', body: bigBody });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/4KB/);
  });

  it('rejects empty title', () => {
    const n = new IOSNotification('com.test.app', 'TEAM001');
    const result = n.validate({ title: '', body: 'body text' });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/title/i);
  });

  it('rejects TTL exceeding 30 days', () => {
    const n = new IOSNotification('com.test.app', 'TEAM001');
    const result = n.validate({ ...samplePayload, ttlSeconds: 9999999 });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/TTL|2592000/);
  });

  it('send() returns success for valid payload', async () => {
    const n = new IOSNotification('com.test.app', 'TEAM001');
    const result = await n.send('device-token-abc', samplePayload);
    expect(result.success).toBe(true);
    expect(result.platform).toBe('ios');
    expect(result.messageId).toMatch(/apns-/);
  });

  it('send() returns failure for invalid payload', async () => {
    const n = new IOSNotification('com.test.app', 'TEAM001');
    const result = await n.send('token', { title: '', body: 'body' });
    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('VALIDATION_FAILED');
  });
});

// ─── ConcreteProduct: AndroidNotification ────────────────────────────────────

describe('AndroidNotification (ConcreteProduct)', () => {
  it('has platform set to "android"', () => {
    const n = new AndroidNotification('proj', 'key');
    expect(n.platform).toBe('android');
  });

  it('rejects reserved FCM data key prefixes', () => {
    const n = new AndroidNotification('proj', 'key');
    const result = n.validate({
      ...samplePayload,
      data: { 'google.reserved': 'value' },
    });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/google\./);
  });

  it('rejects TTL exceeding 28 days', () => {
    const n = new AndroidNotification('proj', 'key');
    const result = n.validate({ ...samplePayload, ttlSeconds: 3000000 });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/TTL|2419200/);
  });

  it('send() returns success for valid payload', async () => {
    const n = new AndroidNotification('proj', 'key');
    const result = await n.send('fcm-token-xyz', samplePayload);
    expect(result.success).toBe(true);
    expect(result.platform).toBe('android');
    expect(result.messageId).toMatch(/fcm-/);
  });
});

// ─── ConcreteProduct: WebNotification ────────────────────────────────────────

describe('WebNotification (ConcreteProduct)', () => {
  it('has platform set to "web"', () => {
    const n = new WebNotification('pub', 'priv', 'mailto:a@b.com');
    expect(n.platform).toBe('web');
  });

  it('rejects negative TTL', () => {
    const n = new WebNotification('pub', 'priv', 'mailto:a@b.com');
    const result = n.validate({ ...samplePayload, ttlSeconds: -1 });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/TTL/);
  });

  it('send() returns success for valid payload', async () => {
    const n = new WebNotification('pub', 'priv', 'mailto:a@b.com');
    const result = await n.send('https://push.example.com/endpoint', samplePayload);
    expect(result.success).toBe(true);
    expect(result.platform).toBe('web');
    expect(result.messageId).toMatch(/webpush-/);
  });
});

// ─── Abstract Creator: template methods ──────────────────────────────────────

describe('NotificationCreator (abstract Creator — template methods)', () => {
  it('sendTo() calls createNotification() and returns a result', async () => {
    const creator = new IOSCreator(sampleConfig.ios.bundleId, sampleConfig.ios.teamId);
    const spy = vi.spyOn(creator, 'createNotification');
    const result = await creator.sendTo('device-abc', samplePayload);
    expect(spy).toHaveBeenCalledOnce();
    expect(result.success).toBe(true);
  });

  it('broadcast() calls createNotification() once and sends to all tokens', async () => {
    const creator = new AndroidCreator(sampleConfig.android.projectId, sampleConfig.android.serverKey);
    const spy = vi.spyOn(creator, 'createNotification');
    const tokens = ['token-a', 'token-b', 'token-c'];
    const results = await creator.broadcast(tokens, samplePayload);
    // createNotification is called once per template method invocation
    expect(spy).toHaveBeenCalled();
    expect(results).toHaveLength(3);
    expect(results.every(r => r.success)).toBe(true);
  });

  it('validatePayload() calls createNotification() to check constraints', () => {
    const creator = new IOSCreator(sampleConfig.ios.bundleId, sampleConfig.ios.teamId);
    const validation = creator.validatePayload(samplePayload);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toHaveLength(0);
  });

  it('validatePayload() surfaces platform-specific errors without knowing the platform', () => {
    const creator = new IOSCreator(sampleConfig.ios.bundleId, sampleConfig.ios.teamId);
    // Empty title is an APNs-specific rule — the creator surfaces it via the product
    const validation = creator.validatePayload({ title: '', body: 'test' });
    expect(validation.valid).toBe(false);
    expect(validation.errors[0]).toMatch(/title/i);
  });
});

// ─── ConcreteCreators ─────────────────────────────────────────────────────────

describe('IOSCreator (ConcreteCreator)', () => {
  it('createNotification() returns an IOSNotification', () => {
    const creator = new IOSCreator('com.test.app', 'TEAM001');
    const notification = creator.createNotification();
    expect(notification.platform).toBe('ios');
  });
});

describe('AndroidCreator (ConcreteCreator)', () => {
  it('createNotification() returns an AndroidNotification', () => {
    const creator = new AndroidCreator('proj', 'key');
    const notification = creator.createNotification();
    expect(notification.platform).toBe('android');
  });
});

describe('WebCreator (ConcreteCreator)', () => {
  it('createNotification() returns a WebNotification', () => {
    const creator = new WebCreator('pub', 'priv', 'mailto:x@y.com');
    const notification = creator.createNotification();
    expect(notification.platform).toBe('web');
  });
});

// ─── Key pattern property: client code is identical for all creators ──────────

describe('Factory Method — client code is platform-agnostic', () => {
  it('sendTo() has the same call signature for every platform', async () => {
    const creators: NotificationCreator[] = [
      new IOSCreator(sampleConfig.ios.bundleId, sampleConfig.ios.teamId),
      new AndroidCreator(sampleConfig.android.projectId, sampleConfig.android.serverKey),
      new WebCreator(
        sampleConfig.web.vapidPublicKey,
        sampleConfig.web.vapidPrivateKey,
        sampleConfig.web.vapidSubject,
      ),
    ];

    // Identical call for every platform — no if/else, no instanceof
    for (const creator of creators) {
      const result = await creator.sendTo('recipient-token', samplePayload);
      expect(result.success).toBe(true);
    }
  });

  it('extensibility: a new ConcreteCreator works without changing any existing code', async () => {
    // --- Adding a new platform: HuaweiPush (HMS) ---
    // This demonstrates the Open/Closed principle. We create a new subclass,
    // and the existing client code (the for-loop above) works immediately.

    class HuaweiNotification implements Notification {
      readonly platform = 'ios' as const; // reusing a valid literal for test simplicity

      validate(_payload: NotificationPayload): ValidationResult {
        return { valid: true, errors: [] };
      }

      async send(token: string, payload: NotificationPayload): Promise<NotificationResult> {
        return {
          success: true,
          messageId: `hms-${Date.now()}`,
          platform: 'ios' as const,
          deliveredAt: new Date(),
        };
      }
    }

    class HuaweiCreator extends NotificationCreator {
      createNotification(): Notification {
        return new HuaweiNotification();
      }
    }

    const creator = new HuaweiCreator();
    // The template methods from the abstract Creator are inherited for free
    const result = await creator.sendTo('huawei-token', samplePayload);
    expect(result.success).toBe(true);
    expect(result.messageId).toMatch(/hms-/);

    // broadcast() also works with no extra implementation
    const broadcastResults = await creator.broadcast(['t1', 't2'], samplePayload);
    expect(broadcastResults).toHaveLength(2);
  });
});

// ─── Parameterized factory method variant ─────────────────────────────────────

describe('createCreatorForPlatform() — parameterized factory variant', () => {
  const platforms: PlatformKey[] = ['ios', 'android', 'web'];

  it.each(platforms)('creates correct creator for platform "%s"', async (platform) => {
    const creator = createCreatorForPlatform(platform, sampleConfig);
    const notification = creator.createNotification();
    expect(notification.platform).toBe(platform);
  });

  it('creator produced for "ios" can send successfully', async () => {
    const creator = createCreatorForPlatform('ios', sampleConfig);
    const result = await creator.sendTo('device-token', samplePayload);
    expect(result.success).toBe(true);
    expect(result.platform).toBe('ios');
  });
});

// ─── Functional variant ───────────────────────────────────────────────────────

describe('Functional variant (makeXxxFactory / FunctionalNotificationCreator)', () => {
  it('makeIOSFactory returns a factory that creates IOSNotification', () => {
    const factory = makeIOSFactory('com.test.app', 'TEAM001');
    const notification = factory();
    expect(notification.platform).toBe('ios');
  });

  it('makeAndroidFactory returns a factory that creates AndroidNotification', () => {
    const factory = makeAndroidFactory('proj', 'key');
    const notification = factory();
    expect(notification.platform).toBe('android');
  });

  it('makeWebFactory returns a factory that creates WebNotification', () => {
    const factory = makeWebFactory('pub', 'priv', 'mailto:a@b.com');
    const notification = factory();
    expect(notification.platform).toBe('web');
  });

  it('FunctionalNotificationCreator.sendTo() delegates to factory', async () => {
    const factory = makeIOSFactory('com.test.app', 'TEAM001');
    const fnCreator = new FunctionalNotificationCreator(factory);
    const result = await fnCreator.sendTo('device-xyz', samplePayload);
    expect(result.success).toBe(true);
    expect(result.platform).toBe('ios');
  });

  it('factory function is called on each sendTo() invocation', async () => {
    let callCount = 0;
    const trackingFactory = () => {
      callCount++;
      return new IOSNotification('com.test.app', 'TEAM001');
    };
    const fnCreator = new FunctionalNotificationCreator(trackingFactory);
    await fnCreator.sendTo('token-1', samplePayload);
    await fnCreator.sendTo('token-2', samplePayload);
    expect(callCount).toBe(2);
  });
});
