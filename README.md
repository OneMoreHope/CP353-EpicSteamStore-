# VAULT // Online Game Store (CP353 SASD Project)

ระบบร้านค้าเกมออนไลน์ (**Online Game Store**) พัฒนาตามสถาปัตยกรรม 3-Tier Architecture สำหรับรายวิชา CP353 Systems Analysis & Design

---

## 1. สถาปัตยกรรมและเทคโนโลยี (Tech Stack)

- **Presentation Layer:** HTML5 + Tailwind CSS + Vanilla JavaScript (`VAULT // Voltage Minimalist Dark` UI) โฮสต์โดยตรงผ่าน `GameStoreServer/wwwroot/`
- **Domain Layer:** ASP.NET Core Web API (`.NET 10.0`) รวมทั้งหมดไว้ใน Single Controller (`Controllers/GameStoreController.cs`)
- **Data Access Layer:** Entity Framework Core (`Npgsql.EntityFrameworkCore.PostgreSQL`, `EFCore.NamingConventions` ใช้ `snake_case`)
- **Database:** PostgreSQL (`gamestore` database)

---

## 2. โครงสร้างโปรเจกต์ (Project Structure)

```text
CP353-EpicSteamStore-/
├── GameStoreDatabase.sql          # SQL Script สร้าง Role, Database, ตาราง และข้อมูลทดสอบ
├── EpicSteamStore_Proj/
│   └── EpicSteamStore_Proj.slnx   # Solution File สำหรับเปิดใน Visual Studio
├── GameStoreServer/               # ASP.NET Core Web API (.NET 10.0)
│   ├── Controllers/
│   │   └── GameStoreController.cs # REST API Endpoints (/gamestore/v1/)
│   ├── Models/                    # EF Core Entities & GamestoreContext
│   ├── Properties/
│   │   └── launchSettings.json    # โปรไฟล์รัน HTTP ที่ http://localhost:5150
│   ├── wwwroot/                   # Web UI (index.html, api-client.js, styles.css) และ assets/ (รูปเกมเริ่มต้น)
│   ├── appsettings.json           # Connection String & Urls
│   ├── GameStoreServer.csproj
│   ├── GameStoreServer.http       # ไฟล์ทดสอบ API ใน Visual Studio
│   ├── Model.cs                   # Partial Class & DTOs (GameCreateDto, BuyGameDto)
│   ├── MyConfig.cs                # อ่าน Connection String จาก appsettings.json
│   └── Program.cs
├── GameStoreClient/               # สำเนาไฟล์หน้าเว็บ UI และต้นฉบับ Stitch Dark UI
└── Skill and plan/                # เอกสารแผนพัฒนาโปรเจกต์ (dev_plan.md)
```

---

## 3. สิ่งที่ต้องติดตั้งก่อนใช้งาน (Prerequisites)

