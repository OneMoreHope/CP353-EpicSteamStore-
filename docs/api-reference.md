# REST API Reference (`/gamestore/v1/`)

อ้างอิงจาก `GameStoreServer/Controllers/GameStoreController.cs` (`[Route("gamestore/v1/")]`)

## Authentication Header

Endpoints ที่ต้องตรวจสอบสิทธิ์ผู้ใช้งานจะอ่าน User ID จาก Header:
- `X-User-Id: <int>`

---

## 1. Games & Catalog

### `GET /gamestore/v1/games`
ดึงรายการเกมในร้านค้า พร้อมข้อมูล `PublisherName` และ `GameImages` (เรียงตาม `IsPrimary DESC`, `SortOrder ASC`, `Id ASC`)
- **Query Parameters (optional):**
  - `genre` (string): กรองตามแท็กหมวดหมู่ (เทียบแบบ case-insensitive แยกด้วย `,`)
  - `search` (string): ค้นหาจาก `Title` (case-insensitive substring)
  - `offset` (int): ข้ามจำนวนรายการเริ่มต้น (เมื่อ `> 0`)
  - `limit` (int): จำกัดจำนวนผลลัพธ์ (สูงสุด `200`)
- **Response:** `200 OK` (Array of game objects)

### `GET /gamestore/v1/games/{id}`
ดึงรายละเอียดเกมตาม `id`
- **Response:** `200 OK` หรือ `404 Not Found` (`"Game not found."`)

### `POST /gamestore/v1/games`
สร้างเกมใหม่พร้อมอัปโหลดรูปภาพอย่างน้อย 1 รูป (`multipart/form-data`, `RequestSizeLimit(30_000_000)`)
- **Headers:** `X-User-Id` (ต้องเป็น `publisher`)
- **Form Fields (`GameCreateFormDto`):**
  - `Title` (string, required)
  - `Genre` (string, required, คั่นหลายหมวดด้วย `,`)
  - `Price` (decimal, `>= 0`)
  - `PrimaryIndex` (int, default `0`)
  - `Files` (`List<IFormFile>`, required `>= 1` file, สูงสุด 5 MB/ไฟล์)
- **Responses:** `200 OK` (game object) | `400 Bad Request` | `403 Forbidden`

### `PUT /gamestore/v1/games/{id}`
แก้ไขข้อมูลเกม (`Title`, `Genre`, `Price`) และเปลี่ยนชื่อโฟลเดอร์รูปบนดิสก์หากเปลี่ยน `Title`
- **Headers:** `X-User-Id` (ต้องเป็น `publisher` เจ้าของเกม)
- **Body (`GameUpdateDto` JSON):** `{ "title": "...", "genre": "...", "price": 0.00 }`
- **Responses:** `200 OK` | `400 Bad Request` | `403 Forbidden` | `404 Not Found`

### `DELETE /gamestore/v1/games/{id}`
ลบเกมและโฟลเดอร์รูปภาพของเกมออกจากระบบ
- **Headers:** `X-User-Id` (ต้องเป็น `publisher` เจ้าของเกม)
- **Responses:**
  - `200 OK`: `{ "deletedId": <id> }`
  - `403 Forbidden` | `404 Not Found`
  - `409 Conflict`: หากเกมมีประวัติการสั่งซื้อใน `orders` หรือมีผู้ครอบครองใน `user_games`

---

## 2. Game Images

### `GET /gamestore/v1/games/{gameId}/images`
ดึงรายการ metadata ของรูปภาพเกม (ไม่รวม binary `bytea`) พร้อม `url`
- **Responses:** `200 OK` (`List<GameImageDto>`) | `404 Not Found`

### `GET /gamestore/v1/games/{gameId}/images/{imageId}`
สตรีมไฟล์รูปภาพ (`byte[]`) จากฐานข้อมูล PostgreSQL พร้อม header `Cache-Control: no-cache`
- **Responses:** `200 OK` (binary image ตาม `ContentType`) | `404 Not Found`

### `POST /gamestore/v1/games/{gameId}/images`
อัปโหลดรูปภาพเพิ่มเติมให้เกม (`multipart/form-data`, `RequestSizeLimit(30_000_000)`)
- **Headers:** `X-User-Id` (ต้องเป็น `publisher` เจ้าของเกม)
- **Form Field:** `files` (`List<IFormFile>`)
- **Responses:** `200 OK` (`List<GameImageDto>`) | `400 Bad Request` | `403 Forbidden` | `404 Not Found`

### `PUT /gamestore/v1/games/{gameId}/images/{imageId}`
แทนที่ไฟล์รูปภาพเดิมด้วยไฟล์ใหม่ (`multipart/form-data`, `RequestSizeLimit(10_000_000)`)
- **Headers:** `X-User-Id` (ต้องเป็น `publisher` เจ้าของเกม)
- **Form Field:** `file` (`IFormFile`)
- **Responses:** `200 OK` (`List<GameImageDto>`) | `400 Bad Request` | `403 Forbidden` | `404 Not Found`

