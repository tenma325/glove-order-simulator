<?php
require __DIR__ . '/bootstrap.php';
require_admin();
try {
    $stmt = db()->query("SELECT * FROM orders ORDER BY created_at DESC LIMIT 200");
    $orders = [];
    while ($row = $stmt->fetch()) {
        $orders[] = [
            'orderId' => $row['order_id'],
            'status' => $row['status'],
            'customer' => [
                'customerName' => $row['customer_name'],
                'email' => $row['customer_email'],
                'tel' => $row['customer_tel'],
                'postal' => $row['customer_postal'],
                'address' => $row['customer_address'],
                'note' => $row['customer_note'],
            ],
            'design' => json_decode($row['design_json'], true),
            'price' => json_decode($row['price_json'], true),
            'total' => (int)$row['total_price'],
            'previewUrl' => $row['preview_path'],
            'previewFrontUrl' => $row['preview_path'],
            'previewBackUrl' => $row['preview_path'] ? preg_replace('/-front\.png$/', '-back.png', $row['preview_path']) : null,
            'createdAt' => $row['created_at'],
        ];
    }
    json_response(['ok' => true, 'orders' => $orders]);
} catch (Throwable $e) {
    json_response(['ok' => false, 'error' => 'Could not load orders'], 500);
}
?>
