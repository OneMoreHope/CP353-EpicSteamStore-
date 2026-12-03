# เอกสารประกอบโปรเจกต์ RachaPRO // Digital Game Store (CP353)

เอกสารชุดนี้สรุปข้อมูลสำคัญจากโค้ดและไฟล์ที่มีอยู่จริงในโปรเจกต์ `CP353-EpicSteamStore-`

## สารบัญเอกสาร

| ไฟล์ | เนื้อหา |
| --- | --- |
| [architecture-and-backend.md](architecture-and-backend.md) | สถาปัตยกรรม 3-Tier, การตั้งค่าใน `Program.cs`, ระบบรหัสผ่าน, การจัดเก็บรูปภาพเกม, และสิทธิ์การเข้าถึง (RBAC) |
| [api-reference.md](api-reference.md) | รายละเอียด REST API ทั้งหมดภายใต้ `/gamestore/v1/` จาก `GameStoreController.cs` |
| [database-schema.md](database-schema.md) | โครงสร้างตาราง PostgreSQL, EF Core Entities, ข้อมูลทดสอบตั้งต้น, และสคริปต์ Backup |
| [frontend-guide.md](frontend-guide.md) | โครงสร้างหน้าเว็บ SPA (`GameStoreClient/` และ `GameStoreServer/wwwroot/`), Views, Modals, และการทำงานฝั่ง Client |

---

## ภาพรวมและ Tech Stack

- **ชื่อแอปพลิเคชัน:** RachaPRO // Digital Game Store
- **Backend:** ASP.NET Core Web API (`.NET 10.0`) ในโฟลเดอร์ `GameStoreServer/`
  - `Microsoft.AspNetCore.OpenApi` (`10.0.14`)
  - `Npgsql.EntityFrameworkCore.PostgreSQL` (`10.0.3`)
  - `EFCore.NamingConventions` (`10.0.1`)
  - `Microsoft.EntityFrameworkCore.Design` (`10.0.14`)
- **Database:** PostgreSQL ชื่อฐานข้อมูล `gamestore` (รันบน `localhost:5432`, user `testuser`)
- **Frontend:** HTML5 + Tailwind CSS (`styles.css` ที่คอมไพล์แล้ว) + Vanilla JavaScript (`api-client.js`) เสิร์ฟเป็น Static Files จาก `GameStoreServer/wwwroot/` (ต้นฉบับอยู่ใน `GameStoreClient/`)
- **Default URL / Port:** `http://localhost:5150` (กำหนดใน `GameStoreServer/appsettings.json` และ `GameStoreServer/Properties/launchSettings.json`)

## โครงสร้างโฟลเดอร์หลัก

```text
CP353-EpicSteamStore-/
├── EpicSteamStore_Proj/
│   └── EpicSteamStore_Proj.slnx       # Solution file สำหรับ .NET
├── GameStoreServer/                   # Backend ASP.NET Core (.NET 10.0)
│   ├── Controllers/
│   │   └── GameStoreController.cs     # REST API (/gamestore/v1/)
│   ├── Models/                        # EF Core DbContext และ Entity classes
│   │   ├── GamestoreContext.cs
│   │   ├── Game.cs
│   │   ├── GameImage.cs
│   │   ├── Order.cs
│   │   ├── User.cs
│   │   └── UserGame.cs
│   ├── Properties/
│   │   └── launchSettings.json        # โปรไฟล์ http ที่ http://localhost:5150
│   ├── wwwroot/                       # Static files ที่เสิร์ฟจริง + โฟลเดอร์ assets/<id>-<slug>/
│   ├── GameAssetStorage.cs            # จัดการโฟลเดอร์รูปเกมใน wwwroot/assets/
│   ├── Model.cs                       # Partial class Game และ DTOs ของ API
│   ├── MyConfig.cs                    # อ่านค่า "Connection" จาก appsettings.json
│   ├── PasswordHelper.cs              # Hash/Verify รหัสผ่านด้วย PBKDF2-SHA256
│   ├── Program.cs                     # Entry point, Middleware, Seed & Sync รูปภาพ
│   ├── appsettings.json               # ตั้งค่า Urls และ Connection String
│   ├── GameStoreServer.csproj
│   └── GameStoreServer.http           # ตัวอย่าง HTTP requests สำหรับทดสอบ API
├── GameStoreClient/                   # ต้นฉบับ Frontend (index.html, api-client.js, styles.css)
├── Presentation/
│   └── CP353_OnlineGameStore_Presentation.html
├── GameStoreDatabase.sql              # SQL สำหรับสร้างตารางและข้อมูลทดสอบตั้งต้น
├── gamestore_backup.sql               # Database dump (plain SQL)
├── backup_gamestore.ps1               # สคริปต์ PowerShell สำหรับ pg_dump
└── README.md
```
