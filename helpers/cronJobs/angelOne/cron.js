const node_cron = require("node-cron");
const { recreateRealTradingOrder, verifyRangeOfStock, handleAmoOrderIdConversionToRegularOrderId, executeOrderReconciliation, cancelOpenOrderWhichIsNotPlacedByKoshApp, validateUserCsdl_nsdl, recreateInitialOrderWhichIsNotCreatedInOrderCreationTime, recreatePremarketOrder } = require("../../../controllers/websocket/angelOneWebSocket/brokerWebSocketController");
const { verifyOrderBookOfAllUser, verifyOrderCancelledByBroker, checkAngelOneLoginForUsers, fillDataInAngelOneRawOrderBookTable, fillDataInAngelOneRawTradeBookTable, fillDataInAngelOneUserRMSLimit } = require("../../../controllers/brokerApis/angelOneApis/angelOneMethods");
const { angelOneBrokerageCalculator } = require("../../../controllers/brokerApis/angelOneApis/angelOneApiController");


module.exports = {
  cronSchedulerToGetNewTokenAngelOne: async () => {
    try {
      console.log("In cronSchedulerToGetNewTokenAngelOne scheduler");
      node_cron.schedule("30 8 * * *", async () => {
        console.log("Running daily angel one login of users");
        await checkAngelOneLoginForUsers();
      }, {
        timezone: "Asia/Kolkata",
      });
    } catch (err) {
      console.log("err in cronSchedulerToGetNewTokenAngelOne", err);
    }
  },


  cronSchedulerToPlaceOrder: async () => {
    try {
      console.log("In cronSchedulerToPlaceOrder scheduler");

      node_cron.schedule(
        "50 8 * * *",  // Runs every day at 8:30 AM IST
        async () => { await recreateRealTradingOrder(); },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronSchedulerToPlaceOrder", err);
    }
  },

  cronSchedulerToReplaceAmoOrderId: async () => {
    try {
      console.log("In cronSchedulerToReplaceAmoOrderId scheduler");

      node_cron.schedule(
        "05 9 * * *",  // Runs every day at 9:05 AM IST
        async () => { await handleAmoOrderIdConversionToRegularOrderId(); },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronSchedulerToPlaceOrder", err);
    }
  },

  cronSchedulerToGetAngelOneRawOrderBook: async () => {
    try {
      console.log("In cronSchedulerToGetAngelOneRawOrderBook scheduler");

      node_cron.schedule("30 11,13,16 * * *", async () => {
        console.log("Running scheduled market message task...");
        await fillDataInAngelOneRawOrderBookTable();
        await fillDataInAngelOneRawTradeBookTable();
        await angelOneBrokerageCalculator(1099);
        await fillDataInAngelOneUserRMSLimit();
      }, {
        timezone: "Asia/Kolkata"
      });
    } catch (err) {
      console.log("err in cronSchedulerToPlaceOrder", err);
    }
  },
  cronSchedulerRunsEvery15Minutes: async () => {
    try {
      node_cron.schedule(
        "*/15 * * * *",  // Runs every 15 minutes
        async () => {
          // await cancelOpenOrderWhichIsNotPlacedByKoshApp();
          await verifyOrderBookOfAllUser();
        },
      );
    } catch (err) {
      console.log("err in cronSchedulerToVerifyOrderBook", err);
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

      node_cron.schedule(
        "00 20 * * *",  // Runs every day at 8:00 PM IST
        async () => { await verifyOrderCancelledByBroker(); },
        { timezone: "Asia/Kolkata" }
      );

      node_cron.schedule(
        "00 21 * * *",  // Runs every day at 8:00 PM IST
        async () => { await verifyOrderCancelledByBroker(); },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronSchedulerToPlaceOrder", err);
    }
  },

  cronSchedulerToVerifyRangeOfStock: async () => {
    try {
      console.log("In cronSchedulerToVerifyRangeOfStock scheduler");

      node_cron.schedule(
        "*/1 9-15 * * 1-5",  // Runs every 1 minutes from 9:00 AM to 3:59 PM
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
    }
  },

  cronScheduleToVerifyCsdlNsdl: async () => {
    try {
      console.log("In cronScheduleToVerifyCsdlNsdl scheduler");

      node_cron.schedule(
        "00 11 * * *",  // Runs every day at 11:00 PM IST
        async () => { await validateUserCsdl_nsdl(); },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronScheduleToVerifyCsdlNsdl", err);
    }
  },

  cronScheduleToRecreatedNotCreatedInitialOrder: async () => {
    try {
      console.log("In cronScheduleToRecreatedNotCreatedInitialOrder scheduler");

      node_cron.schedule(
        "15 18 * * *",  // Runs every day at 6:15 PM IST
        async () => { await recreateInitialOrderWhichIsNotCreatedInOrderCreationTime(); },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronScheduleToRecreatedNotCreatedInitialOrder", err);
    }
  },
  cronScheduleToRecreatePremarketOrder: async () => {
    try {
      console.log("In cronScheduleToRecreatePremarketOrder scheduler");

      node_cron.schedule(
        "16 9 * * *",  // Runs every day at 9:16 PM IST
        async () => { await recreatePremarketOrder(); },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronScheduleToRecreatePremarketOrder", err);
    }
  },
  
};


