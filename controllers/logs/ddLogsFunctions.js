const moment = require("moment");
const { createDDLogger } = require("../logs/ddLogsController");

module.exports = {
  handleInvalidLoggerRequestNdResponse: async (
    req,
    userId,
    logAction,
    requestTime,
    responseBodyJson
  ) => {
    try {
      const log_status = "FAILURE";
      const ip_address = req.ip;
      const response_time = moment().format("HH:mm:ss");
      const request_json = req.body;

      await createDDLogger({
        user_id: userId,
        log_action: logAction,
        log_status: log_status,
        ip_address: ip_address,
        request_time: requestTime,
        response_time: response_time,
        request_json: request_json,
        response_json: responseBodyJson,
      });
    } catch (err) {
      console.log(err);
    }
  },
  handlevalideLoggerRequestResponse: async (
    req,
    userId,
    logAction,
    requestTime,
    responseBodyJson
  ) => {
    try {
      const log_status = "SUCCESS";
      const ip_address = req.ip;
      const response_time = moment().format("HH:mm:ss");
      const request_json = req.body;

      await createDDLogger({
        user_id: userId,
        log_action: logAction,
        log_status: log_status,
        ip_address: ip_address,
        request_time: requestTime,
        response_time: response_time,
        request_json: request_json,
        response_json: responseBodyJson,
      });
    } catch (err) {
      console.error(err);
    }
  },
};
