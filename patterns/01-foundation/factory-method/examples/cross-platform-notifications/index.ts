// Problem: Business logic that sends notifications is scattered with platform
// conditionals: `if (platform === 'ios') { APNs code } else if (platform === 'android')
// { FCM code }`. Every new platform requires modifying this logic — a violation
// of OCP. Testing requires mocking specific platform SDKs. Adding a Huawei Push
// Kit (HMS) integration forces changes in 6 different service files.
//
// Solution: Factory Method. Each platform gets a ConcreteCreator subclass that
// overrides createNotification() to return the right ConcreteProduct. The
// NotificationService (client) only holds abstract NotificationCreator references.
// Adding HMS = new HuaweiCreator file + new HuaweiNotification file. Zero other changes.

import {
  NotificationConfig,
  NotificationPayload,
  Platform,
} from './types/index.js';
import {
  IOSNotificationCreator,
  AndroidNotificationCreator,
  WebNotificationCreator,
} from './creators/index.js';
import { NotificationService } from './services/index.js';
import {
  buildOrderShippedPayload,
  buildFlashSalePayload,
  formatResult,
  summarizeResults,
  formatPayloadSummary,
  getPayloadSizeBytes,
} from './utils/index.js';

// ─── Configuration ────────────────────────────────────────────────────────────

const config: NotificationConfig = {
  ios: {
    bundleId: 'com.myshop.app',
    teamId: 'ABCDE12345',
    keyId: 'KEY123',
  },
  android: {
    projectId: 'myshop-production',
    serverKey: 'AAAA-FCM-server-key-placeholder',
  },
  web: {
    vapidPublicKey: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlzoIrDqhX...',
    vapidPrivateKey: 'vapid-private-key-placeholder',
    vapidSubject: 'mailto:push@myshop.com',
  },
};

