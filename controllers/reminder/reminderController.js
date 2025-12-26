const { error } = require("winston")
const { createReminderService, updateReminderService, deleteReminderService, getAllRemindersService, getReminderByIdService } = require("../../services/reminder/reminderService")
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

  return successResponse(res, 200, "Reminder added successfully", reminder);
}

const getAllReminders = async (req, res) => {
  const userId = req.userId
  const reminders = await getAllRemindersService(userId)
  if (!reminders || reminders.length === 0) {
    return errorResponse(res, new BadRequestError("No reminders found", 404), req.url)
  }

  return successResponse(res, 200, "Reminders fetched successfully", reminders);
}

const getReminderById = async (req, res) => {
  const userId = req.userId
  const reminderId = req.params.id

  const reminder = await getReminderByIdService({ userId, reminderId })
  if (!reminder) return errorResponse(res, new BadRequestError("Reminder not found", 404), req.url)

  return successResponse(res, 200, "Reminder fetched successfully", reminder);
}

const updateReminder = async (req, res) => {
  const userId = req.userId
  const reminderId = req.params.id
  const { message, scheduledDateTime } = req.body

  const scheduledAt = scheduledDateTime ? new Date(scheduledDateTime) : null
  if (scheduledAt && scheduledAt.getTime() < Date.now())
    return errorResponse(res, new BadRequestError(
      "Scheduled Date must be in the future",
      400), req.url)

  const reminder = await updateReminderService({ userId, reminderId, message, scheduledAt })

  if (!reminder) return errorResponse(res, new BadRequestError("Reminder not found", 400), req.url)

  return successResponse(res, 200, "Reminder updated successfully", reminder);

}

const deleteReminder = async (req, res) => {
  const userId = req.userId
  const reminderId = req.params.id

  const reminder = await deleteReminderService({ userId, reminderId })
  if (!reminder) return errorResponse(res, new BadRequestError("Reminder not found", 400), req.url)

  return successResponse(res, 200, "Reminder deleted successfully", reminder);
}
module.exports = { createReminder, getAllReminders, getReminderById, updateReminder, deleteReminder }