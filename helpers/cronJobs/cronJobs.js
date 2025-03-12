const { cronSchedulerToPlaceOrder, cronSchedulerToVerifyOrderBook, cronSchedulerToVerifyOrderCancelByBroker, cronSchedulerToVerifyRangeOfStock } = require("./angelOne/cron");

const cronJobs = async () => {
    await cronSchedulerToPlaceOrder();
    await cronSchedulerToVerifyOrderBook();
    await cronSchedulerToVerifyOrderCancelByBroker();
    // await cronSchedulerToVerifyRangeOfStock();
}
module.exports = {
    cronJobs
}