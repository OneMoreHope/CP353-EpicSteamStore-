using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace GameStoreServer.Models;

[Table("game_images")]
public partial class GameImage
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("game_id")]
    public int GameId { get; set; }

    [Column("file_name")]
    [StringLength(255)]
    public string FileName { get; set; } = null!;

    [Column("content_type")]
    [StringLength(100)]
    public string ContentType { get; set; } = null!;

    [Column("image_data")]
    [JsonIgnore]
    public byte[] ImageData { get; set; } = null!;

    [Column("is_primary")]
    public bool IsPrimary { get; set; }

    [Column("sort_order")]
    public int SortOrder { get; set; }

    [Column("created_at", TypeName = "timestamp without time zone")]
    public DateTime CreatedAt { get; set; }

    [NotMapped]
    public string Url => $"/gamestore/v1/games/{GameId}/images/{Id}";

    [ForeignKey("GameId")]
    [InverseProperty("GameImages")]
    [JsonIgnore]
    public virtual Game Game { get; set; } = null!;
}
