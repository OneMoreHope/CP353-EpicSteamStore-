using System.ComponentModel.DataAnnotations.Schema;

namespace GameStoreServer.Models;

[Table("game_genres")]
public partial class GameGenre
{
    [Column("game_id")]
    public int GameId { get; set; }

    [Column("genre_id")]
    public int GenreId { get; set; }

    [Column("sort_order")]
    public int SortOrder { get; set; }

    [ForeignKey("GameId")]
    [InverseProperty("GameGenres")]
    public virtual Game Game { get; set; } = null!;

    [ForeignKey("GenreId")]
    [InverseProperty("GameGenres")]
    public virtual Genre Genre { get; set; } = null!;
}
