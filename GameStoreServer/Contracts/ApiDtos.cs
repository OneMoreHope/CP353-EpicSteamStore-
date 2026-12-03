using System.ComponentModel.DataAnnotations;

namespace GameStoreServer.Contracts;

public sealed class GameCreateFormDto
{
    [Required(ErrorMessage = "Game title is required.")]
    [StringLength(150, MinimumLength = 1, ErrorMessage = "Game title must be between 1 and 150 characters.")]
    public string Title { get; set; } = "";

    [StringLength(500, ErrorMessage = "Description cannot exceed 500 characters.")]
    public string Description { get; set; } = "";

    [Required(ErrorMessage = "At least one genre is required.")]
    [StringLength(200, ErrorMessage = "Genres string cannot exceed 200 characters.")]
    public string Genre { get; set; } = "";

    [Range(0.0, 1_000_000.0, ErrorMessage = "Game price must be between 0.00 and 1,000,000.00 THB.")]
    public decimal Price { get; set; }

    public int PrimaryIndex { get; set; } = 0;

    [Required(ErrorMessage = "At least one game image is required.")]
    public List<IFormFile> Files { get; set; } = new();
}

public sealed class GameUpdateDto
{
    [Required(ErrorMessage = "Game title is required.")]
    [StringLength(150, MinimumLength = 1, ErrorMessage = "Game title must be between 1 and 150 characters.")]
    public string Title { get; set; } = "";

    [StringLength(500, ErrorMessage = "Description cannot exceed 500 characters.")]
    public string? Description { get; set; }

    [Required(ErrorMessage = "At least one genre is required.")]
    [StringLength(200, ErrorMessage = "Genres string cannot exceed 200 characters.")]
    public string Genre { get; set; } = "";

    [Range(0.0, 1_000_000.0, ErrorMessage = "Game price must be between 0.00 and 1,000,000.00 THB.")]
    public decimal Price { get; set; }
}

public sealed class BuyGameDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Valid gameId is required.")]
    public int GameId { get; set; }
}

public sealed class CheckoutCartDto
{
    [Required(ErrorMessage = "At least one gameId is required.")]
    [MinLength(1, ErrorMessage = "Select at least one game to purchase.")]
    public List<int> GameIds { get; set; } = new();
}

public sealed class AuthLoginDto
{
    [Required(ErrorMessage = "Username is required.")]
    [StringLength(100, MinimumLength = 1)]
    public string Username { get; set; } = "";

    [Required(ErrorMessage = "Password is required.")]
    [StringLength(128, MinimumLength = 1)]
    public string Password { get; set; } = "";
}

public sealed class AuthRegisterDto
{
    [Required(ErrorMessage = "Username is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Username must be between 2 and 100 characters.")]
    public string Username { get; set; } = "";

    [Required(ErrorMessage = "Password is required.")]
    [StringLength(128, MinimumLength = 4, ErrorMessage = "Password must be at least 4 characters.")]
    public string Password { get; set; } = "";

    [Required(ErrorMessage = "Password confirmation is required.")]
    public string ConfirmPassword { get; set; } = "";

    public string Role { get; set; } = "customer";
}

public sealed class AuthResetDto
{
    [Required(ErrorMessage = "Username is required.")]
    [StringLength(100, MinimumLength = 1)]
    public string Username { get; set; } = "";

    [Required(ErrorMessage = "New password is required.")]
    [StringLength(128, MinimumLength = 4, ErrorMessage = "New password must be at least 4 characters.")]
    public string NewPassword { get; set; } = "";

    [Required(ErrorMessage = "Password confirmation is required.")]
    public string ConfirmPassword { get; set; } = "";
}

public sealed class AuthChangeUsernameDto
{
    [Required(ErrorMessage = "New username is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Username must be between 2 and 100 characters.")]
    public string NewUsername { get; set; } = "";
}

public sealed record GameImageDto(
    int Id,
    int GameId,
    string FileName,
    string ContentType,
    bool IsPrimary,
    int SortOrder,
    DateTime CreatedAt,
    string Url);

public sealed record GameResponseDto(
    int Id,
    string Title,
    string Description,
    string Genre,
    IReadOnlyList<string> Genres,
    decimal Price,
    int PublisherId,
    string PublisherName,
    IReadOnlyList<GameImageDto> GameImages);

public sealed record GenreDto(
    int Id,
    string Name,
    int GameCount);

public sealed record OrderResponseDto(
    int Id,
    int UserId,
    int GameId,
    decimal PurchasedPrice,
    DateTime PurchasedAt,
    int Status);

public sealed record UserResponseDto(
    int Id,
    string Username,
    string Role,
    decimal WalletBalance,
    IReadOnlyList<OrderResponseDto> Orders);

public sealed record UserGameResponseDto(
    int Id,
    int UserId,
    int GameId,
    DateTime AcquiredAt,
    GameResponseDto Game);

public sealed record CheckoutResponseDto(
    UserResponseDto User,
    IReadOnlyList<OrderResponseDto> Orders);

public sealed record AuthResetResponseDto(
    string Username,
    string Message);

public sealed record DeleteGameResponseDto(
    int DeletedId);
