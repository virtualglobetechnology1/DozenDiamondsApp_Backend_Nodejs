const { cronSchedulerToPlaceOrder, cronSchedulerToVerifyOrderBook, cronSchedulerToVerifyOrderCancelByBroker, cronSchedulerToVerifyRangeOfStock, cronSchedulerToReplaceAmoOrderId, cronSchedulerExecuteOrderCreatedByAngelOneAPP } = require("./angelOne/cron");

const cronJobs = async () => {
    await cronSchedulerToPlaceOrder();
    await cronSchedulerToVerifyOrderBook();
    await cronSchedulerToVerifyOrderCancelByBroker();
    await cronSchedulerToReplaceAmoOrderId();
    await cronSchedulerExecuteOrderCreatedByAngelOneAPP();
    // await cronSchedulerToVerifyRangeOfStock();
}
module.exports = {
    cronJobs
}