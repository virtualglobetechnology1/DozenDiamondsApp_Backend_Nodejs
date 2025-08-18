const Razorpay = require("razorpay");

const {
  errorResponse,
  successResponse,
  InternalServerError,
  BadRequestError,
} = require("../errorhandler/responseHandler");
const {
  getPlanDetails,
  createOrder,
  createRazorpayOrder,
  verifyRazorpayPayment,
} = require("./razorpayMethods");
const {
  dd_subscription_plans,
} = require("../../models/subscriptionPlan/ddSubscriptionPlanModels");
const {
  dd_transactions,
} = require("../../models/transactions/ddTransactionModel");
const { convertToUnits } = require("../reuse/conversion");
const {
  dd_razorpay_transactions,
} = require("../../models/transactions/ddRazorpayModel");
const moment = require("moment");
const { dd_user_configurations } = require("../../util/associations");
const { subscribeExpiryQueue } = require("../../checkQueue");
const { dd_user_subscribed_plans } = require("../../models/UserSubscribedPlans/dd_user_subscribed_plans");
const { stat } = require("fs");
const TradingService = require("../../broker/tradingService");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { recreateRealOrdersDueToSubscription } = require("../order/orderMethods");

// const razorpay = new Razorpay({
//     key_id: 'rzp_live_obtwaSdefyy35Y',
//     key_secret: '9eCjO00YKFqG7TDiIwWcVGrc',
// });
const razorpay = new Razorpay({
  key_id: "rzp_test_7xgb6XiL2s3DFC",
  key_secret: "dt7yHp44IXYP4MVbPklyoIWD",
});

const createSubscription = async (userId, planId) => {
  try {
    const subscription = await razorpay.subscriptions.create({
      plan_id: planId,
      customer_notify: 1,
      total_count: 12,
      start_at: Math.floor(Date.now() / 1000) + 60, // Schedule to start 1 minute in the future
    });

    // Store subscription in database
    // await Subscription.create({
    //     userId,
    //     planId,
    //     subscriptionId: subscription.id,
    //     status: subscription.status,
    //     startDate: subscription.current_start,
    //     endDate: subscription.current_end,
    // });

    return subscription;
  } catch (error) {
    console.error("Error creating subscription:", error);
    throw error;
  }
};

const initiatRazorpayOrder = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const planId = req.body.plan_id;
    // Find the plan by ID
    console.log("here is the userId and plan: ", userId, planId);
    const plan = await dd_subscription_plans.findByPk(planId);
    if (!plan) {
      return errorResponse(
        res,
        new BadRequestError("Plan not found", 404, ""),
        req.url
      );
    }

    // Create order using the plan amount
    const order = await createRazorpayOrder(
      plan.subscription_plan_amount,
      "INR"
    ); // Amount should be in paise

    // Insert order details into razorpay_transactions table
    const transaction = await dd_razorpay_transactions.create({
      plan_id: planId,
      razorpay_order_id: order.id,
      amount: plan.subscription_plan_amount,
      currency: "INR",
      receipt_id: order.receipt,
      status: "created",
      reg_id: userId,

    });


    console.log("transaction:", transaction, order);
    return successResponse(res, 200, "Order Created", order);
    // res.json(order);
  } catch (error) {
    console.error("Error creating order:", error);
    return errorResponse(
      res,
      new InternalServerError("Failed to Create Order"),
      req.url
    );
  }
};

const getRazorPayPlaneDetails = async (req, res) => {
  try {
    const { plan_id } = req.body;
    const planeId = "plan_PDctIf0b5dk4BA";
    const planeDetails = await getPlanDetails(plan_id);
    return successResponse(res, 200, "Success", planeDetails);
  } catch (error) {
    return errorResponse(res, 500, error);
  }
};

