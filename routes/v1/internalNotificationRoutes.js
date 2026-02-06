const express= require('express');
const internalNotification = require('../../controllers/internalNotification/internalNotification');
const internalNotificationRouter = express.Router()

internalNotificationRouter.post('/internal-notifications/send', internalNotification)

module.exports = { internalNotificationRouter }