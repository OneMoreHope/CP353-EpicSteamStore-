using GameStoreServer.Contracts;
using GameStoreServer.Models;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Services;

public interface IGameImageService
{
    Task<List<GameImageDto>> GetImagesAsync(int gameId, CancellationToken ct = default);
    Task<(string ContentType, byte[] Data)> GetImageContentAsync(int gameId, int imageId, CancellationToken ct = default);
    Task<List<GameImageDto>> UploadImagesAsync(int gameId, List<IFormFile> files, CancellationToken ct = default);
    Task<List<GameImageDto>> ReplaceImageAsync(int gameId, int imageId, IFormFile? file, CancellationToken ct = default);
    Task<List<GameImageDto>> SetPrimaryImageAsync(int gameId, int imageId, CancellationToken ct = default);
    Task<List<GameImageDto>> DeleteImageAsync(int gameId, int imageId, CancellationToken ct = default);
}

public sealed class GameImageService(
    GamestoreContext context,
    IGameAssetStorageService assetStorage) : IGameImageService
{
    public async Task<List<GameImageDto>> GetImagesAsync(int gameId, CancellationToken ct = default)
    {
        var gameTitle = await context.Games.AsNoTracking()
            .Where(g => g.Id == gameId)
            .Select(g => g.Title)
            .SingleOrDefaultAsync(ct)
            ?? throw new NotFoundDomainException("Game not found.");

        var rows = await context.GameImages
            .AsNoTracking()
            .Where(i => i.GameId == gameId)
            .OrderByDescending(i => i.IsPrimary)
            .ThenBy(i => i.SortOrder)
            .ThenBy(i => i.Id)
            .Select(i => new { i.Id, i.GameId, i.FileName, i.ContentType, i.IsPrimary, i.SortOrder, i.CreatedAt })
            .ToListAsync(ct);

        return DtoMapper.MapImageDtos(
            assetStorage,
            gameId,
            gameTitle,
            rows.Select(i => (i.Id, i.GameId, i.FileName, i.ContentType, i.IsPrimary, i.SortOrder, i.CreatedAt)));
    }

    public async Task<(string ContentType, byte[] Data)> GetImageContentAsync(int gameId, int imageId, CancellationToken ct = default)
    {
        var row = await context.GameImages
            .AsNoTracking()
            .Where(i => i.GameId == gameId && i.Id == imageId)
            .Select(i => new { i.ContentType, i.ImageData })
            .SingleOrDefaultAsync(ct)
            ?? throw new NotFoundDomainException("Image not found.");

        return (row.ContentType, row.ImageData);
    }

    public async Task<List<GameImageDto>> UploadImagesAsync(int gameId, List<IFormFile> files, CancellationToken ct = default)
    {
        if (files == null || files.Count == 0)
        {
            throw new DomainValidationException("Select at least one image file to upload.");
        }

        var validated = new List<ValidatedImageFile>(files.Count);
        foreach (var file in files)
        {
            validated.Add(await ImageValidationHelper.ReadAndValidateAsync(file, ct));
        }

        var gameTitle = await context.Games.AsNoTracking()
            .Where(g => g.Id == gameId)
            .Select(g => g.Title)
            .SingleOrDefaultAsync(ct)
            ?? throw new NotFoundDomainException("Game not found.");

        var writtenFiles = new List<(int ImageId, string FileName)>();
        await using var tx = await context.Database.BeginTransactionAsync(ct);
        try
        {
            var hasPrimary = await context.GameImages.AsNoTracking().AnyAsync(i => i.GameId == gameId && i.IsPrimary, ct);
            var maxSort = await context.GameImages
                .AsNoTracking()
                .Where(i => i.GameId == gameId)
                .Select(i => (int?)i.SortOrder)
                .MaxAsync(ct) ?? -1;

            var now = DateTime.UtcNow;
            var entities = new List<(GameImage Entity, byte[] Data)>(validated.Count);
            for (var idx = 0; idx < validated.Count; idx++)
            {
                var img = validated[idx];
                var entity = new GameImage
                {
                    GameId = gameId,
                    FileName = img.FileName,
                    ContentType = img.ContentType,
                    ImageData = img.Data,
                    IsPrimary = !hasPrimary && idx == 0,
                    SortOrder = maxSort + 1 + idx,
                    CreatedAt = now
                };
                context.GameImages.Add(entity);
                entities.Add((entity, img.Data));
            }
            await context.SaveChangesAsync(ct);

            foreach (var (entity, data) in entities)
            {
                await assetStorage.SaveImageToDiskAsync(gameId, gameTitle, entity.Id, entity.FileName, data, ct);
                writtenFiles.Add((entity.Id, entity.FileName));
            }

            await tx.CommitAsync(ct);
            return await GetImagesAsync(gameId, ct);
        }
        catch
        {
            foreach (var (id, fileName) in writtenFiles)
            {
                assetStorage.DeleteImageFromDisk(gameId, gameTitle, id, fileName);
            }
            throw;
        }
    }

    public async Task<List<GameImageDto>> ReplaceImageAsync(int gameId, int imageId, IFormFile? file, CancellationToken ct = default)
    {
        var validated = await ImageValidationHelper.ReadAndValidateAsync(file, ct);

        await using var tx = await context.Database.BeginTransactionAsync(ct);
        var image = await context.GameImages.SingleOrDefaultAsync(i => i.GameId == gameId && i.Id == imageId, ct)
            ?? throw new NotFoundDomainException("Image not found.");

        var gameTitle = await context.Games.AsNoTracking()
            .Where(g => g.Id == gameId)
            .Select(g => g.Title)
            .SingleOrDefaultAsync(ct);
        var oldFileName = image.FileName;

        image.FileName = validated.FileName;
        image.ContentType = validated.ContentType;
        image.ImageData = validated.Data;
        image.CreatedAt = DateTime.UtcNow;

        await context.SaveChangesAsync(ct);
        await assetStorage.SaveImageToDiskAsync(gameId, gameTitle, image.Id, image.FileName, validated.Data, ct);
        await tx.CommitAsync(ct);

        if (!string.Equals(oldFileName, image.FileName, StringComparison.OrdinalIgnoreCase))
        {
            assetStorage.DeleteImageFromDisk(gameId, gameTitle, image.Id, oldFileName);
        }

        return await GetImagesAsync(gameId, ct);
    }

    public async Task<List<GameImageDto>> SetPrimaryImageAsync(int gameId, int imageId, CancellationToken ct = default)
    {
        await using var tx = await context.Database.BeginTransactionAsync(ct);

        var target = await context.GameImages.SingleOrDefaultAsync(i => i.GameId == gameId && i.Id == imageId, ct)
            ?? throw new NotFoundDomainException("Image not found.");

        if (!target.IsPrimary)
        {
            // Clear existing primary before setting the new one to respect uq_game_images_primary partial unique index
            await context.GameImages
                .Where(i => i.GameId == gameId && i.IsPrimary)
                .ExecuteUpdateAsync(s => s.SetProperty(i => i.IsPrimary, false), ct);

            target.IsPrimary = true;
            await context.SaveChangesAsync(ct);
        }

        await tx.CommitAsync(ct);
        return await GetImagesAsync(gameId, ct);
    }

    public async Task<List<GameImageDto>> DeleteImageAsync(int gameId, int imageId, CancellationToken ct = default)
    {
        await using var tx = await context.Database.BeginTransactionAsync(ct);

        var target = await context.GameImages.SingleOrDefaultAsync(i => i.GameId == gameId && i.Id == imageId, ct)
            ?? throw new NotFoundDomainException("Image not found.");

        var gameTitle = await context.Games.AsNoTracking()
            .Where(g => g.Id == gameId)
            .Select(g => g.Title)
            .SingleOrDefaultAsync(ct);

        var deletedFileName = target.FileName;
        var wasPrimary = target.IsPrimary;

        context.GameImages.Remove(target);
        await context.SaveChangesAsync(ct);

        if (wasPrimary)
        {
            var nextPrimary = await context.GameImages
                .Where(i => i.GameId == gameId)
                .OrderBy(i => i.SortOrder)
                .ThenBy(i => i.Id)
                .FirstOrDefaultAsync(ct);
            if (nextPrimary != null)
            {
                nextPrimary.IsPrimary = true;
                await context.SaveChangesAsync(ct);
            }
        }

        await tx.CommitAsync(ct);
        assetStorage.DeleteImageFromDisk(gameId, gameTitle, imageId, deletedFileName);
        return await GetImagesAsync(gameId, ct);
    }
}
