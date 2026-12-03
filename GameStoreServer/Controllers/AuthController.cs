using GameStoreServer.Contracts;
using GameStoreServer.Services;
using Microsoft.AspNetCore.Mvc;

namespace GameStoreServer.Controllers;

[ApiController]
[Route("gamestore/v1/auth")]
public sealed class AuthController(
    IAuthService authService,
    IUserContextService userContext) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<UserResponseDto>> Register(
        [FromBody] AuthRegisterDto dto,
        CancellationToken ct = default)
    {
        var created = await authService.RegisterAsync(dto, ct);
        return Created($"/gamestore/v1/users/{created.Id}", created);
    }

    [HttpPost("login")]
    public async Task<ActionResult<UserResponseDto>> Login(
        [FromBody] AuthLoginDto dto,
        CancellationToken ct = default) =>
        Ok(await authService.LoginAsync(dto, ct));

    [HttpPost("reset-password")]
    public async Task<ActionResult<AuthResetResponseDto>> ResetPassword(
        [FromBody] AuthResetDto dto,
        CancellationToken ct = default) =>
        Ok(await authService.ResetPasswordAsync(dto, ct));

    [HttpPut("username")]
    public async Task<ActionResult<UserResponseDto>> ChangeUsername(
        [FromBody] AuthChangeUsernameDto dto,
        CancellationToken ct = default)
    {
        var actor = await userContext.RequireAuthenticatedUserAsync(ct);
        return Ok(await authService.ChangeUsernameAsync(actor.Id, dto, ct));
    }
}
