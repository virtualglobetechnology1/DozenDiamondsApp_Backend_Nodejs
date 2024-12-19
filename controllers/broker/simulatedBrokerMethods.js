const { dd_stock } = require("../../models/stock/stockModel");
const { dd_selected_stocks } = require("../../util/associations");
const { convertToCurrency } = require("../reuse/conversion");

const simulatedBroker = async (order) => {
    const { units, price, productType, orderType, tickerId, userId, tradingMode } = order;

    // Fetch the simulated price for the stock
    // const simulatedPriceData = await dd_selected_stocks.findOne({
    //     attributes: ["ss_simulated_price", "ss_ltp_provided_by_broker"],
    //     where: { ss_ticker_id: tickerId, ss_reg_id: userId },
    //     raw: true
    // });

    // const simulatedPrice = simulatedPriceData ? convertToCurrency(simulatedPriceData.ss_simulated_price) : null;
    // console.log("simulatedPrice", simulatedPrice)

    // Determine if the order should be executed based on the order type
    const priceData = await dd_selected_stocks.findOne({
        attributes: ["ss_simulated_price"],
        where: { ss_ticker_id: tickerId , ss_reg_id: userId },
        raw: true
    });

    const ltpPriceData = await dd_stock.findOne({
        attributes: ["ticker_price"],
        where: { ticker_id: tickerId },
        raw: true
    });

    let selectedPrice = null;

    console.log("tradingMode__", tradingMode)

    // Determine which price to use based on the trading mode
    if (tradingMode === "SIMULATION-PAPER") {
        selectedPrice = priceData ? convertToCurrency(priceData.ss_simulated_price) : null;
    } else if (tradingMode === "REALTIME-PAPER" || tradingMode === "REAL") {
        selectedPrice = ltpPriceData ? convertToCurrency(ltpPriceData.ticker_price) : null;
    } else {
        throw new Error("Invalid trading mode specified");
    }

    console.log("Selected Price:", selectedPrice);
    let isExecuted = false;


    if (orderType === "BUY" && productType == "LIMIT") {
        if (selectedPrice <= convertToCurrency(price)) {
            isExecuted = true; // Order can be executed
        }
    } else if (orderType === "SELL" && productType == "LIMIT") {
        if (selectedPrice >= convertToCurrency(price)) {
            isExecuted = true; // Order can be executed
        }
    }

    //
    if (orderType === "SELL" && productType == "MARKET") {
        isExecuted = true;
    }
    if (orderType === "BUY" && productType == "MARKET") {
        isExecuted = true;
    }


    // Simulate the execution details if the order is executed
    let executedUnits = 0;
    let executedPrice = selectedPrice;
    let status = 'Pending'; // Default to 'Pending' if not executed

    if (isExecuted) {

        executedUnits = units
        if (executedUnits === units) {
            status = 'Executed';
        } else {
            status = 'Partially Executed';
        }
        executedPrice = selectedPrice
    } else {
        status = 'Rejected'; // Order is rejected if the conditions don't match
    }

    return {
        executedUnits,
        executedPrice: executedPrice,
        orderType,
        status
    };
};

const order = {
    units: 50,  // Number of units requested
    price: 22.56,  // Order price
    productType: 'LIMIT',  // Order type
    orderType: 'BUY',  // Order type
    tickerId: 3,
    userId: 717,
}

// await simulatedBroker(order)
module.exports = { simulatedBroker }
