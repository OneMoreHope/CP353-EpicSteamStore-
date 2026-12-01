namespace GameStoreServer.Models;

public partial class Game
{
    public Game() { }
    public Game(string title, string genre, decimal price, int publisherId)
    {
        Title = title;
        Genre = genre;
        Price = price;
        PublisherId = publisherId;
    }
}

public class GameCreateFormDto
{
    public string Title { get; set; } = "";
    public string Genre { get; set; } = "";
    public decimal Price { get; set; }
    public int PublisherId { get; set; }
    public int PrimaryIndex { get; set; } = 0;
    public List<IFormFile> Files { get; set; } = new();
}

public class GameUpdateDto
{
    public string Title { get; set; } = "";
    public string Genre { get; set; } = "";
    public decimal Price { get; set; }
}

public class BuyGameDto
{
    public int GameId { get; set; }
}

public record GameImageDto(
    int Id,
    int GameId,
    string FileName,
    string ContentType,
    bool IsPrimary,
    int SortOrder,
    DateTime CreatedAt,
    string Url);

public class AuthLoginDto
{
    public string Username { get; set; } = "";
    public string Password { get; set; } = "";
}

public class AuthRegisterDto
{
    public string Username { get; set; } = "";
    public string Password { get; set; } = "";
    public string ConfirmPassword { get; set; } = "";
    public string Role { get; set; } = "customer";
}

public class AuthResetDto
{
    public string Username { get; set; } = "";
    public string NewPassword { get; set; } = "";
    public string ConfirmPassword { get; set; } = "";
}

public class AuthChangeUsernameDto
{
    public string NewUsername { get; set; } = "";
}