### `PUT /gamestore/v1/games/{gameId}/images/{imageId}/primary`
ตั้งค่ารูปภาพที่ระบุให้เป็นภาพปกหลัก (`IsPrimary = true`)
- **Headers:** `X-User-Id` (ต้องเป็น `publisher` เจ้าของเกม)
- **Responses:** `200 OK` (`List<GameImageDto>`) | `403 Forbidden` | `404 Not Found`

### `DELETE /gamestore/v1/games/{gameId}/images/{imageId}`
ลบรูปภาพออกจากฐานข้อมูลและดิสก์ (หากรูปที่ลบเป็น `IsPrimary` ระบบจะเลือกรูปถัดไปตาม `SortOrder`, `Id` ขึ้นเป็นปกหลักให้อัตโนมัติ)
- **Headers:** `X-User-Id` (ต้องเป็น `publisher` เจ้าของเกม)
- **Responses:** `200 OK` (`List<GameImageDto>`) | `403 Forbidden` | `404 Not Found`

---

## 3. Authentication & Account

### `POST /gamestore/v1/auth/register`
สมัครสมาชิกใหม่ (เก็บเฉพาะ `username`, `role`, `wallet_balance`, `password_hash`)
- **Body (`AuthRegisterDto`):**
  - `Username` (2–100 ตัวอักษร, ไม่ซ้ำแบบ case-insensitive)
  - `Password` (อย่างน้อย 4 ตัวอักษร)
  - `ConfirmPassword` (ต้องตรงกับ `Password`)
  - `Role` (`"customer"` หรือ `"publisher"`, default `"customer"`)
- **หมายเหตุ:** บัญชี `customer` ใหม่จะได้ `WalletBalance = 500.00m`, ส่วน `publisher` ได้ `0.00m`
- **Responses:** `200 OK` (`User`) | `400 Bad Request` | `409 Conflict`

### `POST /gamestore/v1/auth/login`
เข้าสู่ระบบด้วย Username และ Password
- **Body (`AuthLoginDto`):** `{ "username": "...", "password": "..." }`
- **Responses:** `200 OK` (`User` พร้อม `Orders`) | `400 Bad Request` | `401 Unauthorized`

### `POST /gamestore/v1/auth/reset-password`
ตั้งรหัสผ่านใหม่สำหรับบัญชีที่มีอยู่ในระบบ
- **Body (`AuthResetDto`):** `{ "username": "...", "newPassword": "...", "confirmPassword": "..." }`
- **Responses:** `200 OK` (`{ username, message }`) | `400 Bad Request` | `404 Not Found`

### `PUT /gamestore/v1/auth/username`
เปลี่ยนชื่อบัญชีของผู้ใช้ที่ล็อกอินอยู่ (ตรวจซ้ำแบบ case-insensitive)
- **Headers:** `X-User-Id` (required)
- **Body (`AuthChangeUsernameDto`):** `{ "newUsername": "..." }` (2–100 ตัวอักษร)
- **Responses:** `200 OK` (`User`) | `400 Bad Request` | `401 Unauthorized` | `404 Not Found` | `409 Conflict`

---

## 4. Users, Wallet, Library, Purchase & Refund

### `GET /gamestore/v1/users/{id}`
ดึงข้อมูลผู้ใช้, `WalletBalance` และประวัติ `Orders`
- **Responses:** `200 OK` (`User`) | `404 Not Found`

### `GET /gamestore/v1/users/{id}/games`
ดึงรายการเกมในคลัง (`user_games`) ของผู้ใช้ พร้อมข้อมูลเกมและ `GameImages`
- **Responses:** `200 OK` | `404 Not Found`

### `POST /gamestore/v1/users/{id}:topup`
เติมเงินเข้ากระเป๋าเงิน (`WalletBalance`)
- **Body:** `decimal` (เช่น `1000.00`, ต้อง `> 0`)
- **Responses:** `200 OK` (`User`) | `400 Bad Request` | `404 Not Found`

### `POST /gamestore/v1/users/{id}:buy`
ซื้อเกม (หักเงินจาก `WalletBalance`, เพิ่มแถวใน `user_games` และสร้าง `orders` ด้วย `Status = 1` ภายใน Transaction)
- **Body (`BuyGameDto`):** `{ "gameId": 1 }`
- **Validations:**
  - เฉพาะผู้ใช้ที่ `Role == "customer"`
  - ต้องยังไม่มีเกมนี้ใน `user_games`
  - `WalletBalance >= game.Price`
- **Responses:** `200 OK` (`Order`) | `400 Bad Request` | `404 Not Found`

### `POST /gamestore/v1/orders/{orderId}:refund`
ขอคืนเงินสำหรับคำสั่งซื้อ
- **Validations:**
  - ต้องเป็น Order ที่ `Status == 1`
  - ต้องอยู่ภายใน 14 วันนับจาก `PurchasedAt` (`order.PurchasedAt.AddDays(14) >= DateTime.Now`)
- **Action:** อัปเดต `order.Status = 2`, คืน `order.PurchasedPrice` เข้า `user.WalletBalance`, และลบเกมออกจาก `user_games` ภายใน Transaction
- **Responses:** `200 OK` (`Order`) | `400 Bad Request`
