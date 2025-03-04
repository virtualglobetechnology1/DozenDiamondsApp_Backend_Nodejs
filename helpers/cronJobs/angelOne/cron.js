const node_cron = require("node-cron");
const { recreateRealTradingOrder } = require("../../../controllers/websocket/angelOneWebSocket/brokerWebSocketController");
const { verifyOrderBookOfAllUser, verifyOrderCancelledByBroker } = require("../../../controllers/brokerApis/angelOneApis/angelOneMethods");

module.exports = {
  cronSchedulerToPlaceOrder: async () => {
    try {
      console.log("In cronSchedulerToPlaceOrder scheduler");

      node_cron.schedule(
        "00 9 * * *",  // Runs every day at 9:30 AM IST
        async () => { await recreateRealTradingOrder(); },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronSchedulerToPlaceOrder", err);
      console.log(err.message);
    }
  },

  cronSchedulerToVerifyOrderBook: async () => {
    try {
      console.log("In cronSchedulerToVerifyOrderBook scheduler");

      node_cron.schedule(
        "*/15 * * * *",  // Runs every 15 minutes
        async () => { await verifyOrderBookOfAllUser(); },
      );
    } catch (err) {
      console.log("err in cronSchedulerToVerifyOrderBook", err);
      console.log(err.message);
    }
  },

  cronSchedulerToVerifyOrderCancelByBroker: async () => {
    try {
      console.log("In cronSchedulerToVerifyOrderCancelByBroker scheduler");

      node_cron.schedule(
        "00 17 * * *",  // Runs every day at 5:00 PM IST
        async () => { await verifyOrderCancelledByBroker(); },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronSchedulerToPlaceOrder", err);
      console.log(err.message);
    }
  },
};


