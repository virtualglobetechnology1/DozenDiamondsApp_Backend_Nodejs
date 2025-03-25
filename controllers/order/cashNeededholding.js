const { convertToCurrency } = require("../reuse/conversion");

let tradeHistory = [];
function startTrade(investment, currentPrice, stepSize, limitPrice) {
  let initialInvestment = investment * 0.66; // 66% used for initial buy
  let reservedFunds = investment * 0.34; // 34% reserved

  let initialQuantity = initialInvestment / currentPrice; // Quantity bought initially

  // Investment is fully utilized after initial buy
  investment = 0;

  let orders = [
    {
      price: currentPrice,
      quantity: initialQuantity,
      type: "INITAL BUY",
    },
  ];

  // Future Buy Order at (currentPrice + stepSize)

  let futureQuantity = reservedFunds / limitPrice;

  let futureOrders = [];
  let currentOrders = [];

  // Condition: Ensure sufficient reserved funds and valid quantity
  if (reservedFunds >= stepSize && futureQuantity > 0) {
    futureOrders.push({
      price: limitPrice,
      futureQuantity: futureQuantity,
      type: "BUY HOLDING ORDER",
    });

    // Deduct the amount needed for the buy order
    reservedFunds -= futureQuantity * limitPrice;
  }

  const orderSize = 10;
  if (orders[0]?.type == "INITAL BUY") {
    let buyprice = (currentPrice - stepSize) * orderSize;
    let sellprice = (currentPrice + stepSize) * orderSize;
    let checkBuyFutureQuantity = Math.ceil(buyprice / limitPrice);
    let checkSellFutureQuantity = Math.ceil(sellprice / limitPrice);

    if (checkBuyFutureQuantity < futureQuantity) {
      futureQuantity -= checkBuyFutureQuantity;

      currentOrders.push({
        price: buyprice,
        quantity: Math.ceil(initialQuantity + checkBuyFutureQuantity),
        type: "BUY ORDER",
      });

      if (checkSellFutureQuantity > 0) {
        let halfSellQty = Math.ceil(checkSellFutureQuantity * 0.5);
        futureQuantity += halfSellQty;
        console.log(`Half Sell Quantity: ${halfSellQty}`);

        let extraCashGenerated = halfSellQty * limitPrice;
        currentOrders.push({
          price: sellprice,
          quantity: Math.ceil(initialQuantity - checkSellFutureQuantity),
          type: "SELL ORDER",
        });
        console.log(`Extra Cash Generated: ${extraCashGenerated}`);
      }
    }
  }

  let tradeData = {
    totalInvestment: investment,
    currentPrice,
    stepSize,
    initialInvestment,
    reservedFunds,
    futureQuantity: futureOrders.length ? futureQuantity : 0,
    futureOrders,
    initialQuantity,
    currentOrders,
    orderSize,
  };
  tradeHistory.push(tradeData);

  return tradeData;
}

function cashHoldingOrder(cashNeeded, stockPrice) {
  let isGreaterthan250 = false;
  if (stockPrice >= 250) {
    isGreaterthan250 = true;
  }
  const lowerBuyOrderPrice = stockPrice / 10;
  const unitsToBuyAtLowerPrice = Math.floor(cashNeeded / lowerBuyOrderPrice);

  let actualLowerBuyOrderPrice = convertToCurrency(
    (cashNeeded / unitsToBuyAtLowerPrice).toFixed(2)
  );
  if (isGreaterthan250) {
    let difference = convertToCurrency(
      (actualLowerBuyOrderPrice % 0.05).toFixed(2)
    );
    if (difference != 0.05) {
      actualLowerBuyOrderPrice = actualLowerBuyOrderPrice - difference;
    }
  }
  return {
    actualLowerBuyOrderPrice,
    unitsToBuyAtLowerPrice,
  };
}

module.exports = { startTrade, cashHoldingOrder };
// Example Usage
// const trade1 = startTrade(1000000, 4600, 100 , 2000);
// const trade2 = startTrade(1000000, 4600, 100 , 2000);

// console.log("here is the result: ", cashHoldingOrder(10232, 500));
// console.log("Trade History:", JSON.stringify(tradeHistory, null, 2));

// Questions

// 1. How can we decide limit Price for any Stock?
// 2. while selling, how can we decide what percent it shall go to extraa Cash and Next buyOrder?
