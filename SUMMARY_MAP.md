# GoF Design Patterns — Summary Map

> Source: *Design Patterns: Elements of Reusable Object-Oriented Software* — Gamma, Helm, Johnson, Vlissides (1994)
> Reference PDF: `reference/Design_Patterns.pdf`

---

## 1. Classification Table (GoF Table 1.1)

Two axes: **Purpose** (what the pattern does) × **Scope** (class-level inheritance vs object-level composition)

```
                  ┌─────────────────────────────────────────────────────────────────────────┐
                  │                          PURPOSE                                          │
                  ├──────────────────┬───────────────────┬──────────────────────────────────┤
                  │   CREATIONAL     │    STRUCTURAL      │          BEHAVIORAL               │
      ┌───────────┼──────────────────┼───────────────────┼──────────────────────────────────┤
      │           │ Factory Method   │ Adapter (class)   │ Interpreter                       │
S     │   Class   │                  │                   │ Template Method                   │
C     ├───────────┼──────────────────┼───────────────────┼──────────────────────────────────┤
O     │           │ Abstract Factory │ Adapter (object)  │ Chain of Responsibility           │
P     │           │ Builder          │ Bridge            │ Command                           │
E     │  Object   │ Prototype        │ Composite         │ Iterator                          │
      │           │ Singleton        │ Decorator         │ Mediator                          │
      │           │                  │ Facade            │ Memento                           │
      │           │                  │ Flyweight         │ Observer                          │
      │           │                  │ Proxy             │ State                             │
      │           │                  │                   │ Strategy                          │
      └───────────┴──────────────────┴───────────────────┴──────────────────────────────────┘

Class scope  = uses inheritance (static, compile-time)
Object scope = uses composition (dynamic, run-time)
```

---

## 2. Pattern Relationship Diagram (GoF Figure 1.1)

```
Builder ──creating composites──────────────────────────────► Composite ◄──adding responsibilities── Decorator
                                                                  │                                       │
                          Memento ◄──saving state of iteration──  │                                 changing skin
                              │                                    │ enumerating children            versus guts
                         Iterator ◄───────────────────────────────┘                                       │
                              │                                    │ adding operations                     ▼
                    avoiding  │                                    ▼                                   Strategy
                   hysteresis │                                 Visitor ◄──adding operations── Interpreter
                              │                                    │                               │
                              │                            defining │                       sharing terminal
                              │                            traversals│                        symbols
                              │                                    │                               │
                              ▼                                    ▼                               │
                           Adapter                        Chain of Responsibility                  │
                                                          defining the chain                       │
                                                                                           sharing │
Proxy ──────────────────────────────────────────────────────────────────────────────────          │
                                                                                                   │
Bridge ─────────────────────────────────────────────────────────────────────────────── Flyweight ◄┘
                                                                                           │
                                                              Command ◄──composed using── Composite
                                                                                           │ sharing composites
                                                                                           ▼
Mediator ──complex dependency management──► Observer                                   Strategy
                                                                                           │ sharing states
State ◄──────────────────────────────────────────────────────────────────────────────────┘
   │ defining algorithm's steps
   ▼
Template Method ──often uses──► Factory Method ◄──implement using── Abstract Factory
                                                                          │
                              Prototype ──configure factory dynamically──┘
                                                                          │ single instance
                                                                          ▼
                              Singleton ◄──single instance────────── Facade
```

### Key Relationships (Table)

