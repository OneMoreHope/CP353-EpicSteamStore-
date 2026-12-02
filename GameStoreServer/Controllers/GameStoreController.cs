using System.Linq.Expressions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using GameStoreServer.Models;

namespace GameStoreServer.Controllers;

[ApiController]
[Route("gamestore/v1/")]
public class GameStoreController(GamestoreContext context, IWebHostEnvironment env) : ControllerBase
{
    private const long MaxImageBytes = 5 * 1024 * 1024;

    private static readonly Dictionary<string, string> ExtToMime = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".png"] = "image/png",
        [".webp"] = "image/webp",
        [".gif"] = "image/gif"
    };

    private static readonly HashSet<string> AllowedMimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "image/gif"
    };

    private static async Task<(string? Error, string FileName, string ContentType, byte[] Data)> ReadValidatedImageAsync(
        IFormFile file, CancellationToken ct)
    {
        if (file == null || file.Length == 0)
        {
            return ("Empty image file is not allowed.", "", "", []);
        }
        if (file.Length > MaxImageBytes)
        {
            return ($"Image \"{file.FileName}\" exceeds the 5 MB limit.", "", "", []);
        }

        var ext = Path.GetExtension(file.FileName ?? "");
        var contentType = (file.ContentType ?? "").Trim();
        if (string.Equals(contentType, "image/jpg", StringComparison.OrdinalIgnoreCase))
        {
            contentType = "image/jpeg";
        }
        if (!AllowedMimeTypes.Contains(contentType))
        {
            if (!ExtToMime.TryGetValue(ext, out var mapped))
            {
                return ($"Unsupported file format for \"{file.FileName}\". Upload JPG, PNG, WebP, or GIF.", "", "", []);
            }
            contentType = mapped;
        }

        await using var ms = new MemoryStream();
        await file.CopyToAsync(ms, ct);
        var safeName = Path.GetFileName(string.IsNullOrWhiteSpace(file.FileName) ? "image" : file.FileName);
        if (safeName.Length > 255) safeName = safeName[..255];

        return (null, safeName, contentType, ms.ToArray());
    }

    private async Task<User?> GetActingUserAsync(CancellationToken ct)
    {
        if (!Request.Headers.TryGetValue("X-User-Id", out var raw) || !int.TryParse(raw.FirstOrDefault(), out var uid) || uid <= 0)
        {
            return null;
        }
        return await context.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Id == uid, ct);
    }

    private async Task<IActionResult?> VerifyPublisherOwnershipAsync(int gameId, CancellationToken ct)
    {
        var actor = await GetActingUserAsync(ct);
        if (actor == null || !string.Equals(actor.Role, "publisher", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, "Only publisher accounts can edit or delete store titles and images.");
        }

        var game = await context.Games.AsNoTracking()
            .Where(g => g.Id == gameId)
            .Select(g => new { g.Id, g.PublisherId })
            .SingleOrDefaultAsync(ct);
        if (game == null)
        {
            return NotFound("Game not found.");
        }
        if (game.PublisherId != actor.Id)
        {
            return StatusCode(StatusCodes.Status403Forbidden, "You can only modify games owned by your own publisher studio.");
        }
        return null;
    }

    private static string NormalizeGenres(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var list = new List<string>();
        foreach (var part in raw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (part.Length > 0 && seen.Add(part))
            {
                list.Add(part);
            }
        }
        var joined = string.Join(", ", list);
        return joined.Length > 200 ? joined[..200].TrimEnd(',', ' ') : joined;
    }

    private static bool MatchesGenreFilter(string? gameGenre, string targetGenre) =>
        !string.IsNullOrWhiteSpace(gameGenre) &&
        gameGenre.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Any(t => t.Equals(targetGenre, StringComparison.OrdinalIgnoreCase));

    private List<GameImageDto> MapImageDtos(int gameId, string? gameTitle, IEnumerable<(int Id, int GameId, string FileName, string ContentType, bool IsPrimary, int SortOrder, DateTime CreatedAt)> rows) =>
        rows.Select(i => new GameImageDto(
            i.Id,
            i.GameId,
            i.FileName,
            i.ContentType,
            i.IsPrimary,
            i.SortOrder,
            i.CreatedAt,
            GameAssetStorage.ResolveImageUrl(env, gameId, gameTitle, i.Id, i.FileName)
        )).ToList();

    private async Task<List<object>> ToGameResponsesAsync(IQueryable<Game> source, CancellationToken ct)
    {
        var rows = await source.Select(g => new
        {
            g.Id,
            g.Title,
            g.Genre,
            g.Price,
            g.PublisherId,
            PublisherName = g.Publisher.Username,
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

        return rows.Select(g => (object)new
        {
            g.Id,
            g.Title,
            g.Genre,
            g.Price,
            g.PublisherId,
            g.PublisherName,
            GameImages = MapImageDtos(g.Id, g.Title, g.GameImages.Select(i => (i.Id, i.GameId, i.FileName, i.ContentType, i.IsPrimary, i.SortOrder, i.CreatedAt)))
        }).ToList();
    }

    private async Task<List<GameImageDto>> GetOrderedImageDtosAsync(int gameId, CancellationToken ct)
    {
        var gameTitle = await context.Games.AsNoTracking()
            .Where(g => g.Id == gameId)
            .Select(g => g.Title)
            .SingleOrDefaultAsync(ct);

        var rows = await context.GameImages
            .AsNoTracking()
            .Where(i => i.GameId == gameId)
            .OrderByDescending(i => i.IsPrimary)
            .ThenBy(i => i.SortOrder)
            .ThenBy(i => i.Id)
            .Select(i => new { i.Id, i.GameId, i.FileName, i.ContentType, i.IsPrimary, i.SortOrder, i.CreatedAt })
            .ToListAsync(ct);

        return MapImageDtos(gameId, gameTitle, rows.Select(i => (i.Id, i.GameId, i.FileName, i.ContentType, i.IsPrimary, i.SortOrder, i.CreatedAt)));
    }

    private async Task<object?> GetGameResponseAsync(int gameId, CancellationToken ct)
    {
        var list = await ToGameResponsesAsync(context.Games.AsNoTracking().Where(g => g.Id == gameId), ct);
        return list.SingleOrDefault();
    }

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

        if (!string.IsNullOrWhiteSpace(search))
        {
            var sLower = search.Trim().ToLower();
            query = query.Where(g => g.Title.ToLower().Contains(sLower));
        }

        query = query.OrderBy(g => g.Id);

        if (!string.IsNullOrWhiteSpace(genre))
        {
            var targetGenre = genre.Trim();
            var matchedIds = (await query.Select(g => new { g.Id, g.Genre }).ToListAsync(ct))
                .Where(g => MatchesGenreFilter(g.Genre, targetGenre))
                .Select(g => g.Id)
                .ToList();

            IEnumerable<int> pagedIds = matchedIds;
            if (offset is > 0) pagedIds = pagedIds.Skip(offset.Value);
            if (limit is > 0) pagedIds = pagedIds.Take(Math.Min(limit.Value, 200));
            var idList = pagedIds.ToList();
            if (idList.Count == 0) return Ok(Array.Empty<object>());
            return Ok(await ToGameResponsesAsync(context.Games.AsNoTracking().Where(g => idList.Contains(g.Id)).OrderBy(g => g.Id), ct));
        }

        if (offset is > 0)
        {
            query = query.Skip(offset.Value);
        }
        if (limit is > 0)
        {
            query = query.Take(Math.Min(limit.Value, 200));
        }

        return Ok(await ToGameResponsesAsync(query, ct));
    }

    // 2. GET /gamestore/v1/games/{id}
    [HttpGet("games/{id}")]
    public async Task<IActionResult> GetGameById(int id, CancellationToken ct = default)
    {
        var game = await GetGameResponseAsync(id, ct);
        if (game == null)
        {
            return NotFound("Game not found.");
        }
        return Ok(game);
    }

    // 3. POST /gamestore/v1/games (multipart/form-data, requires >= 1 uploaded image)
    [HttpPost("games")]
    [RequestSizeLimit(30_000_000)]
    public async Task<IActionResult> CreateGame([FromForm] GameCreateFormDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.Genre))
        {
            return BadRequest("Game title and genre are required.");
        }
        if (dto.Price < 0)
        {
            return BadRequest("Game price cannot be negative.");
        }
        if (dto.Files == null || dto.Files.Count == 0)
        {
            return BadRequest("At least one game image must be uploaded when publishing a new game.");
        }

        var actor = await GetActingUserAsync(ct);
        if (actor == null || !string.Equals(actor.Role, "publisher", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, "Only publisher accounts can publish new games.");
        }
        var effectivePublisherId = actor.Id;

        var validatedImages = new List<(string FileName, string ContentType, byte[] Data)>();
        foreach (var file in dto.Files)
        {
            var (error, fileName, contentType, data) = await ReadValidatedImageAsync(file, ct);
            if (error != null)
            {
                return BadRequest(error);
            }
            validatedImages.Add((fileName, contentType, data));
        }

        var primaryIdx = dto.PrimaryIndex >= 0 && dto.PrimaryIndex < validatedImages.Count
            ? dto.PrimaryIndex
            : 0;

        var normalizedGenre = NormalizeGenres(dto.Genre);
        if (string.IsNullOrWhiteSpace(normalizedGenre))
        {
            return BadRequest("At least one valid game genre is required.");
        }

        await using var tx = await context.Database.BeginTransactionAsync(ct);

        var game = new Game(dto.Title.Trim(), normalizedGenre, dto.Price, effectivePublisherId);
        context.Games.Add(game);
        await context.SaveChangesAsync(ct);

        var now = DateTime.Now;
        var savedEntities = new List<(GameImage Entity, byte[] Data)>();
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
            savedEntities.Add((entity, img.Data));
        }
        await context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        foreach (var (entity, data) in savedEntities)
        {
            GameAssetStorage.SaveImageToDisk(env, game.Id, game.Title, entity.Id, entity.FileName, data);
        }

        return Ok(await GetGameResponseAsync(game.Id, ct));
    }

    // 3b. PUT /gamestore/v1/games/{id}
    [HttpPut("games/{id}")]
    public async Task<IActionResult> UpdateGame(int id, [FromBody] GameUpdateDto dto, CancellationToken ct = default)
    {
        var guard = await VerifyPublisherOwnershipAsync(id, ct);
        if (guard != null) return guard;

        if (string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.Genre))
        {
            return BadRequest("Game title and genre are required.");
        }
        if (dto.Price < 0)
        {
            return BadRequest("Game price cannot be negative.");
        }

        var game = await context.Games.FindAsync([id], ct);
        if (game == null)
        {
            return NotFound("Game not found.");
        }

        var normalizedGenre = NormalizeGenres(dto.Genre);
        if (string.IsNullOrWhiteSpace(normalizedGenre))
        {
            return BadRequest("At least one valid game genre is required.");
        }

        var oldTitle = game.Title;
        game.Title = dto.Title.Trim();
        game.Genre = normalizedGenre;
        game.Price = dto.Price;
        await context.SaveChangesAsync(ct);
        GameAssetStorage.RenameGameFolderIfMoved(env, game.Id, oldTitle, game.Title);
        return Ok(await GetGameResponseAsync(id, ct));
    }

    // 3c. DELETE /gamestore/v1/games/{id}
    [HttpDelete("games/{id}")]
    public async Task<IActionResult> DeleteGame(int id, CancellationToken ct = default)
    {
        var guard = await VerifyPublisherOwnershipAsync(id, ct);
        if (guard != null) return guard;

        var game = await context.Games.FindAsync([id], ct);
        if (game == null)
        {
            return NotFound("Game not found.");
        }

        var hasRefs = await context.Orders.AsNoTracking().AnyAsync(o => o.GameId == id, ct)
            || await context.UserGames.AsNoTracking().AnyAsync(ug => ug.GameId == id, ct);
        if (hasRefs)
        {
            return Conflict("Cannot delete a title that already has customer purchases or orders. You can edit its details or manage its images instead.");
        }

        var oldTitle = game.Title;
        context.Games.Remove(game);
        await context.SaveChangesAsync(ct);
        GameAssetStorage.DeleteGameFolder(env, id, oldTitle);
        return Ok(new { deletedId = id });
    }

    // 3d. GET /gamestore/v1/games/{gameId}/images (metadata list without bytea)
    [HttpGet("games/{gameId}/images")]
    public async Task<IActionResult> GetGameImages(int gameId, CancellationToken ct = default)
    {
        if (!await context.Games.AsNoTracking().AnyAsync(g => g.Id == gameId, ct))
        {
            return NotFound("Game not found.");
        }
        return Ok(await GetOrderedImageDtosAsync(gameId, ct));
    }

    // 3e. GET /gamestore/v1/games/{gameId}/images/{imageId} (streams image binary from PostgreSQL)
    [HttpGet("games/{gameId}/images/{imageId}")]
    public async Task<IActionResult> GetGameImageContent(int gameId, int imageId, CancellationToken ct = default)
    {
        var row = await context.GameImages
            .AsNoTracking()
            .Where(i => i.GameId == gameId && i.Id == imageId)
            .Select(i => new { i.ContentType, i.ImageData })
            .SingleOrDefaultAsync(ct);

        if (row == null)
        {
            return NotFound("Image not found.");
        }

        Response.Headers.CacheControl = "no-cache";
        return File(row.ImageData, row.ContentType);
    }

    // 3f. POST /gamestore/v1/games/{gameId}/images (Insert 1+ images into PostgreSQL)
    [HttpPost("games/{gameId}/images")]
    [RequestSizeLimit(30_000_000)]
    public async Task<IActionResult> UploadGameImages(
        int gameId,
        [FromForm] List<IFormFile> files,
        CancellationToken ct = default)
    {
        var guard = await VerifyPublisherOwnershipAsync(gameId, ct);
        if (guard != null) return guard;
        if (files == null || files.Count == 0)
        {
            return BadRequest("Select at least one image file to upload.");
        }

        var validated = new List<(string FileName, string ContentType, byte[] Data)>();
        foreach (var file in files)
        {
            var (error, fileName, contentType, data) = await ReadValidatedImageAsync(file, ct);
            if (error != null)
            {
                return BadRequest(error);
            }
            validated.Add((fileName, contentType, data));
        }

        var hasPrimary = await context.GameImages.AsNoTracking().AnyAsync(i => i.GameId == gameId && i.IsPrimary, ct);
        var maxSort = await context.GameImages
            .AsNoTracking()
            .Where(i => i.GameId == gameId)
            .Select(i => (int?)i.SortOrder)
            .MaxAsync(ct) ?? -1;

        var gameTitle = await context.Games.AsNoTracking()
            .Where(g => g.Id == gameId)
            .Select(g => g.Title)
            .SingleOrDefaultAsync(ct);

        var now = DateTime.Now;
        var addedEntities = new List<(GameImage Entity, byte[] Data)>();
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
            addedEntities.Add((entity, img.Data));
        }
        await context.SaveChangesAsync(ct);

        foreach (var (entity, data) in addedEntities)
        {
            GameAssetStorage.SaveImageToDisk(env, gameId, gameTitle, entity.Id, entity.FileName, data);
        }

        return Ok(await GetOrderedImageDtosAsync(gameId, ct));
    }

    // 3g. PUT /gamestore/v1/games/{gameId}/images/{imageId} (Update / replace image bytes in PostgreSQL)
    [HttpPut("games/{gameId}/images/{imageId}")]
    [RequestSizeLimit(10_000_000)]
    public async Task<IActionResult> ReplaceGameImage(
        int gameId,
        int imageId,
        [FromForm] IFormFile file,
        CancellationToken ct = default)
    {
        var guard = await VerifyPublisherOwnershipAsync(gameId, ct);
        if (guard != null) return guard;

        var image = await context.GameImages.SingleOrDefaultAsync(i => i.GameId == gameId && i.Id == imageId, ct);
        if (image == null)
        {
            return NotFound("Image not found.");
        }

        var (error, fileName, contentType, data) = await ReadValidatedImageAsync(file, ct);
        if (error != null)
        {
            return BadRequest(error);
        }

        var gameTitle = await context.Games.AsNoTracking()
            .Where(g => g.Id == gameId)
            .Select(g => g.Title)
            .SingleOrDefaultAsync(ct);
        var oldFileName = image.FileName;

        image.FileName = fileName;
        image.ContentType = contentType;
        image.ImageData = data;
        image.CreatedAt = DateTime.Now;
        await context.SaveChangesAsync(ct);

        GameAssetStorage.DeleteImageFromDisk(env, gameId, gameTitle, image.Id, oldFileName);
        GameAssetStorage.SaveImageToDisk(env, gameId, gameTitle, image.Id, image.FileName, data);

        return Ok(await GetOrderedImageDtosAsync(gameId, ct));
    }

    // 3h. PUT /gamestore/v1/games/{gameId}/images/{imageId}/primary (Update primary cover selection)
    [HttpPut("games/{gameId}/images/{imageId}/primary")]
    public async Task<IActionResult> SetPrimaryGameImage(int gameId, int imageId, CancellationToken ct = default)
    {
        var guard = await VerifyPublisherOwnershipAsync(gameId, ct);
        if (guard != null) return guard;

        var images = await context.GameImages.Where(i => i.GameId == gameId).ToListAsync(ct);
        if (images.Count == 0 || images.All(i => i.Id != imageId))
        {
            return NotFound("Image not found.");
        }

        foreach (var img in images)
        {
            img.IsPrimary = img.Id == imageId;
        }
        await context.SaveChangesAsync(ct);

        return Ok(await GetOrderedImageDtosAsync(gameId, ct));
    }

    // 3i. DELETE /gamestore/v1/games/{gameId}/images/{imageId} (Delete image from PostgreSQL)
    [HttpDelete("games/{gameId}/images/{imageId}")]
    public async Task<IActionResult> DeleteGameImage(int gameId, int imageId, CancellationToken ct = default)
    {
        var guard = await VerifyPublisherOwnershipAsync(gameId, ct);
        if (guard != null) return guard;

        await using var tx = await context.Database.BeginTransactionAsync(ct);

        var target = await context.GameImages.SingleOrDefaultAsync(i => i.GameId == gameId && i.Id == imageId, ct);
        if (target == null)
        {
            return NotFound("Image not found.");
        }

        var gameTitle = await context.Games.AsNoTracking()
            .Where(g => g.Id == gameId)
            .Select(g => g.Title)
            .SingleOrDefaultAsync(ct);
        var deletedFileName = target.FileName;
        var deletedImageId = target.Id;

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
        GameAssetStorage.DeleteImageFromDisk(env, gameId, gameTitle, deletedImageId, deletedFileName);
        return Ok(await GetOrderedImageDtosAsync(gameId, ct));
    }

    // 4a. POST /gamestore/v1/auth/register (Privacy-first: username + password only, no email/PII)
    [HttpPost("auth/register")]
    public async Task<IActionResult> Register([FromBody] AuthRegisterDto dto, CancellationToken ct = default)
    {
        var username = (dto.Username ?? "").Trim();
        if (username.Length < 2 || username.Length > 100)
        {
            return BadRequest("Username must be between 2 and 100 characters.");
        }
        if (string.IsNullOrEmpty(dto.Password) || dto.Password.Length < 4)
        {
            return BadRequest("Password must be at least 4 characters.");
        }
        if (dto.Password != dto.ConfirmPassword)
        {
            return BadRequest("Passwords do not match.");
        }

        var exists = await context.Users.AsNoTracking()
            .AnyAsync(u => u.Username.ToLower() == username.ToLower(), ct);
        if (exists)
        {
            return Conflict("This username is already taken.");
        }

        var role = (dto.Role ?? "customer").Trim().ToLowerInvariant();
        if (role != "customer" && role != "publisher")
        {
            return BadRequest("Account role must be either 'customer' or 'publisher'.");
        }

        var user = new User
        {
            Username = username,
            Role = role,
            WalletBalance = role == "publisher" ? 0.00m : 500.00m,
            PasswordHash = PasswordHelper.Hash(dto.Password)
        };
        context.Users.Add(user);
        await context.SaveChangesAsync(ct);
        return Ok(user);
    }

    // 4b. POST /gamestore/v1/auth/login
    [HttpPost("auth/login")]
    public async Task<IActionResult> Login([FromBody] AuthLoginDto dto, CancellationToken ct = default)
    {
        var username = (dto.Username ?? "").Trim();
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(dto.Password))
        {
            return BadRequest("Username and password are required.");
        }

        var user = await context.Users
            .AsNoTracking()
            .Include(u => u.Orders)
            .SingleOrDefaultAsync(u => u.Username.ToLower() == username.ToLower(), ct);
        if (user == null || !PasswordHelper.Verify(dto.Password, user.PasswordHash))
        {
            return Unauthorized("Invalid username or password.");
        }

        return Ok(user);
    }

    // 4c. POST /gamestore/v1/auth/reset-password (Local sandbox password reset)
    [HttpPost("auth/reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] AuthResetDto dto, CancellationToken ct = default)
    {
        var username = (dto.Username ?? "").Trim();
        if (string.IsNullOrWhiteSpace(username))
        {
            return BadRequest("Username is required.");
        }
        if (string.IsNullOrEmpty(dto.NewPassword) || dto.NewPassword.Length < 4)
        {
            return BadRequest("New password must be at least 4 characters.");
        }
        if (dto.NewPassword != dto.ConfirmPassword)
        {
            return BadRequest("Passwords do not match.");
        }

        var user = await context.Users
            .SingleOrDefaultAsync(u => u.Username.ToLower() == username.ToLower(), ct);
        if (user == null)
        {
            return NotFound("Account not found.");
        }

        user.PasswordHash = PasswordHelper.Hash(dto.NewPassword);
        await context.SaveChangesAsync(ct);
        return Ok(new { username = user.Username, message = "Password updated." });
    }

    // 4d. PUT /gamestore/v1/auth/username (Rename signed-in account if unique in database)
    [HttpPut("auth/username")]
    public async Task<IActionResult> ChangeUsername([FromBody] AuthChangeUsernameDto dto, CancellationToken ct = default)
    {
        var actor = await GetActingUserAsync(ct);
        if (actor == null)
        {
            return Unauthorized("Sign in required to change your username.");
        }

        var newUsername = (dto.NewUsername ?? "").Trim();
        if (newUsername.Length < 2 || newUsername.Length > 100)
        {
            return BadRequest("Username must be between 2 and 100 characters.");
        }

        var duplicate = await context.Users.AsNoTracking()
            .AnyAsync(u => u.Id != actor.Id && u.Username.ToLower() == newUsername.ToLower(), ct);
        if (duplicate)
        {
            return Conflict("This username is already taken in the database.");
        }

        var tracked = await context.Users.SingleOrDefaultAsync(u => u.Id == actor.Id, ct);
        if (tracked == null)
        {
            return NotFound("Account not found.");
        }

        tracked.Username = newUsername;
        await context.SaveChangesAsync(ct);
        return Ok(tracked);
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
        var rawUserGames = await context.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == id)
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
                    ug.Game.Genre,
                    ug.Game.Price,
                    ug.Game.PublisherId,
                    PublisherName = ug.Game.Publisher.Username,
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

        var userGames = rawUserGames.Select(ug => new
        {
            ug.Id,
            ug.UserId,
            ug.GameId,
            ug.AcquiredAt,
            Game = new
            {
                ug.Game.Id,
                ug.Game.Title,
                ug.Game.Genre,
                ug.Game.Price,
                ug.Game.PublisherId,
                ug.Game.PublisherName,
                GameImages = MapImageDtos(ug.Game.Id, ug.Game.Title, ug.Game.GameImages.Select(i => (i.Id, i.GameId, i.FileName, i.ContentType, i.IsPrimary, i.SortOrder, i.CreatedAt)))
            }
        }).ToList();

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
