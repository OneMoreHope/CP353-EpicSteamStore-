using GameStoreServer.Contracts;
using GameStoreServer.Models;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Services;

public interface ICatalogService
{
    Task<(List<GameResponseDto> Items, int TotalCount)> GetGamesAsync(
        string? genre, string? search, int? limit, int? offset, CancellationToken ct = default);
    Task<List<GenreDto>> GetGenresAsync(CancellationToken ct = default);
    Task<GameResponseDto> GetGameByIdAsync(int id, CancellationToken ct = default);
    Task<GameResponseDto> CreateGameAsync(int publisherId, GameCreateFormDto dto, CancellationToken ct = default);
    Task<GameResponseDto> UpdateGameAsync(int gameId, GameUpdateDto dto, CancellationToken ct = default);
    Task<DeleteGameResponseDto> DeleteGameAsync(int gameId, CancellationToken ct = default);
}

public sealed class CatalogService(
    GamestoreContext context,
    IGameAssetStorageService assetStorage) : ICatalogService
{
    public async Task<(List<GameResponseDto> Items, int TotalCount)> GetGamesAsync(
        string? genre, string? search, int? limit, int? offset, CancellationToken ct = default)
    {
        if (offset is < 0)
        {
            throw new DomainValidationException("Offset cannot be negative.");
        }
        if (limit is <= 0)
        {
            throw new DomainValidationException("Limit must be greater than zero.");
        }

        IQueryable<Game> query = context.Games.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var escaped = EscapeLikePattern(search.Trim());
            query = query.Where(g => EF.Functions.ILike(g.Title, $"%{escaped}%", "\\"));
        }

        if (!string.IsNullOrWhiteSpace(genre))
        {
            var targetLower = genre.Trim().ToLowerInvariant();
            query = query.Where(g => g.GameGenres.Any(gg => gg.Genre.Name.ToLower() == targetLower));
        }

        var totalCount = await query.CountAsync(ct);

        query = query.OrderBy(g => g.Id);
        if (offset is > 0) query = query.Skip(offset.Value);
        if (limit is > 0) query = query.Take(Math.Min(limit.Value, 200));

        var items = await DtoMapper.ProjectGamesAsync(query, assetStorage, ct);
        return (items, totalCount);
    }

    public async Task<List<GenreDto>> GetGenresAsync(CancellationToken ct = default) =>
        await context.Genres
            .AsNoTracking()
            .Where(gr => gr.GameGenres.Any())
            .OrderBy(gr => gr.Name)
            .Select(gr => new GenreDto(gr.Id, gr.Name, gr.GameGenres.Count))
            .ToListAsync(ct);

    public async Task<GameResponseDto> GetGameByIdAsync(int id, CancellationToken ct = default)
    {
        var list = await DtoMapper.ProjectGamesAsync(
            context.Games.AsNoTracking().Where(g => g.Id == id), assetStorage, ct);
        return list.SingleOrDefault() ?? throw new NotFoundDomainException("Game not found.");
    }

    public async Task<GameResponseDto> CreateGameAsync(int publisherId, GameCreateFormDto dto, CancellationToken ct = default)
    {
        var title = (dto.Title ?? "").Trim();
        var description = (dto.Description ?? "").Trim();
        if (string.IsNullOrEmpty(title))
        {
            throw new DomainValidationException("Game title is required.");
        }
        if (dto.Price < 0 || dto.Price > 1_000_000m)
        {
            throw new DomainValidationException("Game price must be between 0.00 and 1,000,000.00 THB.");
        }

        var genreNames = ParseGenreNames(dto.Genre);
        if (genreNames.Count == 0)
        {
            throw new DomainValidationException("At least one valid game genre is required.");
        }
        if (dto.Files == null || dto.Files.Count == 0)
        {
            throw new DomainValidationException("At least one game image must be uploaded when publishing a new game.");
        }

        var validatedImages = new List<ValidatedImageFile>(dto.Files.Count);
        foreach (var file in dto.Files)
        {
            validatedImages.Add(await ImageValidationHelper.ReadAndValidateAsync(file, ct));
        }

        var primaryIdx = dto.PrimaryIndex >= 0 && dto.PrimaryIndex < validatedImages.Count
            ? dto.PrimaryIndex
            : 0;

        var savedDiskImages = new List<(int ImageId, string FileName)>();
        var folderCreatedForGameId = 0;

        await using var tx = await context.Database.BeginTransactionAsync(ct);
        try
        {
            var game = new Game(title, description, decimal.Round(dto.Price, 2), publisherId);
            context.Games.Add(game);
            await context.SaveChangesAsync(ct);
            folderCreatedForGameId = game.Id;

            await SyncGameGenresAsync(game.Id, genreNames, ct);

            var now = DateTime.UtcNow;
            var entities = new List<(GameImage Entity, byte[] Data)>(validatedImages.Count);
            for (var idx = 0; idx < validatedImages.Count; idx++)
            {
                var img = validatedImages[idx];
                var entity = new GameImage
                {
                    GameId = game.Id,
                    FileName = img.FileName,
                    ContentType = img.ContentType,
                    ImageData = img.Data,
                    IsPrimary = idx == primaryIdx,
                    SortOrder = idx,
                    CreatedAt = now
                };
                context.GameImages.Add(entity);
                entities.Add((entity, img.Data));
            }
            await context.SaveChangesAsync(ct);

            foreach (var (entity, data) in entities)
            {
                await assetStorage.SaveImageToDiskAsync(game.Id, game.Title, entity.Id, entity.FileName, data, ct);
                savedDiskImages.Add((entity.Id, entity.FileName));
            }

            await tx.CommitAsync(ct);
            return await GetGameByIdAsync(game.Id, ct);
        }
        catch
        {
            if (folderCreatedForGameId > 0 && savedDiskImages.Count > 0)
            {
                assetStorage.DeleteGameFolder(folderCreatedForGameId, title);
            }
            throw;
        }
    }

    public async Task<GameResponseDto> UpdateGameAsync(int gameId, GameUpdateDto dto, CancellationToken ct = default)
    {
        var title = (dto.Title ?? "").Trim();
        if (string.IsNullOrEmpty(title))
        {
            throw new DomainValidationException("Game title is required.");
        }
        if (dto.Price < 0 || dto.Price > 1_000_000m)
        {
            throw new DomainValidationException("Game price must be between 0.00 and 1,000,000.00 THB.");
        }

        var genreNames = ParseGenreNames(dto.Genre);
        if (genreNames.Count == 0)
        {
            throw new DomainValidationException("At least one valid game genre is required.");
        }

        await using var tx = await context.Database.BeginTransactionAsync(ct);

        var game = await context.Games.SingleOrDefaultAsync(g => g.Id == gameId, ct)
            ?? throw new NotFoundDomainException("Game not found.");

        var oldTitle = game.Title;
        game.Title = title;
        if (dto.Description != null)
        {
            game.Description = dto.Description.Trim();
        }
        game.Price = decimal.Round(dto.Price, 2);

        await SyncGameGenresAsync(game.Id, genreNames, ct);
        await context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        assetStorage.RenameGameFolderIfMoved(game.Id, oldTitle, game.Title);
        return await GetGameByIdAsync(game.Id, ct);
    }

    public async Task<DeleteGameResponseDto> DeleteGameAsync(int gameId, CancellationToken ct = default)
    {
        var game = await context.Games.FindAsync([gameId], ct)
            ?? throw new NotFoundDomainException("Game not found.");

        var hasRefs = await context.Orders.AsNoTracking().AnyAsync(o => o.GameId == gameId, ct)
            || await context.UserGames.AsNoTracking().AnyAsync(ug => ug.GameId == gameId, ct);
        if (hasRefs)
        {
            throw new ConflictDomainException(
                "Cannot delete a title that already has customer purchases or orders. You can edit its details or manage its images instead.");
        }

        var oldTitle = game.Title;
        context.Games.Remove(game);
        await context.SaveChangesAsync(ct);

        assetStorage.DeleteGameFolder(gameId, oldTitle);
        return new DeleteGameResponseDto(gameId);
    }

    private async Task SyncGameGenresAsync(int gameId, IReadOnlyList<string> genreNames, CancellationToken ct)
    {
        var existingLinks = await context.GameGenres
            .Where(gg => gg.GameId == gameId)
            .ToListAsync(ct);
        if (existingLinks.Count > 0)
        {
            context.GameGenres.RemoveRange(existingLinks);
            await context.SaveChangesAsync(ct);
        }

        var lowerNames = genreNames.Select(n => n.ToLowerInvariant()).ToList();
        var existingGenres = await context.Genres
            .Where(g => lowerNames.Contains(g.Name.ToLower()))
            .ToListAsync(ct);

        var byLower = existingGenres.ToDictionary(g => g.Name.ToLowerInvariant(), g => g);

        var newGenres = new List<Genre>();
        foreach (var name in genreNames)
        {
            var key = name.ToLowerInvariant();
            if (!byLower.ContainsKey(key))
            {
                var created = new Genre { Name = name };
                context.Genres.Add(created);
                byLower[key] = created;
                newGenres.Add(created);
            }
        }
        if (newGenres.Count > 0)
        {
            await context.SaveChangesAsync(ct);
        }

        for (var idx = 0; idx < genreNames.Count; idx++)
        {
            var genreEntity = byLower[genreNames[idx].ToLowerInvariant()];
            context.GameGenres.Add(new GameGenre
            {
                GameId = gameId,
                GenreId = genreEntity.Id,
                SortOrder = idx
            });
        }
        await context.SaveChangesAsync(ct);
    }

    private static List<string> ParseGenreNames(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return [];
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var list = new List<string>();
        foreach (var part in raw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var clean = part.Length > 50 ? part[..50].Trim() : part;
            if (clean.Length > 0 && seen.Add(clean))
            {
                list.Add(clean);
            }
        }
        return list;
    }

    private static string EscapeLikePattern(string input) =>
        input.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}
