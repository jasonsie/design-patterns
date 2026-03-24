# Singleton

## Design Scenario (設計情境)

> **EN**: Your application needs a single configuration store that's loaded once at startup (from env vars + remote config), shared across all modules, and never re-initialized. If two modules both import it, they must get the same instance. How do you enforce this?
> **中文**: 你的應用程式需要一個設定儲存器，在啟動時載入一次（來自環境變數和遠端設定），所有模組共享，且永遠不重新初始化。如果兩個模組都匯入它，必須取得相同的實例。如何強制這一點？

---

## [R] Requirements Exploration

### Core Problem

Configuration loading is expensive and stateful: you fetch remote feature flags, merge environment variables, validate required keys, and produce a frozen snapshot that the entire application trusts. If every module that needs config creates its own instance, you pay the loading cost multiple times, risk inconsistent values across modules (module A sees `featureFlags.darkMode = true`, module B sees `false`), and lose the ability to reason about config as a single source of truth.

The deeper issue is **shared mutable initialization**: the creation logic must run exactly once, and every caller thereafter must receive the same object. This is precisely what Singleton guarantees. In TypeScript there are three expressions of the pattern — the classic class-based OOP variant, the modern ES module singleton (the idiomatic approach), and the registry variant for multi-keyed singletons — each trading control for simplicity. The right choice depends on whether you need testability (dependency injection), global shared state (module-level), or multiple named instances (registry).

### When to Use This Pattern
- Exactly one instance is logically correct — a second instance would represent a bug (database connection pool, logger, config store)
- The instance is expensive to initialize and must be created lazily or once at startup
- Multiple modules need coordinated access to a single shared resource without passing it through every call site
- You need a global access point that enforces the single-instance constraint at the language level, not by convention

### When NOT to Use It
- You can inject the dependency through constructors or function parameters — doing so makes code testable and avoids hidden global state
- The class has no state that needs to be shared — a module with pure exported functions is simpler and equally reusable
- You need multiple parameterized instances of the same "type" — use a registry or factory instead
- You're writing a library — singletons in libraries fight with application-level dependency injection

---

## [A] Architecture

### Classification
- **Category**: Creational
- **Scope**: Object
- **Core principle**: Control object creation so only one instance exists; provide a global access point to it

### Structure

```
┌───────────────────────────────────────────┐
│               ConfigService               │
│───────────────────────────────────────────│
│ - static instance: ConfigService | null   │
│ - config: AppConfig                       │
│ - initialized: boolean                    │
│───────────────────────────────────────────│
│ - constructor()    ← private              │
│ + static getInstance(): ConfigService     │
│ + get(key): value                         │
│ + isLoaded(): boolean                     │
└───────────────────────────────────────────┘

    Client ──── ConfigService.getInstance() ──→ (always same object)

Module-level variant (idiomatic TypeScript/ESM):

┌───────────────────────────────────────────┐
│           config.service.ts (module)      │
│───────────────────────────────────────────│
│  const _instance = new ConfigService()    │
│  export { _instance as configService }    │
└───────────────────────────────────────────┘
    ESM module system guarantees single evaluation.
    Every import gets the same exported reference.
```

### Participants
| Role | Description |
|------|-------------|
| `ConfigService` | The Singleton class. Holds the single instance as a private static field. Private constructor prevents `new` outside the class. `getInstance()` creates on first call, returns the existing object on all subsequent calls. |
| `ConfigServiceRegistry` | A registry variant: a map of named singletons. Useful when you need one `ConfigService` per environment/tenant without duplicating the pattern boilerplate. |
| Client modules | Any module that calls `ConfigService.getInstance()` or imports the module-level export. They are guaranteed to receive the same object regardless of import order. |

### Collaborations

1. The application bootstrap calls `await ConfigService.getInstance().initialize()` once at startup.
2. Any subsequent call to `ConfigService.getInstance()` — from any module, at any time — returns the same already-initialized object.
3. In the module-level variant, the ESM loader evaluates the module once; all importers share the cached module export. No `getInstance()` call is needed.
4. In the registry variant, callers provide a key (e.g., `'production'` or `'test'`). The registry ensures one instance per key, not one instance globally.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// The data the singleton holds — a frozen snapshot of application config
interface AppConfig {
  readonly database: DatabaseConfig;
  readonly features: FeatureFlags;
  readonly environment: Environment;
  readonly apiBaseUrl: string;
  readonly logLevel: LogLevel;
}

interface DatabaseConfig {
  readonly host: string;
  readonly port: number;
  readonly name: string;
  readonly poolSize: number;
}

interface FeatureFlags {
  readonly darkMode: boolean;
  readonly betaFeatures: boolean;
  readonly maintenanceMode: boolean;
}

// The singleton's public contract
interface IConfigService {
  get<K extends keyof AppConfig>(key: K): AppConfig[K];
  isLoaded(): boolean;
  getAll(): Readonly<AppConfig>;
}
```

### Type Relationships

- `AppConfig` is a **value object** — a deeply readonly snapshot produced once during initialization
- `ConfigService` **implements** `IConfigService` — the interface enables mocking in tests
- `ConfigServiceRegistry` **composes** a `Map<string, ConfigService>` — each entry is a full Singleton managing its own instance
- `DatabaseConfig`, `FeatureFlags`, `Environment`, `LogLevel` are **nested value types** inside `AppConfig`

---

## [I] Interface Definition

### Public API

```typescript
// Classic OOP Singleton — lazy initialization
const config = ConfigService.getInstance();
await config.initialize({ remoteConfigUrl: 'https://config.api/v1' });

// Calling getInstance() again from any module returns the same object
const alsoConfig = ConfigService.getInstance();
console.log(config === alsoConfig); // true — same reference

