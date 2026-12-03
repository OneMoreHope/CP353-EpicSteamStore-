using GameStoreServer.Models;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer.Services;

/// <summary>
/// Idempotently upgrades existing databases to the normalized schema (genres, game_genres,
/// numeric(12,2), timestamptz, description, constraints, indexes, hashed demo passwords)
/// and seeds missing game image records on startup.
/// </summary>
public sealed class DatabaseSchemaInitializer(
    IServiceScopeFactory scopeFactory,
    IPasswordHashingService passwordHasher,
    IGameAssetStorageService assetStorage,
    ILogger<DatabaseSchemaInitializer> logger)
{
    private static readonly Dictionary<string, string> DefaultDescriptions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Cyberpunk 2077"] = "Explore the megalopolis of Night City in a story-driven open-world RPG packed with cyberware, builds, and branching missions.",
        ["The Witcher 3"] = "Track monsters for coin across war-torn kingdoms in a massive dark-fantasy RPG with meaningful story consequences.",
        ["Monster Hunter Wilds"] = "Hunt colossal beasts across dynamic ecosystems, forge masterwork gear from fallen foes, and master 14 weapon classes.",
        ["Resident Evil 4"] = "Survive relentless bioterror and scarce resources in a tense modern survival-horror campaign rebuilt from the ground up.",
        ["Stardew Valley"] = "Inherit your grandfather's old farm plot in Pelican Town, raise crops and animals, and build a thriving life in the valley.",
        ["NBA 2K26"] = "Step onto the court with next-gen motion realism, build your MyCAREER legacy, and compete across signature modes.",
        ["Silent Hill 2 Remake"] = "Return to fog-shrouded Silent Hill in a faithful psychological survival-horror remake rebuilt with modern visuals and sound.",
        ["Dota 2"] = "Join millions of players worldwide in deep 5v5 tactical MOBA battles across over a hundred distinct heroes — completely free to play."
    };

    public async Task InitializeAsync(CancellationToken ct = default)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<GamestoreContext>();

            await UpgradeSchemaAsync(context, ct);
            await SeedDemoPasswordsAndDescriptionsAsync(context, ct);
            await SeedGameImagesIfEmptyAsync(context, ct);
            await assetStorage.SyncMissingToDiskAsync(ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Database schema initialization/seeding skipped or partially applied.");
        }
    }

    private static async Task UpgradeSchemaAsync(GamestoreContext context, CancellationToken ct)
    {
        // 1. Ensure description column exists on games
        await context.Database.ExecuteSqlRawAsync("""
            ALTER TABLE IF EXISTS public.games
                ADD COLUMN IF NOT EXISTS description varchar(500) NOT NULL DEFAULT '';
            """, ct);

        // 2. Convert money -> numeric(12,2) safely if legacy money type exists
        await context.Database.ExecuteSqlRawAsync("""
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'wallet_balance' AND data_type = 'money'
                ) THEN
                    ALTER TABLE public.users ALTER COLUMN wallet_balance DROP DEFAULT;
                    ALTER TABLE public.users ALTER COLUMN wallet_balance TYPE numeric(12,2) USING wallet_balance::numeric(12,2);
                    ALTER TABLE public.users ALTER COLUMN wallet_balance SET DEFAULT 0.00;
                END IF;

                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'games' AND column_name = 'price' AND data_type = 'money'
                ) THEN
                    ALTER TABLE public.games ALTER COLUMN price TYPE numeric(12,2) USING price::numeric(12,2);
                END IF;

                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'purchased_price' AND data_type = 'money'
                ) THEN
                    ALTER TABLE public.orders ALTER COLUMN purchased_price TYPE numeric(12,2) USING purchased_price::numeric(12,2);
                END IF;
            END $$;
            """, ct);

        // 3. Convert timestamp without time zone -> timestamp with time zone safely
        await context.Database.ExecuteSqlRawAsync("""
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'game_images' AND column_name = 'created_at' AND data_type = 'timestamp without time zone'
                ) THEN
                    ALTER TABLE public.game_images ALTER COLUMN created_at DROP DEFAULT;
                    ALTER TABLE public.game_images ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE CURRENT_SETTING('TIMEZONE');
                    ALTER TABLE public.game_images ALTER COLUMN created_at SET DEFAULT NOW();
                END IF;

                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'purchased_at' AND data_type = 'timestamp without time zone'
                ) THEN
                    ALTER TABLE public.orders ALTER COLUMN purchased_at TYPE timestamptz USING purchased_at AT TIME ZONE CURRENT_SETTING('TIMEZONE');
                    ALTER TABLE public.orders ALTER COLUMN purchased_at SET DEFAULT NOW();
                END IF;

                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'user_games' AND column_name = 'acquired_at' AND data_type = 'timestamp without time zone'
                ) THEN
                    ALTER TABLE public.user_games ALTER COLUMN acquired_at TYPE timestamptz USING acquired_at AT TIME ZONE CURRENT_SETTING('TIMEZONE');
                    ALTER TABLE public.user_games ALTER COLUMN acquired_at SET DEFAULT NOW();
                END IF;
            END $$;
            """, ct);

        // 4. Create normalized genres & game_genres tables
        await context.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS public.genres (
                id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                name varchar(50) NOT NULL
            );

            CREATE UNIQUE INDEX IF NOT EXISTS uq_genres_name_lower ON public.genres (LOWER(name));

            CREATE TABLE IF NOT EXISTS public.game_genres (
                game_id integer NOT NULL REFERENCES public.games (id) ON DELETE CASCADE,
                genre_id integer NOT NULL REFERENCES public.genres (id) ON DELETE CASCADE,
                sort_order integer NOT NULL DEFAULT 0,
                PRIMARY KEY (game_id, genre_id)
            );

            CREATE INDEX IF NOT EXISTS idx_game_genres_genre_id ON public.game_genres (genre_id, game_id);
            """, ct);

        // 5. Migrate legacy comma-separated games.genre column into genres + game_genres, then drop games.genre
        await context.Database.ExecuteSqlRawAsync("""
            DO $$
            DECLARE
                rec RECORD;
                tag text;
                clean_tag text;
                g_id integer;
                idx integer;
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'games' AND column_name = 'genre'
                ) THEN
                    FOR rec IN SELECT id, genre FROM public.games LOOP
                        idx := 0;
                        FOR tag IN SELECT unnest(string_to_array(COALESCE(rec.genre, ''), ',')) LOOP
                            clean_tag := LEFT(BTRIM(tag), 50);
                            IF clean_tag <> '' THEN
                                SELECT id INTO g_id FROM public.genres WHERE LOWER(name) = LOWER(clean_tag) LIMIT 1;
                                IF g_id IS NULL THEN
                                    INSERT INTO public.genres (name) VALUES (clean_tag) RETURNING id INTO g_id;
                                END IF;
                                INSERT INTO public.game_genres (game_id, genre_id, sort_order)
                                VALUES (rec.id, g_id, idx)
                                ON CONFLICT (game_id, genre_id) DO NOTHING;
                                idx := idx + 1;
                            END IF;
                        END LOOP;
                    END LOOP;

                    ALTER TABLE public.games DROP COLUMN genre;
                END IF;
            END $$;
            """, ct);

        // 6. Ensure indexes & CHECK constraints exist
        await context.Database.ExecuteSqlRawAsync("""
            CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_lower ON public.users (LOWER(username));
            CREATE INDEX IF NOT EXISTS idx_games_publisher_id ON public.games (publisher_id);
            CREATE INDEX IF NOT EXISTS idx_user_games_user_id ON public.user_games (user_id);
            CREATE INDEX IF NOT EXISTS idx_orders_user_id_purchased_at ON public.orders (user_id, purchased_at DESC);
            CREATE INDEX IF NOT EXISTS idx_orders_game_id ON public.orders (game_id);
            CREATE UNIQUE INDEX IF NOT EXISTS uq_game_images_primary ON public.game_images (game_id) WHERE is_primary = true;

            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_role') THEN
                    ALTER TABLE public.users ADD CONSTRAINT chk_users_role CHECK (role IN ('customer', 'publisher'));
                END IF;
                IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_wallet_nonnegative') THEN
                    ALTER TABLE public.users ADD CONSTRAINT chk_users_wallet_nonnegative CHECK (wallet_balance >= 0);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_games_price_nonnegative') THEN
                    ALTER TABLE public.games ADD CONSTRAINT chk_games_price_nonnegative CHECK (price >= 0);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_orders_price_and_status') THEN
                    ALTER TABLE public.orders ADD CONSTRAINT chk_orders_price_and_status CHECK (purchased_price >= 0 AND status IN (1, 2));
                END IF;
            END $$;
            """, ct);
    }

    private async Task SeedDemoPasswordsAndDescriptionsAsync(GamestoreContext context, CancellationToken ct)
    {
        var usersWithoutPassword = await context.Users
            .Where(u => u.PasswordHash == "")
            .ToListAsync(ct);

        foreach (var user in usersWithoutPassword)
        {
            user.PasswordHash = passwordHasher.Hash("1234");
        }

        var gamesWithoutDesc = await context.Games
            .Where(g => g.Description == "")
            .ToListAsync(ct);

        foreach (var game in gamesWithoutDesc)
        {
            if (DefaultDescriptions.TryGetValue(game.Title, out var desc))
            {
                game.Description = desc;
            }
        }

        if (usersWithoutPassword.Count > 0 || gamesWithoutDesc.Count > 0)
        {
            await context.SaveChangesAsync(ct);
        }
    }

    private async Task SeedGameImagesIfEmptyAsync(GamestoreContext context, CancellationToken ct)
    {
        var assetsDir = assetStorage.GetAssetsRoot();
        if (!Directory.Exists(assetsDir)) return;

        var gameIdsWithImages = await context.GameImages
            .AsNoTracking()
            .Select(i => i.GameId)
            .Distinct()
            .ToHashSetAsync(ct);

        var gamesMissingImages = await context.Games
            .AsNoTracking()
            .Where(g => !gameIdsWithImages.Contains(g.Id))
            .Select(g => new { g.Id, g.Title })
            .ToListAsync(ct);

        if (gamesMissingImages.Count == 0) return;

        var titleToPrefix = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Cyberpunk 2077"] = "cyberpunk",
            ["The Witcher 3"] = "twc",
            ["Monster Hunter Wilds"] = "mhw",
            ["Resident Evil 4"] = "re4"
        };

        var extToMime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png",
            [".webp"] = "image/webp",
            [".gif"] = "image/gif"
        };

        var added = false;
        foreach (var game in gamesMissingImages)
        {
            var gameFolder = assetStorage.GetGameFolderPath(game.Id, game.Title);
            List<string> files;
            if (Directory.Exists(gameFolder))
            {
                files = Directory.GetFiles(gameFolder)
                    .Where(f => extToMime.ContainsKey(Path.GetExtension(f)))
                    .OrderBy(f => f, StringComparer.OrdinalIgnoreCase)
                    .ToList();
            }
            else if (titleToPrefix.TryGetValue(game.Title, out var prefix))
            {
                files = Directory.GetFiles(assetsDir, $"{prefix}*.*", SearchOption.AllDirectories)
                    .Where(f => extToMime.ContainsKey(Path.GetExtension(f)))
                    .OrderBy(f => f, StringComparer.OrdinalIgnoreCase)
                    .ToList();
            }
            else
            {
                continue;
            }

            var now = DateTime.UtcNow;
            for (var idx = 0; idx < files.Count; idx++)
            {
                var filePath = files[idx];
                var ext = Path.GetExtension(filePath);
                context.GameImages.Add(new GameImage
                {
                    GameId = game.Id,
                    FileName = Path.GetFileName(filePath),
                    ContentType = extToMime[ext],
                    ImageData = await File.ReadAllBytesAsync(filePath, ct),
                    IsPrimary = idx == 0,
                    SortOrder = idx,
                    CreatedAt = now
                });
                added = true;
            }
        }

        if (added)
        {
            await context.SaveChangesAsync(ct);
        }
    }
}