| From | To | Relationship |
|------|----|-------------|
| Builder | Composite | creates composites |
| Iterator | Composite | enumerates children |
| Iterator | Memento | saves state of iteration |
| Composite | Visitor | defining traversals / adding operations |
| Composite | Command | composed using |
| Composite | Iterator | enumerating children |
| Decorator | Composite | adding responsibilities to objects |
| Decorator | Strategy | changing skin vs changing guts |
| Flyweight | Composite | sharing composites |
| Flyweight | Strategy | sharing strategies |
| Flyweight | Interpreter | sharing terminal symbols |
| Strategy | State | sharing states |
| Strategy | Template Method | defining algorithm's steps |
| Template Method | Factory Method | often uses |
| Visitor | Interpreter | adding operations |
| Visitor | Chain of Responsibility | defining the chain |
| Abstract Factory | Factory Method | implement using |
| Abstract Factory | Singleton | single instance |
| Abstract Factory | Prototype | configure factory dynamically |
| Facade | Singleton | single instance |
| Mediator | Observer | complex dependency management |
| Iterator | Adapter | avoiding hysteresis |

---

## 3. All 23 Patterns at a Glance

| # | Pattern | Category | Scope | Intent | EN Design Question | 設計問題 (繁中) |
|---|---------|----------|-------|--------|--------------------|---------------|
| 1 | Abstract Factory | Creational | Object | Create families of related objects without specifying concrete classes | You need to build UI components (Button, Dialog, Input) that look native on macOS, Windows, and Linux. How do you ensure components from different platforms are never mixed? | 你需要建立在 macOS、Windows、Linux 上外觀原生的 UI 元件（按鈕、對話框、輸入框）。你如何確保不同平台的元件不會混用？ |
| 2 | Builder | Creational | Object | Separate the construction of a complex object from its representation | You're building a query builder for a REST API client. Requests can have headers, params, body, auth, timeout — all optional. How do you construct complex request objects without telescoping constructors? | 你正在為 REST API 客戶端建立查詢構建器。請求可以有 headers、params、body、auth、timeout，全部可選。你如何在不使用望遠鏡式建構子的情況下構建複雜的請求物件？ |
| 3 | Factory Method | Creational | Class | Define an interface for creating an object, but let subclasses decide which class to instantiate | You're building a cross-platform notification system. Push notifications work differently on iOS, Android, and Web. Business logic shouldn't know which platform it's on. How do you structure notification creation? | 你正在建立跨平台通知系統。推播通知在 iOS、Android 和 Web 上的運作方式不同。業務邏輯不應知道運行在哪個平台。你如何組織通知的創建？ |
| 4 | Prototype | Creational | Object | Specify objects to create using a prototypical instance; create new objects by copying | Your game engine has complex prefab objects (enemies, items) with deep nested state. Spawning instances by re-running initialization is slow. How do you efficiently create many similar objects? | 你的遊戲引擎有複雜的預製物件（敵人、道具），具有深度嵌套狀態。通過重新運行初始化來生成實例很慢。你如何高效地創建許多相似的物件？ |
| 5 | Singleton | Creational | Object | Ensure a class only has one instance, with a global access point | Your app has a shared in-memory cache, a logger, and a config store. Multiple modules need to access the same instance. How do you ensure only one instance exists without passing it everywhere? | 你的應用程式有共用的記憶體快取、日誌器和配置存儲。多個模組需要存取同一個實例。你如何確保只有一個實例存在，而不需要到處傳遞它？ |
| 6 | Adapter | Structural | Class+Object | Convert one interface to another that clients expect | Your app was built with Axios for HTTP. You need to migrate to Fetch API, but hundreds of call sites use Axios-specific syntax. How do you migrate incrementally without rewriting everything? | 你的應用程式使用 Axios 處理 HTTP 請求。你需要遷移到 Fetch API，但有數百個呼叫點使用 Axios 特定語法。你如何在不一次性重寫所有內容的情況下逐步遷移？ |
| 7 | Bridge | Structural | Object | Decouple abstraction from implementation so both can vary independently | You have a Shape hierarchy (Circle, Rectangle) that needs to render in multiple ways (SVG, Canvas, WebGL). Using inheritance would create a class explosion (CircleSVG, CircleCanvas...). How do you structure this? | 你有一個 Shape 繼承結構（圓形、矩形），需要以多種方式渲染（SVG、Canvas、WebGL）。使用繼承會造成類別爆炸（CircleSVG、CircleCanvas...）。你如何組織這個結構？ |
| 8 | Composite | Structural | Object | Compose objects into tree structures; treat individual objects and compositions uniformly | Your e-commerce cart can contain individual products and bundles. Bundles can contain other bundles. The cart must calculate total price and apply discounts regardless of nesting depth. How do you model this? | 你的電商購物車可以包含單個商品和套裝。套裝可以包含其他套裝。購物車必須計算總價並套用折扣，不管嵌套深度如何。你如何建模？ |
| 9 | Decorator | Structural | Object | Attach additional responsibilities dynamically; flexible alternative to subclassing | Your logging library needs to support composable features: timestamps, log levels, color, JSON format, remote shipping. Users want different combinations. How do you avoid a class explosion? | 你的日誌庫需要支援可組合的功能：時間戳記、日誌級別、彩色輸出、JSON 格式、遠端傳送。使用者想要不同的組合。你如何避免類別爆炸？ |
| 10 | Facade | Structural | Object | Provide a unified interface to a set of interfaces in a subsystem | 網站需要與多個外部 tracking 廠商串接（GA4、Meta Pixel、GTM），而每家廠商皆需傳送不同的事件格式，業務邏輯不應知道有哪些 tracker 存在。你會如何設計？ | 網站需要與多個外部 tracking 廠商串接（GA4、Meta Pixel、GTM），而每家廠商皆需傳送不同的事件格式，業務邏輯不應知道有哪些 tracker 存在。你會如何設計？ |
| 11 | Flyweight | Structural | Object | Use sharing to support large numbers of fine-grained objects efficiently | Your text editor renders thousands of character objects per page. Each stores font, size, and color. Memory usage is exploding. How do you render 100,000 characters without 100,000 full objects? | 你的文字編輯器每頁渲染數千個字元物件，每個都存儲字體、大小和顏色。記憶體使用量急速增長。你如何在不創建 100,000 個完整物件的情況下渲染 100,000 個字元？ |
| 12 | Proxy | Structural | Object | Provide a surrogate or placeholder to control access to another object | Your ORM loads related entities eagerly by default, causing N+1 query problems. You need an object that looks like the real entity but delays the database query until the data is actually accessed. How? | 你的 ORM 預設急切載入相關實體，導致 N+1 查詢問題。你需要一個看起來像真實實體但延遲資料庫查詢直到實際存取資料的物件。怎麼做？ |
| 13 | Chain of Responsibility | Behavioral | Object | Avoid coupling sender to receiver; chain handlers and pass request along until one handles it | You're building an Express-like middleware system. A request goes through auth, rate limiting, logging, validation, and the actual handler in sequence. Each step can abort the chain. How do you design this pipeline? | 你正在建立一個類 Express 的中介層系統。請求依序通過身份驗證、速率限制、日誌記錄、驗證和實際處理程序。每個步驟都可以中止鏈路。你如何設計這個管道？ |
| 14 | Command | Behavioral | Object | Encapsulate a request as an object; support undo/redo, queuing, and logging | Your collaborative document editor needs undo/redo. Every user action (insert, delete, format) must be reversible and can be replayed in sequence for conflict resolution. How do you design the action system? | 你的協作文件編輯器需要撤銷/重做功能。每個使用者操作（插入、刪除、格式化）必須可逆，並且可以按順序重播以解決衝突。你如何設計操作系統？ |
| 15 | Interpreter | Behavioral | Class | Given a language, define a representation for its grammar and an interpreter that uses it | You need to add a search query DSL to your app: `status:open AND priority:high OR assignee:me`. Users can type these expressions, and your app evaluates them against a dataset. How do you parse and evaluate? | 你需要在應用程式中加入搜尋查詢 DSL：`status:open AND priority:high OR assignee:me`。使用者可以輸入這些表達式，應用程式針對資料集評估它們。你如何解析和評估？ |
| 16 | Iterator | Behavioral | Object | Provide sequential access to elements of an aggregate without exposing its representation | You have multiple collection types (array, linked list, tree, graph). Client code needs to traverse all of them with the same loop syntax, without knowing the underlying data structure. How? | 你有多種集合類型（陣列、鏈結串列、樹、圖）。客戶端程式碼需要使用相同的迴圈語法遍歷所有這些，而不知道底層資料結構。如何做到？ |
| 17 | Mediator | Behavioral | Object | Define an object that encapsulates how a set of objects interact; promotes loose coupling | Your checkout page has 6 UI components (cart, coupon, address, payment, summary, submit button) that constantly update each other. Direct coupling creates a spaghetti of event listeners. How do you coordinate them? | 你的結帳頁面有 6 個 UI 元件（購物車、優惠券、地址、付款、摘要、提交按鈕），它們不斷地互相更新。直接耦合創造了事件監聽器的義大利麵條。你如何協調它們？ |
| 18 | Memento | Behavioral | Object | Capture and externalize an object's internal state without violating encapsulation | Your image editor lets users make 50 edits and undo any of them. The image state is complex (pixels, layers, filters). You need to snapshot state efficiently without exposing internals. How? | 你的圖像編輯器讓使用者進行 50 次編輯並撤銷其中任何一個。圖像狀態很複雜（像素、圖層、濾鏡）。你需要高效地快照狀態而不暴露內部結構。如何做到？ |
| 19 | Observer | Behavioral | Object | Define a one-to-many dependency; when one object changes state, all dependents are notified | Your dashboard shows real-time stock prices. Multiple UI components (chart, ticker, alerts, portfolio) all need to update when prices change. How do you keep them in sync without tight coupling? | 你的儀表板需要顯示即時股價。多個 UI 元件（圖表、跑馬燈、警示、投資組合）都需要在價格變動時更新。你如何在不緊耦合的情況下保持同步？ |
| 20 | State | Behavioral | Object | Allow an object to alter its behavior when its internal state changes; appears to change its class | You're building a TCP connection object. Its behavior differs dramatically based on state: Closed (can connect), Listening (can accept), Established (can send/receive). Nested if-statements are becoming unmaintainable. | 你正在建立一個 TCP 連線物件。它的行為根據狀態有很大差異：已關閉（可以連線）、監聽中（可以接受）、已建立（可以傳送/接收）。巢狀的 if 陳述式變得難以維護。 |
| 21 | Strategy | Behavioral | Object | Define a family of algorithms, encapsulate each one, and make them interchangeable | Your e-commerce platform needs to support multiple payment methods (credit card, LINE Pay, Apple Pay). Each has different APIs, fee structures, and error handling. How do you design the payment system? | 你的電商平台需要支援多種付款方式（信用卡、LINE Pay、Apple Pay）。每種方式有不同的 API、手續費結構和錯誤處理。你如何設計付款系統？ |
| 22 | Template Method | Behavioral | Class | Define the skeleton of an algorithm; let subclasses redefine certain steps without changing structure | You're building a data import pipeline that supports CSV, JSON, and XML. The steps are always the same (validate → parse → transform → load → report) but parsing logic differs per format. How do you avoid duplicating the pipeline? | 你正在建立支援 CSV、JSON 和 XML 的資料匯入管道。步驟始終相同（驗證→解析→轉換→載入→報告），但每種格式的解析邏輯不同。你如何避免重複管道？ |
| 23 | Visitor | Behavioral | Object | Represent an operation to be performed on elements of an object structure; add new operations without changing element classes | You have an AST (Abstract Syntax Tree) with many node types. You need to add operations: type checking, code generation, optimization, pretty printing — without modifying the AST node classes every time. | 你有一個包含許多節點類型的 AST（抽象語法樹）。你需要添加操作：類型檢查、程式碼生成、優化、美化輸出——每次都不修改 AST 節點類別。 |

