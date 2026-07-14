<?php
require __DIR__ . '/bootstrap.php';
try {
    json_response(['ok' => true, 'nextOrderId' => peek_next_order_id(db())]);
} catch (Throwable $e) {
    json_response(['ok' => false, 'nextOrderId' => 'ORD-000001', 'error' => 'DB unavailable'], 503);
}
?>
