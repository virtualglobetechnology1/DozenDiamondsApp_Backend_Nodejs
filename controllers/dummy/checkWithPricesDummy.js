const { errorResponse } = require("../errorhandler/responseHandler")
const { convertToCurrency } = require("../reuse/conversion")


const checkWithPricesDummy = async (orderOpenPrice, stepSize, defaultBuySellQty, res) => {

    try {
        // console.log("orderOpenPrice", orderOpenPrice)
        // console.log("stepSize", stepSize)
        // console.log("defaultBuySellQty", defaultBuySellQty)
        const newBuyPrice = convertToCurrency(orderOpenPrice) - convertToCurrency(stepSize)
        const newSellPrice = convertToCurrency(orderOpenPrice) + convertToCurrency(stepSize)
        const newBuyQty = defaultBuySellQty
        const newSellQty = defaultBuySellQty


        return { buyPrice: newBuyPrice, buyQty: newBuyQty, sellPrice: newSellPrice, sellQty: newSellQty }

    } catch (error) {
        throw error;
        // return errorResponse(res, 500)
    }
}

module.exports = { checkWithPricesDummy }