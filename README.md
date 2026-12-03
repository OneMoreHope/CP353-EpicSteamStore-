# RachaPRO // Digital Game Store (CP353 SASD Project)

ระบบร้านค้าเกมดิจิทัล (**RachaPRO**) พัฒนาตามสถาปัตยกรรม 3-Tier Architecture สำหรับรายวิชา CP353 Systems Analysis & Design รองรับทั้งฝั่งผู้ซื้อ (**Customer**) และฝั่งค่ายเกม (**Publisher**) พร้อมระบบกระเป๋าเงิน (`THB`), ตะกร้าสินค้า, คลังเกม, ขอคืนเงินภายใน 14 วัน และจัดการรูปภาพเกมลงฐานข้อมูล PostgreSQL + โฟลเดอร์แยกตามเกม

---

## สารบัญเอกสารประกอบโปรเจกต์ (`docs/`)

### ภาพรวม (Overview)
- [docs/README.md](docs/README.md) — สารบัญเอกสาร ภาพรวม Tech Stack และโครงสร้างโฟลเดอร์ของโปรเจกต์

### Backend & REST API
- [docs/architecture-and-backend.md](docs/architecture-and-backend.md) — สถาปัตยกรรมฝั่ง Server (`Program.cs`, `MyConfig.cs`, `PasswordHelper.cs`, `GameAssetStorage.cs`, `Model.cs`), ระบบสิทธิ์ (RBAC) และ Business Rules
- [docs/api-reference.md](docs/api-reference.md) — รายละเอียด REST API ทั้งหมดภายใต้ `/gamestore/v1/` จาก `GameStoreController.cs`

### ฐานข้อมูล (Database)
- [docs/database-schema.md](docs/database-schema.md) — โครงสร้างตาราง PostgreSQL (`gamestore`), EF Core Entities, ข้อมูลทดสอบตั้งต้น และสคริปต์สำรองข้อมูล

### Frontend (Web Client)
- [docs/frontend-guide.md](docs/frontend-guide.md) — โครงสร้างหน้าเว็บ SPA (`GameStoreClient/` และ `GameStoreServer/wwwroot/`), Views, Modals และการทำงานของ `api-client.js`

---

## 1. สถาปัตยกรรมและเทคโนโลยี (Tech Stack)

- **Presentation Layer:** HTML5 + Tailwind CSS + Vanilla JavaScript โฮสต์โดยตรงผ่าน `GameStoreServer/wwwroot/`
- **Domain Layer:** ASP.NET Core Web API (`.NET 10.0`) รวม Business Logic และ REST API ไว้ใน `Controllers/GameStoreController.cs`
- **Data Access Layer:** Entity Framework Core (`Npgsql.EntityFrameworkCore.PostgreSQL`, `EFCore.NamingConventions` ใช้ `snake_case`)
- **Database:** PostgreSQL (`gamestore` database)

---

## 2. โครงสร้างโปรเจกต์และคำอธิบายโค้ด (Project Structure & Code Guide)

