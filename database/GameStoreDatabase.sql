-- 1. สร้าง Role และ Database (รันด้วยสิทธิ postgres admin)
DROP DATABASE IF EXISTS gamestore;
DROP ROLE IF EXISTS testuser;

CREATE ROLE testuser LOGIN ENCRYPTED PASSWORD '1234';
CREATE DATABASE gamestore OWNER testuser;

-- ==========================================================
-- 2. สร้างตารางและข้อมูลทดสอบ (อย่าลืมสลับไป Connect ด้วย user 'testuser' ก่อนรัน!)
-- ==========================================================

CREATE TABLE "users" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "username" varchar(100) NOT NULL,
    "role" varchar(20) NOT NULL DEFAULT 'customer',
    "wallet_balance" numeric(12,2) NOT NULL DEFAULT 0.00,
    "password_hash" varchar(255) NOT NULL DEFAULT '',
    CONSTRAINT "chk_users_role" CHECK ("role" IN ('customer', 'publisher')),
    CONSTRAINT "chk_users_wallet_nonnegative" CHECK ("wallet_balance" >= 0)
);

CREATE UNIQUE INDEX "uq_users_username_lower" ON "users" (LOWER("username"));

CREATE TABLE "games" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "title" varchar(150) NOT NULL,
    "description" varchar(500) NOT NULL DEFAULT '',
    "price" numeric(12,2) NOT NULL,
    "publisher_id" integer NOT NULL REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    CONSTRAINT "chk_games_price_nonnegative" CHECK ("price" >= 0)
);

CREATE INDEX "idx_games_publisher_id" ON "games" ("publisher_id");

CREATE TABLE "genres" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "name" varchar(50) NOT NULL
);

CREATE UNIQUE INDEX "uq_genres_name_lower" ON "genres" (LOWER("name"));

CREATE TABLE "game_genres" (
    "game_id" integer NOT NULL REFERENCES "games" ("id") ON DELETE CASCADE,
    "genre_id" integer NOT NULL REFERENCES "genres" ("id") ON DELETE CASCADE,
    "sort_order" integer NOT NULL DEFAULT 0,
    PRIMARY KEY ("game_id", "genre_id")
);

CREATE INDEX "idx_game_genres_genre_id" ON "game_genres" ("genre_id", "game_id");

CREATE TABLE "user_games" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" integer NOT NULL REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "game_id" integer NOT NULL REFERENCES "games" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "acquired_at" timestamp with time zone NOT NULL DEFAULT NOW(),
    UNIQUE ("user_id", "game_id")
);

CREATE INDEX "idx_user_games_user_id" ON "user_games" ("user_id");

CREATE TABLE "orders" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" integer NOT NULL REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "game_id" integer NOT NULL REFERENCES "games" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "purchased_price" numeric(12,2) NOT NULL,
    "purchased_at" timestamp with time zone NOT NULL DEFAULT NOW(),
    "status" integer NOT NULL DEFAULT 1,
    CONSTRAINT "chk_orders_price_and_status" CHECK ("purchased_price" >= 0 AND "status" IN (1, 2))
);

CREATE INDEX "idx_orders_user_id_purchased_at" ON "orders" ("user_id", "purchased_at" DESC);
CREATE INDEX "idx_orders_game_id" ON "orders" ("game_id");

CREATE TABLE "game_images" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "game_id" integer NOT NULL REFERENCES "games" ("id") ON DELETE CASCADE,
    "file_name" varchar(255) NOT NULL,
    "content_type" varchar(100) NOT NULL,
    "image_data" bytea NOT NULL,
    "is_primary" boolean NOT NULL DEFAULT false,
    "sort_order" integer NOT NULL DEFAULT 0,
    "created_at" timestamp with time zone NOT NULL DEFAULT NOW()
);

CREATE INDEX "idx_game_images_game_id" ON "game_images" ("game_id", "sort_order", "id");
CREATE UNIQUE INDEX "uq_game_images_primary" ON "game_images" ("game_id") WHERE "is_primary" = true;

-- Insert Test Data (Demo password for all seeded users: 1234)
INSERT INTO users (username, role, wallet_balance, password_hash) VALUES
('gamer_john', 'customer', 1500.00, 'pbkdf2$100000$KUSb7DCo1OIQJ9B0irvMqw==$UJo7dzKljnpjUnNmXZ8hkqv1v3oduj4xny0n6Y1814Q='),
('gamer_mary', 'customer', 500.00,  'pbkdf2$100000$oK0M41LW8GqLUH2jVbUbFQ==$ao5aCI2rFXh2XQgvhMIpF8QHdAOG5dyjlFqzMmj93tE='),
('cd_projekt', 'publisher', 0.00,   'pbkdf2$100000$bb6D5/USgk6eMiQPG1rBvw==$UiKvUNAWkQXgDS79EbGWJ19THmcPr53VEslL0t7AtB0='),
('capcom_dev', 'publisher', 0.00,   'pbkdf2$100000$J9YHIJZNPzzvH89S5r4/wg==$Woi1cEIQ4l8FHaQ8NXOhl3EUUZ+8MPafHN/Dw9N5KYk=');

INSERT INTO genres (name) VALUES
('RPG'),
('Action'),
('Horror');

INSERT INTO games (title, description, price, publisher_id) VALUES
('Cyberpunk 2077', 'Explore the megalopolis of Night City in a story-driven open-world RPG packed with cyberware, builds, and branching missions.', 1200.00, 3),
('The Witcher 3', 'Track monsters for coin across war-torn kingdoms in a massive dark-fantasy RPG with meaningful story consequences.', 600.00, 3),
('Monster Hunter Wilds', 'Hunt colossal beasts across dynamic ecosystems, forge masterwork gear from fallen foes, and master 14 weapon classes.', 1800.00, 4),
('Resident Evil 4', 'Survive relentless bioterror and scarce resources in a tense modern survival-horror campaign rebuilt from the ground up.', 1000.00, 4);

INSERT INTO game_genres (game_id, genre_id, sort_order) VALUES
(1, 1, 0),
(2, 1, 0),
(3, 2, 0),
(4, 3, 0);

-- gamer_john bought The Witcher 3 today (order 1, refundable) and Resident Evil 4 30 days ago (order 2, expired)
INSERT INTO orders (user_id, game_id, purchased_price, purchased_at, status) VALUES
(1, 2, 600.00, NOW(), 1),
(1, 4, 1000.00, NOW() - INTERVAL '30 days', 1);

INSERT INTO user_games (user_id, game_id, acquired_at) VALUES
(1, 2, NOW()),
(1, 4, NOW() - INTERVAL '30 days');

-- Grant permissions to testuser
GRANT USAGE ON SCHEMA public TO testuser;
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public TO testuser;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO testuser;
