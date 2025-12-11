// services/reminder/reminderEnqueuer.js
const Redlock = require('redlock').default
const { Reminder } = require('../../util/associations')
const { jobIdForReminder } = require('./reminderService')
const { reminderQueue, redis } = require('../../checkQueue')
const { Op } = require('sequelize')

if (!redis) {
  console.error('checkQueue must export redis instance as `redis` (ioredis).');
  throw new Error('Missing redis instance for Redlock');
}

const redlock = new Redlock([redis], {
  driftFactor: 0.01,
  retryCount: 3,
  retryDelay: 200,
})


const WINDOW_HOURS = 72
const INTERVAL_MIN = 5
const INTERVAL_MS = INTERVAL_MIN * 60 * 1000

async function tryReleaseLock(lock, attempts = 2, baseDelay = 200) {
  if (!lock) return
  try {
    await lock.release()
    return
  } catch (err) {
    console.error('Initial lock.release() failed, will retry', err)
    for (let i = 0; i < attempts; i++) {
      try {
        await new Promise(r => setTimeout(r, baseDelay * (i + 1)))
        await lock.release()
        return
      } catch (e) {
        console.warn('Retry lock.release() failed (attempt %d)', i + 1, e)
        if (i === attempts - 1) {
          console.error('Final failure releasing lock after retries', e)
        }
      }
    }
  }
}

async function reenqueueWindow() {
  const lockKey = 'locks:reminder-enqueuer'
  let lock
  try {
    lock = await redlock.acquire([lockKey], 30 * 1000)
  } catch (error) {
    console.debug('Could not acquire enqueuer lock; skipping this run:', error && error.message)
    return
  }

  try {
    const now = new Date()
    const windowEnd = new Date(now.getTime() + WINDOW_HOURS * 3600 * 1000)

    const reminders = await Reminder.findAll({
      where: {
        status: { [Op.in]: ['PENDING', 'ENQUEUED'] },
        scheduled_at: { [Op.between]: [now, windowEnd] }
      }
    })

    for (const r of reminders) {
      try {
        const jobId = jobIdForReminder(r.reminder_id)
        const existing = await reminderQueue.getJob(jobId)
        if (existing) continue

        const delay = Math.max(0, new Date(r.scheduled_at).getTime() - Date.now())
        await reminderQueue.add('sendReminder', {
          reminderId: r.reminder_id,
          userId: r.user_id,
          message: r.message
        }, {
          jobId,
          delay,
          attempts: r.max_attempts || 3,
          backoff: { type: 'exponential', delay: 1000 },
          removeOnComplete: true,
          removeOnFail: false
        })

        if (!r.job_id) {
          r.job_id = jobId
          r.status = 'ENQUEUED'
          await r.save()
        } else if (r.status !== 'ENQUEUED') {
          r.status = 'ENQUEUED'
          await r.save()
        }
      } catch (innerErr) {
        console.error('Failed to handle reminder in enqueuer loop', { reminderId: r.reminder_id, err: innerErr })
      }
    }
  } finally {
    await tryReleaseLock(lock).catch(err => console.error('Unexpected error during lock release', err))
  }
}

let stopFlag = false

async function runEnqueuerLoop() {
  while (!stopFlag) {
    const startTs = Date.now()
    try {
      await reenqueueWindow()
    } catch (err) {
      console.error('reenqueueWindow failed', err)
    }
    const elapsed = Date.now() - startTs
    const wait = Math.max(1000, INTERVAL_MS - elapsed)
    await new Promise(r => setTimeout(r, wait))
  }
}

function startEnqueuer() {
  runEnqueuerLoop().catch(err => console.error('Enqueuer loop crashed', err))
}

function stopEnqueuer() {
  stopFlag = true
}

module.exports = { startEnqueuer, stopEnqueuer, reenqueueWindow }
