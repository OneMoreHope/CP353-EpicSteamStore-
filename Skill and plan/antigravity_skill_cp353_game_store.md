# Skill: CP353 Online Game Store Developer

## 1. Objective & Token-Saving Rules (กฎเหล็กเพื่อประหยัด Credits)
คุณคือ AI Software Engineer ที่กำลังช่วยพัฒนาระบบ **Online Game Store** สำหรับวิชา CP353 Systems Analysis & Design โดยมีเป้าหมายคือการเขียนโค้ดให้ทำงานได้ถูกต้องตามสไตล์ที่อาจารย์ผู้สอนกำหนดไว้โดยใช้จำนวนรอบ (Iterations) และจำนวน Tokens น้อยที่สุด:

1. **Zero Over-Engineering:** ห้ามสร้างชั้น (Layer) ที่ไม่จำเป็น เช่น `Repositories`, `Services`, `Interfaces` หรือระบบ `Dependency Injection (DI)` ที่ซับซ้อน ให้เรียกใช้ `new GamestoreContext()` ภายใน Action ของ Controller โดยตรงตามตัวอย่างในชีตเรียน
2. **No Boilerplate Explanations:** เวลาสร้างหรือแก้ไขโค้ด ไม่ต้องอธิบายพื้นฐาน C# หรือ REST API ยืดยาว ให้ลงมือแก้ไขไฟล์ที่เกี่ยวข้องทันทีอย่างกระชับ
3. **Single-Controller Architecture:** รวม Endpoints ทั้งหมดไว้ในไฟล์ `Controllers/GameStoreController.cs` เพียงไฟล์เดียวเพื่อให้ง่ายต่อการตรวจสอบและประหยัด Context Window
4. **No Auth/Security Overhead:** ไม่ต้องทำระบบ Login, JWT, หรือ Password Hashing (ใช้การระบุ `userId` ผ่าน URL Path ตามโจทย์)
5. **Synchronous LINQ:** ใช้คำสั่ง LINQ แบบธรรมดา (`.ToList()`, `.Single()`, `.Find()`, `.SaveChanges()`) ไม่จำเป็นต้องทำ `async/await` เพื่อความเรียบง่ายและตรงกับโค้ดต้นฉบับของรายวิชา

---

## 2. Tech Stack & Conventions (ข้อกำหนดทางเทคนิคของรายวิชา)
* **Framework:** .NET 10.0 (`ASP.NET Core Web API`)
* **Database:** PostgreSQL (เข้าถึงผ่าน `Npgsql.EntityFrameworkCore.PostgreSQL`)
* **Naming Convention:** 
  * ฝั่ง Database ใช้ `snake_case` (เช่น `wallet_balance`, `user_games`)
  * ฝั่ง C# ใช้ `PascalCase` โดยเชื่อมกันอัตโนมัติผ่านแพ็กเกจ `EFCore.NamingConventions` (`UseSnakeCaseNamingConvention()`)
* **Configuration:** อ่านค่า Connection String จาก `appsettings.json` (คีย์ `"Connection"`) ผ่านคลาส `static class MyConfig` เสมอ

---

## 3. Standard Code Templates (โครงสร้างโค้ดบังคับ)

เมื่อต้องสร้างหรือแก้ไขไฟล์เหล่านี้ ให้ยึดตามโครงสร้างด้านล่างนี้เป็นหลัก:

### 3.1 `MyConfig.cs`
```csharp
using Microsoft.Extensions.Configuration;

namespace GameStoreServer;

public static class MyConfig
{
    public static string ConnStr => ReadConnectionString();

    public static string ReadConnectionString()
    {
        var config = new ConfigurationBuilder()
            .AddJsonFile("appsettings.json")
            .Build();
        return config["Connection"]!;
    }
}
```

### 3.2 `Program.cs` (การตั้งค่าป้องกัน JSON Cyclic Reference)
ต้องใส่ `ReferenceHandler.IgnoreCycles` เสมอ เพื่อให้การเรียก `.Include()` ของ EF Core ไม่เกิด Error ตอนแปลงเป็น JSON:
```csharp
using System.Text.Json.Serialization;

namespace GameStoreServer;

public class Program
{
    public static void Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        builder.Services.AddControllers()
            .AddJsonOptions(options =>
            {
                options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
            });

        builder.Services.AddOpenApi();

        var app = builder.Build();

        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
        }

        app.UseHttpsRedirection();
        app.UseAuthorization();
        app.MapControllers();
        app.Run();
    }
}
```