---

## 4. Problem-to-Pattern Mapping

### Object Creation Problems
| Problem | Pattern(s) |
|---------|-----------|
| Creating objects without specifying exact class | Factory Method, Abstract Factory |
| Creating families of related objects together | Abstract Factory |
| Building complex objects step by step | Builder |
| Cloning existing objects efficiently | Prototype |
| Ensuring only one instance exists | Singleton |

### Structural / Composition Problems
| Problem | Pattern(s) |
|---------|-----------|
| Making incompatible interfaces work together | Adapter |
| Separating abstraction from implementation | Bridge |
| Treating individual objects and groups uniformly | Composite |
| Adding responsibilities dynamically without subclassing | Decorator |
| Simplifying a complex subsystem with a unified interface | Facade |
| Sharing many fine-grained objects to save memory | Flyweight |
| Controlling or adding behavior when accessing an object | Proxy |

### Behavioral / Communication Problems
| Problem | Pattern(s) |
|---------|-----------|
| Decoupling sender from receiver | Chain of Responsibility, Mediator |
| Encapsulating a request for undo/redo/queuing | Command |
| Parsing and evaluating a grammar or DSL | Interpreter |
| Traversing collections without exposing internals | Iterator |
| Reducing direct communication between many objects | Mediator |
| Capturing and restoring object state | Memento |
| Notifying dependents when state changes | Observer |
| Changing behavior based on internal state | State |
| Swapping algorithms at runtime | Strategy |
| Defining algorithm skeleton with customizable steps | Template Method |
| Adding new operations to a type hierarchy without modifying it | Visitor |

