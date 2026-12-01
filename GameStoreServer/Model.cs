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

public class GameCreateDto
{
    public string Title { get; set; } = "";
    public string Genre { get; set; } = "";
    public decimal Price { get; set; }
    public int PublisherId { get; set; }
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