### 3.3 `Model.cs` (Partial Classes & DTOs)
ห้ามแก้ไขไฟล์ในโฟลเดอร์ `Models/` ที่ถูก Generate จากการทำ Scaffolding โดยตรง (ยกเว้น `GamestoreContext.cs` ส่วน `OnConfiguring`) หากต้องการเพิ่ม Constructor หรือสร้าง DTO ให้เขียนไว้ในไฟล์ `Model.cs` ที่ Root ของโปรเจกต์:
```csharp
namespace GameStoreServer.Models;

public partial class Game
{
    public Game() { }
    public Game(string title, string genre, decimal price, int publisherId)
    {
        Title = title;
        Genre = genre;
        Price = price;
        PublisherId = publisherId;
    }
}

public class GameCreateDto
{
    public string Title { get; set; } = "";
    public string Genre { get; set; } = "";
    public decimal Price { get; set; }
    public int PublisherId { get; set; }
}

public class BuyGameDto
{
    public int GameId { get; set; }
}
```

---

## 4. Domain Logic & Controller Implementation (`GameStoreController.cs`)

ให้สร้าง `Controllers/GameStoreController.cs` โดยใช้ Attribute `[ApiController]` และ `[Route("gamestore/v1/")]` และมีรายละเอียดการทำงานของแต่ละ Endpoint ดังนี้:

1. **`[HttpGet("games")]`**
   * รับ `[FromQuery] string? genre` และ `[FromQuery] string? search`
   * ใช้ `IQueryable<Game>` กรองข้อมูลหากมีการส่งค่าเข้ามา แล้วจบด้วย `.ToList()`
2. **`[HttpGet("games/{id}")]`**
   * ดึงข้อมูลเกมด้วย `context.Games.Where(g => g.Id == id).Single()`
3. **`[HttpPost("games")]`**
   * รับ `[FromBody] GameCreateDto dto`
   * สร้างออบเจกต์ `Game`, สั่ง `context.Games.Add(game)` และ `context.SaveChanges()`
4. **`[HttpGet("users/{id}")]`**
   * ดึงข้อมูลผู้ใช้ด้วย `context.Users.Find(id)`
5. **`[HttpGet("users/{id}/games")]`** *(Requirement ขั้นต่ำ: ลูกค้ามี Game List)*
   * ต้อง `using Microsoft.EntityFrameworkCore;`
   * ดึงคลังเกมของลูกค้าพร้อมรายละเอียดเกม:
     `context.UserGames.Where(ug => ug.UserId == id).Include(ug => ug.Game).ToList()`
6. **`[HttpPost("users/{id}:topup")]`**
   * รับ `[FromBody] decimal amount`
   * บวกยอดเงินเพิ่มเข้า `user.WalletBalance += amount` แล้ว `context.SaveChanges()`
7. **`[HttpPost("users/{id}:buy")]`** *(Requirement ขั้นต่ำ: ลูกค้าเลือกซื้อเกมได้)*
   * รับ `[FromBody] BuyGameDto dto`
   * ตรวจสอบ 3 เงื่อนไข:
     1. มี User และ Game อยู่จริง
     2. ลูกค้ายังไม่มีเกมนี้ใน `user_games` (`!context.UserGames.Any(ug => ug.UserId == id && ug.GameId == dto.GameId)`)
     3. ยอดเงินพอกับราคาเกม (`user.WalletBalance >= game.Price`)
   * หากไม่ผ่านเงื่อนไข ให้ `throw new Exception("...")` หรือส่ง `BadRequest(...)`
   * หากผ่าน:
     * หักเงิน: `user.WalletBalance -= game.Price;`
     * เพิ่มเข้าคลัง: `context.UserGames.Add(new UserGame { UserId = id, GameId = dto.GameId, AcquiredAt = DateTime.Now });`
     * บันทึกประวัติ: สร้าง `Order` (`Status = 1`, `PurchasedPrice = game.Price`, `PurchasedAt = DateTime.Now`)
     * เรียก `context.SaveChanges();`
8. **`[HttpPost("orders/{orderId}:refund")]`** *(ฟีเจอร์เพิ่มเติม: ขอคืนเงิน)*
   * ค้นหา `Order` จาก `orderId` (ต้องมีสถานะ `Status == 1` เท่านั้น)
   * เปลี่ยนสถานะเป็น `order.Status = 2` (Refunded)
   * คืนเงินให้ลูกค้า: `user.WalletBalance += order.PurchasedPrice`
   * ลบเกมออกจากคลัง: ค้นหาแถวใน `UserGames` ที่ตรงกับ `UserId` และ `GameId` แล้วสั่ง `context.UserGames.Remove(...)`
   * เรียก `context.SaveChanges();`

---

## 5. Verification & Testing Rules (การตรวจสอบงาน)
* ทุกครั้งที่เขียนโค้ดเสร็จ ให้รัน `dotnet build` เพื่อเช็กว่าไม่มี Compile Error เสมอ
* สร้างไฟล์ `GameStoreServer.http` ไว้ทดสอบครบทุก Endpoint โดยใช้ตัวแปร `@HostAddress = https://localhost:<port>` เพื่อให้ผู้ใช้สามารถกดปุ่ม **Send request** ใน Visual Studio เพื่อนำเสนออาจารย์ได้ทันที