# โครงสร้างฐานข้อมูล PostgreSQL (`gamestore`)

อ้างอิงจาก `GameStoreDatabase.sql`, `GameStoreServer/Models/GamestoreContext.cs` และ Entity classes ใน `GameStoreServer/Models/`

## 1. การเชื่อมต่อฐานข้อมูล

- **Database:** `gamestore`
- **User / Role:** `testuser` (Password ในไฟล์ตั้งค่าเริ่มต้น: `1234`)
- **Host / Port:** `localhost:5432`
- **EF Core Naming Convention:** ใช้ `UseSnakeCaseNamingConvention()` แมปกับชื่อตารางและคอลัมน์แบบ `snake_case`

---

## 2. ตารางทั้งหมด (5 ตาราง)

### `users` (`User`)
| คอลัมน์ | ชนิดข้อมูล | รายละเอียด |
| --- | --- | --- |
| `id` | `integer` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `username` | `varchar(100)` | NOT NULL |
| `role` | `varchar(20)` | NOT NULL DEFAULT `'customer'` (`customer` / `publisher`) |
| `wallet_balance` | `money` | NOT NULL DEFAULT `0` |
| `password_hash` | `varchar(255)` | NOT NULL DEFAULT `''` (`[JsonIgnore]` ใน API response) |

### `games` (`Game`)
| คอลัมน์ | ชนิดข้อมูล | รายละเอียด |
| --- | --- | --- |
| `id` | `integer` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `title` | `varchar(150)` | NOT NULL |
| `genre` | `varchar(50)` (SQL) / `StringLength(200)` (EF Model) | NOT NULL (รองรับหลายหมวดหมู่คั่นด้วย `,`) |
| `price` | `money` | NOT NULL |
| `publisher_id` | `integer` | NOT NULL, FK → `users(id)` |

### `game_images` (`GameImage`)
| คอลัมน์ | ชนิดข้อมูล | รายละเอียด |
| --- | --- | --- |
| `id` | `integer` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `game_id` | `integer` | NOT NULL, FK → `games(id) ON DELETE CASCADE` |
| `file_name` | `varchar(255)` | NOT NULL |
| `content_type` | `varchar(100)` | NOT NULL |
| `image_data` | `bytea` | NOT NULL (`[JsonIgnore]` ใน API response) |
| `is_primary` | `boolean` | NOT NULL DEFAULT `false` |
| `sort_order` | `integer` | NOT NULL DEFAULT `0` |
| `created_at` | `timestamp without time zone` | NOT NULL DEFAULT `LOCALTIMESTAMP` |
- **Index:** `idx_game_images_game_id` ON `game_images (game_id, sort_order, id)`

### `user_games` (`UserGame`)
| คอลัมน์ | ชนิดข้อมูล | รายละเอียด |
| --- | --- | --- |
| `id` | `integer` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `user_id` | `integer` | NOT NULL, FK → `users(id)` |
| `game_id` | `integer` | NOT NULL, FK → `games(id)` |
| `acquired_at` | `timestamp` | NOT NULL |
- **Constraint:** `UNIQUE ("user_id", "game_id")` (1 บัญชีครอบครองเกมเดียวกันได้ 1 รายการ)

### `orders` (`Order`)
| คอลัมน์ | ชนิดข้อมูล | รายละเอียด |
| --- | --- | --- |
| `id` | `integer` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `user_id` | `integer` | NOT NULL, FK → `users(id)` |
| `game_id` | `integer` | NOT NULL, FK → `games(id)` |
| `purchased_price` | `money` | NOT NULL |
| `purchased_at` | `timestamp` | NOT NULL |
| `status` | `integer` | NOT NULL DEFAULT `1` (`1` = Active/Completed, `2` = Refunded) |

---

## 3. ข้อมูลทดสอบตั้งต้นใน `GameStoreDatabase.sql`

- **Users:** `gamer_john` (`customer`, `1500.00`), `gamer_mary` (`customer`, `500.00`), `cd_projekt` (`publisher`, `0.00`), `capcom_dev` (`publisher`, `0.00`)
- **Games:**
  1. `Cyberpunk 2077` (`RPG`, `1200.00`, publisher `3`)
  2. `The Witcher 3` (`RPG`, `600.00`, publisher `3`)
  3. `Monster Hunter Wilds` (`Action`, `1800.00`, publisher `4`)
  4. `Resident Evil 4` (`Horror`, `1000.00`, publisher `4`)
- **Orders & UserGames:** `gamer_john` (id `1`) มีเกม `The Witcher 3` (ซื้อวันนี้, คืนเงินได้) และ `Resident Evil 4` (ซื้อเมื่อ 30 วันที่แล้ว, เกินกำหนดคืนเงิน 14 วัน)

*หมายเหตุ:* ใน `GameStoreServer/wwwroot/assets/` ยังมีโฟลเดอร์รูปเกมที่ถูกซิงค์ไว้เพิ่มเติมรวม 16 เกม (ID 1–16) ซึ่งสอดคล้องกับข้อมูลเต็มใน `gamestore_backup.sql`

---

## 4. การสำรองข้อมูล (`backup_gamestore.ps1` และ `.vscode/tasks.json`)

- `gamestore_backup.sql` เป็นไฟล์ plain SQL dump (`--format=plain --no-owner`) สำหรับ restore ทั้ง schema และข้อมูล
- `backup_gamestore.ps1` เรียก `pg_dump.exe` เพื่อสร้าง `gamestore_backup.sql` แบบ atomic (เขียนลง `.tmp` แล้ว `Move-Item` ทับ) พร้อมบันทึก log ลง `gamestore_backup.log`
- `.vscode/tasks.json` มี VS Code tasks สำหรับรัน `pg_dump.exe` อัปเดต `gamestore_backup.sql` ด้วย PostgreSQL 18 และ 19
