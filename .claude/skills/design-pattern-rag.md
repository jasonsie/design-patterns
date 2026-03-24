# Skill: design-pattern-rag

Extract structured knowledge for a GoF design pattern by **actively reading the PDF** using the Read tool, then producing the 4-field RAG output used by the implementation skill.

## When to Use

Before implementing any design pattern. This skill tells you exactly which PDF pages to read and what to extract from them.

---

## Step 0: Look Up Your Pattern's Pages

Find your pattern in this table to get the exact page range:

| Pattern | Pages | Category | Scope |
|---------|-------|----------|-------|
| Abstract Factory | 87-96 | Creational | Object |
| Builder | 97-106 | Creational | Object |
| Factory Method | 107-116 | Creational | Class |
| Prototype | 117-126 | Creational | Object |
| Singleton | 127-134 | Creational | Object |
| Adapter | 139-150 | Structural | Class+Object |
| Bridge | 151-162 | Structural | Object |
| Composite | 163-174 | Structural | Object |
| Decorator | 175-184 | Structural | Object |
| Facade | 185-194 | Structural | Object |
| Flyweight | 195-206 | Structural | Object |
| Proxy | 207-217 | Structural | Object |
| Chain of Responsibility | 223-232 | Behavioral | Object |
| Command | 233-242 | Behavioral | Object |
| Interpreter | 243-256 | Behavioral | Class |
| Iterator | 257-272 | Behavioral | Object |
| Mediator | 273-282 | Behavioral | Object |
| Memento | 283-292 | Behavioral | Object |
| Observer | 293-304 | Behavioral | Object |
| State | 305-314 | Behavioral | Object |
| Strategy | 315-324 | Behavioral | Object |
| Template Method | 325-330 | Behavioral | Class |
| Visitor | 331-344 | Behavioral | Object |

---

## Step 1: READ the PDF (mandatory tool call)

**You MUST use the Read tool with the `pages` parameter.** Do not rely on prior knowledge — always read the actual book pages first.

```
Read tool call:
  file_path: /Users/jason/Developer/x-learn/programming-concepts/design-patterns/reference/Design_Patterns.pdf
  pages: "{start}-{end}"   ← substitute your pattern's page range from the table above
```

For example, for Strategy:
```
Read(
  file_path = ".../reference/Design_Patterns.pdf",
  pages = "315-324"
)
```

Read the pages in **two passes** if the range is > 10 pages (some patterns span ~15 pages):
- First pass: pages `{start}-{start+9}` — covers Intent, Motivation, Applicability, Structure, Participants
- Second pass: pages `{start+10}-{end}` — covers Collaborations, Consequences, Implementation, Known Uses, Related Patterns

---

## Step 2: Extract 4 Fields from the PDF Content

After reading the actual PDF pages, extract exactly these 4 fields:

### Field 1: Structure

From the GoF **"Structure"** and **"Participants"** sections, extract:

```
[2-3 sentence introduction: the pattern's core idea, what problem it solves,
 and the names of its key participants as they appear in the GoF book]

ASCII class diagram (reconstruct from the GoF structure diagram):

  «interface»
  {AbstractRole}
  ────────────────
  + {method}(): {type}
       △
  ┌────┴──────────┐
  │               │
{Concrete1}   {Concrete2}
────────────  ────────────
+ {method}(): {type}
```

### Field 2: Real-World Design Question (Bilingual)

Based on the **"Motivation"** and **"Known Uses"** sections you just read, craft ONE concrete question:
- Must reflect the actual problem the GoF authors describe in the Motivation section
- Must be grounded in a real modern scenario (web/mobile/backend)
- Must NOT name the pattern
- Must work as both an interview question and a coding challenge

Format:
```
EN: {question in English}
中文: {same question in Traditional Chinese}
```

