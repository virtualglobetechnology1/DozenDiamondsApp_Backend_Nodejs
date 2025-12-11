const { cronToUpdateStockList } = require("../../services/updateStockList/updateAll");
const { cronSchedulerToPlaceOrder, cronSchedulerToGetNewTokenAngelOne, cronSchedulerToVerifyOrderCancelByBroker, cronSchedulerToVerifyRangeOfStock, cronSchedulerToReplaceAmoOrderId, cronSchedulerRunsEvery15Minutes, cronSchedulerToGetAngelOneRawOrderBook } = require("./angelOne/cron");
const { cronSchedulerToGetNewTokenShoonya } = require("./shoonya/cron");
// cronSchedulerToGetNewTokenShoonya
const cronJobs = async () => {
    await cronToUpdateStockList();
    await cronSchedulerToGetNewTokenAngelOne();
    await cronSchedulerToPlaceOrder();
    await cronSchedulerRunsEvery15Minutes();
    await cronSchedulerToVerifyOrderCancelByBroker();
    await cronSchedulerToReplaceAmoOrderId();
    await cronSchedulerToGetAngelOneRawOrderBook();
    await cronSchedulerToGetNewTokenShoonya();
    // await cro
    // await cronSchedulerToVerifyRangeOfStock();
}
module.exports = {
    cronJobs
}