const razorpayVerifyOrder = async (req, res) => {
  try {
    console.log("req.body", req.body);
    const id = req.userId;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body;
    console.log("req.body", req.body);
    console.log("razorpay_order_id", razorpay_order_id);
    console.log("razorpay_order_id", razorpay_payment_id);
    console.log("razorpay_order_id", razorpay_signature);
    console.log("here is the id: ", id);
    // console.log("req.body", req.body)
    const isValid = await verifyRazorpayPayment(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );

    console.log("isValid", isValid);
    if (!isValid) {
      await dd_razorpay_transactions.update(
        {
          status: "failed",
          error_code: "VERIFICATION_FAILED",
          error_description: "Payment verification failed due to signature mismatch.",
          error_source: "Signature Verification",
          error_step: "Verify Payment",
          updated_at: new Date(),
        },
        { where: { razorpay_order_id } }
      );
      return errorResponse(
        res,
        new BadRequestError(
          "Payment verification failed.",
          400,
          "Please try again later or contact support if the issue persists."
        ),
        req.url
      );
    }

    await dd_razorpay_transactions.update(
      {
        status: "paid",
        payment_id: razorpay_payment_id,
        updated_at: new Date(),
      },
      { where: { razorpay_order_id } }
    );
    const userDetails = await dd_user_configurations.update(
      {
        user_subscription_verified: "ACTIVE",
      },
      {
        where: {
          reg_id: id,
          trading_mode: "REAL"
        },
      }
    );


    const transaction = await dd_razorpay_transactions.findOne({
      where: { razorpay_order_id },
      raw: true,
    });

    const existingPlan = await dd_user_subscribed_plans.findOne({
      where: {
        reg_id: id
      },
      order: [["plan_expiry", "DESC"]],
      raw: true,
    });

    let newPlanStartDate = new Date();

    if (existingPlan && existingPlan.status === 'ACTIVE' && moment(existingPlan.plan_expiry).isAfter(moment())) {
      await dd_user_subscribed_plans.update(
        { status: "RENEWED" },
        { where: { user_subscribed_plan_id: existingPlan?.user_subscribed_plan_id } }
      );
      newPlanStartDate = moment(existingPlan.plan_expiry).toDate();
    } else if (existingPlan && (existingPlan.status == 'EXPIRED' || moment(existingPlan.plan_expiry).isBefore(moment()))) {
      console.log("existingPlan.status", existingPlan)
      await dd_ladders_implementation.update(
        { lad_status: "ACTIVE" },
        {
          where: {
            lad_user_id: id,
            lad_status: "INACTIVE",
            lad_trading_mode: "REAL"
          }
        }
      );

      await recreateRealOrdersDueToSubscription(id);

    } else {
      newPlanStartDate = new Date();
    }

    const planExpiry = moment(newPlanStartDate).add(30, 'days').toDate();

    await dd_user_subscribed_plans.create({
      reg_id: id,
      plan_id: transaction?.plan_id,
      transaction_id: razorpay_payment_id,
      plan_expiry: planExpiry,
      status: "ACTIVE",
      offer_applied_id: null
    });


    const delayUntilExpiry = moment(planExpiry).diff(moment(), 'milliseconds');
    await subscribeExpiryQueue.add(
      "expire-subscribe",
      { reg_id: id },
      {
        delay: delayUntilExpiry,
        attempts: 3,
      }
    )


    res.json({ status: true, message: "Payment verification success." });

  } catch (error) {
    console.log("error", error);
    return errorResponse(
      res,
      new InternalServerError(
        "An unexpected error occurred on the server.",
        500,
        "Please try again later or contact support if the issue persists."
      ),
      req.url
    );
  }
};

const createOneTimeOrder = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const amount = 1000; // Amount in paise (e.g., 10 INR is 1000 paise)

    // Create an order using Razorpay Orders API
    const order = await razorpay.orders.create({
      amount: amount,
      currency: "INR",
      receipt: `receipt_${userId}_${Date.now()}`,
      payment_capture: 1, // Automatically capture the payment after authorization
    });

    // console.log("order", order)
    // Save the order details in the database
    // await dd_transactions.create({
    //     subscription_id: userId,
    //     razorpay_payment_id: order.id,
    //     amount: amount / 100, // Save in rupees
    //     status: 'pending'
    // });

    console.log("Order created successfully:", order);
    return res.status(200).json({
      success: true,
      message: "Order created successfully",
      order: order,
    });
  } catch (error) {
    console.error("Error creating order:", error);
    res.status(500).json({ success: false, message: "Order creation failed" });
  }
};

const getAllSubscriptionPlans = async (req, res) => {
  try {
    const userId = req.userId;
    console.log("userId", userId)
    const tradingMode = req.current_trading_mode;
    console.log("tradingMode", tradingMode)

    if (tradingMode == "REAL") {


      const existingPlan = await dd_user_subscribed_plans.findOne({
        where: { reg_id: userId },
        raw: true,
      });

      if (!existingPlan) {
        const allSubscriptionPlanList = await dd_subscription_plans.findAll({
          where: { isDeletedSubscription: 0 },
        });

        return successResponse(res, 200, "Success", allSubscriptionPlanList);
      }
      const user = {
        broker: "AngelOne",
        userId: userId,
      };

      const traTradingService = new TradingService(user);

      const fundsMargin = await traTradingService.getFundsAndMargin();
      console.log("fundsMargin", fundsMargin);

      const nav = fundsMargin.net;

      let allowedPrice;

      if (nav >= 100 && nav <= 500000) {
        allowedPrice = 30000;
      } else if (nav > 500000 && nav <= 2500000) {
        allowedPrice = 100000;
      } else if (nav > 2500000 && nav <= 5000000) {
        allowedPrice = 300000;
      } else if (nav > 5000000) {
        allowedPrice = 500000;
      } else {
        return successResponse(res, 200, "User NAV is below ₹1,00,000. No plan eligible.", []);
      }

      const filteredPlans = await dd_subscription_plans.findAll({
        where: {
          isDeletedSubscription: 0,
          subscription_plan_amount: allowedPrice,
        },
      });

      return successResponse(res, 200, "Eligible Plan(s)", filteredPlans);

    }
  } catch (error) {
    console.log("error", error);

    return errorResponse(
      res,
      new InternalServerError(
        "An unexpected error occurred on the server.",
        500,
        "Please try again later or contact support if the issue persists."
      ),
      req.url
    );
  }
};

