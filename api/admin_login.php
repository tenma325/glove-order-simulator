<?php
require __DIR__ . '/bootstrap.php';
$data = request_json();
global $config;
$password = $data['password'] ?? '';
$hash = $config['admin']['password_hash'] ?? '';
$plain = $config['admin']['password_plain'] ?? '';
$validPassword = ($hash && password_verify($password, $hash)) || ($plain && hash_equals($plain, $password));
if (($data['id'] ?? '') !== $config['admin']['id'] || !$validPassword) {
    json_response(['ok' => false, 'error' => 'Invalid credentials'], 401);
}
if (session_status() !== PHP_SESSION_ACTIVE) session_start();
$token = bin2hex(random_bytes(24));
$_SESSION['admin_token'] = $token;
json_response(['ok' => true, 'token' => $token]);
?>
