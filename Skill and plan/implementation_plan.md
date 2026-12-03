# Implementation Plan: CP353 SASD Project — Online Game Store (โจทย์ B)

แผนการพัฒนาและเตรียมส่งงานสำหรับวิชา **CP353 Systems Analysis & Design** ตามข้อกำหนดของอาจารย์ผู้สอน (**กำหนดนำเสนอ: วันศุกร์ที่ 4 ธันวาคม 2026 เวลา 13:00 น.**)

> **หมายเหตุ:** แผนนี้ยึดกฎการเขียนโค้ดของรายวิชา (Zero Over-Engineering, Single-Controller, Synchronous LINQ, `new GamestoreContext()`) และดำเนินการครบทุก Phase พร้อมยืนยัน `dotnet build` ผ่าน `0 Warning(s), 0 Error(s)` เรียบร้อยแล้ว

---

## 1. Requirement & Gap Analysis (เทียบกับโจทย์อาจารย์)

| ข้อกำหนดจากอาจารย์ | สถานะหลังดำเนินการ | รายละเอียด |
| :--- | :---: | :--- |
| **Domain Layer** (ASP.NET Core Web API) | ✅ เสร็จสมบูรณ์ | แก้จุดที่อาจเกิด `500 Internal Server Error` (`GetGameById`, `CreateGame`, `GetUserGames`) และเพิ่ม Validation ครบ |
| **Data Layer** (EF Core + PostgreSQL) | ✅ เสร็จสมบูรณ์ | เพิ่ม `UNIQUE (user_id, game_id)` และซิงก์คำสั่ง `GRANT` ใน `GameStoreDatabase.sql` ให้รันซ้ำได้ปลอดภัย |
| **Presentation Layer** (Optional: Web UI / `.http`) | ✅ เสร็จสมบูรณ์ | แก้บั๊ก quote escaping ในปุ่ม Refund ของ `api-client.js` และเพิ่มชุดทดสอบ Happy Path + Error Cases ใน `GameStoreServer.http` |
| **Requirement ขั้นต่ำ:** ซื้อเกม (จำลองตัดเงิน) & Game List | ✅ ครบถ้วน | รองรับทั้งผ่าน RachaPRO Web UI และ `GameStoreServer.http` |
| **Requirement เพิ่มเติม:** เพิ่มเกม (Publisher), ค้นหาเกม, ขอคืนเงิน (Refund) | ✅ ครบถ้วน | รองรับทั้ง Happy Path และ Edge Cases (เงินไม่พอ, ซื้อซ้ำ, คืนเงินซ้ำ) |
| **PDF 1:** Use Case Diagram & Use Case Text | ✅ เสร็จสมบูรณ์ | ครบทั้ง 6 Use Cases พร้อมแผนภาพ SVG ในสไลด์และอัปเดตใน `dev_plan.md` |
| **PDF 2:** C4 Container Diagram | ✅ เสร็จสมบูรณ์ | อัปเดต Structurizr DSL ให้ตรงระบบจริง (`RachaPRO Web UI + VS .http`) พร้อมแผนภาพ SVG |
| **PDF 3:** ER Diagram (Table Design) | ✅ เสร็จสมบูรณ์ | ตรงตามสคีมาจริง (`users`, `games`, `user_games`, `orders`) พร้อมแผนภาพ SVG |
| **PDF 4:** REST API Specification | ✅ เสร็จสมบูรณ์ | ตารางสรุปครบทั้ง 8 Endpoints (Method, URI, Request/Response, Status Codes, ตัวอย่าง JSON) ในสไลด์พร้อม Export เป็น PDF |

---

## 2. Implementation Phases

### Phase 1: Backend & Database Hardening (Domain + Data Layer)

ปรับปรุงความเสถียรโดย **ยังคงโครงสร้างเดิมตามสไตล์วิชา CP353** (ไม่เพิ่ม Repository/Service/DI และไม่แก้ไขไฟล์ที่ Scaffold ใน `Models/`)

- **`GameStoreServer/Controllers/GameStoreController.cs`**
  - `GetGameById`: เปลี่ยนจาก `.Single()` เป็น `.SingleOrDefault()` แล้วคืนค่า `NotFound("Game not found.")` เมื่อไม่พบเกม
  - `CreateGame`: ตรวจสอบ `Title` และ `Genre` ไม่ว่าง, `Price >= 0`, และตรวจสอบ `PublisherId` ว่ามีอยู่จริงและ `role == "publisher"` (`400 Bad Request`)
  - `GetUserGames`: ตรวจสอบว่ามีผู้ใช้จริงก่อนดึงคลังเกม (`404 Not Found`)
- **`GameStoreDatabase.sql`**
  - เพิ่ม `UNIQUE ("user_id", "game_id")` ในตาราง `user_games` ป้องกันการครอบครองเกมซ้ำระดับฐานข้อมูล
  - เพิ่มบล็อก `GRANT USAGE / SELECT / INSERT / UPDATE / DELETE ... TO testuser;` ท้ายไฟล์ให้ตรงกับ `README.md`

---

### Phase 2: Frontend Polish & `.http` Demo Test Suite (Presentation Layer)

- **`GameStoreServer/wwwroot/api-client.js` & `GameStoreClient/api-client.js`**
  - แก้บั๊ก inline `onclick` ใน `renderLibrary()` โดยเปลี่ยนไปใช้ `openRefundModalByOrderId(orderId)` แทนการส่งชื่อเกมเป็น string ป้องกัน JS Syntax Error เมื่อชื่อเกมมีเครื่องหมาย `'`
  - ซิงก์ไฟล์ `GameStoreClient/api-client.js` ให้ตรงกัน
