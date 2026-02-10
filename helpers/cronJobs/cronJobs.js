const { cronToUpdateStockList } = require("../../services/updateStockList/updateAll");
const { cronSchedulerToPlaceOrder, cronSchedulerToGetNewTokenAngelOne, cronSchedulerToVerifyOrderCancelByBroker, cronSchedulerToVerifyRangeOfStock, cronSchedulerToReplaceAmoOrderId, cronSchedulerRunsEvery15Minutes, cronSchedulerToGetAngelOneRawOrderBook, cronScheduleToVerifyCsdlNsdl, cronScheduleToRecreatedNotCreatedInitialOrder, cronScheduleToRecreatePremarketOrder } = require("./angelOne/cron");
const { cronSchedulerToGetNewTokenForBroker } = require("./autoLogin/autoLoginBrokerCrons");
const { cronSchedulerToGetNewTokenShoonya, cronSchedulerToGetNewTokenSharekhan, cronSchedulerToGetNewTokenProfitmart } = require("./shoonya/cron");
const { cronSchedulerToHandleShareKhanOrderTracking } = require("./sharekhan/sharekhanCrons");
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
    await cronSchedulerToGetNewTokenSharekhan();  
    await cronSchedulerToGetNewTokenProfitmart();
    await cronSchedulerToGetNewTokenForBroker();
    // await cro
    // await cronSchedulerToVerifyRangeOfStock();
    await cronScheduleToVerifyCsdlNsdl()
    await cronScheduleToRecreatePremarketOrder()
    await cronScheduleToRecreatedNotCreatedInitialOrder()
    await cronSchedulerToHandleShareKhanOrderTracking()
}
module.exports = {
    cronJobs
}