# Project Plan: Online Game Store (CP353 SASD)

เอกสารนี้คือแผนการพัฒนาโปรเจกต์ **Online Game Store (โจทย์ B)** โดยอ้างอิงตามหลักการและเทคโนโลยีที่กำหนดในรายวิชา CP353 Systems Analysis & Design (3-Tier Architecture, ASP.NET Core Web API, Entity Framework Core, และ PostgreSQL)

---

## 1. Project Overview & Scope

### 1.1 ขอบเขตของระบบ (System Scope)
* **สิ่งที่ต้องทำเป็นหลัก (Mandatory):**
  * **Domain Layer:** พัฒนาด้วย ASP.NET Core Web API (.NET 10.0)
  * **Data Access Layer:** พัฒนาด้วย Entity Framework Core (Database-First / Scaffolding)
  * **Database:** PostgreSQL
* **ส่วนเสริม (Optional):**
  * **Presentation Layer:** WinForms หรืออื่นๆ (หากไม่ทำ จะใช้การสาธิตผ่านไฟล์ `.http` ใน Visual Studio แทน)

### 1.2 ฟีเจอร์ของระบบ (Requirements)
1. **Requirement ขั้นต่ำ:**
   * ลูกค้าเลือกซื้อเกมได้ (จำลองการตัดเงินจาก Wallet/บัญชีจำลอง ไม่ต้องเชื่อมต่อธนาคารจริง)
   * ลูกค้ามีรายการเกมของตนเอง (Game Library / Game List)
2. **ฟีเจอร์เพิ่มเติม (เพื่อความสมบูรณ์ของระบบ):**
   * ระบบเติมเงินเข้ากระเป๋า (Top-up / Refill Wallet) เพื่อจำลองการตัดเงิน
   * การค้นหาเกมตามความสนใจ (ค้นหาตามชื่อ หรือหมวดหมู่/Genre)
   * ส่วนเพิ่มเกมที่จะขายสำหรับผู้ขาย (Publisher/Admin)
   * การขอคืนเงิน (Refund) เมื่อซื้อเกมไปแล้ว

---

## 2. Systems Analysis (Use Cases)
*(อ้างอิงเนื้อหาบทที่ 9: Systems Analysis)*

### 2.1 Actors
* **Customer (ลูกค้า):** ผู้ใช้งานระบบที่เข้ามาดูเกม ซื้อเกม เติมเงิน และขอคืนเงิน
* **Publisher (ผู้จัดจำหน่าย/ผู้ขาย):** ผู้ที่นำเกมเข้ามาวางขายในระบบ

### 2.2 Use Case Diagram (โครงสร้างสำหรับนำไปวาด)
* **System Boundary:** Online Game Store System (OGS)
* **Customer** โยงไปยัง -> `Browse & Search Games`, `Top-up Wallet`, `Buy Game`, `View Game Library`, `Refund Game`
* **Publisher** โยงไปยัง -> `Add New Game`

### 2.3 Use Case Texts (Goal Level: Sea Level)

#### Use Case 1: Buy Game (ซื้อเกม)
* **System:** Online Game Store (OGS)
* **Primary Actor:** Customer
* **Goal Level:** Sea Level
* **Main Success Scenario:**
  1. Customer เลือกเกมที่ต้องการซื้อ และกดสั่งซื้อ
  2. ระบบตรวจสอบว่า Customer ยังไม่มีเกมนี้ในคลัง (Game Library) และมียอดเงินใน Wallet เพียงพอ
  3. ระบบหักยอดเงินใน Wallet ของ Customer ตามราคาเกม
  4. ระบบเพิ่มเกมเข้าสู่ Game Library ของ Customer และบันทึกประวัติการซื้อ (Order)
  5. ระบบแจ้งผลการซื้อสำเร็จให้ Customer ทราบ
* **Extensions (Alternate Flows):**
  * **2a. ยอดเงินใน Wallet ไม่เพียงพอ:**
    * 2a.1 ระบบแจ้งเตือนว่ายอดเงินไม่พอ และยกเลิกรายการ
  * **2b. มีเกมนี้อยู่ในคลังแล้ว:**
    * 2b.1 ระบบแจ้งเตือนว่ามีเกมนี้แล้ว และไม่อนุญาตให้ซื้อซ้ำ

