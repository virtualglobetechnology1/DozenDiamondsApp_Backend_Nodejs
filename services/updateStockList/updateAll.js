const { updateBSETickerData } = require("./updateBSETicker");
const { updateNSETickerData } = require("./updateNseTicker");
const { syncStockNames } = require("./updateStockName");

const cronToUpdateStockList = async () => {
    try {
        await updateNSETickerData();
        await updateBSETickerData();
        await syncStockNames();
    } catch (error) {
        logger.error("Error in cronToUpdateStockList: ", error);
    }
};

module.exports = {
    cronToUpdateStockList
};