const { cronSchedulerToPlaceOrder, cronSchedulerToVerifyOrderBook, cronSchedulerToVerifyOrderCancelByBroker, cronSchedulerToVerifyRangeOfStock, cronSchedulerToReplaceAmoOrderId } = require("./angelOne/cron");

const cronJobs = async () => {
    await cronSchedulerToPlaceOrder();
    await cronSchedulerToVerifyOrderBook();
    await cronSchedulerToVerifyOrderCancelByBroker();
    await cronSchedulerToReplaceAmoOrderId();
    // await cronSchedulerToVerifyRangeOfStock();
}
module.exports = {
    cronJobs
}