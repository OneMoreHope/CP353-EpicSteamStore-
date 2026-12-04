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
    "wallet_balance" money NOT NULL DEFAULT 0,
    "password_hash" varchar(255) NOT NULL DEFAULT ''
);

CREATE TABLE "games" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "title" varchar(150) NOT NULL,
    "genre" varchar(50) NOT NULL,
    "price" money NOT NULL,
    "publisher_id" integer NOT NULL REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE
);

CREATE TABLE "user_games" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" integer NOT NULL REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "game_id" integer NOT NULL REFERENCES "games" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "acquired_at" timestamp NOT NULL,
    UNIQUE ("user_id", "game_id")
);

CREATE TABLE "orders" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" integer NOT NULL REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "game_id" integer NOT NULL REFERENCES "games" ("id") DEFERRABLE INITIALLY IMMEDIATE,
    "purchased_price" money NOT NULL,
    "purchased_at" timestamp NOT NULL,
    "status" integer NOT NULL DEFAULT 1
);

CREATE TABLE "game_images" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "game_id" integer NOT NULL REFERENCES "games" ("id") ON DELETE CASCADE,
    "file_name" varchar(255) NOT NULL,
    "content_type" varchar(100) NOT NULL,
    "image_data" bytea NOT NULL,
    "is_primary" boolean NOT NULL DEFAULT false,
    "sort_order" integer NOT NULL DEFAULT 0,
    "created_at" timestamp NOT NULL DEFAULT LOCALTIMESTAMP
);

CREATE INDEX "idx_game_images_game_id" ON "game_images" ("game_id", "sort_order", "id");

-- Insert Test Data
INSERT INTO users (username, role, wallet_balance) VALUES
('gamer_john', 'customer', 1500.00),
('gamer_mary', 'customer', 500.00),
('cd_projekt', 'publisher', 0.00),
('capcom_dev', 'publisher', 0.00);

INSERT INTO games (title, genre, price, publisher_id) VALUES
('Cyberpunk 2077', 'RPG', 1200.00, 3),
('The Witcher 3', 'RPG', 600.00, 3),
('Monster Hunter Wilds', 'Action', 1800.00, 4),
('Resident Evil 4', 'Horror', 1000.00, 4);

--สมมติว่า gamer_john ซื้อ The Witcher 3 ไปแล้ว (order 1, ยังคืนเงินได้)
-- และซื้อ Resident Evil 4 เมื่อ 30 วันก่อน (order 2, เกิน 14 วัน คืนเงินไม่ได้)
INSERT INTO orders (user_id, game_id, purchased_price, purchased_at, status) VALUES
(1, 2, 600.00, LOCALTIMESTAMP, 1),
(1, 4, 1000.00, LOCALTIMESTAMP - INTERVAL '30 days', 1);

INSERT INTO user_games (user_id, game_id, acquired_at) VALUES
(1, 2, LOCALTIMESTAMP),
(1, 4, LOCALTIMESTAMP - INTERVAL '30 days');

-- กำหนดสิทธิ์ให้ testuser (ป้องกัน Permission Denied หากสร้างตารางด้วย user postgres)
GRANT USAGE ON SCHEMA public TO testuser;
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public TO testuser;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO testuser;

