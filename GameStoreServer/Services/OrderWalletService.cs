using GameStoreServer.Contracts;
using GameStoreServer.Models;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Services;

public interface IOrderWalletService
{
    Task<UserResponseDto> GetUserAsync(int userId, CancellationToken ct = default);
    Task<List<UserGameResponseDto>> GetUserGamesAsync(int userId, CancellationToken ct = default);
    Task<UserResponseDto> TopUpWalletAsync(int userId, decimal amount, CancellationToken ct = default);
    Task<OrderResponseDto> BuyGameAsync(int userId, int gameId, CancellationToken ct = default);
    Task<CheckoutResponseDto> CheckoutCartAsync(int userId, IReadOnlyList<int> gameIds, CancellationToken ct = default);
    Task<OrderResponseDto> RefundOrderAsync(int orderId, CancellationToken ct = default);
}

public sealed class OrderWalletService(
    GamestoreContext context,
    IGameAssetStorageService assetStorage) : IOrderWalletService
{
    private const decimal MaxSingleTopUp = 1_000_000.00m;
    private const decimal MaxWalletBalance = 99_999_999.99m;
    private static readonly TimeSpan RefundWindow = TimeSpan.FromDays(14);

    public async Task<UserResponseDto> GetUserAsync(int userId, CancellationToken ct = default)
    {
        var user = await context.Users
            .AsNoTracking()
            .Include(u => u.Orders)
            .SingleOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundDomainException("User not found.");

        return DtoMapper.ToUserDto(user);
    }

    public async Task<List<UserGameResponseDto>> GetUserGamesAsync(int userId, CancellationToken ct = default)
    {
        if (!await context.Users.AsNoTracking().AnyAsync(u => u.Id == userId, ct))
        {
            throw new NotFoundDomainException("User not found.");
        }

        var rows = await context.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .OrderByDescending(ug => ug.AcquiredAt)
            .Select(ug => new
            {
                ug.Id,
                ug.UserId,
                ug.GameId,
                ug.AcquiredAt,
                Game = new
                {
                    ug.Game.Id,
                    ug.Game.Title,
                    ug.Game.Description,
                    ug.Game.Price,
                    ug.Game.PublisherId,
                    PublisherName = ug.Game.Publisher.Username,
                    Genres = ug.Game.GameGenres
                        .OrderBy(gg => gg.SortOrder)
                        .ThenBy(gg => gg.Genre.Name)
                        .Select(gg => gg.Genre.Name)
                        .ToList(),
                    GameImages = ug.Game.GameImages
                        .OrderByDescending(i => i.IsPrimary)
                        .ThenBy(i => i.SortOrder)
                        .ThenBy(i => i.Id)
                        .Select(i => new
                        {
                            i.Id,
                            i.GameId,
                            i.FileName,
                            i.ContentType,
                            i.IsPrimary,
                            i.SortOrder,
                            i.CreatedAt
                        })
                        .ToList()
                }
            })
            .ToListAsync(ct);

        return rows.Select(ug => new UserGameResponseDto(
            ug.Id,
            ug.UserId,
            ug.GameId,
            ug.AcquiredAt,
            new GameResponseDto(
                ug.Game.Id,
                ug.Game.Title,
                ug.Game.Description,
                string.Join(", ", ug.Game.Genres),
                ug.Game.Genres,
                ug.Game.Price,
                ug.Game.PublisherId,
                ug.Game.PublisherName,
                DtoMapper.MapImageDtos(
                    assetStorage,
                    ug.Game.Id,
                    ug.Game.Title,
                    ug.Game.GameImages.Select(i => (i.Id, i.GameId, i.FileName, i.ContentType, i.IsPrimary, i.SortOrder, i.CreatedAt)))
            )
        )).ToList();
    }

    public async Task<UserResponseDto> TopUpWalletAsync(int userId, decimal amount, CancellationToken ct = default)
    {
        if (amount <= 0)
        {
            throw new DomainValidationException("Top-up amount must be greater than zero.");
        }
        if (amount > MaxSingleTopUp)
        {
            throw new DomainValidationException($"Top-up amount cannot exceed {MaxSingleTopUp:N2} THB per transaction.");
        }
        var rounded = decimal.Round(amount, 2);
        if (rounded != amount)
        {
            throw new DomainValidationException("Top-up amount cannot have more than 2 decimal places.");
        }

        await using var tx = await context.Database.BeginTransactionAsync(ct);

        // Row-level FOR UPDATE lock prevents Lost Update when concurrent top-ups or buys happen
        var user = await LockUserForUpdateAsync(userId, ct)
            ?? throw new NotFoundDomainException("User not found.");

        if (user.WalletBalance + rounded > MaxWalletBalance)
        {
            throw new DomainValidationException("Wallet balance would exceed the maximum allowed limit.");
        }

        user.WalletBalance += rounded;
        await context.SaveChangesAsync(ct);
        await context.Entry(user).Collection(u => u.Orders).LoadAsync(ct);
        await tx.CommitAsync(ct);

        return DtoMapper.ToUserDto(user);
    }

    public async Task<OrderResponseDto> BuyGameAsync(int userId, int gameId, CancellationToken ct = default)
    {
        if (gameId <= 0)
        {
            throw new DomainValidationException("Valid gameId is required.");
        }

        await using var tx = await context.Database.BeginTransactionAsync(ct);

        // Lock the User row exclusively so concurrent :buy / :topup / :refund requests serialize cleanly
        var user = await LockUserForUpdateAsync(userId, ct)
            ?? throw new NotFoundDomainException("User not found.");

        var game = await context.Games.AsNoTracking().SingleOrDefaultAsync(g => g.Id == gameId, ct)
            ?? throw new NotFoundDomainException("Game not found.");

        if (!string.Equals(user.Role, UserRoles.Customer, StringComparison.OrdinalIgnoreCase))
        {
            throw new DomainValidationException("Only customers can buy games.");
        }

        if (await context.UserGames.AnyAsync(ug => ug.UserId == userId && ug.GameId == gameId, ct))
        {
            throw new DomainValidationException("User already owns this game.");
        }

        if (user.WalletBalance < game.Price)
        {
            throw new DomainValidationException("Insufficient wallet balance.");
        }

        var now = DateTime.UtcNow;
        user.WalletBalance -= game.Price;

        context.UserGames.Add(new UserGame
        {
            UserId = userId,
            GameId = gameId,
            AcquiredAt = now
        });

        var order = new Order
        {
            UserId = userId,
            GameId = gameId,
            PurchasedPrice = game.Price,
            PurchasedAt = now,
            Status = OrderStatus.Active
        };
        context.Orders.Add(order);

        await context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return DtoMapper.ToOrderDto(order);
    }

    public async Task<CheckoutResponseDto> CheckoutCartAsync(int userId, IReadOnlyList<int> gameIds, CancellationToken ct = default)
    {
        var distinctIds = (gameIds ?? []).Where(id => id > 0).Distinct().ToList();
        if (distinctIds.Count == 0)
        {
            throw new DomainValidationException("Select at least one valid game to purchase.");
        }

        await using var tx = await context.Database.BeginTransactionAsync(ct);

        var user = await LockUserForUpdateAsync(userId, ct)
            ?? throw new NotFoundDomainException("User not found.");

        if (!string.Equals(user.Role, UserRoles.Customer, StringComparison.OrdinalIgnoreCase))
        {
            throw new DomainValidationException("Only customers can buy games.");
        }

        var games = await context.Games
            .AsNoTracking()
            .Where(g => distinctIds.Contains(g.Id))
            .ToDictionaryAsync(g => g.Id, ct);

        var missingId = distinctIds.FirstOrDefault(id => !games.ContainsKey(id));
        if (missingId != 0)
        {
            throw new NotFoundDomainException($"Game #{missingId} not found.");
        }

        var ownedIds = await context.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId && distinctIds.Contains(ug.GameId))
            .Select(ug => ug.GameId)
            .ToListAsync(ct);

        if (ownedIds.Count > 0)
        {
            var firstOwnedTitle = games[ownedIds[0]].Title;
            throw new DomainValidationException($"User already owns \"{firstOwnedTitle}\".");
        }

        var totalCost = distinctIds.Sum(id => games[id].Price);
        if (user.WalletBalance < totalCost)
        {
            throw new DomainValidationException("Insufficient wallet balance.");
        }

        var now = DateTime.UtcNow;
        user.WalletBalance -= totalCost;

        var createdOrders = new List<Order>(distinctIds.Count);
        foreach (var gid in distinctIds)
        {
            var game = games[gid];
            context.UserGames.Add(new UserGame
            {
                UserId = userId,
                GameId = gid,
                AcquiredAt = now
            });

            var order = new Order
            {
                UserId = userId,
                GameId = gid,
                PurchasedPrice = game.Price,
                PurchasedAt = now,
                Status = OrderStatus.Active
            };
            context.Orders.Add(order);
            createdOrders.Add(order);
        }

        await context.SaveChangesAsync(ct);
        await context.Entry(user).Collection(u => u.Orders).LoadAsync(ct);
        await tx.CommitAsync(ct);

        return new CheckoutResponseDto(
            DtoMapper.ToUserDto(user),
            createdOrders.Select(DtoMapper.ToOrderDto).ToList());
    }

    public async Task<OrderResponseDto> RefundOrderAsync(int orderId, CancellationToken ct = default)
    {
        await using var tx = await context.Database.BeginTransactionAsync(ct);

        // Lock Order row first so concurrent refund attempts cannot double-refund
        var order = await context.Orders
            .FromSqlInterpolated($"SELECT * FROM orders WHERE id = {orderId} FOR UPDATE")
            .SingleOrDefaultAsync(ct);

        if (order == null || order.Status != OrderStatus.Active)
        {
            throw new DomainValidationException("Active order not found or already refunded.");
        }

        if (order.PurchasedAt.Add(RefundWindow) < DateTime.UtcNow)
        {
            throw new DomainValidationException("Refund period (14 days) has expired.");
        }

        var user = await LockUserForUpdateAsync(order.UserId, ct)
            ?? throw new DomainValidationException("User not found.");

        order.Status = OrderStatus.Refunded;
        user.WalletBalance += order.PurchasedPrice;

        var userGame = await context.UserGames
            .FirstOrDefaultAsync(ug => ug.UserId == order.UserId && ug.GameId == order.GameId, ct);
        if (userGame != null)
        {
            context.UserGames.Remove(userGame);
        }

        await context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return DtoMapper.ToOrderDto(order);
    }

    private Task<User?> LockUserForUpdateAsync(int userId, CancellationToken ct) =>
        context.Users
            .FromSqlInterpolated($"SELECT * FROM users WHERE id = {userId} FOR UPDATE")
            .SingleOrDefaultAsync(ct);
}
