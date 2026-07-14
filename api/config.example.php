<?php
// Copy this file to config.php and update for your rental server.
return [
    'db' => [
        'host' => 'localhost',
        'name' => 'glove_order',
        'user' => 'glove_user',
        'pass' => 'change-this-password',
        'charset' => 'utf8mb4',
    ],
    'mail' => [
        'from' => 'orders@example.com',
        'shop_to' => 'shop@example.com',
        'subject_prefix' => '[グローブオーダー]',
    ],
    'admin' => [
        // Initial demo password is admin123. Change immediately after deployment.
        'id' => 'admin',
        // Preferred for production: set this to password_hash('new-password', PASSWORD_DEFAULT).
        'password_hash' => '',
        // Demo fallback only. Remove this in production after setting password_hash.
        'password_plain' => 'admin123',
    ],
    'app' => [
        'base_url' => '',
        'upload_dir' => __DIR__ . '/../uploads/orders',
    ],
];