// ─── Main Demo ────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('══════════════════════════════════════════════════════════════════');
  console.log('  Factory Method — Cross-Platform Notification System');
  console.log('══════════════════════════════════════════════════════════════════\n');
  console.log('Scenario: MyShop needs to notify users about order updates and');
  console.log('flash sales. Users are on iOS, Android, and Web (PWA).\n');
  console.log('Each platform has different SDKs, auth mechanisms, and constraints.');
  console.log('Business logic should NOT know which platform it\'s talking to.\n');

  // ── Step 1: Create ConcreteCreators — one per platform ───────────────────

  console.log('── Step 1: Create platform creators ────────────────────────────');
  const iosCreator = new IOSNotificationCreator(config.ios);
  const androidCreator = new AndroidNotificationCreator(config.android);
  const webCreator = new WebNotificationCreator(config.web);
  console.log('  IOSNotificationCreator    → wraps APNs (Apple Push Notification service)');
  console.log('  AndroidNotificationCreator → wraps FCM (Firebase Cloud Messaging)');
  console.log('  WebNotificationCreator    → wraps Web Push RFC 8030 / VAPID\n');

  // ── Step 2: Register creators in NotificationService ─────────────────────
  // The service only holds NotificationCreator (abstract type) references.
  // It has no import of IOSNotification, AndroidNotification, or WebNotification.

  console.log('── Step 2: Wire creators into NotificationService ──────────────');
  const service = new NotificationService({
    [Platform.iOS]: iosCreator,
    [Platform.Android]: androidCreator,
    [Platform.Web]: webCreator,
  });
  console.log(`  Registered platforms: [${service.getRegisteredPlatforms().join(', ')}]\n`);

  // ── Step 3: Single notification — order shipped ───────────────────────────

  console.log('── Step 3: Single notification (order shipped) ─────────────────');
  const orderPayload = buildOrderShippedPayload('ORD-88421', 'Tomorrow by 6pm');
  console.log(`  Payload: ${formatPayloadSummary(orderPayload)}`);
  console.log(`  Payload size: ${getPayloadSizeBytes(orderPayload)} bytes\n`);

  // Send to each platform using the same service.send() call — no platform logic here
  const singleResults = await Promise.all([
    service.send(Platform.iOS,     'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2', orderPayload),
    service.send(Platform.Android, 'eKmW4nP3Q2RsT1Uv0WxYzAbCdEfGhIjKlMnOpQrStUvWxYz12345678901234567890', orderPayload),
    service.send(Platform.Web,     'https://fcm.googleapis.com/fcm/send/eKmW4nP3...subscription-endpoint', orderPayload),
  ]);

  console.log('\n  Results:');
  singleResults.forEach(r => console.log(`    ${formatResult(r)}`));

  // ── Step 4: Flash sale broadcast — bulk sending ───────────────────────────

  console.log('\n── Step 4: Flash sale broadcast (bulk) ─────────────────────────');
  const salePayload = buildFlashSalePayload('SALE-SUMMER-2025', 30);
  console.log(`  Payload: ${formatPayloadSummary(salePayload)}`);

  const bulkResult = await service.broadcastBulk({
    payload: salePayload,
    targets: [
      // iOS users
      { creatorId: Platform.iOS, recipientToken: 'aaa' + 'b'.repeat(61), userId: 'user-001' },
      { creatorId: Platform.iOS, recipientToken: 'ccc' + 'd'.repeat(61), userId: 'user-002' },
      // Android users
      { creatorId: Platform.Android, recipientToken: 'fcm-token-android-user-003-' + 'x'.repeat(80), userId: 'user-003' },
      { creatorId: Platform.Android, recipientToken: 'fcm-token-android-user-004-' + 'y'.repeat(80), userId: 'user-004' },
      { creatorId: Platform.Android, recipientToken: 'fcm-token-android-user-005-' + 'z'.repeat(80), userId: 'user-005' },
      // Web users
      { creatorId: Platform.Web, recipientToken: 'https://updates.push.services.mozilla.com/push/user-006', userId: 'user-006' },
    ],
  });

  const stats = summarizeResults(bulkResult.results.map(r => r.result));
  console.log(`\n  Bulk summary: ${stats.succeeded}/${stats.total} succeeded in ${bulkResult.durationMs}ms`);
  for (const [platform, counts] of Object.entries(stats.byPlatform)) {
    console.log(`    ${platform}: ${counts.succeeded} ok, ${counts.failed} failed`);
  }

  // ── Step 5: Validate before send — payload too large ─────────────────────

  console.log('\n── Step 5: Validation — cross-platform pre-flight check ────────');
  const oversizedPayload: NotificationPayload = {
    title: 'Test',
    body: 'x'.repeat(5000), // deliberately oversized
    ttlSeconds: 86400,
  };

  const validations = service.validateForAllPlatforms(oversizedPayload);
  for (const [platform, result] of validations.entries()) {
    const status = result.valid ? 'PASS' : `FAIL (${result.errors.join('; ')})`;
    console.log(`  ${platform}: ${status}`);
  }

  // ── Step 6: Runtime extension — add Huawei Push Kit ──────────────────────

  console.log('\n── Step 6: Extend without modifying — add Huawei HMS ───────────');
  console.log('  Adding a new platform requires only:');
  console.log('  1. A new HuaweiNotification class (ConcreteProduct)');
  console.log('  2. A new HuaweiNotificationCreator class (ConcreteCreator)');
  console.log('  3. One registerCreator() call below');
  console.log('  NotificationService code: UNCHANGED. All existing platforms: UNCHANGED.\n');

  // Simulate a Huawei creator using WebCreator as a stand-in
  // (in real code this would be HuaweiNotificationCreator)
  const huaweiCreator = new WebNotificationCreator({
    vapidPublicKey: 'huawei-app-id',
    vapidPrivateKey: 'huawei-app-secret',
    vapidSubject: 'mailto:push@myshop.com',
  });
  service.registerCreator('huawei', huaweiCreator);

  const huaweiResult = await service.send('huawei', 'https://push.hicloud.com/pushsend/user-huawei-token', orderPayload);
  console.log(`  Huawei result: ${formatResult(huaweiResult)}`);
  console.log(`  Now registered: [${service.getRegisteredPlatforms().join(', ')}]`);

  // ── Summary ───────────────────────────────────────────────────────────────

  console.log('\n══════════════════════════════════════════════════════════════════');
  console.log('  Key Factory Method observations:');
  console.log('');
  console.log('  1. NotificationService.send() has NO platform conditionals.');
  console.log('     No `if (platform === "ios")` anywhere in the service.');
  console.log('');
  console.log('  2. Template methods (sendTo, broadcast, validatePayload) are');
  console.log('     written ONCE in NotificationCreator. All 3 platforms inherit');
  console.log('     them. Adding a 4th platform adds zero template method code.');
  console.log('');
  console.log('  3. The factory method (createNotification) is the ONLY thing');
  console.log('     that differs between IOSCreator, AndroidCreator, WebCreator.');
  console.log('     1 abstract method override per platform = full isolation.');
  console.log('');
  console.log('  4. This is a CLASS-scope pattern (inheritance-based), unlike');
  console.log('     most GoF patterns which use composition (object-scope).');
  console.log('     The Creator is subclassed, not composed.');
  console.log('══════════════════════════════════════════════════════════════════');
}

main().catch(console.error);
