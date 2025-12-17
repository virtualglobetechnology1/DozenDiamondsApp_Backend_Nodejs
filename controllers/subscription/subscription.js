const BadRequestError = require('../../errors/bad-request-error')
const NotFoundError = require('../../errors/not-found-error')
// const { ApiResponse } = require('../../utils/api-response')
const { Op, or } = require('sequelize')
const { sequelizeInstance } = require('../../util/database')
const razorpay = require('../../config/razorPay')
const { razorpayTransaction } = require('../../models/subscription/razorPayTransaction')
const { finalizePayment, hmacMatches, validateSignature } = require('../../services/subscription/razorPaySubscription')
const { ApiResponse } = require('../../util/api-response')


const getRazorpayPlans = async (req, res, next) => {
    console.log("here is the get RazorpayPlans");
  try {
    const plans = await razorpay.plans.all({ count: 4 })

    if (!plans) throw new NotFoundError("No plans found", "No plans available at the moment")

    const safe = plans.items.map(plan => ({
      id: plan.id,
      name: plan.item?.name,
      amount_paise: plan.item?.amount,
      currency: plan.item?.currency,
      period: plan.period,
      interval: plan.interval,
      description: plan.item?.description
    }))
    return res.status(200).json(new ApiResponse(true, safe, "Razorpay plans fetched successfully"))
  } catch (error) {
    next(error)
  }
}

const initiateRazorpayOrder = async (req, res, next) => {

  try {
    const userId = req.userId
    const { planId, idempotencyKey } = req.body

    if (!userId || !planId) throw new BadRequestError("Missing required fields")

    //check idempotency
    if (idempotencyKey) {
      const key = await razorpayTransaction.findOne({
        where: { idempotency_key: idempotencyKey, reg_id: userId, status: 'created' },
        order: [['createdAt', 'DESC']]
      })

      if (key?.razorpay_order_id) {
        try {
          const existingOrder = await razorpay.orders.fetch(key.razorpay_order_id)
          return res.status(200).json(new ApiResponse(true, existingOrder, "Existing order reused using idempotency key"))
        } catch (_) { }
      }
    }

    let plan
    try {
      plan = await razorpay.plans.fetch(planId)
    } catch (error) {
      if (error.statusCode === 404) {
        throw new NotFoundError("Plan not found", "The specified plan does not exist")
      }
    }

    if (!plan || plan.entity !== 'plan') {
      throw new NotFoundError("Plan not found", "The specified plan does not exist")
    }

    const amount_paise = Number(plan.item?.amount)
    const planName = plan.item.name || "Subscription Plan"
    const periodMap = { daily: 1, weekly: 7, monthly: 30, yearly: 365 }
    const planDays = (periodMap[plan.period] || 30) * (plan.interval || 1)

    const orderTime = new Date(Date.now() - 10 * 60 * 1000) //10 minutes ago
    const reuseOrder = await razorpayTransaction.findOne({
      where: {
        reg_id: userId,
        razorpay_plan_id: planId,
        status: 'created',
        createdAt: { [Op.gte]: orderTime }
      },
      order: [['createdAt', 'DESC']]
    })

    if (reuseOrder?.razorpay_order_id) {
      try {
        const existingOrder = await razorpay.orders.fetch(reuseOrder.razorpay_order_id)
        return res.status(200).json(new ApiResponse(true, existingOrder, "Existing order reused"))
      } catch (_) { }
    }

    let razorpayOrder
    await sequelizeInstance.transaction(async (t) => {
      //create local pending transaction
      const transaction = await razorpayTransaction.create({
        reg_id: userId,
        amount: amount_paise,
        currency: "INR",
        status: "created",
        razorpay_plan_id: planId,
        plan_snapshot_name: planName,
        plan_snapshot_days: planDays,
        idempotency_key: idempotencyKey
      }, { transaction: t })

      //create razorpay order
      try {
        razorpayOrder = await razorpay.orders.create({
          amount: amount_paise,
          currency: "INR",
          receipt: `receipt_${transaction.razorpay_transaction_id}_${Date.now()}`,
          payment_capture: 1,
          notes: { user_id: userId }
        })
      } catch (e) {
        const apiMsg = e?.error?.description || e?.message || "Failed to create Razorpay order";
        throw new BadRequestError("Unable to create order", apiMsg);
      }

      //update local transaction with razorpay order id
      await razorpayTransaction.update({
        razorpay_order_id: razorpayOrder.id,
        receipt_id: razorpayOrder.receipt
      }, { where: { razorpay_transaction_id: transaction.razorpay_transaction_id }, transaction: t })

    })

    return res.status(201).json(new ApiResponse(true, razorpayOrder, "Order created successfully"))
  } catch (error) {
    next(error)
  }
}

