const express = require("express");

const subscriptionRoutes = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { initiatRazorpayOrder, razorpayVerifyOrder } = require("../../controllers/payment-gateway/razorpayController")
const { getPlanDetails, createSubscriptionPlan } = require("../../controllers/payment-gateway/razorpayMethods");
const { razorpayWebHook } = require("../../controllers/payment-gateway/razorpayWebHookController");


// subscriptionRoutes.get("/user/:id/subscribe", async (req, res) => {
//     // const { userId, planId } = req.query;
//     // const subscription = await createSubscription(userId, "plan_PDctIf0b5dk4BA");

//     // res.render('subscribe', {
//     //     key_id: 'rzp_test_lfbxeiYjYCZ1E6',
//     //     subscriptionId: subscription.id,
//     // });
//     res.render('payment');
// })
subscriptionRoutes.post("/user/:id/subscribe", auth, isAuthenticated, createSubscriptionPlan)
subscriptionRoutes.get("/user/:id/plane-details", getPlanDetails)
subscriptionRoutes.post("/user/:id/create-order", initiatRazorpayOrder)
subscriptionRoutes.post("/user/:id/verify-payment", razorpayVerifyOrder)
subscriptionRoutes.post("/webhook", razorpayWebHook)
module.exports = subscriptionRoutes