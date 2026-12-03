using GameStoreServer.Contracts;
using GameStoreServer.Models;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Services;

internal static class DtoMapper
{
    public static List<GameImageDto> MapImageDtos(
        IGameAssetStorageService assetStorage,
        int gameId,
        string? gameTitle,
        IEnumerable<(int Id, int GameId, string FileName, string ContentType, bool IsPrimary, int SortOrder, DateTime CreatedAt)> rows) =>
        rows.Select(i => new GameImageDto(
            i.Id,
            i.GameId,
            i.FileName,
            i.ContentType,
            i.IsPrimary,
            i.SortOrder,
            i.CreatedAt,
            assetStorage.ResolveImageUrl(gameId, gameTitle, i.Id, i.FileName)
        )).ToList();

    public static async Task<List<GameResponseDto>> ProjectGamesAsync(
        IQueryable<Game> source,
        IGameAssetStorageService assetStorage,
        CancellationToken ct)
    {
        var rows = await source.Select(g => new
        {
            g.Id,
            g.Title,
            g.Description,
            g.Price,
            g.PublisherId,
            PublisherName = g.Publisher.Username,
            Genres = g.GameGenres
                .OrderBy(gg => gg.SortOrder)
                .ThenBy(gg => gg.Genre.Name)
                .Select(gg => gg.Genre.Name)
                .ToList(),
            GameImages = g.GameImages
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
        }).ToListAsync(ct);

        return rows.Select(g => new GameResponseDto(
            g.Id,
            g.Title,
            g.Description,
            string.Join(", ", g.Genres),
            g.Genres,
            g.Price,
            g.PublisherId,
            g.PublisherName,
            MapImageDtos(
                assetStorage,
                g.Id,
                g.Title,
                g.GameImages.Select(i => (i.Id, i.GameId, i.FileName, i.ContentType, i.IsPrimary, i.SortOrder, i.CreatedAt)))
        )).ToList();
    }

    public static OrderResponseDto ToOrderDto(Order o) =>
        new(o.Id, o.UserId, o.GameId, o.PurchasedPrice, o.PurchasedAt, (int)o.Status);

    public static UserResponseDto ToUserDto(User u) =>
        new(
            u.Id,
            u.Username,
            u.Role,
            u.WalletBalance,
            u.Orders.OrderByDescending(o => o.Id).Select(ToOrderDto).ToList());
}
