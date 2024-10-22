const express = require("express")

const activityRouter = express.Router()

const auth = require('../../auth');

const user_Activity = require("../../controllers/activity/user_activity_controller")

const setting = require("../../controllers/user_setting/setting")
const { downloadActivityCsv } = require("../../controllers/activity/downloadcsvActivity")

// const validate= require("../../validation/ladder")

// const {userLadder , getUerLadder ,updateLadder ,downloadCsv, deleteLadder}= require("../../controllers/ladder/createLadder")

activityRouter.get("/user/:id/activity", auth, user_Activity.get_user_activity)
activityRouter.post("/user/:id/activity", auth, user_Activity.create_user_activity)
//download ladder csv
activityRouter.get("/user/:id/activity/csv", auth, downloadActivityCsv)

// Add the getUserById route here
activityRouter.get("/user/:id/tem", auth, user_Activity.getUserById);

module.exports = { activityRouter };