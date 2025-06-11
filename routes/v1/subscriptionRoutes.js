const express = require("express");

const subscriptionRoutes = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const {
  initiatRazorpayOrder,
  razorpayVerifyOrder,
  createOneTimeOrder,
  getAllSubscriptionPlans,
  createPlanSubscription,
  getRazorPayPlaneDetails,
  getUserSubscriptionDetails,
} = require("../../controllers/paymentGateway/razorpayController");
const {
  getPlanDetails,
  createSubscriptionPlan,
  verfiysubscribeUser,
} = require("../../controllers/paymentGateway/razorpayMethods");
const {
  razorpayWebHook,
  razorpayOrderWebhook,
} = require("../../controllers/paymentGateway/razorpayWebHookController");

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
subscriptionRoutes.post(
  "/user/:id/subscribe",
  auth,
  isAuthenticated,
  createSubscriptionPlan
);
// subscriptionRoutes.post("/user/:id/plane-details", getPlanDetails)
subscriptionRoutes.get(
  "/user/:id/subscription-plans",
  auth,
  isAuthenticated,
  getAllSubscriptionPlans
);

subscriptionRoutes.post(
  "/user/:id/verfiysubscribe",
  auth,
  isAuthenticated,
  verfiysubscribeUser
);
subscriptionRoutes.post(
  "/user/:id/create-order",
  auth,
  isAuthenticated,
  initiatRazorpayOrder
);

subscriptionRoutes.get(
   "/user/:id/get-subscription-details",
   auth,
    isAuthenticated,
    getUserSubscriptionDetails
);

subscriptionRoutes.post("/order/webhook", razorpayOrderWebhook);
subscriptionRoutes.post(
  "/user/:id/verify-payment",
  auth,
  isAuthenticated,
  razorpayVerifyOrder
);

// subscriptionRoutes.post("/user/:id/create-order", createOneTimeOrder)
subscriptionRoutes.post("/webhook", razorpayWebHook);

subscriptionRoutes.post("/createPlan",createPlanSubscription) 

subscriptionRoutes.post("/getPlanDetails",getRazorPayPlaneDetails)



module.exports = subscriptionRoutes;
