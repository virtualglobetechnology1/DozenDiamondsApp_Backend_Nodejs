const crypto = require('crypto')
const BadRequestError = require('../../errors/bad-request-error')
const razorpay = require('../../config/razorPay')
const { sequelizeInstance } = require('../../util/database')
const { userSubscription } = require('../../models/subscription/userSubscription')
const { dd_user_configurations } = require('../../util/associations')
const { razorpayTransaction } = require('../../models/subscription/razorPayTransaction')
const { logger } = require('../../util/logger')


const addDays = (date, days) => new Date(new Date(date).getTime() + days * 24 * 60 * 60 * 1000)

const hmacMatches = (orderId, paymentId, signature) => {
  const h = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
  h.update(`${orderId}|${paymentId}`)
  return h.digest('hex') === signature
}

//validate signature
const validateSignature = (rawBody, sig, secret) => {
  try {
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');
    return expectedSignature === sig
  } catch {
    return false
  }
}

async function finalizePayment({ userId, orderId, paymentId }) {
  const t = await sequelizeInstance.transaction()
  try {
    //Lock local transaction
    const trx = await razorpayTransaction.findOne({
      where: { reg_id: userId, razorpay_order_id: orderId },
      transaction: t,
      lock: t.LOCK.UPDATE,
    })

    if (!trx) {
      await t.rollback();
      throw new BadRequestError("Transaction not found for user/order");
    }

    //Verify amount with Razorpay Order
    const order = await razorpay.orders.fetch(orderId);
    if (Number(order.amount) !== Number(trx.amount)) {
      await t.rollback();
      throw new BadRequestError("Amount mismatch", "Order amount differs from snapshot");
    }

    //fetch payment to record method/capture flag
    const payId = paymentId || trx.payment_id;
    let payment = null;
    try {
      if (payId) {
        payment = await razorpay.payments.fetch(payId);
      }
    } catch (e) {
      logger.warn(`Failed to fetch payment ${payId}: ${e?.message || e}`);
    }

    const paymentMethod = payment?.method || null;
    const paymentCaptured = (payment?.status === "captured") ? 1 : 0

    //Idempotency: if subscription already exists for this payment
    const existingSub = await userSubscription.findOne({
      where: { reg_id: userId, transaction_id: payId },
      transaction: t,
      lock: t.LOCK.UPDATE,
    })

    if (existingSub) {
      // Make sure trx shows paid
      await razorpayTransaction.update(
        {
          status: "paid",
          payment_id: payId,
          payment_method: paymentMethod,
          payment_capture: paymentCaptured,
          error_code: null,
          error_description: null,
          error_source: null,
          error_step: null,
          error_reason: null,
        },
        { where: { razorpay_transaction_id: trx.razorpay_transaction_id }, transaction: t }
      )
      await t.commit()
      return
    }

    //Renewal detection
    const now = new Date();
    const latest = await userSubscription.findOne({
      where: { reg_id: userId, status: "ACTIVE" },
      order: [["plan_expiry", "DESC"]],
      transaction: t,
      lock: t.LOCK.UPDATE,
    })

    const renewingEarly = latest && latest.plan_expiry && latest.plan_expiry > now;
    if (renewingEarly) {
      await userSubscription.update(
        { status: "RENEWED" },
        { where: { user_subscription_id: latest.user_subscription_id }, transaction: t }
      );
    }

    //Create new period row
    const plan_days = Number(trx.plan_snapshot_days || 30);
    const starts_at = renewingEarly ? latest.plan_expiry : now;
    const plan_expiry = addDays(starts_at, plan_days);

    await userSubscription.create(
      {
        reg_id: userId,
        razorpay_plan_id: trx.razorpay_plan_id || null,
        transaction_id: payId,
        plan_name: trx.plan_snapshot_name || null,
        plan_days,
        starts_at,
        offer_applied_id: null,
        plan_expiry,
        status: "ACTIVE",
      },
      { transaction: t }
    );

    //Mark transaction paid
    await razorpayTransaction.update(
      {
        status: "paid",
        payment_id: payId,
        payment_method: paymentMethod,
        payment_capture: paymentCaptured,
        error_code: null,
        error_description: null,
        error_source: null,
        error_step: null,
        error_reason: null,
      },
      { where: { razorpay_transaction_id: trx.razorpay_transaction_id }, transaction: t }
    );

    //Flip user config
    await dd_user_configurations.update(
      { user_subscription_verified: "ACTIVE", subscription_date: starts_at },
      { where: { reg_id: userId }, transaction: t }
    );

    await t.commit()
  } catch (err) {
    await t.rollback()
    throw err
  }
}

module.exports = {
  hmacMatches,
  validateSignature,
  finalizePayment
}