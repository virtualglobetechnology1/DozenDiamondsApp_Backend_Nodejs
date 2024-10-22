// const winston = require("winston");
const { dd_logs } = require("../../models/logs/ddLogsModel");

// const loggers = winston.createLogger({

// })

module.exports = {
  createDDLogger: async (logData) => {
    try {
      //   let data = req.body;
      console.log(logData);
      let missingFields = [];
      const requiredFieldList = [
        "user_id",
        "log_action",
        "log_status",
        "ip_address",
        "request_time",
        "response_time",
        "request_json",
        "response_json",
      ];

      for (let i = 0; i < requiredFieldList.length; i++) {
        const hasField = logData.hasOwnProperty(requiredFieldList[i]);
        if (!hasField) {
          missingFields.push(requiredFieldList[i]);
        }
      }

      if (missingFields.length > 0) {
        return res.status(400).send({
          status: false,
          error: "Validation error",
          message: `Missing required fields:${missingFields}`,
        });
      }

      const createdLogs = await dd_logs.create(logData);

      console.log("log created successfully", createdLogs.dataValues);
      // return res.status(200).send({message:""})
    } catch (err) {
      console.log(err);
    }
  },

  getDDLoggerData: async (req, res) => {
    try {
      const listOfLogs = await dd_logs.findAll();
      return res
        .status(200)
        .send({ msg: "Success", status: true, data: listOfLogs });
    } catch (err) {
      console.log(err);
      return res.status(500).send({
        status: false,
        msg: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
  },
  getDDLoggerByUserIdData: async (req, res) => {
    try {
      const listOfLogs = await dd_logs.findAll({
        where: { user_id: parseInt(req.params.id) },
        raw: true,
      });
      return res
        .status(200)
        .send({ msg: "Success", status: true, data: listOfLogs });
    } catch (err) {
      console.log(err);
      return res.status(500).send({
        status: false,
        msg: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
  },
};
