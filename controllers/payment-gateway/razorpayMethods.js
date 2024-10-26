const Razorpay = require('razorpay');
const { errorResponse, successResponse } = require('../errorhandler/responseHandler');
const crypto = require('crypto')
const razorpay = new Razorpay({
    key_id: 'rzp_test_lfbxeiYjYCZ1E6',
    key_secret: 'jNccURZE6Naxpx0WmfEm3p2U',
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
        console.log("orders", order)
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
module.exports = { getPlanDetails, createRazorpayOrder, verifyRazorpayPayment }
