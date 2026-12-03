# สถาปัตยกรรมและโครงสร้าง Backend (`GameStoreServer/`)

## 1. การตั้งค่าและ Lifecycle ใน `Program.cs`

เมื่อรัน `GameStoreServer` (`Program.Main`) ระบบจะตั้งค่าและทำงานตามลำดับดังนี้:

1. **Services:**
   - `AddResponseCompression` (เปิด `EnableForHttps = true`)
   - `AddDbContextPool<GamestoreContext>` ใช้ `UseNpgsql(MyConfig.ConnStr)` ร่วมกับ `UseSnakeCaseNamingConvention()`
   - `AddCors` อนุญาตทุก Origin, Method และ Header (`AllowAnyOrigin`, `AllowAnyMethod`, `AllowAnyHeader`)
   - `AddControllers` พร้อมตั้ง `ReferenceHandler.IgnoreCycles` เพื่อป้องกัน JSON circular reference
   - `AddOpenApi()` และ `MapOpenApi()` (เปิดเฉพาะเมื่อ `IsDevelopment()`)
2. **Startup Tasks:**
   - `SeedGameImages(app)` — ตรวจสอบเกมที่ยังไม่มีแถวในตาราง `game_images` หากพบไฟล์รูป (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`) ในโฟลเดอร์เกมหรือตาม prefix ของชื่อเกม (`Cyberpunk 2077` → `cyberpunk`, `The Witcher 3` → `twc`, `Monster Hunter Wilds` → `mhw`, `Resident Evil 4` → `re4`) จะนำเข้าเป็น `bytea` ลงตาราง `game_images`
   - `GameAssetStorage.SyncAllToDisk(app)` — ซิงค์ข้อมูลรูปภาพจากตาราง `game_images` ลงโฟลเดอร์ `wwwroot/assets/<id>-<slug>/` บนดิสก์หากไฟล์ยังไม่มีอยู่
3. **Middleware Pipeline:**
   - `UseResponseCompression()`
   - **Security Response Headers:**
     - `X-Content-Type-Options: nosniff`
     - `X-Frame-Options: SAMEORIGIN`
     - `Referrer-Policy: strict-origin-when-cross-origin`
     - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
   - `UseDefaultFiles()` และ `UseStaticFiles()` โดยตั้ง `Cache-Control: no-cache`
   - `UseCors()`, `UseAuthorization()`, `MapControllers()`

---

## 2. การอ่านค่าคอนฟิก (`MyConfig.cs` และ `appsettings.json`)

- `GameStoreServer/appsettings.json` กำหนด:
  - `"Urls": "http://localhost:5150"`
  - `"Connection": "Host=localhost;Port=5432;Database=gamestore;Username=testuser;Password=1234"`
- `MyConfig.ReadConnectionString()` ใช้ `ConfigurationBuilder().AddJsonFile("appsettings.json").Build()` เพื่อคืนค่า `config["Connection"]!`

---

## 3. ระบบรหัสผ่าน (`PasswordHelper.cs`)

- **การแฮช (`Hash`):**
  - สุ่ม Salt ขนาด 16 bytes ด้วย `RandomNumberGenerator.GetBytes(16)`
  - ใช้ `Rfc2898DeriveBytes.Pbkdf2` กับ `HashAlgorithmName.SHA256` จำนวน `10,000` iterations ได้ hash ยาว 32 bytes
  - เก็บในรูปแบบ `<Base64(salt)>:<Base64(hash)>`
- **การตรวจสอบ (`Verify`):**
  - แยก salt และ hash ด้วย `:` แล้วคำนวณ PBKDF2-SHA256 ซ้ำ และเปรียบเทียบแบบ constant-time ด้วย `CryptographicOperations.FixedTimeEquals`

---

## 4. การจัดการไฟล์รูปภาพเกม (`GameAssetStorage.cs`)

รูปภาพเกมถูกเก็บแบบคู่ขนานทั้งในฐานข้อมูล PostgreSQL (`game_images.image_data` แบบ `bytea`) และบนดิสก์ภายใต้ `GameStoreServer/wwwroot/assets/`:

- **การตั้งชื่อโฟลเดอร์ (`GetGameFolderName`):** แปลงชื่อเกมเป็น lowercase slug (อักขระที่ไม่ใช่ตัวอักษร/ตัวเลขกลายเป็น `-`, ยุบ `--`, ตัดความยาวสูงสุด 60 ตัวอักษร) ในรูปแบบ `<gameId>-<slug>` เช่น `1-cyberpunk-2077`
- **การสร้าง URL (`ResolveImageUrl`):**
  - ถ้ามีไฟล์อยู่บนดิสก์ที่ `wwwroot/assets/<folder>/<fileName>` จะคืนค่า `/assets/<folder>/<Uri.EscapeDataString(safe)>`
  - ถ้าไม่มีไฟล์บนดิสก์ จะ fallback ไปที่ `/gamestore/v1/games/{gameId}/images/{imageId}`
- **การซิงค์เมื่อแก้ไข/ลบ:**
  - `SaveImageToDisk` / `DeleteImageFromDisk` จัดการไฟล์รายรูปเมื่ออัปโหลด, แทนที่, หรือลบรูป
  - `RenameGameFolderIfMoved` เปลี่ยนชื่อโฟลเดอร์เมื่อเกมถูกเปลี่ยน `Title`
  - `DeleteGameFolder` ลบทั้งโฟลเดอร์ของเกมเมื่อลบเกม

---

## 5. สิทธิ์การเข้าถึงและ Ownership (`GameStoreController.cs`)

- ระบบระบุตัวตนผู้เรียกใช้งานจาก Request Header `X-User-Id` ผ่าน `GetActingUserAsync(ct)`
- `VerifyPublisherOwnershipAsync(gameId, ct)` ตรวจสอบว่า:
  1. ผู้ใช้ต้องมีอยู่จริงและมี `Role == "publisher"` (case-insensitive) มิฉะนั้นคืน `403 Forbidden`
  2. เกมต้องมีอยู่จริง มิฉะนั้นคืน `404 Not Found`
  3. `game.PublisherId == actor.Id` เท่านั้น มิฉะนั้นคืน `403 Forbidden`
- การซื้อเกม (`BuyGame`) อนุญาตเฉพาะบัญชีที่ `Role == "customer"` เท่านั้น

---

## 6. DTOs และ Domain Rules (`Model.cs` และ `GameStoreController.cs`)

- **DTOs ใน `Model.cs`:** `GameCreateFormDto`, `GameUpdateDto`, `BuyGameDto`, `GameImageDto`, `AuthLoginDto`, `AuthRegisterDto`, `AuthResetDto`, `AuthChangeUsernameDto`
- **Multi-Genre (`NormalizeGenres` / `MatchesGenreFilter`):** แยกหมวดหมู่ด้วย `,` ตัดค่าซ้ำแบบ case-insensitive และจำกัดความยาวรวมไม่เกิน 200 ตัวอักษร
- **ข้อจำกัดรูปภาพ (`ReadValidatedImageAsync`):**
  - ขนาดไฟล์สูงสุด `5 MB` (`5 * 1024 * 1024` bytes) ต่อไฟล์
  - รองรับเฉพาะ `image/jpeg` (`image/jpg`), `image/png`, `image/webp`, `image/gif` (หรือนามสกุล `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`)
  - Request upload จำกัดขนาดรวม `30,000,000` bytes สำหรับ `CreateGame` และ `UploadGameImages`, และ `10,000,000` bytes สำหรับ `ReplaceGameImage`
- **เงื่อนไขการลบเกม (`DeleteGame`):** ห้ามลบเกมที่มีรายการอ้างอิงใน `orders` หรือ `user_games` แล้ว (คืน `409 Conflict`)
- **เงื่อนไขการคืนเงิน (`RefundOrder`):** คืนเงินได้เฉพาะ Order ที่ `Status == 1` และยังไม่เกิน 14 วันนับจาก `PurchasedAt` (`order.PurchasedAt.AddDays(14) >= DateTime.Now`) โดยจะเปลี่ยน `Status` เป็น `2`, คืน `PurchasedPrice` เข้า `WalletBalance`, และลบแถวใน `user_games` ภายใต้ Database Transaction