Bilingual reference examples (use as style guide, not copy-paste):
- **Strategy**: EN: "Your e-commerce platform supports credit card, LINE Pay, and Apple Pay. Each has different APIs, fee rules, and error codes. The checkout page should never need to change when a new provider is added. How do you design this?" / 中文: "你的電商平台需要支援信用卡、LINE Pay 和 Apple Pay，每家 API、手續費規則和錯誤代碼都不同。新增付款方式時結帳頁面不應修改。你會如何設計？"
- **Observer**: EN: "Your trading dashboard has a price feed that 6 different widgets (chart, ticker, P&L, alerts, order book, news feed) all depend on. When a price updates, all must refresh — but the feed shouldn't know the widgets exist. How?" / 中文: "你的交易儀表板有一個價格訂閱源，6 個不同的 widget 都依賴它。價格更新時所有 widget 必須刷新，但訂閱源不應知道 widget 的存在。如何設計？"
- **Decorator**: EN: "Your API response pipeline needs composable middleware: auth token injection, request logging, retry logic, response caching, error normalization. Teams need different combinations per endpoint. How do you avoid a class-per-combination explosion?" / 中文: "你的 API 請求管道需要可組合的中介層：auth token 注入、請求日誌、重試邏輯、響應快取、錯誤標準化。不同端點需要不同組合，你如何避免每種組合都建一個類別？"
- **Adapter**: EN: "Your app uses Axios everywhere. A security audit requires migrating to the native Fetch API, but 200+ call sites use Axios-specific config objects (interceptors, baseURL, timeout). How do you migrate without a big-bang rewrite?" / 中文: "你的應用程式到處使用 Axios。安全稽核要求遷移至原生 Fetch API，但超過 200 個呼叫點使用 Axios 特有的設定物件。你如何在不大爆炸式重寫的情況下遷移？"
- **Facade**: EN: "你的網站需要串接 GA4、Meta Pixel 和 GTM 三個 tracking 廠商，每家的事件格式、初始化方式和錯誤處理都不同。業務層的程式碼不應知道有哪些廠商存在。你會如何設計？" / 中文: same
- **Factory Method**: EN: "You're building a notification service that sends via Email, SMS, and push. Each channel has a different SDK, payload format, and retry policy. The business logic that triggers notifications should be completely decoupled from which channel is used. Design it." / 中文: "你正在建立一個通知服務，支援 Email、SMS 和推播，每種管道有不同的 SDK、payload 格式和重試策略。觸發通知的業務邏輯應完全解耦於管道的選擇。請設計之。"
- **Composite**: EN: "Your CMS renders page sections: text blocks, image grids, carousels, and nested layout containers. A container can hold other containers. The renderer must traverse the whole tree and call render() on every node uniformly. How?" / 中文: "你的 CMS 渲染頁面區塊：文字區塊、圖片格、輪播，以及可以嵌套的版面容器。渲染器必須遍歷整棵樹並統一呼叫每個節點的 render()。如何設計？"
- **Template Method**: EN: "Your data export pipeline supports CSV, XLSX, and PDF. Steps are always: fetch → validate → transform → format → deliver. Only 'format' differs per type. Duplicating the pipeline for each format is causing bugs when steps are updated in one but not others." / 中文: "你的資料匯出管道支援 CSV、XLSX 和 PDF。步驟始終是：取得→驗證→轉換→格式化→交付，只有『格式化』因類型而異。為每種格式重複管道導致更新時遺漏同步而產生 bug。"

### Field 3: Consequences

From the GoF **"Consequences"** section, extract verbatim or close paraphrase:

```
1. {First consequence — often a benefit}
2. {Second consequence}
3. {Third consequence — often a trade-off or cost}
...
```

### Field 4: Related Patterns

From the GoF **"Related Patterns"** section, extract:

```
- {Pattern name}: {relationship type} — {explanation from the book}
```

Relationship types: "alternative to" | "often used with" | "similar structure, different intent" | "implements using" | "complement to" | "can replace"

---

## Output

Produce a structured block with all 4 fields clearly labeled. This output feeds directly into the `implement-design-pattern` skill.
