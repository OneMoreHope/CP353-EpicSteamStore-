using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using GameStoreServer.Models;

namespace GameStoreServer.Controllers;

[ApiController]
[Route("gamestore/v1/")]
public class GameStoreController : ControllerBase
{
    // 1. GET /gamestore/v1/games
    [HttpGet("games")]
    public IActionResult GetGames([FromQuery] string? genre, [FromQuery] string? search)
    {
        using var context = new GamestoreContext();
        IQueryable<Game> query = context.Games;

        if (!string.IsNullOrEmpty(genre))
        {
            query = query.Where(g => g.Genre.ToLower() == genre.ToLower());
        }

        if (!string.IsNullOrEmpty(search))
        {
            query = query.Where(g => g.Title.ToLower().Contains(search.ToLower()));
        }

        return Ok(query.ToList());
    }

    // 2. GET /gamestore/v1/games/{id}
    [HttpGet("games/{id}")]
    public IActionResult GetGameById(int id)
    {
        using var context = new GamestoreContext();
        var game = context.Games.SingleOrDefault(g => g.Id == id);
        if (game == null)
        {
            return NotFound("Game not found.");
        }
        return Ok(game);
    }

    // 3. POST /gamestore/v1/games
    [HttpPost("games")]
    public IActionResult CreateGame([FromBody] GameCreateDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.Genre))
        {
            return BadRequest("Game title and genre are required.");
        }
        if (dto.Price < 0)
        {
            return BadRequest("Game price must be non-negative.");
        }

        using var context = new GamestoreContext();
        var publisher = context.Users.Find(dto.PublisherId);
        if (publisher == null || !string.Equals(publisher.Role, "publisher", StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest("Valid publisher account not found.");
        }

        var game = new Game(dto.Title.Trim(), dto.Genre.Trim(), dto.Price, dto.PublisherId);
        context.Games.Add(game);
        context.SaveChanges();
        return Ok(game);
    }

    // 4. GET /gamestore/v1/users/{id}
    [HttpGet("users/{id}")]
    public IActionResult GetUserById(int id)
    {
        using var context = new GamestoreContext();
        var user = context.Users.Include(u => u.Orders).SingleOrDefault(u => u.Id == id);
        if (user == null)
        {
            return NotFound("User not found.");
        }
        return Ok(user);
    }

    // 5. GET /gamestore/v1/users/{id}/games
    [HttpGet("users/{id}/games")]
    public IActionResult GetUserGames(int id)
    {
        using var context = new GamestoreContext();
        if (!context.Users.Any(u => u.Id == id))
        {
            return NotFound("User not found.");
        }
        var userGames = context.UserGames
            .Where(ug => ug.UserId == id)
            .Include(ug => ug.Game)
            .ToList();
        return Ok(userGames);
    }

    // 6. POST /gamestore/v1/users/{id}:topup
    [HttpPost("users/{id}:topup")]
    public IActionResult TopUpWallet(int id, [FromBody] decimal amount)
    {
        using var context = new GamestoreContext();
        var user = context.Users.Find(id);
        if (user == null)
        {
            return NotFound("User not found.");
        }
        if (amount <= 0)
        {
            return BadRequest("Top-up amount must be greater than zero.");
        }

        user.WalletBalance += amount;
        context.SaveChanges();
        return Ok(user);
    }

    // 7. POST /gamestore/v1/users/{id}:buy
    [HttpPost("users/{id}:buy")]
    public IActionResult BuyGame(int id, [FromBody] BuyGameDto dto)
    {
        using var context = new GamestoreContext();
        var user = context.Users.Find(id);
        var game = context.Games.Find(dto.GameId);

        if (user == null)
        {
            return NotFound("User not found.");
        }
        if (game == null)
        {
            return NotFound("Game not found.");
        }

        if (user.Role != "customer")
        {
            return BadRequest("Only customers can buy games.");
        }

        if (context.UserGames.Any(ug => ug.UserId == id && ug.GameId == dto.GameId))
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

        context.SaveChanges();
        return Ok(order);
    }

    // 8. POST /gamestore/v1/orders/{orderId}:refund
    [HttpPost("orders/{orderId}:refund")]
    public IActionResult RefundOrder(int orderId)
    {
        using var context = new GamestoreContext();
        var order = context.Orders.SingleOrDefault(o => o.Id == orderId && o.Status == 1);
        if (order == null)
        {
            return BadRequest("Active order not found or already refunded.");
        }

        // Refund is allowed only within 14 days after purchase
        if (order.PurchasedAt.AddDays(14) < DateTime.Now)
        {
            return BadRequest("Refund period (14 days) has expired.");
        }

        var user = context.Users.Find(order.UserId);
        if (user == null)
        {
            return BadRequest("User not found.");
        }

        order.Status = 2;
        user.WalletBalance += order.PurchasedPrice;

        var userGame = context.UserGames.FirstOrDefault(ug => ug.UserId == order.UserId && ug.GameId == order.GameId);
        if (userGame != null)
        {
            context.UserGames.Remove(userGame);
        }

        context.SaveChanges();
        return Ok(order);
    }
}