const verifyRazorpayPayment = async (req, res, next) => {
  const t = await sequelizeInstance.transaction()
  try {
    const userId = req.userId
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body

    if (!userId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      await t.rollback()
      throw new BadRequestError("Missing required fields")
    }

    //HMAC verification
    if (!hmacMatches(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      await razorpayTransaction.update({
        status: 'failed',
        error_description: 'HMAC_VERIFICATION_FAILED',
      }, {
        where: { reg_id: userId, razorpay_order_id },
        transaction: t
      })
      await t.rollback()
      throw new BadRequestError("Signature verification failed", "Payment signature mismatch")
    }

    //Fetch from Razorpay
    const [order, payment] = await Promise.all([
      razorpay.orders.fetch(razorpay_order_id),
      razorpay.payments.fetch(razorpay_payment_id)
    ])

    if (payment.order_id !== order.id) {
      await t.rollback()
      throw new BadRequestError("Payment does not belong to the order", "Mismatched order ID in payment")
    }

    const orderPaidStatus = order.status === 'paid' && Number(order.amount_paid) === Number(order.amount)

    if (!orderPaidStatus) {
      await t.commit()
      return res.status(202).json(new ApiResponse(true, { status: payment.status || order.status }, "Payment already captured and subscription activated"))
    }

    // update local transaction
    const transaction = await razorpayTransaction.findOne({
      where: { reg_id: userId, razorpay_order_id: order.id },
      transaction: t,
      lock: t.LOCK.UPDATE
    })

    if (!transaction) {
      await t.rollback()
      throw new BadRequestError("Transaction not found", "No matching transaction for this order")
    }

    //Amount paise equality check
    const snapAmt = Number(transaction.amount || 0);
    if (Number(order.amount) !== snapAmt) {
      await t.rollback();
      throw new BadRequestError("Amount mismatch", "Order amount differs from snapshot");
    }

    await t.commit()
    await finalizePayment({ userId, orderId: order.id, paymentId: payment.id })

    return res.status(200).json(new ApiResponse(true, {}, "Payment verified and subscription activated successfully"))
  } catch (error) {
    try {
      await t.rollback()
    } catch (_) { }
    next(error)
  }
}

const razorpayWebhook = async (req, res, next) => {
  try {
    console.log("Received Razorpay webhook", req.body);
    const webhook_secret = process.env.RAZORPAY_WEBHOOK_SECRET
    const signature = req.headers['x-razorpay-signature']
 console.log("here is the webhook_secret", webhook_secret);
    if (!webhook_secret) throw new BadRequestError("Webhook secret not configured")

    const raw = req.rawBody || (Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body))

    if (!signature || !validateSignature(req.rawBody, signature, webhook_secret)) {
      throw new BadRequestError("Invalid webhook signature", "Signature verification failed")
    }

    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch (e) {
      throw new BadRequestError("Invalid JSON payload", "Failed to parse webhook payload")
    }

    const { event, payload } = parsed || {}

    if (event === 'payment.captured') {
      console.log("Processing payment.captured webhook");
      const pay = payload?.payment?.entity
      const orderId = pay?.order_id
      const paymentId = pay?.id

      if (orderId && paymentId) {
        try {
          console.log("Finalizing payment for order:", orderId, paymentId);
          const trx = await razorpayTransaction.findOne({
            where: { razorpay_order_id: orderId },
            attributes: ['reg_id'],
          })
          if (trx?.reg_id) {
            await finalizePayment({ userId: trx.reg_id, orderId, paymentId })
          }
        } catch (error) {
          console.error("Error finalizing payment from webhook:", error);
          return res.status(200).json(new ApiResponse(true, {}, "Webhook received but failed to process payment"))
        }
      }
      return res.status(200).json(new ApiResponse(true, {}, "Payment captured webhook received"))
    }

    if (event === "payment.failed") {
      console.log("Processing payment.failed webhook");
      //mark 'created' txns as failed (idempotent). Keep light/fast or enqueue a job.
      const p = payload?.payment?.entity;
      if (p?.order_id) {
        await razorpayTransaction.update(
          {
            status: "failed",
            error_code: p.error_code || null,
            error_description: p.error_description || null,
            error_source: p.error_source || null,
            error_step: p.error_step || null,
            error_reason: p.error_reason || null,
          },
          { where: { razorpay_order_id: p.order_id, status: "created" } }
        );
      }
      return res.status(200).json(new ApiResponse(true, {}, "Payment failed webhook received"));
    }

    return res.status(200).json(new ApiResponse(true, {}, "Unhandled webhook event type"))
  } catch (error) {
    console.error("Error processing Razorpay webhook:", error);
    return res.status(200).json({ success: false, message: error.message || "Failed to process webhook" })
  }
}

module.exports = { getRazorpayPlans, initiateRazorpayOrder, verifyRazorpayPayment, razorpayWebhook }