---

## 5. Recommended Learning Order

Learning order is based on: (1) GoF's own recommendations, (2) prerequisite dependencies from Figure 1.1, (3) practical frequency in modern TypeScript/JavaScript codebases.

### Tier 1 — Foundation (start here)

These 8 patterns are the most commonly used and build the core intuitions.

| # | Pattern | Key Concept | Why First |
|---|---------|-------------|-----------|
| 1 | **Strategy** | Encapsulate what varies | Simplest behavioral pattern; shows programming to interfaces |
| 2 | **Observer** | One-to-many notification | Foundation of every reactive/event-driven system |
| 3 | **Decorator** | Wrap to extend | Elegant alternative to inheritance; composition over inheritance |
| 4 | **Factory Method** | Delegate object creation | Core creational pattern; appears in every framework |
| 5 | **Template Method** | Define skeleton, defer steps | Simple inheritance-based behavioral; contrasts well with Strategy |
| 6 | **Composite** | Treat leaf and node uniformly | Foundational for Iterator, Visitor, Command, Builder |
| 7 | **Adapter** | Convert interfaces | Immediately practical; every integration uses this |
| 8 | **Facade** | Simplify a subsystem | Common in SDKs and service layers |

### Tier 2 — Intermediate (after Tier 1)

| # | Pattern | Key Concept | Prerequisites |
|---|---------|-------------|--------------|
| 9 | **Abstract Factory** | Families of objects | Factory Method |
| 10 | **Builder** | Step-by-step construction | Composite (for complex objects) |
| 11 | **Singleton** | Constrained instantiation | — |
| 12 | **Proxy** | Surrogate with controlled access | — (structurally similar to Decorator) |
| 13 | **Command** | Request as object, undo/redo | Composite (composite commands) |
| 14 | **Iterator** | Sequential access | Composite (iterating trees) |
| 15 | **State** | Behavior varies by state | Strategy (similar structure, different intent) |

