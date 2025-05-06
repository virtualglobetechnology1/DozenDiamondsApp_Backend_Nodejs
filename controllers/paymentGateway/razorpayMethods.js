const Razorpay = require('razorpay');
const { errorResponse, successResponse, InternalServerError } = require('../errorhandler/responseHandler');
const crypto = require('crypto');
const { dd_subscriptions } = require('../../models/transactions/ddSubscribtionModel');
const { convertToUnits } = require('../reuse/conversion');
const { Sequelize, Op } = require('sequelize');
const   moment = require('moment');
// const razorpay = new Razorpay({
//     key_id: 'rzp_live_asEhMW1JKqF44m',
//     key_secret: 'SCinNcwo5AcRP3GhVBmHB3o1',
// });

const razorpay = new Razorpay({
    // key_id: 'rzp_test_q7aB5O2oetukBz',
    key_id:'rzp_live_obtwaSdefyy35Y',
    key_secret:'9eCjO00YKFqG7TDiIwWcVGrc',
    // key_secret: 'jcEo2iDzKAY9vRyLm3u9ITjF',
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
            amount: amount , // Amount in paise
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
             console.log(planId,userId)
        // Create a Razorpay subscription
        const subscription = await razorpay.subscriptions.create({
            plan_id: planId,
            total_count: 5, 
            customer_notify: 1,
            notes: {
                customer_id: userId,    // Store customer ID (userId) in Razorpay notes
                description: "User subscribed to a plan"
            }
        });

        console.log("subscription", subscription)

        const createdAt = new Date(subscription.created_at * 1000);

        // Create a new subscription record in your database
        await dd_subscriptions.create({
            reg_id: userId,                          // User's ID (from your system)
            razorpay_subscription_id: subscription.id,   // Razorpay subscription ID
            razorpay_plan_id: subscription.plan_id,      // Razorpay plan ID
            status: subscription.status,                          // Default status
            payment_issue_flag: false,                // No payment issue initially
            last_payment_failed_at: null,             // No payment failure at the moment
            next_billing_at: null,                    // You can calculate this if needed
            created_at: createdAt,                    // Map the creation time
        });

        console.log('Subscription created successfully:', subscription);
        return successResponse(res, 200, 'Subscription created successfully:', subscription);
    } catch (error) {
        console.error(error);
        return errorResponse(res, new InternalServerError('Subscription creation failed'), req.url);
    }
}


const verfiysubscribeUser = async(req,res) =>{
    try {
        const userId = convertToUnits(req.params.id)
        const subscriptionId = req.body.subscription_id

        if (!subscriptionId) {
            return res.status(400).json({ message: "Subscription ID is required" });
          }

          const subscription = await razorpay.subscriptions.fetch(subscriptionId);
       console.log(subscription,"subscription")
          await dd_subscriptions.update({ status: subscription.status }, {
            where: {
              razorpay_subscription_id: subscriptionId,
              reg_id: subscription?.notes?.customer_id
            }
          });

          return successResponse(res, 200, 'Subscription created successfully:', subscription);
    } catch (error) {
        console.error(error);
        return errorResponse(res, new InternalServerError('Subscription creation failed' ,500 ,'Subscription creation failed'), req.url);
    }
}


const getUsersToNotifyForSubscriptionExpiry = async () => {
  try {
    const today = moment().startOf('day').toDate();
    const sevenDaysFromNow = moment().add(7, 'days').endOf('day').toDate();
    console.log('Today:', today, '7 days later:', sevenDaysFromNow);
    const users = await dd_subscriptions.findAll({
        attributes: ['reg_id', 'created_at', 'razorpay_subscription_id'],
        where: {
            status: 'created',
            [Op.and]: [
              Sequelize.where(
                Sequelize.literal(`DATE_ADD(created_at, INTERVAL 30 DAY)`),
                { [Op.gte]: today }
              ),
              Sequelize.where(
                Sequelize.literal(`DATE_ADD(created_at, INTERVAL 30 DAY)`),
                { [Op.lte]: sevenDaysFromNow }
              )
            ]
          },
        distinct: true,
        raw: true
      });

    console.log('Unique Razorpay Subscription IDs to notify for expiry:', users.length);

    return users;
  } catch (error) {
    console.error(error);
    return errorResponse(res, new InternalServerError('Failed to fetch subscription expiry notifications', 500, 'An error occurred while fetching the subscriptions.'), req.url);
  }
}
module.exports = { getPlanDetails, createRazorpayOrder, verifyRazorpayPayment, createSubscriptionPlan ,verfiysubscribeUser ,getUsersToNotifyForSubscriptionExpiry}
