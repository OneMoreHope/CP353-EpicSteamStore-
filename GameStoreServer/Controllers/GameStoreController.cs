using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using GameStoreServer.Models;

namespace GameStoreServer.Controllers;

[ApiController]
[Route("gamestore/v1/")]
public class GameStoreController(GamestoreContext context) : ControllerBase
{
    // 1. GET /gamestore/v1/games
    [HttpGet("games")]
    public async Task<IActionResult> GetGames(
        [FromQuery] string? genre,
        [FromQuery] string? search,
        [FromQuery] int? limit,
        [FromQuery] int? offset,
        CancellationToken ct = default)
    {
        IQueryable<Game> query = context.Games.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(genre))
        {
            var gLower = genre.Trim().ToLower();
            query = query.Where(g => g.Genre.ToLower() == gLower);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var sLower = search.Trim().ToLower();
            query = query.Where(g => g.Title.ToLower().Contains(sLower));
        }

        query = query.OrderBy(g => g.Id);

        if (offset is > 0)
        {
            query = query.Skip(offset.Value);
        }
        if (limit is > 0)
        {
            query = query.Take(Math.Min(limit.Value, 200));
        }

        return Ok(await query.ToListAsync(ct));
    }

    // 2. GET /gamestore/v1/games/{id}
    [HttpGet("games/{id}")]
    public async Task<IActionResult> GetGameById(int id, CancellationToken ct = default)
    {
        var game = await context.Games.AsNoTracking().SingleOrDefaultAsync(g => g.Id == id, ct);
        if (game == null)
        {
            return NotFound("Game not found.");
        }
        return Ok(game);
    }

    // 3. POST /gamestore/v1/games
    [HttpPost("games")]
    public async Task<IActionResult> CreateGame([FromBody] GameCreateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.Genre))
        {
            return BadRequest("Game title and genre are required.");
        }
        if (dto.Price < 0)
        {
            return BadRequest("Game price must be non-negative.");
        }

        var publisher = await context.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Id == dto.PublisherId, ct);
        if (publisher == null || !string.Equals(publisher.Role, "publisher", StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest("Valid publisher account not found.");
        }

        var game = new Game(dto.Title.Trim(), dto.Genre.Trim(), dto.Price, dto.PublisherId);
        context.Games.Add(game);
        await context.SaveChangesAsync(ct);
        return Ok(game);
    }

    // 3b. PUT /gamestore/v1/games/{id}
    [HttpPut("games/{id}")]
    public async Task<IActionResult> UpdateGame(int id, [FromBody] GameUpdateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.Genre))
        {
            return BadRequest("Game title and genre are required.");
        }
        if (dto.Price <= 0)
        {
            return BadRequest("Game price must be greater than zero.");
        }

        var game = await context.Games.FindAsync([id], ct);
        if (game == null)
        {
            return NotFound("Game not found.");
        }

        game.Title = dto.Title.Trim();
        game.Genre = dto.Genre.Trim();
        game.Price = dto.Price;
        await context.SaveChangesAsync(ct);
        return Ok(game);
    }

    // 3c. DELETE /gamestore/v1/games/{id}
    [HttpDelete("games/{id}")]
    public async Task<IActionResult> DeleteGame(int id, CancellationToken ct = default)
    {
        var game = await context.Games.FindAsync([id], ct);
        if (game == null)
        {
            return NotFound("Game not found.");
        }

        var hasRefs = await context.Orders.AsNoTracking().AnyAsync(o => o.GameId == id, ct)
            || await context.UserGames.AsNoTracking().AnyAsync(ug => ug.GameId == id, ct);
        if (hasRefs)
        {
            return Conflict("Cannot delete a title that already has customer purchases or orders. You can edit its details instead.");
        }

        context.Games.Remove(game);
        await context.SaveChangesAsync(ct);
        return Ok(new { deletedId = id });
    }

    // 4. GET /gamestore/v1/users/{id}
    [HttpGet("users/{id}")]
    public async Task<IActionResult> GetUserById(int id, CancellationToken ct = default)
    {
        var user = await context.Users
            .AsNoTracking()
            .Include(u => u.Orders)
            .SingleOrDefaultAsync(u => u.Id == id, ct);
        if (user == null)
        {
            return NotFound("User not found.");
        }
        return Ok(user);
    }

    // 5. GET /gamestore/v1/users/{id}/games
    [HttpGet("users/{id}/games")]
    public async Task<IActionResult> GetUserGames(int id, CancellationToken ct = default)
    {
        if (!await context.Users.AsNoTracking().AnyAsync(u => u.Id == id, ct))
        {
            return NotFound("User not found.");
        }
        var userGames = await context.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == id)
            .Include(ug => ug.Game)
            .ToListAsync(ct);
        return Ok(userGames);
    }

    // 6. POST /gamestore/v1/users/{id}:topup
    [HttpPost("users/{id}:topup")]
    public async Task<IActionResult> TopUpWallet(int id, [FromBody] decimal amount, CancellationToken ct = default)
    {
        var user = await context.Users.FindAsync([id], ct);
        if (user == null)
        {
            return NotFound("User not found.");
        }
        if (amount <= 0)
        {
            return BadRequest("Top-up amount must be greater than zero.");
        }

        user.WalletBalance += amount;
        await context.SaveChangesAsync(ct);
        return Ok(user);
    }

    // 7. POST /gamestore/v1/users/{id}:buy
    [HttpPost("users/{id}:buy")]
    public async Task<IActionResult> BuyGame(int id, [FromBody] BuyGameDto dto, CancellationToken ct = default)
    {
        await using var tx = await context.Database.BeginTransactionAsync(ct);

        var user = await context.Users.FindAsync([id], ct);
        var game = await context.Games.AsNoTracking().SingleOrDefaultAsync(g => g.Id == dto.GameId, ct);

        if (user == null)
        {
            return NotFound("User not found.");
        }
        if (game == null)
        {
            return NotFound("Game not found.");
        }

        if (!string.Equals(user.Role, "customer", StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest("Only customers can buy games.");
        }

        if (await context.UserGames.AnyAsync(ug => ug.UserId == id && ug.GameId == dto.GameId, ct))
        {
            return BadRequest("User already owns this game.");
        }

        if (user.WalletBalance < game.Price)
        {
            return BadRequest("Insufficient wallet balance.");
        }

        user.WalletBalance -= game.Price;

        context.UserGames.Add(new UserGame
        {
            UserId = id,
            GameId = dto.GameId,
            AcquiredAt = DateTime.Now
        });

        var order = new Order
        {
            UserId = id,
            GameId = dto.GameId,
            PurchasedPrice = game.Price,
            PurchasedAt = DateTime.Now,
            Status = 1
        };
        context.Orders.Add(order);

        await context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(order);
    }

    // 8. POST /gamestore/v1/orders/{orderId}:refund
    [HttpPost("orders/{orderId}:refund")]
    public async Task<IActionResult> RefundOrder(int orderId, CancellationToken ct = default)
    {
        await using var tx = await context.Database.BeginTransactionAsync(ct);

        var order = await context.Orders.SingleOrDefaultAsync(o => o.Id == orderId && o.Status == 1, ct);
        if (order == null)
        {
            return BadRequest("Active order not found or already refunded.");
        }

        // Refund is allowed only within 14 days after purchase
        if (order.PurchasedAt.AddDays(14) < DateTime.Now)
        {
            return BadRequest("Refund period (14 days) has expired.");
        }

        var user = await context.Users.FindAsync([order.UserId], ct);
        if (user == null)
        {
            return BadRequest("User not found.");
        }

        order.Status = 2;
        user.WalletBalance += order.PurchasedPrice;

        var userGame = await context.UserGames.FirstOrDefaultAsync(ug => ug.UserId == order.UserId && ug.GameId == order.GameId, ct);
        if (userGame != null)
        {
            context.UserGames.Remove(userGame);
        }

        await context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(order);
    }
}

