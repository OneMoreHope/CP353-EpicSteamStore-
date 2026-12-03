using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace GameStoreServer.Models;

[Table("orders")]
public partial class Order
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("user_id")]
    public int UserId { get; set; }

    [Column("game_id")]
    public int GameId { get; set; }

    [Column("purchased_price", TypeName = "numeric(12,2)")]
    public decimal PurchasedPrice { get; set; }

    [Column("purchased_at", TypeName = "timestamp with time zone")]
    public DateTime PurchasedAt { get; set; }

    [Column("status")]
    public OrderStatus Status { get; set; } = OrderStatus.Active;

    [ForeignKey("GameId")]
    [InverseProperty("Orders")]
    public virtual Game Game { get; set; } = null!;

    [ForeignKey("UserId")]
    [InverseProperty("Orders")]
    public virtual User User { get; set; } = null!;
}
