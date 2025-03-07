const node_cron = require("node-cron");
const { recreateRealTradingOrder, verifyRangeOfStock } = require("../../../controllers/websocket/angelOneWebSocket/brokerWebSocketController");
const { verifyOrderBookOfAllUser, verifyOrderCancelledByBroker } = require("../../../controllers/brokerApis/angelOneApis/angelOneMethods");

module.exports = {
  cronSchedulerToPlaceOrder: async () => {
    try {
      console.log("In cronSchedulerToPlaceOrder scheduler");

      node_cron.schedule(
        "30 9 * * *",  // Runs every day at 9:30 AM IST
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
        "00 18 * * *",  // Runs every day at 6:00 PM IST
        async () => { await verifyOrderCancelledByBroker(); },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronSchedulerToPlaceOrder", err);
      console.log(err.message);
    }
  },

  cronSchedulerToVerifyRangeOfStock: async () => {
    try {
      console.log("In cronSchedulerToVerifyRangeOfStock scheduler");

      node_cron.schedule(
        "*/1 9-15 * * 1-5",  // Runs every minute from 9:00 AM to 3:59 PM (Mon-Fri)  
        async () => {
          const now = new Date();
          const hours = now.getHours();
          const minutes = now.getMinutes();
          if ((hours === 9 && minutes >= 15) || (hours > 9 && hours < 15) || (hours === 15 && minutes <= 30)) {
            await verifyRangeOfStock();
          }
        },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronSchedulerToVerifyRangeOfStock", err);
      console.log(err.message);
    }
  },
};