### Tier 3 — Advanced (after Tier 2)

| # | Pattern | Key Concept | Prerequisites |
|---|---------|-------------|--------------|
| 16 | **Bridge** | Vary abstraction and implementation independently | Adapter (compare and contrast) |
| 17 | **Flyweight** | Shared object pools | Composite (often used together) |
| 18 | **Mediator** | Centralized coordination | Observer (contrast: push vs centralize) |
| 19 | **Memento** | State snapshots | Command (often paired for undo) |
| 20 | **Chain of Responsibility** | Handler chain | Composite (chain of objects) |

### Tier 4 — Specialized (after Tier 3)

| # | Pattern | Key Concept | Prerequisites |
|---|---------|-------------|--------------|
| 21 | **Prototype** | Clone-based instantiation | — (less common in TS, but conceptually important) |
| 22 | **Visitor** | Double dispatch; add operations without modifying classes | Composite (visits Composite structures) |
| 23 | **Interpreter** | Grammar representation and evaluation | Composite + Visitor |

---

## 6. GoF Two Core Principles

> All design patterns distill from two fundamental OO design principles:

1. **Program to an interface, not an implementation.**
   Objects should be known only through their interfaces. Code that depends on abstractions, not concrete classes, is more reusable and flexible.

2. **Favor object composition over class inheritance.**
   Inheritance is static and defined at compile-time. Composition is dynamic and can be changed at runtime. Overuse of inheritance leads to fragile, rigid hierarchies.

