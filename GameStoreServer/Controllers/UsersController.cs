using GameStoreServer.Contracts;
using GameStoreServer.Services;
using Microsoft.AspNetCore.Mvc;

namespace GameStoreServer.Controllers;

[ApiController]
[Route("gamestore/v1/users")]
public sealed class UsersController(
    IOrderWalletService orderWalletService,
    IAuthService authService,
    IUserContextService userContext) : ControllerBase
{
    [HttpGet("{id:int}")]
    public async Task<ActionResult<UserResponseDto>> GetUserById(int id, CancellationToken ct = default) =>
        Ok(await orderWalletService.GetUserAsync(id, ct));

    [HttpGet("{id:int}/games")]
    public async Task<ActionResult<List<UserGameResponseDto>>> GetUserGames(int id, CancellationToken ct = default) =>
        Ok(await orderWalletService.GetUserGamesAsync(id, ct));

    [HttpPost("{id:int}:topup")]
    public async Task<ActionResult<UserResponseDto>> TopUpWallet(
        int id,
        [FromBody] decimal amount,
        CancellationToken ct = default) =>
        Ok(await orderWalletService.TopUpWalletAsync(id, amount, ct));

    [HttpPost("{id:int}:buy")]
    public async Task<ActionResult<OrderResponseDto>> BuyGame(
        int id,
        [FromBody] BuyGameDto dto,
        CancellationToken ct = default) =>
        Ok(await orderWalletService.BuyGameAsync(id, dto.GameId, ct));

    [HttpPost("{id:int}:checkout")]
    public async Task<ActionResult<CheckoutResponseDto>> CheckoutCart(
        int id,
        [FromBody] CheckoutCartDto dto,
        CancellationToken ct = default) =>
        Ok(await orderWalletService.CheckoutCartAsync(id, dto.GameIds, ct));

    [HttpPatch("{id:int}/username")]
    public async Task<ActionResult<UserResponseDto>> ChangeUsername(
        int id,
        [FromBody] AuthChangeUsernameDto dto,
        CancellationToken ct = default)
    {
        var actor = await userContext.RequireAuthenticatedUserAsync(ct);
        if (actor.Id != id)
        {
            throw new ForbiddenDomainException("You can only rename your own account.");
        }
        return Ok(await authService.ChangeUsernameAsync(id, dto, ct));
    }
}
