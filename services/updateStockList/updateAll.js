const { updateBSETickerData } = require("./updateBSETicker");
const { updateNSETickerData } = require("./updateNseTicker");
const { syncStockNames } = require("./updateStockName");
const node_cron = require("node-cron");

const cronToUpdateStockList = async () => {
    try {
        node_cron.schedule(
            "30 18 * * *", async () => {
                await updateNSETickerData();
                await updateBSETickerData();
                await syncStockNames();
            }, {
            timezone: "Asia/Kolkata",
        });
    } catch (error) {
        logger.error("Error in cronToUpdateStockList: ", error);
    }
};

module.exports = {
    cronToUpdateStockList
};