const createPlanSubscription = async (req, res) => {
  try {
    console.log("req.body", req.body);

    const { period, interval, name, amount, currency, description } = req.body;

    if (!period || !interval || !name || !amount || !currency || !description) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    const plan = await razorpay.plans.create({
      period,
      interval,
      item: {
        name,
        amount,
        currency,
        description,
      },
    });
    console.log("plan230", plan?.id);

    await dd_subscription_plans.create({
      subscription_plan_name: plan.item.name,
      subscription_plan_amount: plan.item.amount,
      isDeletedSubscription: 0,
      subscription_id: plan.id,
      subscription_plan_description: plan.item.description,
    });

    return res.status(201).json({
      success: true,
      message: "Plan created successfully",
      data: plan,
    });

  } catch (error) {  
    console.error("error", error);

    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred on the server.",
      error: error.message,
    });
  }
};

const getUserSubscriptionDetails = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);

    const transactionsDetails = await dd_razorpay_transactions.findAll({
      where: { reg_id: userId },
      order: [["created_at", "DESC"]],
      raw: true,
    });

    if (!transactionsDetails || transactionsDetails.length === 0) {
      return successResponse(res, 200, "No active subscription found", null);
    }

    const plan = await dd_subscription_plans.findOne({
      where: { subscription_plan_id: transactionsDetails[0]?.plan_id },
      raw: true,
    });

    if (!plan) {
      return successResponse(
        res,
        200,
        "No subscription plan found for transaction",
        null
      );
    }

    const nextBillingDate = moment(transactionsDetails[0].created_at)
      .add(1, "months")
      .format("DD.MM.YYYY");

    const response = {
      plan_name: plan.subscription_plan_name,
      description: plan.subscription_plan_description,
      next_billing_date: nextBillingDate,
      duration: "Monthly",
      amount: Number(plan.subscription_plan_amount),
      status: transactionsDetails[0].status,
      //   cancel_url: `/api/subscription/${transactionsDetails[0].razorpay_order_id}/cancel`
    };

    return successResponse(res, 200, "Subscription details fetched", response);
  } catch (error) {
    console.error("error", error);
    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred on the server.",
      error: error.message,
    });
  }
};

const getFreeSubscription = async (req, res) => {
  try {
    const { userIds , durationDays = 30 } = req.body;
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ message: "userIds array required" });
    }

    for (const reg_id of userIds) {
      await dd_razorpay_transactions.create({
        plan_id: 18,
        reg_id,
        razorpay_order_id: `FREE_${Date.now()}`,
        amount: 0.0,
        currency: "INR",
        receipt_id: `FREE-${reg_id}-${Date.now()}`,
        status: "paid",
        payment_id: `FREE_PAYMENT_${Date.now()}`,
        payment_method: "FREE",
        payment_capture: 1,
        created_at: new Date(),
        updated_at: new Date(),
      })

      await dd_user_subscribed_plans.create({
        reg_id,
        plan_id: 18,
        transaction_id: `FREE_PAYMENT_${Date.now()}`,
        plan_expiry: moment().add(durationDays, "days").toDate(),
        status: "ACTIVE",
        created_at: new Date(),
        updated_at: new Date(),
      })

      await dd_user_configurations.update(
        { user_subscription_verified: "ACTIVE" },
        { where: { reg_id } }
      );
    }

     return res.status(200).json({
      message: "Free subscription assigned successfully",
      users: userIds,
    });




  } catch (error) {
    console.error("error", error);

    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred on the server.",
      error: error.message,
    });
  }
}



module.exports = {
  getUserSubscriptionDetails,
  createSubscription,
  createPlanSubscription,
  getRazorPayPlaneDetails,
  initiatRazorpayOrder,
  razorpayVerifyOrder,
  createOneTimeOrder,
  getAllSubscriptionPlans,
  getFreeSubscription
};