```text
CP353-EpicSteamStore-/
├── EpicSteamStore_Proj/
│   └── EpicSteamStore_Proj.slnx       # Solution File สำหรับเปิดใน Visual Studio
├── GameStoreServer/                   # Backend ASP.NET Core Web API (.NET 10.0)
│   ├── Controllers/
│   │   └── GameStoreController.cs     # REST API ทั้งหมด (/gamestore/v1/) + RBAC + Image CRUD
│   ├── Models/                        # EF Core Entities (User, Game, GameImage, Order, UserGame, GamestoreContext)
│   ├── Properties/
│   │   └── launchSettings.json        # โปรไฟล์รัน HTTP ที่ http://localhost:5150
│   ├── wwwroot/                       # ไฟล์ Static ที่ถูกเสิร์ฟจริงบนเว็บ (ต้องซิงค์กับ GameStoreClient/)
│   │   ├── assets/                    # โฟลเดอร์รูปแยกตามเกม (<id>-<slug>/) + error-illustration.png
│   │   ├── index.html
│   │   ├── api-client.js
│   │   └── styles.css
│   ├── GameAssetStorage.cs            # จัดการโฟลเดอร์รูปแยกตามเกมใน wwwroot/assets/ และสร้าง URL
│   ├── Model.cs                       # DTOs สำหรับ API (GameCreateFormDto, AuthRegisterDto, AuthChangeUsernameDto ฯลฯ)
│   ├── MyConfig.cs                    # อ่าน Connection String จาก appsettings.json
│   ├── PasswordHelper.cs              # เข้ารหัส/ตรวจสอบรหัสผ่านด้วย PBKDF2-SHA256
│   ├── Program.cs                     # ตั้งค่า DI, CORS, Static Files, Seed & Sync รูปภาพตอนเปิดเซิร์ฟเวอร์
│   ├── appsettings.json               # ตั้งค่า Port (5150) และ PostgreSQL Connection String
│   ├── GameStoreServer.csproj
│   └── GameStoreServer.http           # ไฟล์ทดสอบยิง API ใน Visual Studio / VS Code
├── GameStoreClient/                   # ต้นฉบับ Frontend (index.html, api-client.js, styles.css)
├── gamestore_backup.sql               # ไฟล์ Database Dump เต็มรูปแบบ (Schema + เกม + รูปภาพ bytea + บัญชี)
├── GameStoreDatabase.sql              # สคริปต์ SQL สำหรับสร้างตารางเปล่าและข้อมูลตั้งต้น
└── README.md
```

### เจาะลึกการทำงานของโค้ดสำคัญ

#### ฝั่ง Backend (`GameStoreServer/`)
- **`Program.cs`**:
  - ลงทะเบียน `GamestoreContext` แบบ `AddDbContextPool` พร้อม `UseSnakeCaseNamingConvention()`
  - เปิด `UseDefaultFiles()` + `UseStaticFiles()` (ตั้ง `Cache-Control: no-cache` เพื่อให้เห็นการแก้ไขหน้าเว็บทันที)
  - เรียก `SeedGameImages(app)` และ `GameAssetStorage.SyncAllToDisk(app)` ตอนเริ่มรันเพื่อซิงค์รูปจากตาราง `game_images` ออกมาเก็บใน `wwwroot/assets/<id>-<slug>/` ให้อัตโนมัติ
- **`Controllers/GameStoreController.cs`**:
  - **Authentication & Privacy-first**: รองรับ `auth/register`, `auth/login`, `auth/reset-password` (เก็บเฉพาะ `username` + `password_hash` ไม่เก็บอีเมล) และ `PUT auth/username` สำหรับเปลี่ยนชื่อบัญชี/ชื่อค่ายเกมโดยเช็คชื่อซ้ำในฐานข้อมูลแบบ case-insensitive
  - **RBAC & Studio Ownership**: ตรวจตัวตนจาก Header `X-User-Id` (`GetActingUserAsync`, `VerifyPublisherOwnershipAsync`) บัญชี `customer` ไม่สามารถสร้าง/แก้ไข/ลบเกมได้ และบัญชี `publisher` แก้ไข/ลบ/จัดการรูปได้เฉพาะเกมของค่ายตัวเองเท่านั้น (`game.PublisherId == actor.Id`)
  - **Multi-Genre**: `NormalizeGenres()` จัดรูปหมวดหมู่คั่นด้วย `,` (รองรับ 1 เกมหลายหมวดหมู่) และ `MatchesGenreFilter()` กรองตามหมวดหมู่รายแท็กได้แม่นยำ
  - **Image Management**: อัปโหลด/เปลี่ยน/ตั้งปกหลัก/ลบรูปภาพทั้งในตาราง `game_images` (`bytea`) และซิงค์ไฟล์บนดิสก์ผ่าน `GameAssetStorage` พร้อมกัน
- **`GameAssetStorage.cs`**:
  - สร้างชื่อโฟลเดอร์ย่อยตามเกม `<id>-<slug>` (เช่น `1-cyberpunk-2077`, `13-stardew-valley`) ใน `GameStoreServer/wwwroot/assets/`
  - `ResolveImageUrl()` คืนค่าเป็น `/assets/<folder>/<fileName>` เมื่อมีไฟล์อยู่บนดิสก์ และ fallback ไป `/gamestore/v1/games/{gameId}/images/{imageId}` หากไม่มีไฟล์บนดิสก์

