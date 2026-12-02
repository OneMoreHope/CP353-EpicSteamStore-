using System.Text.Json.Serialization;
using GameStoreServer.Models;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer;

public class Program
{
    public static void Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        builder.Services.AddResponseCompression(options =>
        {
            options.EnableForHttps = true;
        });

        builder.Services.AddDbContextPool<GamestoreContext>(options =>
        {
            options.UseNpgsql(MyConfig.ConnStr);
            options.UseSnakeCaseNamingConvention();
        });

        builder.Services.AddCors(options =>
        {
            options.AddDefaultPolicy(policy =>
            {
                policy.AllowAnyOrigin()
                      .AllowAnyMethod()
                      .AllowAnyHeader();
            });
        });

        builder.Services.AddControllers()
            .AddJsonOptions(options =>
            {
                options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
            });

        builder.Services.AddOpenApi();

        var app = builder.Build();

        SeedGameImages(app);
        GameAssetStorage.SyncAllToDisk(app);

        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
        }

        app.UseResponseCompression();

        app.Use(async (context, next) =>
        {
            context.Response.Headers["X-Content-Type-Options"] = "nosniff";
            context.Response.Headers["X-Frame-Options"] = "SAMEORIGIN";
            context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
            context.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
            await next();
        });

        app.UseDefaultFiles();
        // "no-cache" = browser may keep the file but must re-check with the server on every load
        // (cheap 304 when unchanged), so UI changes in wwwroot show up without a hard refresh.
        app.UseStaticFiles(new StaticFileOptions
        {
            OnPrepareResponse = ctx => ctx.Context.Response.Headers.CacheControl = "no-cache"
        });
        app.UseCors();
        app.UseAuthorization();
        app.MapControllers();
        app.Run();
    }

    private static void SeedGameImages(WebApplication app)
    {
        var assetsDir = Path.Combine(app.Environment.WebRootPath ?? Path.Combine(app.Environment.ContentRootPath, "wwwroot"), "assets");
        if (!Directory.Exists(assetsDir)) return;

        var titleToPrefix = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Cyberpunk 2077"] = "cyberpunk",
            ["The Witcher 3"] = "twc",
            ["Monster Hunter Wilds"] = "mhw",
            ["Resident Evil 4"] = "re4"
        };

        var extToMime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png",
            [".webp"] = "image/webp",
            [".gif"] = "image/gif"
        };

        try
        {
            using var scope = app.Services.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<GamestoreContext>();
            var games = context.Games.ToList();
            var added = false;

            foreach (var game in games)
            {
                if (context.GameImages.Any(i => i.GameId == game.Id)) continue;

                var gameFolder = GameAssetStorage.GetGameFolderPath(app.Environment, game.Id, game.Title);
                List<string> files;
                if (Directory.Exists(gameFolder))
                {
                    files = Directory.GetFiles(gameFolder)
                        .Where(f => extToMime.ContainsKey(Path.GetExtension(f)))
                        .OrderBy(f => f, StringComparer.OrdinalIgnoreCase)
                        .ToList();
                }
                else if (titleToPrefix.TryGetValue(game.Title, out var prefix))
                {
                    files = Directory.GetFiles(assetsDir, $"{prefix}*.*", SearchOption.AllDirectories)
                        .Where(f => extToMime.ContainsKey(Path.GetExtension(f)))
                        .OrderBy(f => f, StringComparer.OrdinalIgnoreCase)
                        .ToList();
                }
                else
                {
                    continue;
                }

                var now = DateTime.Now;
                for (var idx = 0; idx < files.Count; idx++)
                {
                    var filePath = files[idx];
                    var ext = Path.GetExtension(filePath);
                    context.GameImages.Add(new GameImage
                    {
                        GameId = game.Id,
                        FileName = Path.GetFileName(filePath),
                        ContentType = extToMime[ext],
                        ImageData = File.ReadAllBytes(filePath),
                        IsPrimary = idx == 0,
                        SortOrder = idx,
                        CreatedAt = now
                    });
                    added = true;
                }
            }

            if (added) context.SaveChanges();
        }
        catch (Exception ex)
        {
            app.Logger.LogWarning(ex, "Skipped automatic game image seeding.");
        }
    }
}

