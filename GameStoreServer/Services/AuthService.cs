using GameStoreServer.Contracts;
using GameStoreServer.Models;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Services;

public interface IAuthService
{
    Task<UserResponseDto> RegisterAsync(AuthRegisterDto dto, CancellationToken ct = default);
    Task<UserResponseDto> LoginAsync(AuthLoginDto dto, CancellationToken ct = default);
    Task<AuthResetResponseDto> ResetPasswordAsync(AuthResetDto dto, CancellationToken ct = default);
    Task<UserResponseDto> ChangeUsernameAsync(int actorId, AuthChangeUsernameDto dto, CancellationToken ct = default);
}

public sealed class AuthService(
    GamestoreContext context,
    IPasswordHashingService passwordHasher) : IAuthService
{
    private const decimal StarterCustomerWallet = 500.00m;

    public async Task<UserResponseDto> RegisterAsync(AuthRegisterDto dto, CancellationToken ct = default)
    {
        var username = (dto.Username ?? "").Trim();
        if (username.Length < 2 || username.Length > 100)
        {
            throw new DomainValidationException("Username must be between 2 and 100 characters.");
        }
        if (string.IsNullOrEmpty(dto.Password) || dto.Password.Length < 4)
        {
            throw new DomainValidationException("Password must be at least 4 characters.");
        }
        if (dto.Password != dto.ConfirmPassword)
        {
            throw new DomainValidationException("Passwords do not match.");
        }
        if (!UserRoles.IsValid(dto.Role ?? UserRoles.Customer))
        {
            throw new DomainValidationException("Account role must be either 'customer' or 'publisher'.");
        }

        var role = UserRoles.Normalize(dto.Role);
        var exists = await context.Users.AsNoTracking()
            .AnyAsync(u => u.Username.ToLower() == username.ToLower(), ct);
        if (exists)
        {
            throw new ConflictDomainException("This username is already taken.");
        }

        var user = new User
        {
            Username = username,
            Role = role,
            WalletBalance = role == UserRoles.Publisher ? 0.00m : StarterCustomerWallet,
            PasswordHash = passwordHasher.Hash(dto.Password)
        };

        context.Users.Add(user);
        await context.SaveChangesAsync(ct);
        return DtoMapper.ToUserDto(user);
    }

    public async Task<UserResponseDto> LoginAsync(AuthLoginDto dto, CancellationToken ct = default)
    {
        var username = (dto.Username ?? "").Trim();
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(dto.Password))
        {
            throw new DomainValidationException("Username and password are required.");
        }

        var user = await context.Users
            .AsNoTracking()
            .Include(u => u.Orders)
            .SingleOrDefaultAsync(u => u.Username.ToLower() == username.ToLower(), ct);

        if (user == null || !passwordHasher.Verify(dto.Password, user.PasswordHash))
        {
            throw new UnauthorizedDomainException("Invalid username or password.");
        }

        return DtoMapper.ToUserDto(user);
    }

    public async Task<AuthResetResponseDto> ResetPasswordAsync(AuthResetDto dto, CancellationToken ct = default)
    {
        var username = (dto.Username ?? "").Trim();
        if (string.IsNullOrWhiteSpace(username))
        {
            throw new DomainValidationException("Username is required.");
        }
        if (string.IsNullOrEmpty(dto.NewPassword) || dto.NewPassword.Length < 4)
        {
            throw new DomainValidationException("New password must be at least 4 characters.");
        }
        if (dto.NewPassword != dto.ConfirmPassword)
        {
            throw new DomainValidationException("Passwords do not match.");
        }

        var user = await context.Users
            .SingleOrDefaultAsync(u => u.Username.ToLower() == username.ToLower(), ct)
            ?? throw new NotFoundDomainException("Account not found.");

        user.PasswordHash = passwordHasher.Hash(dto.NewPassword);
        await context.SaveChangesAsync(ct);

        return new AuthResetResponseDto(user.Username, "Password updated.");
    }

    public async Task<UserResponseDto> ChangeUsernameAsync(int actorId, AuthChangeUsernameDto dto, CancellationToken ct = default)
    {
        var newUsername = (dto.NewUsername ?? "").Trim();
        if (newUsername.Length < 2 || newUsername.Length > 100)
        {
            throw new DomainValidationException("Username must be between 2 and 100 characters.");
        }

        var duplicate = await context.Users.AsNoTracking()
            .AnyAsync(u => u.Id != actorId && u.Username.ToLower() == newUsername.ToLower(), ct);
        if (duplicate)
        {
            throw new ConflictDomainException("This username is already taken in the database.");
        }

        var tracked = await context.Users
            .Include(u => u.Orders)
            .SingleOrDefaultAsync(u => u.Id == actorId, ct)
            ?? throw new NotFoundDomainException("Account not found.");

        tracked.Username = newUsername;
        await context.SaveChangesAsync(ct);
        return DtoMapper.ToUserDto(tracked);
    }
}
