-- Demo data. Requires the pgcrypto extension (created by post_bootstrap as superuser).
-- Demo accounts: alice / alice123, bob / bob123, admin / admin123  (change for anything real)

INSERT INTO users (username, password_hash, full_name, is_admin) VALUES
    ('alice', crypt('alice123', gen_salt('bf', 10)), 'Alice Martin', FALSE),
    ('bob',   crypt('bob123',   gen_salt('bf', 10)), 'Bob Karim',    FALSE),
    ('admin', crypt('admin123', gen_salt('bf', 10)), 'Shop Admin',   TRUE);

INSERT INTO products (name, description, price_cents, stock, initial_stock) VALUES
    ('Laptop 15"',            '15-inch laptop, 16 GB RAM, 512 GB SSD',  89900, 10, 10),
    ('Wireless Mouse',        'Ergonomic 2.4 GHz wireless mouse',        2490, 50, 50),
    ('Mechanical Keyboard',   'Hot-swappable, brown switches',           7990, 25, 25),
    ('27" Monitor',           '1440p IPS, 144 Hz',                      27900, 15, 15),
    ('USB-C Hub',             '7-in-1 hub with HDMI and card reader',    3990, 40, 40),
    ('Noise-Cancelling Headset','Over-ear Bluetooth headset',           12900, 20, 20),
    ('Webcam 1080p',          'Full HD webcam with microphone',          4990, 30, 30),
    ('Limited Edition Mug',   'Only 3 in stock: handy to test stock limits', 1500, 3, 3);
