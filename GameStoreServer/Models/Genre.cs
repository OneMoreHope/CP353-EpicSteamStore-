using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace GameStoreServer.Models;

[Table("genres")]
public partial class Genre
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("name")]
    [StringLength(50)]
    public string Name { get; set; } = null!;

    [InverseProperty("Genre")]
    public virtual ICollection<GameGenre> GameGenres { get; set; } = new List<GameGenre>();
}
