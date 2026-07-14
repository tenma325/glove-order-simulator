<?php
require __DIR__ . '/bootstrap.php';
$data = request_json();
$customer = $data['customer'] ?? [];
foreach (['customerName', 'email', 'tel'] as $field) {
    if (empty($customer[$field])) json_response(['ok' => false, 'error' => $field . ' is required'], 422);
}
try {
    $pdo = db();
    $orderId = next_order_id($pdo);
    $previewFrontPath = save_preview_image($orderId . '-front', $data['previewImages']['front'] ?? ($data['previewImage'] ?? ''));
    $previewBackPath = save_preview_image($orderId . '-back', $data['previewImages']['back'] ?? '');
    $previewPath = $previewFrontPath;
    $price = $data['price'] ?? ['total' => 0];
    $design = $data['design'] ?? [];
    $stmt = $pdo->prepare("INSERT INTO orders (order_id, status, customer_name, customer_email, customer_tel, customer_postal, customer_address, customer_note, design_json, price_json, total_price, preview_path) VALUES (?, '新規受付', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $stmt->execute([
        $orderId,
        $customer['customerName'],
        $customer['email'],
        $customer['tel'],
        $customer['postal'] ?? '',
        $customer['address'] ?? '',
        $customer['note'] ?? '',
        json_encode($design, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        json_encode($price, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        (int)($price['total'] ?? 0),
        $previewPath,
    ]);
    $order = [
        'orderId' => $orderId,
        'customer' => $customer,
        'price' => $price,
        'design' => $design,
        'previewUrl' => $previewPath,
        'previewFrontUrl' => $previewFrontPath,
        'previewBackUrl' => $previewBackPath,
    ];
    $mailSent = send_order_mail($order);
    json_response([
        'ok' => true,
        'orderId' => $orderId,
        'previewUrl' => $previewPath,
        'previewFrontUrl' => $previewFrontPath,
        'previewBackUrl' => $previewBackPath,
        'mailSent' => $mailSent,
    ]);
} catch (Throwable $e) {
    json_response(['ok' => false, 'error' => 'Could not create order'], 500);
}
?>
