CREATE DATABASE stationery_db;

USE stationery_db;

CREATE TABLE stationery (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    management_code VARCHAR(20) NOT NULL UNIQUE,
    maker_name VARCHAR(100),
    name VARCHAR(100) NOT NULL,
    product_code VARCHAR(50),
    price INT UNSIGNED NOT NULL,
    stock INT UNSIGNED NOT NULL,
    warning_stock INT UNSIGNED NOT NULL DEFAULT 5,
    category VARCHAR(50) DEFAULT '未分類',
    deleted_at DATETIME DEFAULT NULL
);

CREATE TABLE user (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    is_administrator BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE history (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    item_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    operation VARCHAR(50) NOT NULL,
    quantity INT,
    before_stock INT UNSIGNED DEFAULT 0,               -- 追加: 処理前在庫 (SC-05)
    after_stock INT UNSIGNED DEFAULT 0,                -- 追加: 処理後在庫 (SC-05)
    detail_text TEXT,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (item_id) REFERENCES stationery(id),
    FOREIGN KEY (user_id) REFERENCES user(id)
);
