using GameStoreServer.Models;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer;

/// <summary>
/// Manages per-game subfolders under wwwroot/assets and resolves public file-path URLs.
/// </summary>
public static class GameAssetStorage
{
    public static string GetAssetsRoot(IWebHostEnvironment env) =>
        Path.Combine(env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot"), "assets");

    public static string GetGameFolderName(int gameId, string? title)
    {
        var chars = (title ?? "").Trim().ToLowerInvariant()
            .Select(c => char.IsLetterOrDigit(c) ? c : '-')
            .ToArray();
        var slug = new string(chars);
        while (slug.Contains("--")) slug = slug.Replace("--", "-");
        slug = slug.Trim('-');
        if (slug.Length > 60) slug = slug[..60].Trim('-');
        if (string.IsNullOrEmpty(slug)) slug = "game";
        return $"{gameId}-{slug}";
    }

    public static string GetGameFolderPath(IWebHostEnvironment env, int gameId, string? title) =>
        Path.Combine(GetAssetsRoot(env), GetGameFolderName(gameId, title));

    public static string SafeFileName(int imageId, string? fileName)
    {
        var name = Path.GetFileName(string.IsNullOrWhiteSpace(fileName) ? $"image_{imageId}" : fileName);
        return string.IsNullOrWhiteSpace(name) ? $"image_{imageId}" : name;
    }

    public static string ResolveImageUrl(IWebHostEnvironment env, int gameId, string? gameTitle, int imageId, string? fileName)
    {
        var folder = GetGameFolderName(gameId, gameTitle);
        var safe = SafeFileName(imageId, fileName);
        var diskPath = Path.Combine(GetAssetsRoot(env), folder, safe);
        if (File.Exists(diskPath))
        {
            return $"/assets/{folder}/{Uri.EscapeDataString(safe)}";
        }
        return $"/gamestore/v1/games/{gameId}/images/{imageId}";
    }

    public static void SaveImageToDisk(IWebHostEnvironment env, int gameId, string? gameTitle, int imageId, string? fileName, byte[] data)
    {
        var folderPath = GetGameFolderPath(env, gameId, gameTitle);
        Directory.CreateDirectory(folderPath);
        var safe = SafeFileName(imageId, fileName);
        File.WriteAllBytes(Path.Combine(folderPath, safe), data);
    }

    public static void DeleteImageFromDisk(IWebHostEnvironment env, int gameId, string? gameTitle, int imageId, string? fileName)
    {
        var folderPath = GetGameFolderPath(env, gameId, gameTitle);
        var safe = SafeFileName(imageId, fileName);
        var fullPath = Path.Combine(folderPath, safe);
        if (File.Exists(fullPath))
        {
            File.Delete(fullPath);
        }
    }

    public static void DeleteGameFolder(IWebHostEnvironment env, int gameId, string? gameTitle)
    {
        var folderPath = GetGameFolderPath(env, gameId, gameTitle);
        if (Directory.Exists(folderPath))
        {
            Directory.Delete(folderPath, recursive: true);
        }
    }

    public static void RenameGameFolderIfMoved(IWebHostEnvironment env, int gameId, string oldTitle, string newTitle)
    {
        var oldPath = GetGameFolderPath(env, gameId, oldTitle);
        var newPath = GetGameFolderPath(env, gameId, newTitle);
        if (!string.Equals(oldPath, newPath, StringComparison.OrdinalIgnoreCase) && Directory.Exists(oldPath) && !Directory.Exists(newPath))
        {
            Directory.Move(oldPath, newPath);
        }
    }

    public static void SyncAllToDisk(WebApplication app)
    {
        try
        {
            var assetsRoot = GetAssetsRoot(app.Environment);
            Directory.CreateDirectory(assetsRoot);

            using var scope = app.Services.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<GamestoreContext>();
            var games = context.Games.AsNoTracking()
                .Select(g => new { g.Id, g.Title })
                .ToList();

            foreach (var game in games)
            {
                var folderPath = GetGameFolderPath(app.Environment, game.Id, game.Title);
                Directory.CreateDirectory(folderPath);

                var images = context.GameImages.AsNoTracking()
                    .Where(i => i.GameId == game.Id)
                    .Select(i => new { i.Id, i.FileName, i.ImageData })
                    .ToList();

                foreach (var img in images)
                {
                    if (img.ImageData == null || img.ImageData.Length == 0) continue;
                    var safe = SafeFileName(img.Id, img.FileName);
                    var targetPath = Path.Combine(folderPath, safe);
                    if (!File.Exists(targetPath))
                    {
                        File.WriteAllBytes(targetPath, img.ImageData);
                    }
                }
            }
        }
        catch (Exception ex)
        {
            app.Logger.LogWarning(ex, "Skipped syncing game assets to disk.");
        }
    }
}
