const Razorpay = require("razorpay");
const {
  errorResponse,
  successResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const crypto = require("crypto");
const {
  dd_subscriptions,
} = require("../../models/transactions/ddSubscribtionModel");
const { convertToUnits } = require("../reuse/conversion");
const { Sequelize, Op } = require("sequelize");
const moment = require("moment");
const { dd_registrations, dd_user_configurations } = require("../../util/associations");
const { dd_razorpay_transactions } = require("../../models/transactions/ddRazorpayModel");
const { sequelizeInstance } = require("../../util/database");
const { dd_user_subscribed_plans } = require("../../models/UserSubscribedPlans/dd_user_subscribed_plans");
const { dd_subscription_plans } = require("../../models/subscriptionPlan/ddSubscriptionPlanModels");
// const razorpay = new Razorpay({
//     key_id: 'rzp_live_asEhMW1JKqF44m',
//     key_secret: 'SCinNcwo5AcRP3GhVBmHB3o1',
// });

const razorpay = new Razorpay({
    key_id: 'rzp_live_obtwaSdefyy35Y',
    key_secret: '9eCjO00YKFqG7TDiIwWcVGrc',
});

// const razorpay = new Razorpay({
//   key_id: "rzp_test_7xgb6XiL2s3DFC",
//   // key_id: "rzp_live_obtwaSdefyy35Y",
//   // key_secret: "9eCjO00YKFqG7TDiIwWcVGrc",
//   key_secret: "dt7yHp44IXYP4MVbPklyoIWD",
// });

const getPlanDetails = async (planId) => {
  try {
    const plan = await razorpay.plans.fetch(planId);
    console.log(plan);
    return plan;
  } catch (error) {
    console.error("Error fetching plan details:", error);
  }
};

const createRazorpayOrder = async (amount, currency) => {
  try {
    const options = {
      amount: amount, // Amount in paise
      currency: currency,
      receipt: `receipt_order_${Date.now()}`, // Unique receipt ID
      payment_capture: 1, // Auto-capture payment
    };

    // Create order
    const order = await razorpay.orders.create(options);
    // console.log("orders", order)
    return order; // Return the created order object
  } catch (error) {
    console.error("Error creating order:", error);
    throw new Error("Failed to create order"); // Handle error appropriately
  }
};
const verifyRazorpayPayment = async (order_id, payment_id, signature) => {
  const generated_signature = crypto
    .createHmac("sha256", razorpay.key_secret)
    .update(`${order_id}|${payment_id}`)
    .digest("hex");

  return generated_signature === signature;
};

const createSubscriptionPlan = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const planId = req.body.plan_id;
    console.log(planId, userId);
    // Create a Razorpay subscription
    const subscription = await razorpay.subscriptions.create({
      plan_id: planId,
      total_count: 5,
      customer_notify: 1,
      notes: {
        customer_id: userId, // Store customer ID (userId) in Razorpay notes
        description: "User subscribed to a plan",
      },
    });

    console.log("subscription", subscription);

    const createdAt = new Date(subscription.created_at * 1000);

    // Create a new subscription record in your database
    await dd_subscriptions.create({
      reg_id: userId, // User's ID (from your system)
      razorpay_subscription_id: subscription.id, // Razorpay subscription ID
      razorpay_plan_id: subscription.plan_id, // Razorpay plan ID
      status: subscription.status, // Default status
      payment_issue_flag: false, // No payment issue initially
      last_payment_failed_at: null, // No payment failure at the moment
      next_billing_at: null, // You can calculate this if needed
      created_at: createdAt, // Map the creation time
    });

    console.log("Subscription created successfully:", subscription);
    return successResponse(
      res,
      200,
      "Subscription created successfully:",
      subscription
    );
  } catch (error) {
    console.error(error);
    return errorResponse(
      res,
      new InternalServerError("Subscription creation failed"),
      req.url
    );
  }
};

const verfiysubscribeUser = async (req, res) => {
  try { 
    
    const userId = convertToUnits(req.userId);
    console.log("User ID:119", userId);
    

     const UserSubscribedPlans = await dd_user_subscribed_plans.findOne({
      where: {
        reg_id: userId,
        status: "ACTIVE",
      },
      raw: true,
    });

    if (!UserSubscribedPlans) {
      return errorResponse(
        res,
        new InternalServerError(
          "No active subscription found for the user",
          404,
          "No active subscription found"
        ),
        req.url
      );
    }

     const subscribedPlans = await dd_subscription_plans.findOne({
      attributes:[
        "subscription_plan_id",
        "subscription_plan_name",
        "subscription_plan_amount",
        "subscription_plan_description"
      ],
      where: {
        subscription_plan_id: UserSubscribedPlans.plan_id,
      },
      raw: true,
     })

       const responseData = {
      plan_name: subscribedPlans.subscription_plan_name,
      description: subscribedPlans.subscription_plan_description,
      next_billing_date: moment(UserSubscribedPlans.plan_expiry).format("DD.MM.YYYY"),
      duration: "Monthly",
      amount: subscribedPlans.subscription_plan_amount,
      status: UserSubscribedPlans.status,
    };


    return successResponse(
      res,
      200,
      "Subscription created successfully:",
      responseData
    );
  } catch (error) {
    console.error(error);
    return errorResponse(
      res,
      new InternalServerError(
        "Subscription creation failed",
        500,
        "Subscription creation failed"
      ),
      req.url
    );
  }
};

