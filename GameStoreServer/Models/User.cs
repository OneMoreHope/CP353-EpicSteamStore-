using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Models;

[Table("users")]
public partial class User
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("username")]
    [StringLength(100)]
    public string Username { get; set; } = null!;

    [Column("role")]
    [StringLength(20)]
    public string Role { get; set; } = null!;

    [Column("wallet_balance", TypeName = "money")]
    public decimal WalletBalance { get; set; }

    [Column("password_hash")]
    [StringLength(255)]
    [JsonIgnore]
    public string PasswordHash { get; set; } = "";

    [InverseProperty("Publisher")]
    public virtual ICollection<Game> Games { get; set; } = new List<Game>();

    [InverseProperty("User")]
    public virtual ICollection<Order> Orders { get; set; } = new List<Order>();

    [InverseProperty("User")]
    public virtual ICollection<UserGame> UserGames { get; set; } = new List<UserGame>();
}

