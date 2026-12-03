using GameStoreServer.Contracts;
using GameStoreServer.Services;
using Microsoft.AspNetCore.Mvc;

namespace GameStoreServer.Controllers;

[ApiController]
[Route("gamestore/v1")]
public sealed class GamesController(
    ICatalogService catalog,
    IUserContextService userContext) : ControllerBase
{
    [HttpGet("games")]
    public async Task<ActionResult<List<GameResponseDto>>> GetGames(
        [FromQuery] string? genre,
        [FromQuery] string? search,
        [FromQuery] int? limit,
        [FromQuery] int? offset,
        CancellationToken ct = default)
    {
        var (items, totalCount) = await catalog.GetGamesAsync(genre, search, limit, offset, ct);
        Response.Headers["X-Total-Count"] = totalCount.ToString();
        return Ok(items);
    }

    [HttpGet("genres")]
    public async Task<ActionResult<List<GenreDto>>> GetGenres(CancellationToken ct = default) =>
        Ok(await catalog.GetGenresAsync(ct));

    [HttpGet("games/{id:int}")]
    public async Task<ActionResult<GameResponseDto>> GetGameById(int id, CancellationToken ct = default) =>
        Ok(await catalog.GetGameByIdAsync(id, ct));

    [HttpPost("games")]
    [RequestSizeLimit(30_000_000)]
    public async Task<ActionResult<GameResponseDto>> CreateGame(
        [FromForm] GameCreateFormDto dto,
        CancellationToken ct = default)
    {
        var actor = await userContext.RequirePublisherAsync(ct);
        var created = await catalog.CreateGameAsync(actor.Id, dto, ct);
        return CreatedAtAction(nameof(GetGameById), new { id = created.Id }, created);
    }

    [HttpPut("games/{id:int}")]
    public async Task<ActionResult<GameResponseDto>> UpdateGame(
        int id,
        [FromBody] GameUpdateDto dto,
        CancellationToken ct = default)
    {
        await userContext.RequirePublisherOwnershipAsync(id, ct);
        return Ok(await catalog.UpdateGameAsync(id, dto, ct));
    }

    [HttpDelete("games/{id:int}")]
    public async Task<ActionResult<DeleteGameResponseDto>> DeleteGame(int id, CancellationToken ct = default)
    {
        await userContext.RequirePublisherOwnershipAsync(id, ct);
        return Ok(await catalog.DeleteGameAsync(id, ct));
    }
}
