const express = require("express");

const logsRouter = express.Router();

const auth = require("../../auth");
const {
  getDDLoggerData,
  getDDLoggerByUserIdData,
} = require("../../controllers/logs/ddLogsController");

logsRouter.get("/get-logs", auth, getDDLoggerData);
logsRouter.get("/user/:id/get-logs", auth, getDDLoggerByUserIdData);

module.exports = { logsRouter };