- **`GameStoreServer/GameStoreServer.http`**
  - จัดเรียงเป็น **Part A (Happy Path 1a–8b)** ครบทั้ง 8 Endpoints
  - เพิ่ม **Part B (Validation & Error Tests E1–E6)**:
    - `E1`: `GET /gamestore/v1/games/999` → `404 Not Found`
    - `E2`: `POST /gamestore/v1/games` ด้วย `publisherId: 1` (customer) → `400 Bad Request`
    - `E3`: `POST /gamestore/v1/users/2:topup` จำนวนติดลบ → `400 Bad Request`
    - `E4`: `POST /gamestore/v1/users/2:buy` เกมราคาเกินยอดเงิน → `400 Insufficient wallet balance`
    - `E5`: `POST /gamestore/v1/users/2:buy` เกมที่มีอยู่แล้ว → `400 User already owns this game`
    - `E6`: `POST /gamestore/v1/orders/1:refund` ซ้ำครั้งที่ 2 → `400 Active order not found or already refunded`

---

### Phase 3: Presentation Artifacts & PDF Deliverable (4 หัวข้อบังคับ)

- **`Skill and plan/dev_plan.md`**
  - เพิ่ม Use Case Texts ให้ครบทั้ง **6 Use Cases** (`Buy Game`, `View Game Library`, `Refund Game`, `Add New Game`, `Browse & Search Games`, `Top-up Wallet`)
  - อัปเดต C4 Structurizr DSL เป็น `RachaPRO Web UI & HTTP Tester` → `Game Store REST API (.NET 10.0)` → `Game Store DB (PostgreSQL)`
  - อัปเดต ER DBML เพิ่ม `UNIQUE (user_id, game_id)` และเพิ่ม HTTP Status Codes ในตาราง REST API
- **`Presentation/CP353_OnlineGameStore_Presentation.html`**
  - สไลด์ 10 หน้าพร้อมแผนภาพ SVG ในตัวและปุ่ม **Export / Print to PDF**:
    1. Cover (RachaPRO // Online Game Store โจทย์ B)
    2. System Overview & 3-Tier Tech Stack
    3. **1. Use Case Diagram (SVG)**
    4. **1. Use Case Texts — Core Customer Flows (1/2)**
    5. **1. Use Case Texts — Store, Wallet & Publisher Flows (2/2)**
    6. **2. C4 Container Diagram (SVG)**
    7. **3. ER Diagram & Table Design (SVG)**
    8. **4. REST API Specification — Catalog & User Endpoints (1/2)**
    9. **4. REST API Specification — Wallet, Purchase & Refund + JSON Examples (2/2)**
    10. Live Demo Plan (RachaPRO Web UI + `GameStoreServer.http`)

---

### Phase 3.5: Business Rule Hardening (ปรับเพิ่มหลังทบทวนโค้ด)

- **`GameStoreController.cs`**
  - `RefundOrder`: คืนเงินได้ภายใน **14 วัน** หลังซื้อเท่านั้น (เกินกำหนด → `400 "Refund period (14 days) has expired."`) ให้ตรงกับข้อความ "14-Day Refund Protection" บนหน้าเว็บ
  - `BuyGame`: ไม่พบ User / Game → `404 Not Found` และอนุญาตเฉพาะ role `customer` (Publisher ซื้อ → `400`)
- **`GameStoreDatabase.sql` / `README.md`**: เพิ่ม Order #2 (gamer_john ซื้อ Resident Evil 4 เมื่อ 30 วันก่อน) สำหรับเดโมกรณีคืนเงินไม่ได้
- **`GameStoreServer.http`**: เพิ่ม `E7` (คืนเงินเกิน 14 วัน), `E8` (Publisher ซื้อเกม), `E9` (ซื้อเกมที่ไม่มีอยู่ → 404)
- **`api-client.js`**: ซ่อนปุ่ม Refund ของ Order ที่เกิน 14 วัน และแสดงป้าย `REFUND EXPIRED`
- **C4 Container Diagram**: เอา `.http` Tester ออกจาก Container (เป็นเครื่องมือทดสอบ อยู่นอกระบบ) และเพิ่มเส้น API → Web UI (delivers `wwwroot`)

---

### Phase 4: Verification Checklist (ก่อนวันนำเสนอ)

- [x] **Build Check:** `dotnet build GameStoreServer/GameStoreServer.csproj` ผ่าน `0 Warning(s), 0 Error(s)`
- [ ] **Database Reset:** รัน `GameStoreDatabase.sql` ใน pgAdmin 4 ก่อนเดโม
- [ ] **Live API / UI Walkthrough:** รัน `dotnet run --project GameStoreServer/GameStoreServer.csproj --launch-profile http` และทดสอบทั้ง `http://localhost:5150` และ `GameStoreServer.http`
- [ ] **Export PDF:** ใส่ชื่อ–รหัสนิสิตใน Slide 1 ของ `Presentation/CP353_OnlineGameStore_Presentation.html` แล้วกด Print → Save as PDF (เปิด Background graphics) เพื่อส่งอาจารย์ก่อน **วันศุกร์ที่ 4 ธันวาคม 2026 เวลา 13:00 น.**
