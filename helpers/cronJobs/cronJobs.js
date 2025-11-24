const { cronToUpdateStockList } = require("../../services/updateStockList/updateAll");
const { cronSchedulerToPlaceOrder, cronSchedulerToGetNewTokenAngelOne, cronSchedulerToVerifyOrderCancelByBroker, cronSchedulerToVerifyRangeOfStock, cronSchedulerToReplaceAmoOrderId, cronSchedulerRunsEvery15Minutes, cronSchedulerToGetAngelOneRawOrderBook } = require("./angelOne/cron");

const cronJobs = async () => {
    await cronToUpdateStockList();
    await cronSchedulerToGetNewTokenAngelOne();
    await cronSchedulerToPlaceOrder();
    await cronSchedulerRunsEvery15Minutes();
    await cronSchedulerToVerifyOrderCancelByBroker();
    await cronSchedulerToReplaceAmoOrderId();
    await cronSchedulerToGetAngelOneRawOrderBook();
    // await cronSchedulerToVerifyRangeOfStock();
}
module.exports = {
    cronJobs
}