#### ฝั่ง Frontend (`GameStoreClient/` → ซิงค์ไปยัง `GameStoreServer/wwwroot/`)
- **`index.html`**:
  - SPA Single Page Application แบ่งเป็น 5 มุมมอง (`#view-store`, `#view-detail`, `#view-cart`, `#view-library`, `#view-publisher`) และ Modal 6 ตัว (`#auth-modal`, `#topup-modal`, `#rename-account-modal`, `#refund-modal`, `#checkout-modal`, `#delete-game-modal`)
  - ปุ่มยืนยันใน Modal ที่เป็นการแก้ไข/เขียนข้อมูล (เช่น เติมเงิน, เปลี่ยนชื่อ, ขอคืนเงิน, ชำระเงิน, ลบเกม/รูป) ใช้สีแดงเพื่อให้สังเกตได้ชัด
- **`api-client.js`**:
  - `apiFetch()` แนบ Header `X-User-Id` ของผู้ใช้ที่ล็อกอินอยู่ไปกับทุก Request
  - `formatCurrency()` แสดงราคาและยอดเงินทุกจุดเป็น **`xxx.xx THB`**
  - `parseGenres()` + `applyGenreFilter(..., { toggle: true })` รองรับเกมหลายหมวดหมู่ และกดปุ่มหมวดหมู่ซ้ำครั้งที่สองใน Browse Catalog เพื่อกลับเป็น `All Categories` ได้
  - **Publisher Console**: แสดงเฉพาะเกมของค่ายตัวเอง, มี **Multi-select Genre Chips** + ช่องพิมพ์เพิ่มหมวดหมู่ใหม่เอง (`+ Add Genre`) ใช้ได้ทั้งตอน Publish เกมใหม่และตอน Edit เกมเดิม

---

## 3. สิ่งที่ต้องติดตั้งก่อนเริ่ม (Prerequisites)

