"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentsRouter = void 0;
const express_1 = require("express");
const database_js_1 = require("../db/database.js");
const paymentService_js_1 = require("../services/paymentService.js");
exports.paymentsRouter = (0, express_1.Router)();
// Prodamus Webhook endpoint
exports.paymentsRouter.post('/prodamus-webhook', (req, res) => {
    try {
        const signature = req.headers['x-signature'] || req.body.signature || '';
        const payload = req.body;
        console.log('Received Prodamus webhook:', payload);
        const isValid = paymentService_js_1.PaymentService.verifyWebhookSignature(payload, signature);
        if (!isValid) {
            console.warn('Invalid Prodamus signature received');
            return res.status(400).send('Invalid signature');
        }
        const orderId = payload.order_id || payload.order_num;
        const paymentStatus = payload.payment_status || payload.status;
        if (orderId && (paymentStatus === 'success' || paymentStatus === 'paid')) {
            const booking = database_js_1.db.prepare('SELECT * FROM bookings WHERE prodamus_order_id = ?').get(orderId);
            if (booking) {
                database_js_1.db.prepare("UPDATE bookings SET payment_status = 'paid' WHERE id = ?").run(booking.id);
                console.log(`Booking #${booking.id} verified and marked as paid via Prodamus.`);
            }
        }
        return res.status(200).send('OK');
    }
    catch (error) {
        console.error('Prodamus webhook error:', error);
        return res.status(500).send('Internal Server Error');
    }
});
// Mock checkout page for testing Prodamus in browser
exports.paymentsRouter.get('/mock-checkout', (req, res) => {
    const { orderId, amount } = req.query;
    res.send(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Prodamus Тестовая Оплата</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #0D0F12; color: #fff; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
          .card { background: #181A1E; border: 1px solid #D4AF37; border-radius: 16px; padding: 32px; max-width: 400px; width: 90%; text-align: center; }
          h2 { color: #D4AF37; margin-bottom: 8px; }
          .price { font-size: 32px; font-weight: bold; margin: 20px 0; color: #2ECC71; }
          button { background: linear-gradient(135deg, #D4AF37 0%, #AA7C11 100%); color: #000; font-weight: bold; border: none; padding: 14px 28px; border-radius: 12px; font-size: 16px; cursor: pointer; width: 100%; margin-top: 10px; }
          .cancel { background: #333; color: #aaa; margin-top: 10px; }
        </style>
      </head>
      <body>
        <div class="card">
          <h2>Prodamus Gateway (Тест)</h2>
          <p>Заказ: <code>${orderId}</code></p>
          <div class="price">${amount} ₽</div>
          <button onclick="confirmPayment()">Подтвердить оплату</button>
          <button class="cancel" onclick="window.close()">Отмена</button>
        </div>
        <script>
          function confirmPayment() {
            fetch('/api/payments/prodamus-webhook', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ order_id: '${orderId}', payment_status: 'success' })
            }).then(() => {
              alert('Оплата успешно подтверждена!');
              window.location.href = '/?payment_success=true';
            });
          }
        </script>
      </body>
    </html>
  `);
});
