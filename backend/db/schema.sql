-- Distributed Online Shopping Platform — Unified PostgreSQL 16 Schema
-- Compatible with Patroni HA, PgBouncer transaction pooling, XIV Vogue API, and consistency checks.

CREATE TABLE IF NOT EXISTS users (
    id                 SERIAL PRIMARY KEY,
    username           TEXT         UNIQUE,
    full_name          VARCHAR(120) NOT NULL,
    email              VARCHAR(255) UNIQUE NOT NULL,
    password_hash      TEXT         NOT NULL,           -- bcrypt ($2a$/$2b$), checked by the API
    role               VARCHAR(20)  NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    is_admin           BOOLEAN      NOT NULL DEFAULT FALSE,
    preferred_language VARCHAR(10)  NOT NULL DEFAULT 'ENG',
    shipping_address   JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id               SERIAL PRIMARY KEY,
    slug             VARCHAR(160)   UNIQUE NOT NULL DEFAULT ('prod-' || substr(md5(random()::text || clock_timestamp()::text), 1, 12)),
    name             VARCHAR(180)   NOT NULL UNIQUE,
    subtitle         VARCHAR(140)   NOT NULL DEFAULT 'Essential Collection',
    description      TEXT           NOT NULL DEFAULT '',
    category         VARCHAR(30)    NOT NULL DEFAULT 'men' CHECK (category IN ('men', 'women', 'kids')),
    collection_tag   VARCHAR(60)    NOT NULL DEFAULT 'XIV 23-24',
    price            NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    price_cents      INTEGER        NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
    image            TEXT           NOT NULL DEFAULT '',
    gallery          JSONB          NOT NULL DEFAULT '[]'::jsonb,
    colors           JSONB          NOT NULL DEFAULT '[]'::jsonb,
    sizes            JSONB          NOT NULL DEFAULT '["S","M","L","XL"]'::jsonb,
    stock            INTEGER        NOT NULL DEFAULT 25 CHECK (stock >= 0),           -- can never go negative
    initial_stock    INTEGER        NOT NULL DEFAULT 25 CHECK (initial_stock >= 0),   -- used by consistency check
    is_new_this_week BOOLEAN        NOT NULL DEFAULT FALSE,
    is_featured_hero BOOLEAN        NOT NULL DEFAULT FALSE,
    views            INTEGER        NOT NULL DEFAULT 0,
    sold             INTEGER        NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
    id          SERIAL PRIMARY KEY,
    product_id  INTEGER      NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id     INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    author_name VARCHAR(120) NOT NULL,
    rating      INTEGER      NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment     TEXT         NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- The cart lives in the database so the app servers stay stateless.
CREATE TABLE IF NOT EXISTS cart_items (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER     NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
    product_id INTEGER     NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    size       VARCHAR(20) NOT NULL DEFAULT 'M',
    color      VARCHAR(40) NOT NULL DEFAULT 'Default',
    quantity   INTEGER     NOT NULL CHECK (quantity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, product_id, size, color)
);

CREATE TABLE IF NOT EXISTS wishlist_items (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER     NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
    product_id INTEGER     NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS orders (
    id                BIGSERIAL PRIMARY KEY,
    order_number      VARCHAR(40)    UNIQUE NOT NULL DEFAULT ('XIV-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10))),
    user_id           INTEGER        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    idempotency_key   TEXT           NOT NULL DEFAULT ('auto-' || md5(random()::text || clock_timestamp()::text)),
    status            VARCHAR(30)    NOT NULL DEFAULT 'confirmed' CHECK (LOWER(status) IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
    subtotal          NUMERIC(10, 2) NOT NULL DEFAULT 0,
    shipping_cost     NUMERIC(10, 2) NOT NULL DEFAULT 0,
    total             NUMERIC(10, 2) NOT NULL DEFAULT 0,
    total_cents       INTEGER        NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
    shipping_address  JSONB          NOT NULL DEFAULT '{}'::jsonb,
    payment_method    VARCHAR(40)    NOT NULL DEFAULT 'card',
    handled_by_server VARCHAR(80)    NOT NULL DEFAULT 'app1',
    created_at        TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    CONSTRAINT orders_idempotency UNIQUE (user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS order_items (
    id               BIGSERIAL PRIMARY KEY,
    order_id         BIGINT         NOT NULL REFERENCES orders(id)   ON DELETE CASCADE,
    product_id       INTEGER        NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    product_name     VARCHAR(180)   NOT NULL DEFAULT '',
    product_image    TEXT           NOT NULL DEFAULT '',
    size             VARCHAR(20)    NOT NULL DEFAULT 'M',
    color            VARCHAR(40)    NOT NULL DEFAULT 'Default',
    unit_price       NUMERIC(10, 2) NOT NULL DEFAULT 0,
    unit_price_cents INTEGER        NOT NULL DEFAULT 0 CHECK (unit_price_cents >= 0),
    quantity         INTEGER        NOT NULL CHECK (quantity > 0),
    UNIQUE (order_id, product_id, size, color)
);

CREATE TABLE IF NOT EXISTS site_settings (
    key        VARCHAR(80) PRIMARY KEY,
    value      JSONB       NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category   ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_collection ON products(collection_tag);
CREATE INDEX IF NOT EXISTS idx_products_new_week   ON products(is_new_this_week);
CREATE INDEX IF NOT EXISTS idx_reviews_product     ON reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_cart_user           ON cart_items(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_user       ON wishlist_items(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_user         ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_items_order         ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_items_product       ON order_items(product_id);