#### Use Case 2: View Game Library (ดูคลังเกมของตนเอง)
* **System:** Online Game Store (OGS)
* **Primary Actor:** Customer
* **Goal Level:** Sea Level
* **Main Success Scenario:**
  1. Customer ร้องขอเพื่อดูรายการเกมทั้งหมดที่ตนเองเป็นเจ้าของ
  2. ระบบค้นหารายการเกมที่ผูกกับบัญชีของ Customer (ที่มีสถานะไม่ได้ถูก Refund)
  3. ระบบแสดงรายการเกมให้ Customer เห็น

#### Use Case 3: Refund Game (ขอคืนเงิน)
* **System:** Online Game Store (OGS)
* **Primary Actor:** Customer
* **Goal Level:** Sea Level
* **Main Success Scenario:**
  1. Customer เลือกเกมจากคลังของตนเอง และกดขอคืนเงิน (Refund)
  2. ระบบตรวจสอบประวัติการซื้อ และเปลี่ยนสถานะรายการเป็นคืนเงิน (Refunded)
  3. ระบบลบเกมออกจากคลังของ Customer
  4. ระบบคืนเงินกลับเข้าสู่ Wallet ของ Customer ตามจำนวนที่ซื้อจริง
  5. ระบบแจ้งผลการคืนเงินสำเร็จ
* **Extensions (Alternate Flows):**
  * **2a. ซื้อเกมมาแล้วเกิน 14 วัน:**
    * 2a.1 ระบบแจ้งเตือนว่าพ้นระยะเวลาขอคืนเงิน (14 วัน) แล้ว และยกเลิกรายการ
  * **2b. รายการนี้ถูกคืนเงินไปแล้ว:**
    * 2b.1 ระบบแจ้งเตือนว่าไม่พบรายการที่คืนเงินได้ และยกเลิกรายการ

#### Use Case 4: Add New Game (เพิ่มเกมสำหรับขาย)
* **System:** Online Game Store (OGS)
* **Primary Actor:** Publisher
* **Goal Level:** Sea Level
* **Main Success Scenario:**
  1. Publisher กรอกข้อมูลเกมใหม่ (ชื่อเกม, หมวดหมู่, ราคา, รหัสผู้จัดจำหน่าย) และส่งข้อมูลเข้าสู่ระบบ
  2. ระบบตรวจสอบว่าชื่อเกมและหมวดหมู่ไม่ว่าง ราคาไม่ติดลบ และเป็นบัญชี Publisher ที่มีอยู่จริง
  3. ระบบบันทึกข้อมูลเกมใหม่ลงในฐานข้อมูล
  4. ระบบแจ้งผลการเพิ่มเกมสำเร็จ
* **Extensions (Alternate Flows):**
  * **2a. ข้อมูลไม่ครบ ราคาติดลบ หรือไม่ใช่บัญชี Publisher:**
    * 2a.1 ระบบปฏิเสธคำขอ (`400 Bad Request`) พร้อมแจ้งข้อความผิดพลาด

#### Use Case 5: Browse & Search Games (ค้นหาและดูรายละเอียดเกม)
* **System:** Online Game Store (OGS)
* **Primary Actor:** Customer
* **Goal Level:** Sea Level
* **Main Success Scenario:**
  1. Customer เปิดหน้าร้านค้า และเลือกกรองตามหมวดหมู่ (`genre`) หรือพิมพ์คำค้นหาชื่อเกม (`search`)
  2. ระบบค้นหารายการเกมที่ตรงเงื่อนไขจากฐานข้อมูลและส่งกลับให้ Customer
  3. Customer เลือกดูรายละเอียดของเกมตามรหัสเกม (`id`)
* **Extensions (Alternate Flows):**
  * **3a. ไม่พบรหัสเกมที่ระบุ:**
    * 3a.1 ระบบแจ้งว่าไม่พบเกม (`404 Not Found`)

