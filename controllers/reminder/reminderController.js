const { createReminderService } = require("../../services/reminder/reminderService")
const { successResponse, errorResponse, BadRequestError } = require("../errorhandler/responseHandler")

const createReminder = async (req, res) => {
  const userId = req.userId
  const { message, scheduledDateTime } = req.body
  const scheduledAt = new Date(scheduledDateTime)

  const MIN_FUTURE_MS = 30 * 1000
  if (scheduledAt.getTime() < Date.now()) return errorResponse(
    res,
    new BadRequestError(
      "Scheduled Date must be in the future",
      400),
    req.url
  );

  const reminder = await createReminderService({ userId, message, scheduledAt })

  await successResponse(res, 200, "Reminder added successfully", reminder);
}

module.exports = { createReminder }