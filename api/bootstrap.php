<?php
$configFile = __DIR__ . '/config.php';
if (!file_exists($configFile)) {
    $configFile = __DIR__ . '/config.example.php';
}
$config = require $configFile;

function json_response($data, $status = 200) {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function db() {
    static $pdo = null;
    global $config;
    if ($pdo) return $pdo;
    $db = $config['db'];
    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=%s', $db['host'], $db['name'], $db['charset']);
    $pdo = new PDO($dsn, $db['user'], $db['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    return $pdo;
}

function request_json() {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    if (!is_array($data)) json_response(['ok' => false, 'error' => 'Invalid JSON'], 400);
    return $data;
}

function next_order_id(PDO $pdo) {
    $pdo->beginTransaction();
    try {
        $pdo->exec("INSERT INTO order_sequences (id, current_value) VALUES (1, 0) ON DUPLICATE KEY UPDATE id = id");
        $row = $pdo->query("SELECT current_value FROM order_sequences WHERE id = 1 FOR UPDATE")->fetch();
        $next = ((int)$row['current_value']) + 1;
        $stmt = $pdo->prepare("UPDATE order_sequences SET current_value = ? WHERE id = 1");
        $stmt->execute([$next]);
        $pdo->commit();
        return 'ORD-' . str_pad((string)$next, 6, '0', STR_PAD_LEFT);
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

function peek_next_order_id(PDO $pdo) {
    $pdo->exec("INSERT INTO order_sequences (id, current_value) VALUES (1, 0) ON DUPLICATE KEY UPDATE id = id");
    $row = $pdo->query("SELECT current_value FROM order_sequences WHERE id = 1")->fetch();
    $next = ((int)$row['current_value']) + 1;
    return 'ORD-' . str_pad((string)$next, 6, '0', STR_PAD_LEFT);
}

function save_preview_image($orderId, $dataUrl) {
    global $config;
    if (!preg_match('/^data:image\/(png|jpeg);base64,/', $dataUrl, $m)) return null;
    $bytes = base64_decode(substr($dataUrl, strpos($dataUrl, ',') + 1), true);
    if ($bytes === false) return null;
    $dir = $config['app']['upload_dir'];
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    $file = $orderId . '.png';
    file_put_contents($dir . '/' . $file, $bytes);
    $relative = 'uploads/orders/' . $file;
    $baseUrl = rtrim($config['app']['base_url'] ?? '', '/');
    // index.html and uploads/ both live under the document root, so a page-relative
    // path (no leading ../) resolves correctly for both root and subdirectory installs.
    return $baseUrl ? $baseUrl . '/' . $relative : $relative;
}

function send_order_mail($order) {
    global $config;
    $toCustomer = $order['customer']['email'] ?? '';
    $toShop = $config['mail']['shop_to'];
    $subject = $config['mail']['subject_prefix'] . ' ' . $order['orderId'];
    $body = "注文ID: {$order['orderId']}\n" .
        "お名前: " . ($order['customer']['customerName'] ?? '') . "\n" .
        "合計: " . ($order['price']['total'] ?? '') . "円\n\n" .
        "注文内容は管理画面で確認してください。\n";
    $headers = 'From: ' . $config['mail']['from'] . "\r\n" . 'Content-Type: text/plain; charset=UTF-8';
    $sentCustomer = $toCustomer ? @mail($toCustomer, $subject, $body, $headers) : true;
    $sentShop = $toShop ? @mail($toShop, $subject, $body, $headers) : true;
    return $sentCustomer && $sentShop;
}
function bearer_token() {
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    $auth = $headers['Authorization'] ?? $headers['authorization'] ?? $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/Bearer\s+(.+)/', $auth, $m)) return trim($m[1]);
    return '';
}

function require_admin() {
    if (session_status() !== PHP_SESSION_ACTIVE) session_start();
    $token = bearer_token();
    if (!$token || empty($_SESSION['admin_token']) || !hash_equals($_SESSION['admin_token'], $token)) {
        json_response(['ok' => false, 'error' => 'Unauthorized'], 401);
    }
}
?>





