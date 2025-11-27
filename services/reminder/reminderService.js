const { reminderQueue } = require("../../checkQueue")
const { Reminder } = require("../../util/associations")
const { sequelizeInstance } = require("../../util/database")
const { dd_fcm_token } = require('../../models/firebase/ddFCMTokenModel')
const { sendPushNotification } = require("../pushNotificationService")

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
      await Reminder.update({
        status: 'SENT',
        delivered_at: new Date()
      }, {
        where: { reminder_id: reminderId }
      })
    } else {
      console.error(`Cannot send notification to user with ID: ${userId}`)
    }
    return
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


module.exports = { createReminderService, jobIdForReminder }