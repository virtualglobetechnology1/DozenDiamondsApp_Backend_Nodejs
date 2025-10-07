const { cronSchedulerToPlaceOrder, cronSchedulerToGetNewTokenAngelOne, cronSchedulerToVerifyOrderCancelByBroker, cronSchedulerToVerifyRangeOfStock, cronSchedulerToReplaceAmoOrderId, cronSchedulerRunsEvery15Minutes } = require("./angelOne/cron");

const cronJobs = async () => {
    await cronSchedulerToGetNewTokenAngelOne();
    await cronSchedulerToPlaceOrder();
    await cronSchedulerRunsEvery15Minutes();
    await cronSchedulerToVerifyOrderCancelByBroker();
    await cronSchedulerToReplaceAmoOrderId();
    // await cronSchedulerToVerifyRangeOfStock();
}
module.exports = {
    cronJobs
}