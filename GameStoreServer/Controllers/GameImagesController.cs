using GameStoreServer.Contracts;
using GameStoreServer.Services;
using Microsoft.AspNetCore.Mvc;

namespace GameStoreServer.Controllers;

[ApiController]
[Route("gamestore/v1/games/{gameId:int}/images")]
public sealed class GameImagesController(
    IGameImageService imageService,
    IUserContextService userContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<GameImageDto>>> GetGameImages(int gameId, CancellationToken ct = default) =>
        Ok(await imageService.GetImagesAsync(gameId, ct));

    [HttpGet("{imageId:int}")]
    public async Task<IActionResult> GetGameImageContent(int gameId, int imageId, CancellationToken ct = default)
    {
        var (contentType, data) = await imageService.GetImageContentAsync(gameId, imageId, ct);
        Response.Headers.CacheControl = "no-cache";
        return File(data, contentType);
    }

    [HttpPost]
    [RequestSizeLimit(30_000_000)]
    public async Task<ActionResult<List<GameImageDto>>> UploadGameImages(
        int gameId,
        [FromForm] List<IFormFile> files,
        CancellationToken ct = default)
    {
        await userContext.RequirePublisherOwnershipAsync(gameId, ct);
        var images = await imageService.UploadImagesAsync(gameId, files, ct);
        return CreatedAtAction(nameof(GetGameImages), new { gameId }, images);
    }

    [HttpPut("{imageId:int}")]
    [RequestSizeLimit(10_000_000)]
    public async Task<ActionResult<List<GameImageDto>>> ReplaceGameImage(
        int gameId,
        int imageId,
        [FromForm] IFormFile file,
        CancellationToken ct = default)
    {
        await userContext.RequirePublisherOwnershipAsync(gameId, ct);
        return Ok(await imageService.ReplaceImageAsync(gameId, imageId, file, ct));
    }

    [HttpPut("{imageId:int}/primary")]
    public async Task<ActionResult<List<GameImageDto>>> SetPrimaryGameImage(
        int gameId,
        int imageId,
        CancellationToken ct = default)
    {
        await userContext.RequirePublisherOwnershipAsync(gameId, ct);
        return Ok(await imageService.SetPrimaryImageAsync(gameId, imageId, ct));
    }

    [HttpDelete("{imageId:int}")]
    public async Task<ActionResult<List<GameImageDto>>> DeleteGameImage(
        int gameId,
        int imageId,
        CancellationToken ct = default)
    {
        await userContext.RequirePublisherOwnershipAsync(gameId, ct);
        return Ok(await imageService.DeleteImageAsync(gameId, imageId, ct));
    }
}
