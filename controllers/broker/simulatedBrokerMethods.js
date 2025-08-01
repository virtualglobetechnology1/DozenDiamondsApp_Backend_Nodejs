const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { convertToCurrency } = require("../reuse/conversion");
const { getUserSimulatedPrice, getLatestStockPrice } = require("../stock/stockMethods");

const simulatedBroker = async (order) => {
  const {
    units,
    price,
    productType,
    orderType,
    tickerId,
    userId,
    tradingMode,
  } = order;

  let selectedPrice = null;
  if (tradingMode === "SIMULATION-PAPER") {
    selectedPrice = await getUserSimulatedPrice(tickerId, userId);
  }
  else if (tradingMode === "REALTIME-PAPER" || tradingMode === "REAL") {
    const stockDetails = await dd_stock.findOne({ attributes: ["ticker_name", "ticker_exchange"], where: { ticker_id: tickerId }, raw: true });
    const tickerDetails = { tickerId: tickerId, ticker: stockDetails.ticker_name, exchange: stockDetails.ticker_exchange }
    selectedPrice = await getLatestStockPrice(tickerDetails);
  }
  else {
    throw new Error("Invalid trading mode specified");
  }

  console.log("Selected Price:", selectedPrice, "price :", price);
  let isExecuted = false;
  if (selectedPrice > 0 && selectedPrice != null) {
    if (orderType === "BUY" && productType == "LIMIT") {
      if (selectedPrice <= convertToCurrency(price).toFixed(2)) {
        isExecuted = true; // Order can be executed
      }
    } else if (orderType === "SELL" && productType == "LIMIT") {
      if (selectedPrice >= convertToCurrency(price).toFixed(2)) {
        isExecuted = true; // Order can be executed
      }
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
  let status = "Pending"; // Default to 'Pending' if not executed

  if (isExecuted) {
    executedUnits = units;
    if (executedUnits === units) {
      status = "Executed";
    } else {
      status = "Partially Executed";
    }
    executedPrice = selectedPrice;
  } else {
    status = "Rejected"; // Order is rejected if the conditions don't match
  }

  return {
    executedUnits,
    executedPrice: executedPrice,
    orderType,
    status,
  };
};

const order = {
  units: 50, // Number of units requested
  price: 22.56, // Order price
  productType: "LIMIT", // Order type
  orderType: "BUY", // Order type
  tickerId: 3,
  userId: 717,
};

// await simulatedBroker(order)
module.exports = { simulatedBroker };
