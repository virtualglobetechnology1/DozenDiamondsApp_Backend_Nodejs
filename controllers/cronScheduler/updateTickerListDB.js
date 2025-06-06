const cron = require("node-cron");
const { syncStockNames } = require("./updateStocksName");
const { updateBSETickerData } = require("./updateListInBSE");
const updateNSETickerData = require("./updateListInNSE");

function scheduleUpdateOfTickerListInDBCron() {
  cron.schedule(
    "0 8 * * 1-5",
    async () => {
      console.log("Starting BSE Bhavcopy update : ");
      await updateBSETickerData();
      await updateNSETickerData();
      await syncStockNames();
    },
    {
      timezone: "Asia/Kolkata",
    }
  );
}

// function scheduleTradeDataCron() {            // Testing insertion logic duplicating as a cron job
//   setInterval(async () => {
//     console.log("Starting BSE Bhavcopy update : ");
//     await updateBSETickerData()
//     await updateNSETickerData()
//     await syncStockNames()
//   }, 5 * 1000); // 10 seconds
// }
module.exports = {
  scheduleUpdateOfTickerListInDBCron,
};
