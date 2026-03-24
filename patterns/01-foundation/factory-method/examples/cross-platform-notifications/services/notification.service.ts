/**
 * NotificationService — the Client in Factory Method.
 *
 * This is the "business logic" layer that triggers notifications. It:
 *   1. Receives a NotificationCreator (abstract type — no concrete class imports)
 *   2. Uses the creator's template methods to send notifications
 *   3. Has NO knowledge of iOS / Android / Web implementation details
 *
 * This is the key design win of Factory Method:
 *   If you add a new platform (e.g., Huawei Push Kit for HMS), you create
 *   a new ConcreteCreator subclass and a new ConcreteProduct — and this
 *   service code requires zero changes.
 *
 * Compare to the naive approach:
 *   if (platform === 'ios') { ... APNs code ... }
 *   else if (platform === 'android') { ... FCM code ... }
 *   else if (platform === 'web') { ... Web Push code ... }
 *   // Adding platform #4 means touching this file — tight coupling.
 */

import type {
  NotificationCreator,
  NotificationPayload,
  NotificationResult,
  ValidationResult,
  Platform,
} from '../types/index.js';

export interface NotificationTarget {
  readonly creatorId: string; // identifies which platform/creator to use
  readonly recipientToken: string;
  readonly userId?: string; // for logging/analytics
}

export interface BulkNotificationRequest {
  readonly payload: NotificationPayload;
  readonly targets: NotificationTarget[];
}

export interface BulkNotificationSummary {
  readonly totalSent: number;
  readonly successCount: number;
  readonly failureCount: number;
  readonly results: Array<{ target: NotificationTarget; result: NotificationResult }>;
  readonly durationMs: number;
}

/**
 * NotificationService — the client that orchestrates notification delivery.
 *
 * Accepts a registry of NotificationCreator instances keyed by a string ID
 * (which could be a Platform enum, a user segment name, or any routing key).
 * The service itself never knows which concrete Creator is being used —
 * it only calls the abstract interface methods.
 */
export class NotificationService {
  private readonly creators: Map<string, NotificationCreator>;

  constructor(creatorRegistry: Record<string, NotificationCreator>) {
    this.creators = new Map(Object.entries(creatorRegistry));
  }

  /**
   * Register an additional creator at runtime.
   * Demonstrates open/closed: we extend without modifying this class.
   */
  registerCreator(id: string, creator: NotificationCreator): void {
    this.creators.set(id, creator);
    console.log(`[NotificationService] Registered creator for platform key: "${id}"`);
  }

  /**
   * Send a notification to a single target via the appropriate creator.
   * The service doesn't know or care what platform "creatorId" maps to.
   */
  async send(
    creatorId: string,
    recipientToken: string,
    payload: NotificationPayload,
  ): Promise<NotificationResult> {
    const creator = this.getCreator(creatorId);

    // Validate before sending — uses the creator's template method which
    // internally calls createNotification().validate()
    const validation: ValidationResult = creator.validatePayload(payload);
    if (!validation.valid) {
      console.warn(
        `[NotificationService] Validation failed for "${creatorId}": ${validation.errors.join(', ')}`,
      );
      return {
        success: false,
        errorCode: 'VALIDATION_FAILED',
        errorMessage: validation.errors.join('; '),
        platform: this.getPlatformFromCreator(creator),
        recipientToken,
      };
    }

    // Delegate to the creator's template method — which calls createNotification().send()
    return creator.sendTo(recipientToken, payload);
  }

  /**
   * Broadcast a notification to multiple targets across potentially different platforms.
   * Internally groups by creatorId for efficient batch delivery.
   */
  async broadcastBulk(request: BulkNotificationRequest): Promise<BulkNotificationSummary> {
    const startTime = Date.now();
    console.log(`\n[NotificationService] Broadcasting to ${request.targets.length} targets`);

    // Group targets by creatorId for batched delivery
    const byCreator = new Map<string, NotificationTarget[]>();
    for (const target of request.targets) {
      const existing = byCreator.get(target.creatorId) ?? [];
      existing.push(target);
      byCreator.set(target.creatorId, existing);
    }

    // Send each platform's batch using that creator's broadcast() template method
    const allResults: Array<{ target: NotificationTarget; result: NotificationResult }> = [];

    for (const [creatorId, targets] of byCreator.entries()) {
      const creator = this.getCreator(creatorId);
      const tokens = targets.map(t => t.recipientToken);

      console.log(`[NotificationService] Sending ${tokens.length} notifications via "${creatorId}"`);

      // broadcast() is a template method on NotificationCreator — one call,
      // all recipients on this platform. Platform details are entirely invisible here.
      const results = await creator.broadcast(tokens, request.payload);

      for (let i = 0; i < results.length; i++) {
        allResults.push({ target: targets[i]!, result: results[i]! });
      }
    }

    const successCount = allResults.filter(r => r.result.success).length;
    const summary: BulkNotificationSummary = {
      totalSent: allResults.length,
      successCount,
      failureCount: allResults.length - successCount,
      results: allResults,
      durationMs: Date.now() - startTime,
    };

    console.log(
      `[NotificationService] Bulk complete: ${successCount}/${allResults.length} succeeded in ${summary.durationMs}ms`,
    );

    return summary;
  }

  /**
   * Validate a payload against all registered creators.
   * Useful for pre-flight checking before attempting delivery.
   */
  validateForAllPlatforms(payload: NotificationPayload): Map<string, ValidationResult> {
    const results = new Map<string, ValidationResult>();
    for (const [id, creator] of this.creators.entries()) {
      results.set(id, creator.validatePayload(payload));
    }
    return results;
  }

  /**
   * Return the list of registered creator IDs.
   * Useful for logging, admin endpoints, and testing.
   */
  getRegisteredPlatforms(): string[] {
    return [...this.creators.keys()];
  }

  private getCreator(creatorId: string): NotificationCreator {
    const creator = this.creators.get(creatorId);
    if (!creator) {
      throw new Error(
        `NotificationService: no creator registered for platform "${creatorId}". ` +
        `Registered: [${[...this.creators.keys()].join(', ')}]`,
      );
    }
    return creator;
  }

  // Helper: get platform type from creator without knowing its concrete type
  // We call getConstraints() (a template method) which calls createNotification()
  private getPlatformFromCreator(creator: NotificationCreator): Platform {
    return creator.getConstraints().platform;
  }
}
