using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Models;

[Table("games")]
public partial class Game
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("title")]
    [StringLength(150)]
    public string Title { get; set; } = null!;

    [Column("genre")]
    [StringLength(200)]
    public string Genre { get; set; } = null!;

    [Column("price", TypeName = "money")]
    public decimal Price { get; set; }

    [Column("publisher_id")]
    public int PublisherId { get; set; }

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

