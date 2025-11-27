const express = require('express')
const reminderRouter = express.Router()
const { createReminder } = require('../../controllers/reminder/reminderController')


reminderRouter.post('/user/reminder/create', createReminder)

module.exports = { reminderRouter }