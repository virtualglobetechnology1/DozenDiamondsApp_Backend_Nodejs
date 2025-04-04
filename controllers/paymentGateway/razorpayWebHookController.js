const { dd_subscriptions } = require('../../models/transactions/ddSubscribtionModel');
const { dd_transactions } = require('../../models/transactions/ddTransactionModel');
const { BadRequestError } = require('../errorhandler/responseHandler');

const handleSubscriptionActivated = async (payload) => {
    const subscriptionId = payload.subscription.entity.id;

    const subscription = await dd_subscriptions.findOne({
        where: { razorpay_subscription_id: subscriptionId }
    });

    if (subscription) {
        subscription.status = 'active';
        await subscription.save();
        console.log("Subscription activated:", subscriptionId);
    }
};
const handleSubscriptionCompleted = async (payload) => {
    const subscriptionId = payload.subscription.entity.id;

    const subscription = await dd_subscriptions.findOne({
        where: { razorpay_subscription_id: subscriptionId }
    });

    if (subscription) {
        subscription.status = 'completed';
        await subscription.save();
        console.log("Subscription completed:", subscriptionId);
    }
};

const handlePaymentFailed = async (payload) => {
    const subscriptionId = payload.subscription.entity.id;
    const paymentId = payload.payment.entity.id;
    const failureReason = payload.payment.entity.error_description || 'Unknown error';

    // Find the subscription
    const subscription = await dd_subscriptions.findOne({
        where: { razorpay_subscription_id: subscriptionId }
    });

    if (subscription) {
        // Log the failed payment in transactions
        subscription.payment_issue_flag = true;
        subscription.last_payment_failed_at = new Date();
        await subscription.save();
        await dd_transactions.create({
            subscription_id: subscription.subscription_id,
            razorpay_payment_id: paymentId,
            amount: payload.payment.entity.amount / 100, // Convert from paise to INR
            currency: payload.payment.entity.currency,
            status: 'failed',
            payment_method: payload.payment.entity.method,
            created_at: new Date()
        });

        console.log(`Payment failed for subscription ${subscriptionId}: ${failureReason}`);

        // Optionally notify the user or set a flag for retry
    }
};

const handleSubscriptionCharged = async (payload) => {
    const subscriptionId = payload.subscription.entity.id;
    const paymentId = payload.payment.entity.id;
    const amount = payload.payment.entity.amount / 100; // Convert from paise to INR

    // Find the subscription
    const subscription = await dd_subscriptions.findOne({
        where: { razorpay_subscription_id: subscriptionId }
    });

    if (subscription) {
        // Update the last charge date
        subscription.last_charged_at = new Date();
        await subscription.save();

        // Log the successful charge in transactions
        await dd_transactions.create({
            subscription_id: subscription.subscription_id,
            razorpay_payment_id: paymentId,
            amount,
            currency: payload.payment.entity.currency,
            status: 'captured',
            payment_method: payload.payment.entity.method,
            created_at: new Date()
        });

        console.log("Subscription charged successfully:", subscriptionId);
    }
};

const razorpayWebHook = async (req, res) => {
    // const secret = "pXH@vqfBnNrJ@5L";
    const secret = "pJ9atunBwPBqg@z";


    const crypto = require('crypto');
    const shasum = crypto.createHmac('sha256', secret);
    shasum.update(JSON.stringify(req.body));
    const signature = shasum.digest('hex');

    if (signature === req.headers['x-razorpay-signature']) {
        const { event, payload } = req.body;
        console.log("event", event)
        console.log("payload", payload)
        // Handle subscription status updates

        switch (event) {
            case 'subscription.activated':
                await handleSubscriptionActivated(payload);
                break;

            //if whole life cycle cpmpleted means whole 12 months subscription completed.
            case 'subscription.completed':
                await handleSubscriptionCompleted(payload);
                break;
            case 'payment.failed':
                await handlePaymentFailed(payload);
                break;
            case "subscription.charged":
                await handleSubscriptionCharged(payload)
                break;
        }

        console.log('Transaction recorded and subscription updated successfully.');

        return successResponse(res, 200, 'Transaction recorded and subscription updated successfully.');
    } else {
        return errorResponse(res, new BadRequestError("Invalid signature", 400, "Invalid signature"));
    }
};


const razorpayOrderWebhook = async (req, res) => {
    const secret = "8mcpXyxk@gR2bhC";
    const crypto = require("crypto");

    const shasum = crypto.createHmac("sha256", secret);
    shasum.update(JSON.stringify(req.body));
    const signature = shasum.digest("hex");

    if (signature === req.headers["x-razorpay-signature"]) {
        const { event, payload } = req.body;

        if (event === "payment.captured") {
            const paymentId = payload.payment.entity.id;

            console.log("paymentId", paymentId)
            console.log("Successfully captured", event, payload)
            // Update transaction status in database
            // await dd_transactions.update(
            //     { status: "captured" },
            //     { where: { razorpay_payment_id: paymentId } }
            // );

            console.log("Transaction recorded and updated successfully.");
            res.json({ status: "ok" });
        }
    } else {
        return errorResponse(res, new BadRequestError("Invalid signature", 400, "Invalid signature"));
    }
};


module.exports = { razorpayWebHook, razorpayOrderWebhook }