- **[.NET 10.0 SDK](https://dotnet.microsoft.com/download)**
- **[PostgreSQL](https://www.postgresql.org/download/)** (แนะนำเวอร์ชัน 17 ขึ้นไป, พอร์ต `5432`)
- **Git** (และ **pgAdmin 4** หากต้องการจัดการฐานข้อมูลแบบ GUI)

---

## 4. วิธี Setup และรันโปรเจกต์ (Windows & macOS)

> **ค่าเริ่มต้นการเชื่อมต่อฐานข้อมูล** ใน `GameStoreServer/appsettings.json` คือ:  
> `Host=localhost;Port=5432;Database=gamestore;Username=testuser;Password=1234`

---

### A. สำหรับ Windows

#### 1) Clone โปรเจกต์
```powershell
git clone https://github.com/OneMoreHope/CP353-EpicSteamStore-.git
cd CP353-EpicSteamStore-
```

#### 2) สร้าง Role `testuser` และ Database `gamestore` ใน PostgreSQL
เปิด **PowerShell** (หรือใช้ **pgAdmin 4 Query Tool** ที่ฐานข้อมูล `postgres`) แล้วรันคำสั่ง (แทนที่ `psql.exe` ด้วย path ของเวอร์ชันที่ติดตั้งไว้ เช่น PostgreSQL 17):
```powershell
$psql = "C:\Program Files\PostgreSQL\17\bin\psql.exe"
& $psql -U postgres -h localhost -c "DO `$`$ BEGIN IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'testuser') THEN CREATE ROLE testuser LOGIN ENCRYPTED PASSWORD '1234'; ELSE ALTER ROLE testuser WITH LOGIN ENCRYPTED PASSWORD '1234'; END IF; END `$`$;"
& $psql -U postgres -h localhost -c "CREATE DATABASE gamestore OWNER testuser;"
```
*(หากในเครื่องของคุณตั้งรหัสผ่านของ `testuser` หรือ `postgres` เป็นค่าอื่น ให้แก้ `"Connection"` ใน `GameStoreServer/appsettings.json` ให้ตรงกัน)*

#### 3) นำเข้าข้อมูลจาก `gamestore_backup.sql`
```powershell
$env:PGPASSWORD = "1234"
& $psql -h localhost -U testuser -d gamestore -v ON_ERROR_STOP=1 -f "gamestore_backup.sql"
& $psql -h localhost -U testuser -d gamestore -c "ALTER TABLE public.games ALTER COLUMN genre TYPE character varying(200);"
```
> **หมายเหตุสำหรับ Windows ภาษาไทย (`lc_monetary = Thai_Thailand.1252`)**:  
> หากตอนนำเข้าพบ error `invalid input syntax for type money: "$600.00"` หรือ `"฿600.00"` ให้รันชุดคำสั่งนี้แทน เพื่อตัดสัญลักษณ์สกุลเงินออกเฉพาะตอนนำเข้าชั่วคราว (ไม่กระทบไฟล์ต้นฉบับ):
> ```powershell
> $tmp = Join-Path $env:TEMP "gamestore_restore_tmp.sql"
> $content = [System.IO.File]::ReadAllText((Resolve-Path "gamestore_backup.sql"), [System.Text.Encoding]::UTF8).TrimStart([char]0xFEFF)
> $content = [regex]::Replace($content, '[฿\$](?=[0-9])', '')
> [System.IO.File]::WriteAllText($tmp, $content, [System.Text.UTF8Encoding]::new($false))
> & $psql -h localhost -U testuser -d gamestore -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
> & $psql -h localhost -U testuser -d gamestore -v ON_ERROR_STOP=1 -f $tmp
> Remove-Item $tmp -Force
> & $psql -h localhost -U testuser -d gamestore -c "ALTER TABLE public.games ALTER COLUMN genre TYPE character varying(200);"
> ```

#### 4) รันเซิร์ฟเวอร์ (เลือกวิธีใดวิธีหนึ่ง)
- **วิธีที่ 1 — Terminal / PowerShell:**
  ```powershell
  dotnet restore GameStoreServer/GameStoreServer.csproj
  dotnet run --project GameStoreServer/GameStoreServer.csproj --launch-profile http
  ```
- **วิธีที่ 2 — Visual Studio 2022/2026:**
  1. เปิดไฟล์ `EpicSteamStore_Proj/EpicSteamStore_Proj.slnx`
  2. เลือกโปรไฟล์รันด้านบนเป็น **`http`** แล้วกด **`F5`** หรือ **`Ctrl + F5`**

เปิดเบราว์เซอร์ไปที่ **`http://localhost:5150`**

---

### B. สำหรับ macOS (Apple Silicon / Intel)

#### 1) ติดตั้งเครื่องมือที่จำเป็นผ่าน Homebrew
```bash
brew install --cask dotnet-sdk
brew install postgresql@17
brew services start postgresql@17
```
*(หากยังไม่ได้เพิ่ม `postgresql@17` ลงใน `PATH` ให้รัน: `echo 'export PATH="/opt/homebrew/opt/postgresql@17/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc` สำหรับ Apple Silicon หรือ `/usr/local/opt/postgresql@17/bin` สำหรับ Intel)*

#### 2) Clone โปรเจกต์
```bash
git clone https://github.com/OneMoreHope/CP353-EpicSteamStore-.git
cd CP353-EpicSteamStore-
```

#### 3) สร้าง Role `testuser` และ Database `gamestore`
```bash
psql -d postgres -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'testuser') THEN CREATE ROLE testuser LOGIN ENCRYPTED PASSWORD '1234'; ELSE ALTER ROLE testuser WITH LOGIN ENCRYPTED PASSWORD '1234'; END IF; END \$\$;"
psql -d postgres -c "CREATE DATABASE gamestore OWNER testuser;"
```

#### 4) นำเข้าข้อมูลจาก `gamestore_backup.sql`
```bash
PGPASSWORD=1234 psql -h localhost -U testuser -d gamestore -v ON_ERROR_STOP=1 -f gamestore_backup.sql
PGPASSWORD=1234 psql -h localhost -U testuser -d gamestore -c "ALTER TABLE public.games ALTER COLUMN genre TYPE character varying(200);"
```
*(กรณีพบ error เรื่อง `money` syntax ให้กรองสัญลักษณ์เงินออกก่อนนำเข้า: `sed -E 's/[฿$]([0-9])/\1/g' gamestore_backup.sql | PGPASSWORD=1234 psql -h localhost -U testuser -d gamestore -v ON_ERROR_STOP=1`)*

#### 5) แก้ Connection String (ถ้าจำเป็น) และรันเซิร์ฟเวอร์
ตรวจสอบไฟล์ `GameStoreServer/appsettings.json` ให้ `Username=testuser;Password=1234` ตรงกับที่ตั้งไว้ จากนั้นรัน:
```bash
dotnet restore GameStoreServer/GameStoreServer.csproj
dotnet run --project GameStoreServer/GameStoreServer.csproj --launch-profile http
```
เปิดเบราว์เซอร์ไปที่ **`http://localhost:5150`**

---

### หมายเหตุสำหรับผู้พัฒนา (เมื่อแก้ไข Frontend)
ไฟล์หน้าเว็บที่เสิร์ฟจริงอยู่ที่ `GameStoreServer/wwwroot/` หากแก้ไข `GameStoreClient/index.html`, `GameStoreClient/api-client.js` หรือ `GameStoreClient/styles.css` ให้คัดลอกไปทับใน `GameStoreServer/wwwroot/` ด้วยทุกครั้ง:
- **Windows (PowerShell):**
  ```powershell
  Copy-Item GameStoreClient\index.html,GameStoreClient\api-client.js,GameStoreClient\styles.css GameStoreServer\wwwroot\ -Force
  ```
- **macOS (Terminal):**
  ```bash
  cp GameStoreClient/index.html GameStoreClient/api-client.js GameStoreClient/styles.css GameStoreServer/wwwroot/
  ```

---

## 5. วิธีใช้งานหน้าเว็บ (RachaPRO Web UI)

1. **เข้าสู่ระบบ / สมัครสมาชิก / สลับบัญชี (Top Navigation):**
   - สมัครบัญชีใหม่ได้ทั้งประเภท **Customer (ผู้ซื้อ)** และ **Publisher (ค่ายเกม)** ด้วย Username และรหัสผ่าน (ขั้นต่ำ 4 ตัวอักษร)
   - ใช้ปุ่ม **Quick Account Switch** มุมขวาบน หรือ **Quick Demo** ในหน้า Login เพื่อสลับบัญชีตัวอย่าง (`gamer_john`, `gamer_mary`, `cd_projekt`, `capcom_dev` รหัสผ่าน `1234`)
   - สามารถกด **Rename Account / Rename Studio** เพื่อเปลี่ยนชื่อบัญชีภายหลังได้ (ระบบตรวจสอบไม่ให้ซ้ำกับชื่อที่มีในฐานข้อมูล)
   - กด **`+ Top Up`** ข้างยอด Wallet เพื่อเติมเงิน (`THB`) เข้าบัญชี
2. **หน้าร้านค้า (`Store`) & รายละเอียดเกม:**
   - ค้นหาเกมแบบ Steam Dropdown, เลือกจาก Mega Menu (`Your Store`, `Under 1,000 THB`, `Categories`) หรือกดปุ่มหมวดหมู่ใน Browse Catalog (กดซ้ำอีกครั้งเพื่อกลับเป็น `All Categories`)
   - คลิกที่การ์ดเกมเพื่อดูแกลเลอรีรูปภาพและรายละเอียด หรือกด **`Add to Cart`** / **`Buy Now`**
3. **ตะกร้าสินค้า (`Cart`) & คลังเกม (`Library`):**
   - ตรวจสอบยอดรวม (`THB`) และกด **`Confirm & Unlock`** เพื่อซื้อเกมเข้าคลังทันที
   - ในหน้า Library สามารถกดเล่นเกมและกด **`Refund`** เพื่อขอคืนเงินภายใน **14 วัน** หลังซื้อ (เกินกำหนดจะแสดง `REFUND EXPIRED`)
4. **หน้าค่ายเกม (`Publisher` — เฉพาะบัญชี Publisher):**
   - แสดงเฉพาะเกมของค่ายตัวเองเท่านั้น, สามารถเลือกหลายหมวดหมู่และพิมพ์เพิ่มหมวดหมู่ใหม่ได้ทั้งตอน Publish และ Edit, รวมถึงอัปโหลด/เปลี่ยน/ตั้งปก/ลบรูปภาพได้ครบวงจร

---

## 6. รายการ REST API Endpoints (`/gamestore/v1/`)

สามารถทดสอบยิง API โดยตรงได้ผ่านไฟล์ `GameStoreServer/GameStoreServer.http`:

| Method | Endpoint | คำอธิบาย |
| :--- | :--- | :--- |
| `GET` | `/gamestore/v1/games` | ดึงรายการเกมทั้งหมด (รองรับ `?genre=`, `?search=`, `?limit=`, `?offset=`) |
| `GET` | `/gamestore/v1/games/{id}` | ดูรายละเอียดเกมตาม ID |
| `POST` | `/gamestore/v1/games` | เผยแพร่เกมใหม่ (`multipart/form-data`, รองรับหลายหมวดหมู่, บังคับ ≥ 1 รูป, เฉพาะ `publisher` ผ่าน `X-User-Id`) |
| `PUT` | `/gamestore/v1/games/{id}` | แก้ไขชื่อ, หมวดหมู่ (Multi-genre) และราคา (เฉพาะค่ายเจ้าของเกม) |
| `DELETE` | `/gamestore/v1/games/{id}` | ลบเกมที่ยังไม่มีประวัติการซื้อ และลบโฟลเดอร์รูปใน `wwwroot/assets/` |
| `GET` | `/gamestore/v1/games/{gameId}/images` | ดึงรายการเมทาดาต้ารูปภาพทั้งหมดของเกม |
| `GET` | `/gamestore/v1/games/{gameId}/images/{imageId}` | ดึงไฟล์รูปภาพ (`bytea`) จากฐานข้อมูล PostgreSQL (Fallback URL) |
| `POST` | `/gamestore/v1/games/{gameId}/images` | อัปโหลดรูปภาพเพิ่มเข้า DB และบันทึกลงโฟลเดอร์ของเกม |
| `PUT` | `/gamestore/v1/games/{gameId}/images/{imageId}` | เปลี่ยนไฟล์รูปภาพเดิมใน DB และโฟลเดอร์ของเกม |
| `PUT` | `/gamestore/v1/games/{gameId}/images/{imageId}/primary` | ตั้งรูปภาพที่เลือกเป็นภาพปกหลัก (`is_primary`) |
| `DELETE` | `/gamestore/v1/games/{gameId}/images/{imageId}` | ลบรูปภาพออกจาก DB และโฟลเดอร์ของเกม |
| `POST` | `/gamestore/v1/auth/register` | สมัครสมาชิก (`customer` หรือ `publisher`) |
| `POST` | `/gamestore/v1/auth/login` | เข้าสู่ระบบด้วย Username + Password |
| `POST` | `/gamestore/v1/auth/reset-password` | ตั้งรหัสผ่านใหม่ด้วย Username |
| `PUT` | `/gamestore/v1/auth/username` | เปลี่ยนชื่อบัญชี / ชื่อค่ายเกม (เช็คชื่อซ้ำใน DB, ใช้ `X-User-Id`) |
| `GET` | `/gamestore/v1/users/{id}` | ดูข้อมูลผู้ใช้ ยอดเงิน Wallet และประวัติ Order |
| `GET` | `/gamestore/v1/users/{id}/games` | ดูรายการเกมทั้งหมดที่ผู้ใช้เป็นเจ้าของ |
| `POST` | `/gamestore/v1/users/{id}:topup` | เติมเงินเข้า Wallet (`decimal` ใน Request Body) |
| `POST` | `/gamestore/v1/users/{id}:buy` | ซื้อเกม (`BuyGameDto`: `{ "gameId": 1 }`) เฉพาะผู้ใช้ role `customer` |
| `POST` | `/gamestore/v1/orders/{orderId}:refund` | ขอคืนเงินจาก Order ภายใน 14 วันหลังซื้อ |
