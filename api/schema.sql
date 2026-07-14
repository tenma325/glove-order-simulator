CREATE TABLE IF NOT EXISTS order_sequences (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  current_value INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id VARCHAR(20) NOT NULL UNIQUE,
  status VARCHAR(30) NOT NULL DEFAULT '新規受付',
  customer_name VARCHAR(120) NOT NULL,
  customer_email VARCHAR(255) NOT NULL,
  customer_tel VARCHAR(60) NOT NULL,
  customer_postal VARCHAR(30) NULL,
  customer_address TEXT NULL,
  customer_note TEXT NULL,
  design_json JSON NOT NULL,
  price_json JSON NOT NULL,
  total_price INT UNSIGNED NOT NULL,
  preview_path VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_order_status (status),
  INDEX idx_created_at (created_at),
  INDEX idx_customer_email (customer_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
