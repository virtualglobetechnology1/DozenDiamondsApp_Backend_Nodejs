const { cronSchedulerToPlaceOrder, cronSchedulerToVerifyOrderBook, cronSchedulerToVerifyOrderCancelByBroker } = require("./angelOne/cron");

const cronJobs = async () => {
    await cronSchedulerToPlaceOrder();
    await cronSchedulerToVerifyOrderBook();
    await cronSchedulerToVerifyOrderCancelByBroker();
}
module.exports = {
    cronJobs
}