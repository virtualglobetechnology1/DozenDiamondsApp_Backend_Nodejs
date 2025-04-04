const Razorpay = require('razorpay');
const { errorResponse, successResponse, InternalServerError } = require('../errorhandler/responseHandler');
const crypto = require('crypto');
const { dd_subscriptions } = require('../../models/transactions/ddSubscribtionModel');
const { convertToUnits } = require('../reuse/conversion');
// const razorpay = new Razorpay({
//     key_id: 'rzp_live_asEhMW1JKqF44m',
//     key_secret: 'SCinNcwo5AcRP3GhVBmHB3o1',
// });

const razorpay = new Razorpay({
    key_id: 'rzp_test_q7aB5O2oetukBz',
    key_secret: 'jcEo2iDzKAY9vRyLm3u9ITjF',
});

const getPlanDetails = async (planId) => {
    try {
        const plan = await razorpay.plans.fetch(planId);
        console.log(plan);
        return plan
    } catch (error) {
        console.error("Error fetching plan details:", error);
    }
}

const createRazorpayOrder = async (amount, currency) => {
    try {
        const options = {
            amount: amount * 100, // Amount in paise
            currency: currency,
            receipt: `receipt_order_${Date.now()}`, // Unique receipt ID
            payment_capture: 1 // Auto-capture payment
        };

        // Create order
        const order = await razorpay.orders.create(options);
        // console.log("orders", order)
        return order; // Return the created order object
    } catch (error) {
        console.error('Error creating order:', error);
        throw new Error('Failed to create order'); // Handle error appropriately
    }
}
const verifyRazorpayPayment = async (order_id, payment_id, signature) => {
    const generated_signature = crypto
        .createHmac('sha256', razorpay.key_secret)
        .update(`${order_id}|${payment_id}`)
        .digest('hex');

    return generated_signature === signature;
}

const createSubscriptionPlan = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const planId = req.body.plan_id

        // Create a Razorpay subscription
        const subscription = await razorpay.subscriptions.create({
            plan_id: planId,
            total_count: 2,  // Monthly plan for 1 year
            customer_notify: 1
        });

        // console.log("subscription", subscription)

        await dd_subscriptions.create({
            reg_id: userId,
            razorpay_subscription_id: subscription.id,
            razorpay_plan_id: subscription.plan_id,
            status: 'active',
            // Default status
        });

        console.log('Subscription created successfully:', subscription);
        return successResponse(res, 200, 'Subscription created successfully:', subscription);
    } catch (error) {
        console.error(error);
        return errorResponse(res, new InternalServerError('Subscription creation failed'), req.url);
    }
}

// app.post('/webhook', (req, res) => {
//     const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
//     const crypto = require('crypto');
//     const shasum = crypto.createHmac('sha256', secret);
//     shasum.update(JSON.stringify(req.body));
//     const signature = shasum.digest('hex');

//     if (signature === req.headers['x-razorpay-signature']) {
//         const { event, payload } = req.body;

//         // Handle subscription status updates
//         if (event === 'subscription.charged') {
//             const subscriptionId = payload.subscription.entity.id;
//             // Update your subscription record in the database
//             // e.g., mark as charged, log the payment, etc.
//         }

//         res.json({ status: 'ok' });
//     } else {
//         res.status(400).send('Invalid signature');
//     }
// });


module.exports = { getPlanDetails, createRazorpayOrder, verifyRazorpayPayment, createSubscriptionPlan }
