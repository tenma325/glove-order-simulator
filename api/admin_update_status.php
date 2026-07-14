<?php
require __DIR__ . '/bootstrap.php';
require_admin();
$data = request_json();
$allowed = ['新規受付', '入金確認済み', '製作中', '検品中', '発送済み', 'キャンセル'];
if (empty($data['orderId']) || !in_array($data['status'] ?? '', $allowed, true)) {
    json_response(['ok' => false, 'error' => 'Invalid status update'], 422);
}
try {
    $stmt = db()->prepare("UPDATE orders SET status = ? WHERE order_id = ?");
    $stmt->execute([$data['status'], $data['orderId']]);
    json_response(['ok' => true]);
} catch (Throwable $e) {
    json_response(['ok' => false, 'error' => 'Could not update status'], 500);
}
?>