- [.NET 10.0 SDK](https://dotnet.microsoft.com/)
- [PostgreSQL](https://www.postgresql.org/) (พอร์ต `5432`) พร้อม **pgAdmin 4**
- Visual Studio 2022/2026 หรือ VS Code

---

## 4. ขั้นตอนการติดตั้งและรันใช้งาน (Setup & Run)

### ขั้นตอนที่ 1: สร้างฐานข้อมูลใน PostgreSQL (ทำครั้งเดียว)
1. เปิด **pgAdmin 4** และล็อกอินเข้า Server ด้วย user `postgres`
2. คลิกขวาที่ **Databases** → **Create** → **Database...** ตั้งชื่อว่า **`gamestore`** แล้วกด **Save**
3. คลิกขวาที่ฐานข้อมูล **`gamestore`** → เลือก **Query Tool**
4. นำสคริปต์ด้านล่างไปวางแล้วกด **Execute (`F5`)** (สร้าง Role `testuser` รหัสผ่าน `1234`, ตารางทั้ง 5 ตาราง, ข้อมูลทดสอบ และกำหนดสิทธิ์ครบถ้วน):

```sql
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'testuser') THEN
        CREATE ROLE testuser LOGIN ENCRYPTED PASSWORD '1234';
    ELSE
        ALTER ROLE testuser WITH LOGIN ENCRYPTED PASSWORD '1234';
    END IF;
END
$$;

DROP TABLE IF EXISTS "game_images" CASCADE;
DROP TABLE IF EXISTS "user_games" CASCADE;
DROP TABLE IF EXISTS "orders" CASCADE;
DROP TABLE IF EXISTS "games" CASCADE;
DROP TABLE IF EXISTS "users" CASCADE;

CREATE TABLE "users" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "username" varchar(100) NOT NULL,
    "role" varchar(20) NOT NULL DEFAULT 'customer',
    "wallet_balance" money NOT NULL DEFAULT 0,
    "password_hash" varchar(255) NOT NULL DEFAULT ''
);

CREATE TABLE "games" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "title" varchar(150) NOT NULL,
    "genre" varchar(50) NOT NULL,
    "price" money NOT NULL,
    "publisher_id" integer NOT NULL REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE
);

CREATE TABLE "user_games" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" integer NOT NULL REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "game_id" integer NOT NULL REFERENCES "games" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "acquired_at" timestamp NOT NULL,
    UNIQUE ("user_id", "game_id")
);

CREATE TABLE "orders" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" integer NOT NULL REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "game_id" integer NOT NULL REFERENCES "games" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "purchased_price" money NOT NULL,
    "purchased_at" timestamp NOT NULL,
    "status" integer NOT NULL DEFAULT 1
);

CREATE TABLE "game_images" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "game_id" integer NOT NULL REFERENCES "games" ("id") ON DELETE CASCADE,
    "file_name" varchar(255) NOT NULL,
    "content_type" varchar(100) NOT NULL,
    "image_data" bytea NOT NULL,
    "is_primary" boolean NOT NULL DEFAULT false,
    "sort_order" integer NOT NULL DEFAULT 0,
    "created_at" timestamp NOT NULL DEFAULT LOCALTIMESTAMP
);

CREATE INDEX "idx_game_images_game_id" ON "game_images" ("game_id", "sort_order", "id");

INSERT INTO users (username, role, wallet_balance) VALUES
('gamer_john', 'customer', 1500.00),
('gamer_mary', 'customer', 500.00),
('cd_projekt', 'publisher', 0.00),
('capcom_dev', 'publisher', 0.00);

INSERT INTO games (title, genre, price, publisher_id) VALUES
('Cyberpunk 2077', 'RPG', 1200.00, 3),
('The Witcher 3', 'RPG', 600.00, 3),
('Monster Hunter Wilds', 'Action', 1800.00, 4),
('Resident Evil 4', 'Horror', 1000.00, 4);

INSERT INTO orders (user_id, game_id, purchased_price, purchased_at, status) VALUES
(1, 2, 600.00, LOCALTIMESTAMP, 1),
(1, 4, 1000.00, LOCALTIMESTAMP - INTERVAL '30 days', 1);

INSERT INTO user_games (user_id, game_id, acquired_at) VALUES
(1, 2, LOCALTIMESTAMP),
(1, 4, LOCALTIMESTAMP - INTERVAL '30 days');

GRANT USAGE, CREATE ON SCHEMA public TO testuser;
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public TO testuser;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO testuser;
```

*(หมายเหตุ: ค่า Connection String ถูกตั้งค่าไว้ใน `GameStoreServer/appsettings.json` เป็น `Host=localhost;Port=5432;Database=gamestore;Username=testuser;Password=1234`)*

---

### ขั้นตอนที่ 2: รัน Server (เลือกวิธีใดวิธีหนึ่ง)

- **วิธีที่ A — Visual Studio:**
  1. เปิดไฟล์ `EpicSteamStore_Proj/EpicSteamStore_Proj.slnx` (หรือ `GameStoreServer/GameStoreServer.csproj`)
  2. ตรวจสอบว่าโปรไฟล์ด้านบนเป็น **`http`**
  3. กด **`F5`** หรือ **`Ctrl + F5`** (เบราว์เซอร์จะเปิดไปที่ `http://localhost:5150` ให้อัตโนมัติ)

- **วิธีที่ B — Terminal / VS Code:**
  ```powershell
  dotnet run --project GameStoreServer/GameStoreServer.csproj --launch-profile http
  ```
  จากนั้นเปิดเบราว์เซอร์ไปที่ **`http://localhost:5150`**

*(หมายเหตุ: เมื่อเปิด Server ระบบจะนำเข้ารูปภาพเกมเริ่มต้นจาก `GameStoreServer/wwwroot/assets/` ลงตาราง `game_images` ใน PostgreSQL ให้อัตโนมัติหากเกมตัวอย่างยังไม่มีรูป)*

---

## 5. วิธีใช้งานหน้าเว็บ (VAULT Web UI)

1. **สลับบัญชีผู้ใช้งาน & เติมเงิน (Top Navigation):**
   - ใช้ Dropdown มุมขวาบนเพื่อสลับระหว่างบัญชี **Customer** (`gamer_john` ยอดตั้งต้น `$1,500.00`, `gamer_mary` ยอดตั้งต้น `$500.00`) และบัญชี **Publisher** (`cd_projekt`, `capcom_dev`)
   - กด **`+ Top Up`** ข้างยอด Wallet เพื่อเติมเงินจำลองเข้าบัญชี
2. **หน้าร้านค้า (`Store`) & รายละเอียดเกม:**
   - ค้นหาเกมตามชื่อ หรือคลิกเลือกหมวดหมู่ (`RPG`, `Action`, `Horror`, ฯลฯ) รวมถึงตัวกรองราคา (`Under $1,000`) โดยเกมที่ตั้งราคาเป็น `0` จะแสดงเป็น **`Free`**
   - คลิกที่การ์ดเกมเพื่อดูรายละเอียด หรือกด **`Add to Cart`** / **`Buy Now`** เพื่อเพิ่มเกมลงตะกร้า
3. **ตะกร้าสินค้า & ชำระเงิน (`Cart`):**
   - ตรวจสอบราคารวมและยอดคงเหลือหลังหักเงิน จากนั้นกด **`Confirm & Purchase`** เพื่อหักเงินใน Wallet และรับเกมเข้าคลังทันที
4. **คลังเกมของฉัน & ขอคืนเงิน (`Library`):**
   - ดูเกมที่ผู้ใช้เป็นเจ้าของทั้งหมด ทดลองกดเปิด/ปิดเกม (**Vault Client mode**) และกด **`Refund`** ในประวัติคำสั่งซื้อเพื่อขอคืนเงิน (ระบบจะคืนเงินกลับเข้า Wallet และลบเกมออกจากคลัง)
   - คืนเงินได้ภายใน **14 วัน** หลังซื้อเท่านั้น Order ที่เกินกำหนดจะแสดงป้าย `REFUND EXPIRED` (ข้อมูลทดสอบ: Order #2 ของ `gamer_john` ซื้อไว้เมื่อ 30 วันก่อน)
5. **หน้าผู้จัดจำหน่าย (`Publisher`):**
   - สลับบัญชีมุมขวาบนเป็นบัญชี **Publisher** (`cd_projekt` หรือ `capcom_dev`) เพื่อเข้าใช้งาน
   - กรอกชื่อเกม, หมวดหมู่, ราคา (ใส่ `0` ได้สำหรับเกม **`Free`**) และอัปโหลดรูปภาพอย่างน้อย 1 รูป (เลือกภาพปก Cover ได้) จากนั้นกด **`Publish to Storefront →`**
   - สามารถกด **`Edit`** / **Delete** เพื่อแก้ไขข้อมูล จัดการรูปภาพ หรือลบเกมที่เป็นของสตูดิโอตัวเองได้

---

## 6. รายการ REST API Endpoints (`/gamestore/v1/`)

สามารถทดสอบยิง API โดยตรงได้ผ่านไฟล์ `GameStoreServer/GameStoreServer.http` ใน Visual Studio:

| Method | Endpoint | คำอธิบาย |
| :--- | :--- | :--- |
| `GET` | `/gamestore/v1/games` | ดึงรายการเกมทั้งหมด (รองรับ `?genre=` และ `?search=`) |
| `GET` | `/gamestore/v1/games/{id}` | ดูรายละเอียดเกมตาม ID |
| `POST` | `/gamestore/v1/games` | เพิ่มเกมใหม่แบบ `multipart/form-data` (ราคา `>= 0` โดย `0` = Free, บังคับอัปโหลดรูปอย่างน้อย 1 รูป, ตรวจสิทธิ์ Publisher ผ่าน Header `X-User-Id`) |
| `PUT` | `/gamestore/v1/games/{id}` | แก้ไขข้อมูลชื่อ แนวเกม และราคาเกม (`>= 0`, เฉพาะเจ้าของสตูดิโอ) |
| `DELETE` | `/gamestore/v1/games/{id}` | ลบเกมที่ยังไม่มีประวัติการซื้อออกจากระบบ |
| `GET` | `/gamestore/v1/games/{gameId}/images` | ดึงรายการเมทาดาต้ารูปภาพทั้งหมดของเกม |
| `GET` | `/gamestore/v1/games/{gameId}/images/{imageId}` | ดึงไฟล์รูปภาพ (`bytea`) จากฐานข้อมูล PostgreSQL |
| `POST` | `/gamestore/v1/games/{gameId}/images` | อัปโหลด (Insert) รูปภาพเพิ่มหลายภาพเข้าตาราง `game_images` |
| `PUT` | `/gamestore/v1/games/{gameId}/images/{imageId}` | เปลี่ยนไฟล์รูปภาพเดิมในฐานข้อมูล (Update / Replace `bytea`) |
| `PUT` | `/gamestore/v1/games/{gameId}/images/{imageId}/primary` | ตั้งรูปภาพที่เลือกเป็นภาพปกหลัก (`is_primary`) |
| `DELETE` | `/gamestore/v1/games/{gameId}/images/{imageId}` | ลบรูปภาพออกจากฐานข้อมูล PostgreSQL (`game_images`) |
| `GET` | `/gamestore/v1/users/{id}` | ดูข้อมูลผู้ใช้ ยอดเงิน Wallet และประวัติ Order |
| `GET` | `/gamestore/v1/users/{id}/games` | ดูรายการเกมทั้งหมดที่ผู้ใช้เป็นเจ้าของ |
| `POST` | `/gamestore/v1/users/{id}:topup` | เติมเงินเข้า Wallet (`decimal` ใน Request Body) |
| `POST` | `/gamestore/v1/users/{id}:buy` | ซื้อเกม (`BuyGameDto`: `{ "gameId": 1 }`) เฉพาะผู้ใช้ role `customer` |
| `POST` | `/gamestore/v1/orders/{orderId}:refund` | ขอคืนเงินจาก Order ภายใน 14 วันหลังซื้อ (`status` เปลี่ยนเป็น `2`, คืนเงินและลบเกมออกจากคลัง) |
