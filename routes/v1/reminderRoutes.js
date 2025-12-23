const express = require('express')
const reminderRouter = express.Router()
const { createReminder, getAllReminders, getReminderById, updateReminder, deleteReminder } = require('../../controllers/reminder/reminderController')


reminderRouter.post('/user/reminder/create', createReminder)
reminderRouter.get('/user/reminder/all', getAllReminders)
reminderRouter.get("/user/reminder/:id", getReminderById)
reminderRouter.patch('/user/reminder/update/:id', updateReminder)
reminderRouter.delete('/user/reminder/delete/:id', deleteReminder)

module.exports = { reminderRouter }