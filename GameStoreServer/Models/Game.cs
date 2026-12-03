using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace GameStoreServer.Models;

[Table("games")]
public partial class Game
{
    public Game() { }

    public Game(string title, string description, decimal price, int publisherId)
    {
        Title = title;
        Description = description;
        Price = price;
        PublisherId = publisherId;
    }

    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("title")]
    [StringLength(150)]
    public string Title { get; set; } = null!;

    [Column("description")]
    [StringLength(500)]
    public string Description { get; set; } = "";

    [Column("price", TypeName = "numeric(12,2)")]
    public decimal Price { get; set; }

    [Column("publisher_id")]
    public int PublisherId { get; set; }

    [InverseProperty("Game")]
    public virtual ICollection<GameGenre> GameGenres { get; set; } = new List<GameGenre>();

    [InverseProperty("Game")]
    public virtual ICollection<GameImage> GameImages { get; set; } = new List<GameImage>();

    [InverseProperty("Game")]
    public virtual ICollection<Order> Orders { get; set; } = new List<Order>();

    [ForeignKey("PublisherId")]
    [InverseProperty("Games")]
    public virtual User Publisher { get; set; } = null!;

    [InverseProperty("Game")]
    public virtual ICollection<UserGame> UserGames { get; set; } = new List<UserGame>();
}