const getUsersToNotifyForSubscriptionExpiry = async () => {
  try {
    console.log("In getUsersToNotifyForSubscriptionExpiry");
    const today = moment().startOf("day").toDate();
    // const threeDayNow = moment().add(3, 'days').endOf('day').toDate();

    const expiryTargetDate = moment().add(3, "days").format("YYYY-MM-DD");

    // const expiryEnd = moment().add(3, 'days').endOf('day').toDate();
    console.log("Today:", today, "expiryTargetDate", expiryTargetDate);
     const activeSubscriptions = await dd_user_subscribed_plans.findAll({
      attributes: [
        'reg_id',
        [Sequelize.fn('MAX', Sequelize.col('created_at')), 'latest_created']
      ],
      where: {
        status: 'active'
      },
      group: ['reg_id'],
      raw: true
    });


    const users = await Promise.all(activeSubscriptions.map(async (sub) => {
      const userPlan  = await dd_user_subscribed_plans.findOne({
        attributes: ['reg_id', 'created_at', 'plan_id','transaction_id'],
        where: {
          reg_id: sub.reg_id,
          created_at: sub.latest_created,
          [Op.and]: [
            Sequelize.where(
              Sequelize.fn("DATE", Sequelize.literal("DATE_ADD(created_at, INTERVAL 30 DAY)")),
              {
                [Op.gte]: today,
                [Op.lte]: expiryTargetDate
              }
            )
          ]
        },
        raw: true
      });
      return userPlan;
    }));
    const validUsers = users.filter(u => u);
      if (validUsers.length === 0) {
      console.warn("⚠️ No valid transactions found.");
      return [];
    }

      const userConfigs = await dd_user_configurations.findAll({
      attributes: ['reg_id', 'trading_mode'],
      where: {
        reg_id: validUsers.map(u => u.reg_id),
        trading_mode: 'REAL'
      },
      raw: true
    });

     const realModeMap = userConfigs.reduce((acc, conf) => {
      acc[conf.reg_id] = true;
      return acc;
    }, {});

    const realModeUsers = validUsers.filter(user => realModeMap[user.reg_id]);

       if (realModeUsers.length === 0) {
      console.warn("⚠️ No users found in REAL trading mode with subscription expiry.");
      return [];
    }

    const registrations = await dd_registrations.findAll({
      attributes: ["reg_id", "reg_username", "reg_mobile", "reg_email"],
      where: { reg_id: realModeUsers.map((u) => u.reg_id) },
      raw: true,
    });

    const regMap = {};
    registrations.forEach((reg) => {
      regMap[reg.reg_id] = {
        reg_username: reg.reg_username,
        reg_mobile: reg.reg_mobile,
        reg_email: reg.reg_email,
        reg_id: reg.reg_id,
      };
    });

    if (Object.keys(regMap).length === 0) {
      console.warn("⚠️ There are no users with pending subscription expiry in the next 3 days.");
      return [];
    }
   

    const enrichedUsers = realModeUsers.map((user) => {
      const extra = regMap[user.reg_id] || {};
      const expiry_date = moment(user.created_at)
        .add(30, "days")
        .format("YYYY-MM-DD");
      return {
        reg_id: user.reg_id,
        razorpay_subscription_id: user.transaction_id,
        created_at: moment(user.created_at).format("YYYY-MM-DD"),
        expiry_date,
        reg_username: extra.reg_username || null,
        reg_mobile: extra.reg_mobile || null,
        reg_email: extra.reg_email || null,
      };
    });

    console.log("Users to notify:", enrichedUsers);
    return enrichedUsers;
    // return users;
  } catch (error) {
    console.error(error);
    return errorResponse(
      res,
      new InternalServerError(
        "Failed to fetch subscription expiry notifications",
        500,
        "An error occurred while fetching the subscriptions."
      ),
      req.url
    );
  }
};
module.exports = {
  getPlanDetails,
  createRazorpayOrder,
  verifyRazorpayPayment,
  createSubscriptionPlan,
  verfiysubscribeUser,
  getUsersToNotifyForSubscriptionExpiry,
};