// Read config values
const dbHost = config.get('database').host;
const isDark = config.get('features').darkMode;

// Module-level singleton — most idiomatic in TypeScript
import { configService } from './services/config.service';
configService.get('apiBaseUrl'); // already initialized at module load time

// Registry variant — named singletons
const prodConfig = ConfigServiceRegistry.getInstance('production');
const testConfig = ConfigServiceRegistry.getInstance('test');
console.log(prodConfig === testConfig); // false — different keys
console.log(prodConfig === ConfigServiceRegistry.getInstance('production')); // true
```

### Extension Points

To add a new config source (e.g., Vault secrets):

```typescript
// Implement the loader interface — no changes to ConfigService itself
class VaultConfigLoader implements ConfigLoader {
  async load(): Promise<Partial<AppConfig>> {
    const secrets = await vaultClient.read('secret/app');
    return { database: { password: secrets.db_password } };
  }
}

// Pass it during initialization — ConfigService merges all loaders
await ConfigService.getInstance().initialize({
  loaders: [new EnvConfigLoader(), new VaultConfigLoader()]
});
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Singleton, pp. 127–134):

1. **Controlled access to the sole instance.** Because the Singleton class encapsulates its sole instance, it has strict control over how and when clients access it. The class can exercise fine-grained control over access.
2. **Reduced name space.** Singleton improves on global variables by avoiding polluting the name space with global variables that store sole instances.
3. **Permits refinement of operations and representation.** The Singleton class may be subclassed, and it's easy to configure an application with an instance of this extended class. You can configure the application with an instance of the class you need at run-time.
4. **Permits a variable number of instances.** The pattern makes it easy to change your mind and allow more than one instance of the Singleton class (the Registry variant demonstrates this — allowing exactly N instances per key).
5. **More flexible than class operations.** Another way to package a singleton's functionality is to use class operations (static methods). But both techniques make it hard to change a design to allow more than one instance. Static methods can't be overridden polymorphically; `getInstance()` on a Singleton *can* be overridden in subclasses.

### TypeScript-Specific Considerations

- **Module singleton (idiomatic modern approach)**: In ESM, `import { configService } from './config.service'` is the most Typescript-idiomatic singleton. Node.js (and bundlers) cache module evaluations — the module body runs once, the exported object is shared. No `getInstance()` boilerplate needed. The downside is that module-level singletons are harder to replace in tests (use `vi.mock()` or dependency injection).
- **Generics for the registry**: `ConfigServiceRegistry.getInstance<T extends BaseConfig>(key: string): T` allows typed sub-configurations. Each registry entry can hold a different config shape while sharing the single-instance enforcement logic.
- **`private constructor` enforcement**: TypeScript's `private constructor()` prevents `new ConfigService()` at compile time. Combined with `Object.freeze()` on the instance, you get both creation control and immutability enforcement.
- **Thread-safety note**: Node.js is single-threaded (one JS event loop). The classic double-checked locking pattern from Java/C++ is unnecessary. However, *async initialization* introduces a subtle race: if two callers `await getInstance()` before the first initialization completes, you can get two initialization runs. The correct fix is to store the initialization `Promise` itself as the singleton, not just the result.

### Real-World Usage in the Wild

- **NestJS `@Injectable({ scope: Scope.DEFAULT })`**: NestJS's default injection scope creates one instance per application context and shares it — that's the Singleton scope. The IoC container manages the single instance; every class requesting the service via the constructor gets the same object injected.
- **Prisma Client**: The [Prisma best practices](https://www.prisma.io/docs/guides/performance-and-optimization/connection-management) docs explicitly recommend a module-level singleton: `export const prisma = new PrismaClient()` in `lib/prisma.ts`. Every file that imports it shares the one connection pool. Creating multiple PrismaClient instances exhausts database connections.
- **Winston logger**: `createLogger()` is typically called once and exported as a module-level constant. All application modules import it and write to the same log stream with the same transports configured. Multiple logger instances would produce duplicate log entries and divergent configuration.
- **Redux store in React apps**: `configureStore()` is called once at app root and the store is passed down via `<Provider store={store}>`. React-Redux's `useSelector` and `useDispatch` hooks always reference this single instance — classic Singleton via module-level export.

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Abstract Factory | Often used with | Abstract Factory classes are often implemented as Singletons. There should be only one factory of each type per application. |
| Facade | Often used with | The Facade object is often a Singleton because only one Facade object is required — it represents the entire subsystem. |
| Flyweight | Similar structure | Flyweight manages a collection of shared instances (one per unique key); Singleton manages exactly one. The registry variant of Singleton converges toward Flyweight. |
| Monostate | Alternative | Instead of controlling instance creation, Monostate makes all state static — every instance shares the same data. Achieves the same end result without preventing multiple instantiation. More testable, but semantically confusing. |

### Key Design Insights

1. **The module system IS a singleton factory.** In Node.js/ESM, exporting a constructed object (`export const x = new X()`) is the simplest, most idiomatic singleton. The module cache guarantees one execution. Before reaching for `private constructor` + `getInstance()`, ask whether a module-level export solves the problem.
2. **Async initialization breaks naive implementations.** If `getInstance()` returns a not-yet-initialized object, callers may read stale/empty state. The correct pattern is either (a) synchronous initialization with all data available at construction time, or (b) returning the initialization `Promise` as the "singleton" so all callers await the same work.
3. **Singletons are hard to test — inject them.** The canonical complaint about Singleton is that it wires global state into every module that calls `getInstance()`. The fix: accept an `IConfigService` parameter in functions/constructors, pass `ConfigService.getInstance()` at the call site. Tests inject a mock. You get singleton behavior in production and isolated behavior in tests.
