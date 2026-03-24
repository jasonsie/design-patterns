## Description
- This is learning project for Design Pattern, which shall be implemented in TypeScript.
- Each design pattern is implemented in a isolated folder to demonstrate its usage and folder structure clearly.
  - each folder name symbolizes the name of design pattern
  - the content of each folder is a simple implementation of the design pattern, which is not necessarily a real-world application but serves the purpose of demonstrating the pattern's structure and behavior. Also, the content should follow RADIO principle to demonstrate the process of thinking. refer to [RADIO principle](/Principle-RADIO-Framework-System-Design.md)

## steps to implement 
1. RAG to get the content of design pattern from [design pattern book](/reference/Design_Patterns.pdf)
2. create skill and agent to implement each design pattern in TypeScript


## Sample
- the content should record the process of thought
```
// 網站需要與多個外部tracking廠商串接，而每家廠商皆需傳送不同的事件內容，你會如何設計與完成此需求？

這是一個很典型的前端架構設計題，我會從設計思路到實際程式碼完整說明。

核心設計思路：Analytics Facade Pattern
關鍵在於：讓業務層不知道有哪些 tracker 存在。
業務邏輯層
    ↓  trackEvent('purchase', payload)
AnalyticsService (Facade)
    ↓  統一分發
[GA4 Adapter] [Meta Pixel Adapter] [GTM Adapter] [自訂 Adapter]
    ↓
各自的 SDK / API

架構設計這是一個架構設計題，很適合搭配圖解說明。讓我先畫出整體架構，再用程式碼示範實作。
  ::view-transition-group(*),
  ::view-transition-old(*),
  ::view-transition-new(*) {
    animation-duration: 0.25s;
    animation-timing-function: cubic-bezier(0.19, 1, 0.22, 1);
  }
VvisualizeVvisualize show_widget
完整實作
1. 定義 Interface 與 Event Schema
typescript// types/analytics.ts

// 所有事件的聯集型別，保證 payload 安全
export type AnalyticsEvent =
  | { name: 'page_view';    payload: { path: string; title: string } }
  | { name: 'add_to_cart';  payload: { item_id: string; price: number; currency: string } }
  | { name: 'purchase';     payload: { order_id: string; total: number; items: CartItem[] } }
  | { name: 'sign_up';      payload: { method: string } }

// 每個 adapter 都要實作這個介面
export interface AnalyticsAdapter {
  name: string
  initialize(): Promise<void>
  track(event: AnalyticsEvent): void
  isReady(): boolean
}
2. 實作各廠商 Adapter
每個 adapter 只負責翻譯事件格式，呼叫自己的 SDK：
typescript// adapters/ga4.adapter.ts
export class GA4Adapter implements AnalyticsAdapter {
  name = 'GA4'

  async initialize() {
    // 載入 gtag.js（或確認已存在）
    await loadScript(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`)
    window.gtag('config', GA_ID)
  }

  track(event: AnalyticsEvent) {
    // 把統一事件格式「翻譯」成 GA4 格式
    switch (event.name) {
      case 'purchase':
        gtag('event', 'purchase', {
          transaction_id: event.payload.order_id,
          value: event.payload.total,
          items: event.payload.items.map(toGA4Item),
        })
        break
      case 'add_to_cart':
        gtag('event', 'add_to_cart', {
          items: [{ item_id: event.payload.item_id, price: event.payload.price }],
        })
        break
      // ... 其他事件
    }
  }

  isReady() { return typeof window.gtag === 'function' }
}
typescript// adapters/meta-pixel.adapter.ts
export class MetaPixelAdapter implements AnalyticsAdapter {
  name = 'MetaPixel'

  async initialize() {
    await loadScript('https://connect.facebook.net/en_US/fbevents.js')
    fbq('init', PIXEL_ID)
  }

  track(event: AnalyticsEvent) {
    // Meta Pixel 有自己的事件命名慣例
    switch (event.name) {
      case 'purchase':
        fbq('track', 'Purchase', {
          value: event.payload.total,
          currency: 'TWD',
          content_ids: event.payload.items.map(i => i.id),
        })
        break
      case 'add_to_cart':
        fbq('track', 'AddToCart', {
          content_ids: [event.payload.item_id],
          value: event.payload.price,
        })
        break
    }
  }

  isReady() { return typeof window.fbq === 'function' }
}
3. AnalyticsService — Facade 核心
typescript// services/analytics.service.ts
export class AnalyticsService {
  private adapters: AnalyticsAdapter[] = []
  private queue: AnalyticsEvent[] = []  // 初始化前的事件暫存

  register(adapter: AnalyticsAdapter) {
    this.adapters.push(adapter)
    return this  // 支援 chaining
  }

  async initialize() {
    // 平行初始化所有 adapter，失敗的不影響其他人
    await Promise.allSettled(
      this.adapters.map(a =>
        a.initialize().catch(err =>
          console.warn(`[Analytics] ${a.name} init failed:`, err)
        )
      )
    )
    // 排空初始化前累積的事件
    this.queue.forEach(event => this.dispatch(event))
    this.queue = []
  }

  // 業務層唯一入口
  track(event: AnalyticsEvent) {
    const allReady = this.adapters.every(a => a.isReady())
    if (!allReady) {
      this.queue.push(event)  // 還沒好，先排隊
      return
    }
    this.dispatch(event)
  }

  private dispatch(event: AnalyticsEvent) {
    this.adapters.forEach(adapter => {
      try {
        adapter.track(event)
      } catch (err) {
        // 某個 adapter 爆了，不影響其他人
        console.error(`[Analytics] ${adapter.name} track failed:`, err)
      }
    })
  }
}
4. 組裝與使用
typescript// setup（App 入口執行一次）
export const analytics = new AnalyticsService()
  .register(new GA4Adapter())
  .register(new MetaPixelAdapter())
  .register(new GTMAdapter())

await analytics.initialize()

// 業務層使用方式（完全不需要知道有哪些廠商）
analytics.track({ name: 'purchase', payload: { order_id: 'ORD-123', total: 1990, items: [...] } })
analytics.track({ name: 'add_to_cart', payload: { item_id: 'SKU-456', price: 299, currency: 'TWD' } })

設計重點總結
Adapter Pattern 是這題的核心。每個廠商的差異被封裝在各自的 adapter 內，AnalyticsService 不需要知道各廠商的格式。
TypeScript discriminated union 讓事件的 payload 型別安全，新增事件時編譯器會提醒你每個 adapter 都要處理。
錯誤隔離是容易忽略的部分：用 try/catch 包住每個 adapter 的 track()，以及 Promise.allSettled 包住初始化，確保一個廠商失敗不會連帶炸掉其他廠商。
事件 queue 處理非同步初始化的問題，若業務程式碼在 adapter 載入完成前就呼叫 track()，事件不會遺失。
新增廠商只需要新建一個 adapter class，在入口 register() 進去即可，業務層零修改。這就是 Open/Closed Principle 在實務上的體現。
```
