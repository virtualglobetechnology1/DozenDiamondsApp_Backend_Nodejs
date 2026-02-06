const { dd_fcm_token } = require("../../models/firebase/ddFCMTokenModel") 
const { dd_internal_notifications } = require("../../models/internalNotification/internalNotificationModel")
const { sendInternalPushNotification } = require("../../services/internal-notification/internalNotificationService")
const { sequelizeInstance } = require("../../util/database")
const { BadRequestError } = require("../errorhandler/responseHandler")

const internalNotification = async (req, res) => {
  const { title, content} = req.body
  const transaction = await sequelizeInstance.transaction()
  try {
    if(!title || !content){
      throw new BadRequestError("Title and Content are required")
    }

    const notification = await dd_internal_notifications.create({
      title,
      content,
      status: "PENDING"
    }, { transaction })

    const fcmTokens = await dd_fcm_token.findAll({
      attributes: ["fcm_token"],
      transaction
    })

    const tokens = fcmTokens.map(t => t.fcm_token).filter(token => typeof token === "string" && token.trim().length > 0);

    const result = await sendInternalPushNotification(tokens, title, content)

    await notification.update({
      total_tokens: tokens.length,
      success_count: result.success,
      failure_count: result.failure,
      status: "SENT"
    }, { transaction })

    await transaction.commit()
    return res.status(200).json({
      success: true,
      notification_id: notification.id,
      sent: result.success,
      failed: result.failure
    })
  } catch (error) {
    await transaction.rollback();
    console.error("Broadcast notification error:", error);

    return res.status(500).json({
      success: false,
      message: "Notification sending failed",
    });
  }
}

module.exports = internalNotification
