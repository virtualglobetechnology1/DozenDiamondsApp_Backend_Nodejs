const { reminderQueue } = require("../../checkQueue")
const { Reminder } = require("../../util/associations")
const { sequelizeInstance } = require("../../util/database")
const { dd_fcm_token } = require('../../models/firebase/ddFCMTokenModel')
const { sendPushNotification } = require("../pushNotificationService")
const { BadRequestError } = require("../../controllers/errorhandler/responseHandler")

const WINDOW_MS = 72 * 60 * 60 * 1000

function jobIdForReminder(reminderId) {
  return `reminder:${reminderId}`
}

async function createReminderService({ userId, message, scheduledAt, maxAttempts = 3 }) {
  return await sequelizeInstance.transaction(async (t) => {
    const reminder = await Reminder.create({
      reminder_user_id: userId,
      message,
      scheduled_at: scheduledAt,
      max_attempts: maxAttempts
    }, { transaction: t })

    const now = Date.now()
    const delay = scheduledAt.getTime() - now
    const shouldEnqueueNow = delay <= WINDOW_MS

    if (shouldEnqueueNow) {
      const jobId = jobIdForReminder(reminder.reminder_id)
      try {
        await reminderQueue.add('sendReminder', {
          reminderId: reminder.reminder_id, userId, message
        }, {
          jobId,
          delay: Math.max(0, delay),
          attempts: maxAttempts,
          backoff: {
            type: 'exponential',
            delay: 1000
          },
          removeOnComplete: true,
        })

        reminder.job_id = jobId
        reminder.status = 'ENQUEUED'

        await reminder.save({ transaction: t })
      } catch (error) {
        console.error('Error enqueuing reminder job:', reminder.reminder_id, error)
      }
    }
    return reminder
  })
}

async function updateReminderService({ userId, reminderId, message, scheduledAt }) {
  return await sequelizeInstance.transaction(async (t) => {
    const reminder = await Reminder.findOne({
      where: {
        reminder_id: reminderId,
        reminder_user_id: userId,
      },
      transaction: t,
      lock: t.LOCK.UPDATE,
    })

    if (!reminder) throw new BadRequestError("Reminder not found")

    if (reminder.status === "SENT" || reminder.status === "CANCELLED") return

    if (reminder.job_id) {
      const job = await reminderQueue.getJob(reminder.job_id)
      if (job) await job?.remove()
    }

    reminder.message = message ?? reminder.message
    reminder.scheduled_at = scheduledAt ?? reminder.scheduled_at
    reminder.status = 'PENDING'
    reminder.job_id = null

    const delay = reminder.scheduled_at.getTime() - Date.now()
    if (delay <= WINDOW_MS) {
      const jobId = jobIdForReminder(reminder.reminder_id)
      await reminderQueue.add('sendReminder', {
        reminderId: reminder.reminder_id,
        userId,
        message: reminder.message
      }, {
        jobId,
        delay: Math.max(0, delay),
        attempts: reminder.max_attempts || 3,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: true,
      })
      reminder.job_id = jobId
      reminder.status = 'ENQUEUED'
    }

    await reminder.save({ transaction: t })
    return reminder
  })
}

async function deleteReminderService({ userId, reminderId }) {
  return await sequelizeInstance.transaction(async (t) => {
    const reminder = await Reminder.findOne({
      where: {
        reminder_id: reminderId,
        reminder_user_id: userId,
      },
      transaction: t,
      lock: t.LOCK.UPDATE,
    })

    if (!reminder) return null
    if (reminder.status === "CANCELLED") return reminder

    if (reminder.job_id) {
      const job = await reminderQueue.getJob(reminder.job_id)
      if (job) await job?.remove()
    }
    reminder.status = 'CANCELLED'
    reminder.job_id = null
    await reminder.save({ transaction: t })
    return reminder
  })
}

async function getAllRemindersService(userId) {
  return await Reminder.findAll({
    where: {
      reminder_user_id: userId
    },
    order: [['scheduled_at', 'ASC']]
  })
}

async function getReminderByIdService({ userId, reminderId }) {
  return await Reminder.findOne({
    where: {
      reminder_id: reminderId,
      reminder_user_id: userId
    }
  })
}

reminderQueue.process('sendReminder', 5, async (job) => {
  const { reminderId, userId, message } = job.data

  if (reminderId) {
    const reminder = await Reminder.findByPk(reminderId)
    if (!reminder) return
    if (reminder.status === 'SENT' || reminder.status === 'CANCELLED') return
  }

  try {
    const fcmTokenDetails = await dd_fcm_token.findAll({
      attributes: ["fcm_token"],
      where: { fcm_user_id: userId },
      raw: true,
    })

    const fcmTokens = fcmTokenDetails.map(token => token.fcm_token)
    if (fcmTokens.length > 0) {
      await sendPushNotification(fcmTokens, "Reminder", message)
    }
    await Reminder.update({
      status: 'SENT',
      delivered_at: new Date()
    }, {
      where: { reminder_id: reminderId }
    })
  } catch (error) {
    console.error('Error processing reminder job:', job.id, error)
    if (reminderId) {
      await Reminder.increment('attempts', { where: { reminder_id: reminderId } })
    }
    console.error('Delivery error', err);
    throw err
  }
})

reminderQueue.on('failed', async (job, err) => {
  console.error({ jobId: job.id, err }, 'Job failed');
  try {
    const attemptsMade = job.attemptsMade || 0;
    const opts = job.opts || {};
    if (job.data && job.data.reminderId) {
      const reminderId = job.data.reminderId;
      const r = await Reminder.findByPk(reminderId);
      if (r && attemptsMade >= (opts.attempts || 0)) {
        await r.update({ status: 'FAILED' });
      }
    }
  } catch (e) {
    console.error({ err: e }, 'Error marking reminder failed after job failure');
  }
});


module.exports = { createReminderService, jobIdForReminder, updateReminderService, deleteReminderService, getAllRemindersService, getReminderByIdService }