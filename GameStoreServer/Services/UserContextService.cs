using GameStoreServer.Models;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Services;

public interface IUserContextService
{
    Task<User?> GetActingUserAsync(CancellationToken ct = default);
    Task<User> RequireAuthenticatedUserAsync(CancellationToken ct = default);
    Task<User> RequirePublisherAsync(CancellationToken ct = default);
    Task<User> RequirePublisherOwnershipAsync(int gameId, CancellationToken ct = default);
}

public sealed class UserContextService(
    IHttpContextAccessor httpContextAccessor,
    GamestoreContext context) : IUserContextService
{
    public async Task<User?> GetActingUserAsync(CancellationToken ct = default)
    {
        var headers = httpContextAccessor.HttpContext?.Request.Headers;
        if (headers == null ||
            !headers.TryGetValue("X-User-Id", out var raw) ||
            !int.TryParse(raw.FirstOrDefault(), out var uid) ||
            uid <= 0)
        {
            return null;
        }

        return await context.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Id == uid, ct);
    }

    public async Task<User> RequireAuthenticatedUserAsync(CancellationToken ct = default)
    {
        var actor = await GetActingUserAsync(ct);
        if (actor == null)
        {
            throw new UnauthorizedDomainException("Sign in required to perform this action.");
        }
        return actor;
    }

    public async Task<User> RequirePublisherAsync(CancellationToken ct = default)
    {
        var actor = await GetActingUserAsync(ct);
        if (actor == null || !string.Equals(actor.Role, UserRoles.Publisher, StringComparison.OrdinalIgnoreCase))
        {
            throw new ForbiddenDomainException("Only publisher accounts can publish, edit, or delete store titles and images.");
        }
        return actor;
    }

    public async Task<User> RequirePublisherOwnershipAsync(int gameId, CancellationToken ct = default)
    {
        var actor = await RequirePublisherAsync(ct);

        var game = await context.Games.AsNoTracking()
            .Where(g => g.Id == gameId)
            .Select(g => new { g.Id, g.PublisherId })
            .SingleOrDefaultAsync(ct);

        if (game == null)
        {
            throw new NotFoundDomainException("Game not found.");
        }
        if (game.PublisherId != actor.Id)
        {
            throw new ForbiddenDomainException("You can only modify games owned by your own publisher studio.");
        }

        return actor;
    }
}
