const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { groupWhatsAppMessage } = require("../../services/groupWhatsappMessage");
const { sendWhatsAppMessage } = require("../../services/whatsappMessage");
const {dd_registrations} = require("../../models/user/registrationModel");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
const { getBrokerageAndTaxes } = require("../smartAPIs/smartApiFunctions");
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
  const stockDetails = await dd_stock.findOne({ attributes: ["ticker_name", "ticker_exchange"], where: { ticker_id: tickerId }, raw: true });
  const tickerDetails = { tickerId: tickerId, ticker: stockDetails.ticker_name, exchange: stockDetails.ticker_exchange }
  if (tradingMode === "SIMULATION-PAPER") {
    selectedPrice = await getUserSimulatedPrice(tickerId, userId);
  }
  else if (tradingMode === "REALTIME-PAPER" || tradingMode === "REAL") {
    selectedPrice = await getLatestStockPrice(tickerDetails);
  }
  else {
    throw new Error("Invalid trading mode specified");
  }

  console.log("Selected Price:", selectedPrice, "price :", price);
  let isExecuted = false;
  if (convertToCurrency(selectedPrice) > 0 && convertToCurrency(selectedPrice) != null) {
    if (orderType === "BUY" && productType == "LIMIT") {
      if (convertToCurrency(selectedPrice) <= convertToCurrency(price).toFixed(5)) {
        isExecuted = true; // Order can be executed
      }
    } else if (orderType === "SELL" && productType == "LIMIT") {
      if (convertToCurrency(selectedPrice) >= convertToCurrency(price).toFixed(5)) {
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
  let executedPrice = convertToCurrency(selectedPrice);
  let status = "Pending"; // Default to 'Pending' if not executed

  if (isExecuted) {
    executedUnits = units;
    if (executedUnits === units) {
      status = "Executed";
    } else {
      status = "Partially Executed";
    }
    executedPrice = convertToCurrency(selectedPrice);

     try {

        const user = await dd_registrations.findOne({
            where: { reg_id: userId },
            raw: true,
            });
  const normalizedMobile = String(user?.reg_mobile).replace(/\D/g, "");
        await sendWhatsAppMessage({
        jid:`${normalizedMobile}@s.whatsapp.net`,
        message: `Hi ${user?.reg_username}
        Your order executed for ${stockDetails.ticker_name} (${stockDetails.ticker_exchange}).
        Executed Price: ${executedPrice}
        Executed Units: ${executedUnits}
        Order Type: ${orderType}
        `,
        });
        await groupWhatsAppMessage({
          username: user?.reg_username,
          message: `${user?.reg_username}'s order executed for ${stockDetails.ticker_name} (${stockDetails.ticker_exchange}).
          Executed Price: ${executedPrice}
          Executed Units: ${executedUnits}
          Order Type: ${orderType}
          `,
      });
        
      } catch (error) {
        
        console.log("Error in sending order creation notification to user");

      }





  } else {
    status = "Rejected"; // Order is rejected if the conditions don't match
  }

  const brokerageParametersObj = {
    product_type: "DELIVERY",
    transaction_type: orderType,
    price: executedPrice,
    quantity: orderType === "BUY" ? convertToUnits(executedUnits) : -convertToUnits(executedUnits),
    symbol_name: stockDetails.ticker_name,
    exchange: stockDetails.ticker_exchange
  }
  let brokerage = 0;
  let otherCharges = 0;
  console.log("brokerageParametersObj", brokerageParametersObj);
  if (stockDetails.ticker_exchange != "NYSE" && stockDetails.ticker_exchange != "NASDAQ") {
    const brokerageAndTaxes = await getBrokerageAndTaxes(brokerageParametersObj);
    ({ brokerage, otherCharges } = brokerageAndTaxesCalculator(brokerageAndTaxes));
  } 

  return {
    executedUnits,
    executedPrice: executedPrice,
    orderType,
    status,
    brokerage,
    otherCharges
  };
};

const brokerageAndTaxesCalculator = (brokerageAndTaxes) => {
  let brokerage = 0;
  let otherCharges = 0;
  if (brokerageAndTaxes && brokerageAndTaxes["charges"] && Array.isArray(brokerageAndTaxes["charges"])) {
    const charges = brokerageAndTaxes["charges"][0];
    if (Array.isArray(charges["breakup"])) {
      for (const totalChargesBreakUp of charges["breakup"]) {
        if (totalChargesBreakUp.name == "Angel One Brokerage") {
          console.log("totalChargesBreakUp", totalChargesBreakUp);

          brokerage = convertToCurrency((totalChargesBreakUp.amount).toFixed(2))
        }

        if (totalChargesBreakUp.name == "External Charges") {
          if (Array.isArray(totalChargesBreakUp["breakup"])) {
            for (const externalCharges of totalChargesBreakUp["breakup"]) {
              console.log("externalCharges", externalCharges);

              otherCharges += convertToCurrency((externalCharges.amount).toFixed(2))
            }
          }
        }
        if (totalChargesBreakUp.name == "Taxes") {
          if (Array.isArray(totalChargesBreakUp["breakup"])) {
            for (const taxes of totalChargesBreakUp["breakup"]) {
              otherCharges += convertToCurrency((taxes.amount).toFixed(2))
            }
          }
        }
      }
    }
  }

  console.log("brokerageAndTaxes", brokerageAndTaxes);
  console.log("brokerageAndTaxes", JSON.stringify(brokerageAndTaxes));

  return { brokerage: brokerage, otherCharges: otherCharges }
}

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
