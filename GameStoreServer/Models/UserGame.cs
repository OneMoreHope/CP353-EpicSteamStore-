using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Models;

[Table("user_games")]
public partial class UserGame
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("user_id")]
    public int UserId { get; set; }

    [Column("game_id")]
    public int GameId { get; set; }

    [Column("acquired_at", TypeName = "timestamp without time zone")]
    public DateTime AcquiredAt { get; set; }

    [ForeignKey("GameId")]
    [InverseProperty("UserGames")]
    public virtual Game Game { get; set; } = null!;

    [ForeignKey("UserId")]
    [InverseProperty("UserGames")]
    public virtual User User { get; set; } = null!;
}