> Whenever you feel "should I subclass or compose?" — default to composition.

---

## 7. Pattern Folder Index

Implementations live in `patterns/` organized by learning tier:

```
patterns/
  01-foundation/            # Tier 1 — Start here (8 patterns)
    strategy/
    observer/
    decorator/
    factory-method/
    template-method/
    composite/
    adapter/
    facade/
  02-intermediate/          # Tier 2 (7 patterns)
    abstract-factory/
    builder/
    singleton/
    proxy/
    command/
    iterator/
    state/
  03-advanced/              # Tier 3 (5 patterns)
    bridge/
    flyweight/
    mediator/
    memento/
    chain-of-responsibility/
  04-specialized/           # Tier 4 (3 patterns)
    prototype/
    visitor/
    interpreter/
```

Each pattern folder:
- `README.md` — RADIO walkthrough with bilingual design scenario
- `src/{name}.ts` — OOP + functional TypeScript implementation
- `src/{name}.test.ts` — vitest tests
- `examples/{scenario}/` — FE folder structure: `types/`, pattern-specific folder, `services/`, `utils/`, `index.ts`

Run any example: `npx tsx patterns/{tier}/{name}/examples/{scenario}/index.ts`
Run tests: `npx vitest run patterns/{tier}/{name}/`

---

## 8. Implementation Status

Legend: ✅ Complete (README + src + tests + examples) | 📄 README only | ❌ Not started

### Tier 1 — Foundation
| Pattern | Status |
|---------|--------|
| Strategy | ✅ Complete |
| Observer | ✅ Complete |
| Decorator | ✅ Complete |
| Factory Method | ✅ Complete |
| Template Method | ✅ Complete |
| Composite | ✅ Complete |
| Adapter | ✅ Complete |
| Facade | ✅ Complete |

### Tier 2 — Intermediate
| Pattern | Status |
|---------|--------|
| Abstract Factory | ✅ Complete |
| Builder | ✅ Complete |
| Singleton | ✅ Complete |
| Proxy | ✅ Complete |
| Command | ✅ Complete |
| Iterator | ✅ Complete |
| State | ✅ Complete |

### Tier 3 — Advanced
| Pattern | Status |
|---------|--------|
| Bridge | ✅ Complete |
| Flyweight | ✅ Complete |
| Mediator | ✅ Complete |
| Memento | ✅ Complete |
| Chain of Responsibility | ✅ Complete |

### Tier 4 — Specialized
| Pattern | Status |
|---------|--------|
| Prototype | ✅ Complete |
| Visitor | ✅ Complete |
| Interpreter | ✅ Complete |
