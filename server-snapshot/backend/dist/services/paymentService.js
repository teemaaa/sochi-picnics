"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentService = void 0;
const crypto_1 = __importDefault(require("crypto"));
class PaymentService {
    static prodamusUrl = process.env.PRODAMUS_URL || 'https://demo.payform.ru';
    static prodamusSecret = process.env.PRODAMUS_SECRET || '';
    /**
     * Generates a payment URL for Prodamus checkout
     */
    static generatePaymentUrl(params) {
        const isMock = !this.prodamusSecret || this.prodamusSecret === 'demo_secret';
        if (isMock) {
            // In mock/demo mode, we generate an internal mock payment link or demo page
            return `/api/payments/mock-checkout?orderId=${encodeURIComponent(params.orderId)}&amount=${params.amountRub}`;
        }
        // Build URL query params for real Prodamus gateway
        const query = new URLSearchParams({
            do: 'link',
            order_id: params.orderId,
            customer_extra: params.customerName,
            sum: params.amountRub.toString(),
            currency: 'rub',
            urlSuccess: `${process.env.APP_URL || 'http://localhost:4100'}/?payment_success=true&orderId=${params.orderId}`,
            urlReturn: `${process.env.APP_URL || 'http://localhost:4100'}/?payment_cancel=true&orderId=${params.orderId}`,
        });
        if (params.customerEmail)
            query.set('customer_email', params.customerEmail);
        if (params.customerPhone)
            query.set('customer_phone', params.customerPhone);
        // Compute Hmac signature if secret is provided
        if (this.prodamusSecret) {
            const signature = crypto_1.default
                .createHmac('sha256', this.prodamusSecret)
                .update(query.toString())
                .digest('hex');
            query.set('signature', signature);
        }
        return `${this.prodamusUrl}?${query.toString()}`;
    }
    /**
     * Verifies incoming webhook from Prodamus
     */
    static verifyWebhookSignature(data, signature) {
        if (!this.prodamusSecret || this.prodamusSecret === 'demo_secret') {
            return true; // Auto-pass in demo/development mode
        }
        try {
            const sortedKeys = Object.keys(data).sort();
            const stringToSign = sortedKeys.map(k => `${k}=${data[k]}`).join('&');
            const expectedSignature = crypto_1.default
                .createHmac('sha256', this.prodamusSecret)
                .update(stringToSign)
                .digest('hex');
            return signature === expectedSignature;
        }
        catch (err) {
            console.error('Error verifying Prodamus signature:', err);
            return false;
        }
    }
}
exports.PaymentService = PaymentService;
