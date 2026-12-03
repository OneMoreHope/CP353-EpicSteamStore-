using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Models;

public partial class GamestoreContext : DbContext
{
    public GamestoreContext()
    {
    }

    public GamestoreContext(DbContextOptions<GamestoreContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Game> Games { get; set; }
    public virtual DbSet<Genre> Genres { get; set; }
    public virtual DbSet<GameGenre> GameGenres { get; set; }
    public virtual DbSet<GameImage> GameImages { get; set; }
    public virtual DbSet<Order> Orders { get; set; }
    public virtual DbSet<User> Users { get; set; }
    public virtual DbSet<UserGame> UserGames { get; set; }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        if (!optionsBuilder.IsConfigured)
        {
            optionsBuilder.UseNpgsql(MyConfig.ConnStr);
            optionsBuilder.UseSnakeCaseNamingConvention();
        }
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("users_pkey");
            entity.Property(e => e.Id).UseIdentityAlwaysColumn();
            entity.Property(e => e.Role).HasDefaultValueSql("'customer'::character varying");
            entity.Property(e => e.WalletBalance).HasDefaultValueSql("0");
            entity.Property(e => e.PasswordHash).HasDefaultValueSql("''::character varying");
        });

        modelBuilder.Entity<Game>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("games_pkey");
            entity.Property(e => e.Id).UseIdentityAlwaysColumn();
            entity.Property(e => e.Description).HasDefaultValueSql("''::character varying");

            entity.HasOne(d => d.Publisher).WithMany(p => p.Games)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("games_publisher_id_fkey");
        });

        modelBuilder.Entity<Genre>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("genres_pkey");
            entity.Property(e => e.Id).UseIdentityAlwaysColumn();
        });

        modelBuilder.Entity<GameGenre>(entity =>
        {
            entity.HasKey(e => new { e.GameId, e.GenreId }).HasName("game_genres_pkey");
            entity.Property(e => e.SortOrder).HasDefaultValue(0);

            entity.HasOne(d => d.Game).WithMany(p => p.GameGenres)
                .HasForeignKey(d => d.GameId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("game_genres_game_id_fkey");

            entity.HasOne(d => d.Genre).WithMany(p => p.GameGenres)
                .HasForeignKey(d => d.GenreId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("game_genres_genre_id_fkey");
        });

        modelBuilder.Entity<GameImage>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("game_images_pkey");
            entity.Property(e => e.Id).UseIdentityAlwaysColumn();
            entity.Property(e => e.IsPrimary).HasDefaultValue(false);
            entity.Property(e => e.SortOrder).HasDefaultValue(0);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("NOW()");

            entity.HasOne(d => d.Game).WithMany(p => p.GameImages)
                .HasForeignKey(d => d.GameId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("game_images_game_id_fkey");
        });

        modelBuilder.Entity<Order>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("orders_pkey");
            entity.Property(e => e.Id).UseIdentityAlwaysColumn();
            entity.Property(e => e.Status)
                .HasConversion<int>()
                .HasDefaultValue(OrderStatus.Active);

            entity.HasOne(d => d.Game).WithMany(p => p.Orders)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("orders_game_id_fkey");

            entity.HasOne(d => d.User).WithMany(p => p.Orders)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("orders_user_id_fkey");
        });

        modelBuilder.Entity<UserGame>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("user_games_pkey");
            entity.Property(e => e.Id).UseIdentityAlwaysColumn();

            entity.HasOne(d => d.Game).WithMany(p => p.UserGames)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("user_games_game_id_fkey");

            entity.HasOne(d => d.User).WithMany(p => p.UserGames)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("user_games_user_id_fkey");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
