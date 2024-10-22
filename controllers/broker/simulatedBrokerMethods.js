const { dd_selected_stocks } = require("../../util/associations");
const { convertToCurrency } = require("../reuse/conversion");

const simulatedBroker = async (order) => {
    const { units, price, productType, orderType, tickerId, userId } = order;

    // Fetch the simulated price for the stock
    const simulatedPriceData = await dd_selected_stocks.findOne({
        attributes: ["ss_simulated_price"],
        where: { ss_ticker_id: tickerId, ss_reg_id: userId },
        raw: true
    });

    const simulatedPrice = simulatedPriceData ? convertToCurrency(simulatedPriceData.ss_simulated_price) : null;
    // console.log("simulatedPrice", simulatedPrice)

    // Determine if the order should be executed based on the order type
    let isExecuted = false;


    if (orderType === "BUY" && productType == "LIMIT") {
        if (simulatedPrice <= convertToCurrency(price)) {
            isExecuted = true; // Order can be executed
        }
    } else if (orderType === "SELL" && productType == "LIMIT") {
        if (simulatedPrice >= convertToCurrency(price)) {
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
    let executedPrice = simulatedPrice;
    let status = 'Pending'; // Default to 'Pending' if not executed

    if (isExecuted) {

        executedUnits = units
        if (executedUnits === units) {
            status = 'Executed';
        } else {
            status = 'Partially Executed';
        }
        executedPrice = simulatedPrice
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
