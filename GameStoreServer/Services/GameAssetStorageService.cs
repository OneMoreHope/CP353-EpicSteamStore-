using GameStoreServer.Models;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Services;

public interface IGameAssetStorageService
{
    string GetAssetsRoot();
    string GetGameFolderPath(int gameId, string? title);
    string ResolveImageUrl(int gameId, string? gameTitle, int imageId, string? fileName);
    Task SaveImageToDiskAsync(int gameId, string? gameTitle, int imageId, string? fileName, byte[] data, CancellationToken ct = default);
    void DeleteImageFromDisk(int gameId, string? gameTitle, int imageId, string? fileName);
    void DeleteGameFolder(int gameId, string? gameTitle);
    void RenameGameFolderIfMoved(int gameId, string oldTitle, string newTitle);
    Task SyncMissingToDiskAsync(CancellationToken ct = default);
}

public sealed class GameAssetStorageService(
    IWebHostEnvironment env,
    IServiceScopeFactory scopeFactory,
    ILogger<GameAssetStorageService> logger) : IGameAssetStorageService
{
    public string GetAssetsRoot() =>
        Path.Combine(env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot"), "assets");

    public static string GetGameFolderName(int gameId, string? title)
    {
        var chars = (title ?? "").Trim().ToLowerInvariant()
            .Select(c => char.IsLetterOrDigit(c) ? c : '-')
            .ToArray();
        var slug = new string(chars);
        while (slug.Contains("--", StringComparison.Ordinal))
        {
            slug = slug.Replace("--", "-", StringComparison.Ordinal);
        }
        slug = slug.Trim('-');
        if (slug.Length > 60) slug = slug[..60].Trim('-');
        if (string.IsNullOrEmpty(slug)) slug = "game";
        return $"{gameId}-{slug}";
    }

    public string GetGameFolderPath(int gameId, string? title) =>
        Path.Combine(GetAssetsRoot(), GetGameFolderName(gameId, title));

    public static string SafeFileName(int imageId, string? fileName)
    {
        var name = Path.GetFileName(string.IsNullOrWhiteSpace(fileName) ? $"image_{imageId}" : fileName);
        return string.IsNullOrWhiteSpace(name) ? $"image_{imageId}" : name;
    }

    public string ResolveImageUrl(int gameId, string? gameTitle, int imageId, string? fileName)
    {
        var folder = GetGameFolderName(gameId, gameTitle);
        var safe = SafeFileName(imageId, fileName);
        var diskPath = Path.Combine(GetAssetsRoot(), folder, safe);
        if (File.Exists(diskPath))
        {
            return $"/assets/{folder}/{Uri.EscapeDataString(safe)}";
        }
        return $"/gamestore/v1/games/{gameId}/images/{imageId}";
    }

    public async Task SaveImageToDiskAsync(int gameId, string? gameTitle, int imageId, string? fileName, byte[] data, CancellationToken ct = default)
    {
        var folderPath = GetGameFolderPath(gameId, gameTitle);
        Directory.CreateDirectory(folderPath);
        var safe = SafeFileName(imageId, fileName);
        var targetPath = Path.Combine(folderPath, safe);
        var tempPath = targetPath + ".tmp";
        await File.WriteAllBytesAsync(tempPath, data, ct);
        File.Move(tempPath, targetPath, overwrite: true);
    }

    public void DeleteImageFromDisk(int gameId, string? gameTitle, int imageId, string? fileName)
    {
        var folderPath = GetGameFolderPath(gameId, gameTitle);
        var safe = SafeFileName(imageId, fileName);
        var fullPath = Path.Combine(folderPath, safe);
        if (File.Exists(fullPath))
        {
            File.Delete(fullPath);
        }
    }

    public void DeleteGameFolder(int gameId, string? gameTitle)
    {
        var folderPath = GetGameFolderPath(gameId, gameTitle);
        if (Directory.Exists(folderPath))
        {
            Directory.Delete(folderPath, recursive: true);
        }
    }

    public void RenameGameFolderIfMoved(int gameId, string oldTitle, string newTitle)
    {
        var oldPath = GetGameFolderPath(gameId, oldTitle);
        var newPath = GetGameFolderPath(gameId, newTitle);
        if (!string.Equals(oldPath, newPath, StringComparison.OrdinalIgnoreCase) &&
            Directory.Exists(oldPath) &&
            !Directory.Exists(newPath))
        {
            Directory.Move(oldPath, newPath);
        }
    }

    /// <summary>
    /// Checks metadata first and only loads ImageData bytea for files missing on disk.
    /// Avoids loading tens of megabytes of blobs into memory during startup.
    /// </summary>
    public async Task SyncMissingToDiskAsync(CancellationToken ct = default)
    {
        try
        {
            var assetsRoot = GetAssetsRoot();
            Directory.CreateDirectory(assetsRoot);

            using var scope = scopeFactory.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<GamestoreContext>();

            var imageMeta = await context.GameImages
                .AsNoTracking()
                .Select(i => new
                {
                    i.Id,
                    i.GameId,
                    GameTitle = i.Game.Title,
                    i.FileName
                })
                .ToListAsync(ct);

            var missingIds = new List<(int Id, string FolderPath, string SafeName)>();
            foreach (var img in imageMeta)
            {
                var folderPath = GetGameFolderPath(img.GameId, img.GameTitle);
                Directory.CreateDirectory(folderPath);
                var safe = SafeFileName(img.Id, img.FileName);
                var targetPath = Path.Combine(folderPath, safe);
                if (!File.Exists(targetPath))
                {
                    missingIds.Add((img.Id, folderPath, safe));
                }
            }

            if (missingIds.Count == 0)
            {
                return;
            }

            foreach (var missing in missingIds)
            {
                var data = await context.GameImages
                    .AsNoTracking()
                    .Where(i => i.Id == missing.Id)
                    .Select(i => i.ImageData)
                    .SingleOrDefaultAsync(ct);

                if (data == null || data.Length == 0) continue;
                var targetPath = Path.Combine(missing.FolderPath, missing.SafeName);
                await File.WriteAllBytesAsync(targetPath, data, ct);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Skipped syncing game assets to disk.");
        }
    }
}
