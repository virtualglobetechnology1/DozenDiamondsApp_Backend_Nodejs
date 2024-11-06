const { dd_subscriptions } = require('../../models/transactions/ddSubscribtionModel');
const { dd_transactions } = require('../../models/transactions/ddTransactionModel');

const razorpayWebHook = async (req, res) => {
    const secret = "pXH@vqfBnNrJ@5L";
    const crypto = require('crypto');
    const shasum = crypto.createHmac('sha256', secret);
    shasum.update(JSON.stringify(req.body));
    const signature = shasum.digest('hex');

    if (signature === req.headers['x-razorpay-signature']) {
        const { event, payload } = req.body;
        // Handle subscription status updates
        if (event === 'subscription.charged') {
            const subscriptionId = payload.subscription.entity.id;
            const paymentId = payload.payment.entity.id;
            const amount = payload.payment.entity.amount / 100; // Razorpay amount is in paise, converting to rupees
            const currency = payload.payment.entity.currency;
            const paymentMethod = payload.payment.entity.method; // e.g., card, netbanking
            const paymentStatus = payload.payment.entity.status;


            console.log("subscriptionId", subscriptionId)
            console.log("paymentId", paymentId)
            console.log("amount", amount)
            console.log("currency", currency)
            console.log("paymentMethod", paymentMethod)
            console.log("paymentStatus", paymentStatus)
            // Update your subscription record in the database

            // Find the subscription record
            const subscription = await dd_subscriptions.findOne({
                where: { razorpay_subscription_id: subscriptionId }
            });

            console.log("subscription", subscription)

            if (!subscription) {
                console.error('Subscription not found in database');
                return res.status(404).json({ error: 'Subscription not found' });
            }

            // Update the subscription's last charge date if payment was successful
            if (paymentStatus === 'captured') {
                subscription.last_charged_at = new Date();
                await subscription.save();
            }

            // Create a transaction log entry
            const isTransactionCreated = await dd_transactions.create({
                subscription_id: subscription.subscription_id,
                razorpay_payment_id: paymentId,
                amount,
                currency,
                status: paymentStatus,
                payment_method: paymentMethod,
                created_at: new Date()
            });
            console.log("isTransactionCreated", isTransactionCreated);
            // e.g., mark as charged, log the payment, etc.
        }
        console.log('Transaction recorded and subscription updated successfully.');

        res.json({ status: 'ok' });
    } else {
        res.status(400).send('Invalid signature');
    }
};

module.exports = { razorpayWebHook }