#### Use Case 6: Top-up Wallet (เติมเงินเข้ากระเป๋าจำลอง)
* **System:** Online Game Store (OGS)
* **Primary Actor:** Customer
* **Goal Level:** Sea Level
* **Main Success Scenario:**
  1. Customer ระบุจำนวนเงินที่ต้องการเติมเข้า Wallet
  2. ระบบตรวจสอบว่าบัญชีผู้ใช้งานมีอยู่จริงและจำนวนเงินมากกว่า 0
  3. ระบบบวกยอดเงินเพิ่มใน `wallet_balance` และส่งยอดคงเหลือล่าสุดกลับให้ Customer
* **Extensions (Alternate Flows):**
  * **2a. จำนวนเงินน้อยกว่าหรือเท่ากับ 0:**
    * 2a.1 ระบบแจ้งข้อผิดพลาด (`400 Bad Request`) และไม่เปลี่ยนแปลงยอดเงิน

---

## 3. Architectural Design (C4 Model)
*(อ้างอิงเนื้อหาบทที่ 10: Architectural Design)*

สามารถนำโค้ด **Structurizr DSL** ด้านล่างนี้ไปวางที่ [https://playground.structurizr.com/](https://playground.structurizr.com/) เพื่อสร้าง **C4 Container Diagram** ได้ทันที:

```dsl
workspace "Online Game Store" "C4 Model for SASD Project" {

    model {
        customer = person "Customer" "A gamer who browses, buys, refunds, and views owned games."
        publisher = person "Publisher" "A game developer/seller who publishes new games to the store."

        gameStoreSystem = softwareSystem "Online Game Store System (RachaPRO)" "Allows customers to buy games, manage their game library, and publishers to list games." {
            webClient = container "RachaPRO Web UI (Single-Page App)" "HTML5, Tailwind CSS, Vanilla JavaScript" "Runs in the user's browser. Provides storefront, library, wallet and publisher screens."
            restApi = container "Game Store REST API" "ASP.NET Core (.NET 10.0)" "Provides store catalog, wallet top-up, purchasing, refund, and library management via JSON/HTTP API (/gamestore/v1/)."
            database = container "Game Store DB" "PostgreSQL" "Stores users, games, user_games libraries, and transaction orders." {
                tags "Database"
            }
        }

        restApi -> webClient "Delivers static files (wwwroot) to the browser"
        customer -> webClient "Uses [Browser / HTTP]"
        publisher -> webClient "Uses [Browser / HTTP]"
        webClient -> restApi "Makes API calls to [JSON/HTTP]"
        restApi -> database "Reads from and writes to [EF Core / Npgsql TCP]"
    }

    views {
        systemContext gameStoreSystem "SystemContext" {
            include *
            autolayout lr
        }

        container gameStoreSystem "Containers" {
            include *
            autolayout tb
        }

        styles {
            element "Person" {
                shape person
                background #08427b
                color #ffffff
            }
            element "Software System" {
                background #1168bd
                color #ffffff
            }
            element "Container" {
                background #438dd5
                color #ffffff
            }
            element "Database" {
                shape cylinder
            }
        }
    }
}
```

---

## 4. Database Design & Data Access Layer
*(อ้างอิงเนื้อหาบทที่ 11: Data Access Layer)*

* ใช้ **Surrogate Key (`id` integer)** เป็น Primary Key ในทุกตาราง
* ตั้งชื่อตารางและคอลัมน์ด้วยรูปแบบ `snake_case` เพื่อให้สอดคล้องกับ `UseSnakeCaseNamingConvention()` ของ EF Core
* ใช้ชนิดข้อมูล `money` (หรือ `numeric`) สำหรับเก็บจำนวนเงิน เพื่อความแม่นยำของทศนิยมฐานสิบ

### 4.1 ER Diagram (DBML สำหรับเว็บ dbdiagram.io)
นำโค้ดด้านล่างไปวางที่ [https://dbdiagram.io/](https://dbdiagram.io/) เพื่อสร้างรูป ER Diagram:

```dbml
Table users {
  id integer [pk, increment]
  username varchar(100) [not null]
  role varchar(20) [not null, default: 'customer'] // 'customer' or 'publisher'
  wallet_balance money [not null, default: 0]
}

Table games {
  id integer [pk, increment]
  title varchar(150) [not null]
  genre varchar(50) [not null]
  price money [not null]
  publisher_id integer [not null, ref: > users.id]
}

Table user_games {
  id integer [pk, increment]
  user_id integer [not null, ref: > users.id]
  game_id integer [not null, ref: > games.id]
  acquired_at timestamp [not null]

  indexes {
    (user_id, game_id) [unique]
  }
}

Table orders {
  id integer [pk, increment]
  user_id integer [not null, ref: > users.id]
  game_id integer [not null, ref: > games.id]
  purchased_price money [not null]
  purchased_at timestamp [not null]
  status integer [not null, default: 1] // 1 = Completed, 2 = Refunded
}
```

### 4.2 SQL Script สำหรับสร้างฐานข้อมูลใน pgAdmin4 (`GameStoreDatabase.sql`)

```sql
-- 1. สร้าง Role และ Database (รันด้วยสิทธิ postgres admin)
DROP DATABASE IF EXISTS gamestore;
DROP ROLE IF EXISTS testuser;

CREATE ROLE testuser LOGIN ENCRYPTED PASSWORD '1234';
CREATE DATABASE gamestore OWNER testuser;

-- ==========================================================
-- 2. สร้างตารางและข้อมูลทดสอบ (อย่าลืมสลับไป Connect ด้วย user 'testuser' ก่อนรัน!)
-- ==========================================================

CREATE TABLE "users" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "username" varchar(100) NOT NULL,
    "role" varchar(20) NOT NULL DEFAULT 'customer',
    "wallet_balance" money NOT NULL DEFAULT 0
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
    "acquired_at" timestamp NOT NULL
);

CREATE TABLE "orders" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" integer NOT NULL REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "game_id" integer NOT NULL REFERENCES "games" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "purchased_price" money NOT NULL,
    "purchased_at" timestamp NOT NULL,
    "status" integer NOT NULL DEFAULT 1
);

-- Insert Test Data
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

--สมมติว่า gamer_john ซื้อเกม The Witcher 3 ไปแล้ว
INSERT INTO orders (user_id, game_id, purchased_price, purchased_at, status) VALUES
(1, 2, 600.00, LOCALTIMESTAMP, 1);

INSERT INTO user_games (user_id, game_id, acquired_at) VALUES
(1, 2, LOCALTIMESTAMP);
```

---

## 5. Domain Layer (REST API Design)
*(อ้างอิงเนื้อหาบทที่ 12 และ 13: Domain Layer)*

ใช้หลักการออกแบบ REST API:
* ใช้คำนามพหูพจน์ตัวพิมพ์เล็ก (Plural Nouns) สำหรับ Resource
* ใช้ Colon Syntax (`:action`) สำหรับ Custom Actions ที่นอกเหนือจาก CRUD ปกติ (เช่น การซื้อ, การเติมเงิน, การขอคืนเงิน)
* Base Route: `[Route("gamestore/v1/")]`

### ตารางสรุป REST API Endpoints

| ลำดับ | HTTP Method | Resource URI | ความหมายและการทำงาน (Description) | Request Body | Response Body / Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `GET` | `/gamestore/v1/games` | ขอรายการเกมทั้งหมดในร้านค้า (รองรับ `?genre=RPG` หรือ `?search=Witcher` เพื่อค้นหาตามความสนใจ) | *ไม่มี* | `200 OK`: `List<Game>` |
| **2** | `GET` | `/gamestore/v1/games/{id}` | ดูรายละเอียดของเกมตาม ID ที่ระบุ | *ไม่มี* | `200 OK`: `Game` / `404 Not Found` |
| **3** | `POST` | `/gamestore/v1/games` | **(สำหรับผู้ขาย)** เพิ่มเกมใหม่เข้าสู่ร้านค้า (ตรวจสอบ Title/Genre, Price ≥ 0, Publisher Role) | `GameCreateDto` (`title`, `genre`, `price`, `publisherId`) | `200 OK`: `Game` / `400 Bad Request` |
| **4** | `GET` | `/gamestore/v1/users/{id}` | ดูข้อมูลลูกค้า ยอดเงินคงเหลือใน Wallet และประวัติคำสั่งซื้อ (`Orders`) | *ไม่มี* | `200 OK`: `User` / `404 Not Found` |
| **5** | `GET` | `/gamestore/v1/users/{id}/games` | **(Requirement ขั้นต่ำ)** ดูรายการเกมทั้งหมดที่ลูกค้าเป็นเจ้าของ (Game List) | *ไม่มี* | `200 OK`: `List<UserGame>` (Include `Game`) / `404 Not Found` |
| **6** | `POST` | `/gamestore/v1/users/{id}:topup` | จำลองการเติมเงินเข้า Wallet ของลูกค้า (`amount > 0`) | `decimal` (จำนวนเงินที่เติม) | `200 OK`: `User` / `400`, `404` |
| **7** | `POST` | `/gamestore/v1/users/{id}:buy` | **(Requirement ขั้นต่ำ)** ลูกค้าสั่งซื้อเกม (ต้องเป็น role `customer`, ตรวจยอดเงิน & การมีอยู่, หัก Wallet, เพิ่ม `user_games`, บันทึก `orders`) | `BuyGameDto` (`gameId`) | `200 OK`: `Order` / `400 Bad Request` / `404 Not Found` |
| **8** | `POST` | `/gamestore/v1/orders/{orderId}:refund` | **(ส่วนเพิ่มเติม)** ลูกค้าขอคืนเงินภายใน 14 วันหลังซื้อ (เปลี่ยน `status` เป็น `2`, ลบจาก `user_games`, คืนเงินเข้า `wallet_balance`) | *ไม่มี* | `200 OK`: `Order` / `400 Bad Request` |

---

## 6. Development Plan & Step-by-Step Implementation
*(แผนการลงมือเขียนโค้ดตามสไตล์ในชีตเรียน)*

### Step 1: สร้างฐานข้อมูล
1. เปิด **pgAdmin4**
2. รันสคริปต์ SQL ในหัวข้อ 4.2 เพื่อสร้าง User `testuser`, Database `gamestore`, ตารางทั้ง 4 ตาราง และข้อมูลตั้งต้น
3. *(ระวัง!)* หากเผลอใช้ user `postgres` สร้างตาราง ให้รันคำสั่ง `GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public TO testuser;` เพื่อป้องกันปัญหา Permission Denied (ตามชีต 13 หน้า 42-43)

### Step 2: สร้าง Project และติดตั้ง NuGet Packages
1. สร้างโปรเจกต์ประเภท **ASP.NET Core Web API** ชื่อ `GameStoreServer` (.NET 10.0, เลือก *Use controllers* และ *Enable OpenAPI support*)
2. แก้ไขไฟล์ `GameStoreServer.csproj` เพื่อเพิ่ม NuGet Packages ทั้ง 5 ตัวดังนี้:
   ```xml
   <ItemGroup>
     <PackageReference Include="Microsoft.AspNetCore.OpenApi" Version="10.0.14" />
     <PackageReference Include="EFCore.NamingConventions" Version="10.0.1" />
     <PackageReference Include="Microsoft.EntityFrameworkCore.Design" Version="10.0.14">
       <PrivateAssets>all</PrivateAssets>
       <IncludeAssets>runtime; build; native; contentfiles; analyzers; buildtransitive</IncludeAssets>
     </PackageReference>
     <PackageReference Include="Npgsql.EntityFrameworkCore.PostgreSQL" Version="10.0.3" />
     <PackageReference Include="ObjectDumper.NET" Version="4.3.2" />
   </ItemGroup>
   ```
3. กด **Build** โปรเจกต์ 1 ครั้ง

### Step 3: ทำ Scaffolding (สร้าง EF Models จาก DB)
1. เปิด **Developer Command Prompt** ใน Visual Studio
2. เข้าไปยังโฟลเดอร์โปรเจกต์และรันคำสั่ง Scaffold:
   ```cmd
   cd GameStoreServer
   dotnet ef dbcontext scaffold "Host=localhost; Port=5432; Database=gamestore; Username=testuser; Password=1234" Npgsql.EntityFrameworkCore.PostgreSQL --data-annotations --output-dir Models --force
   ```

### Step 4: ตั้งค่า Configuration และแก้ปัญหา JSON Cyclic Reference
1. ในไฟล์ `appsettings.json` ให้เพิ่ม `"Connection"`:
   ```json
   {
     "Logging": {
       "LogLevel": {
         "Default": "Information",
         "Microsoft.AspNetCore": "Warning"
       }
     },
     "AllowedHosts": "*",
     "Connection": "Host=localhost;Port=5432;Database=gamestore;Username=testuser;Password=1234"
   }
   ```
   *(ตั้งค่า Properties ของไฟล์ `appsettings.json` เป็น `Copy always`)*
2. สร้างคลาส `MyConfig.cs` เพื่ออ่านค่า Connection String
3. แก้ไขไฟล์ `Models/GamestoreContext.cs` ในเมธอด `OnConfiguring`:
   ```csharp
   protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
   {
       optionsBuilder.UseNpgsql(MyConfig.ConnStr);
       optionsBuilder.UseSnakeCaseNamingConvention();
   }
   ```
4. แก้ไขไฟล์ `Program.cs` เพื่อป้องกัน Error `JsonException: A possible object cycle was detected` เมื่อใช้ `.Include()` (ตามชีต 13 หน้า 44-45):
   ```csharp
   using System.Text.Json.Serialization;

   // ... ในส่วนของการตั้งค่า Services ...
   builder.Services.AddControllers()
       .AddJsonOptions(options =>
       {
           options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
       });
   ```

### Step 5: สร้าง DTO และ Controller (`GameStoreController.cs`)
1. สร้างคลาส DTO สำหรับรับข้อมูลขาเข้า (เพื่อหลีกเลี่ยงการส่ง Navigation Properties ที่ไม่จำเป็นเข้ามาตอน POST):
   * `GameCreateDto` (Title, Genre, Price, PublisherId)
   * `BuyGameDto` (GameId)
2. สร้าง Controller ชื่อ `GameStoreController.cs` และเขียน LINQ เชื่อมต่อกับ `GamestoreContext` ตามตาราง REST API ที่ออกแบบไว้ในหัวข้อที่ 5 (อย่าลืม `using Microsoft.EntityFrameworkCore;` เพื่อใช้คำสั่ง `.Include()`)

### Step 6: การทดสอบและเตรียมนำเสนอ
1. เปิดหน้าต่าง `View > Other Windows > Endpoints Explorer`
2. คลิกขวาที่แต่ละ Endpoint แล้วเลือก **Generate Request** เพื่อสร้างชุดคำสั่งทดสอบลงในไฟล์ `GameStoreServer.http`
3. เตรียมข้อมูลทดสอบสำหรับสาธิตการเรียกใช้งานครบทุก Use Case:
   * ค้นหาเกมทั้งหมด / กรองตามหมวดหมู่
   * ผู้ขายเพิ่มเกมใหม่ (`POST /gamestore/v1/games`)
   * ลูกค้าดูคลังเกมของตัวเอง (`GET /gamestore/v1/users/1/games`)
   * ลูกค้าเติมเงิน (`POST /gamestore/v1/users/2:topup`)
   * ลูกค้ากดซื้อเกม (`POST /gamestore/v1/users/2:buy`) -> ตรวจสอบว่าเงินลดลง และมีเกมเพิ่มเข้ามาใน `user_games`
   * ลูกค้าขอคืนเงิน (`POST /gamestore/v1/orders/1:refund`) -> ตรวจสอบว่าได้เงินคืน และเกมถูกลบออกจาก `user_games`

---

## 7. Checklist สำหรับทำสไลด์นำเสนอ (PDF Presentation)
ตามข้อกำหนดในชีตชุดที่ 13 หน้า 2 ไฟล์ PDF ที่ใช้ส่งและนำเสนอจะต้องประกอบด้วย 4 หัวข้อหลักดังนี้:
- [ ] **1. Use Case Diagram & Use Case Text:** นำข้อมูลจากหัวข้อที่ 2 ไปจัดหน้าและวาดรูป Use Case Diagram ให้เรียบร้อย
- [ ] **2. C4 Container Diagram:** นำรูปที่ได้จาก Structurizr Playground ในหัวข้อที่ 3 มาใส่ในสไลด์
- [ ] **3. ER Diagram (Table Design):** นำรูปที่ได้จากเว็บ `dbdiagram.io` ในหัวข้อที่ 4.1 มาใส่ในสไลด์
- [ ] **4. REST API Specification:** นำตารางสรุป Method, URL, และความหมายจากหัวข้อที่ 5 มาแสดงในสไลด์