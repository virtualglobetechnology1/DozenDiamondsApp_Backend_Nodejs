const express = require("express");

const subscriptionRoutes = express.Router();
const auth = require("../../auth");
const { isAuthenticated ,  } = require("../../controllers/authentication");
const {
  initiatRazorpayOrder,
  razorpayVerifyOrder,
  getAllSubscriptionPlans,
  createPlanSubscription,
  getRazorPayPlaneDetails,
  getUserSubscriptionDetails,
  getFreeSubscription,
} = require("../../controllers/paymentGateway/razorpayController");
const {
  createSubscriptionPlan,
  verfiysubscribeUser,
} = require("../../controllers/paymentGateway/razorpayMethods");
const {
  razorpayWebHook,
  razorpayOrderWebhook,
} = require("../../controllers/paymentGateway/razorpayWebHookController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");

subscriptionRoutes.get("/user/:id/subscribe", async (req, res) => {
  // const { userId, planId } = req.query;
  // const subscription = await createSubscription(userId, "plan_PDctIf0b5dk4BA");

  // res.render('subscribe', {
  //     key_id: 'rzp_test_lfbxeiYjYCZ1E6',
  //     subscriptionId: subscription.id,
  // });
  res.render("payment");
  // res.render('subscribe');
});
subscriptionRoutes.post("/user/subscribe", createSubscriptionPlan);
// subscriptionRoutes.post("/user/:id/plane-details", getPlanDetails)
subscriptionRoutes.get("/user/subscription-plans",checkCurrentTradingMode, getAllSubscriptionPlans);

subscriptionRoutes.get(
  "/user/verfiysubscribe",
  verfiysubscribeUser
);
subscriptionRoutes.post(
  "/user/create-order",
  initiatRazorpayOrder
);

subscriptionRoutes.get(
   "/user/get-subscription-details",
    getUserSubscriptionDetails
);

subscriptionRoutes.post(
   "/user/freeSubscriptions",
   getFreeSubscription 

)

subscriptionRoutes.post("/order/webhook", razorpayOrderWebhook);
subscriptionRoutes.post("/user/verify-payment", razorpayVerifyOrder);

// subscriptionRoutes.post("/user/:id/create-order", createOneTimeOrder)
subscriptionRoutes.post("/webhook", razorpayWebHook);

subscriptionRoutes.post("/createPlan", createPlanSubscription);

subscriptionRoutes.post("/getPlanDetails", getRazorPayPlaneDetails);

module.exports = subscriptionRoutes;
