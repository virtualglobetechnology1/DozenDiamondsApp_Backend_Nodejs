
require('dotenv').config();
const {
    SmartAPI,
    WebSocket,
    WebSocketClient,
    WebSocketV2,
} = require("smartapi-javascript");
const { TOTP } = require("totp-generator");
const TradingService = require('../../broker/tradingService');
const { convertToUnits, convertToCurrency } = require('../reuse/conversion');
const { dd_positions } = require('../../models/position/positionModels');
const { dd_broker } = require('../../models/broker/brokerModel');
const { dd_brokerage_and_taxes } = require('../../models/brokerageAndTaxes/brokerageAndTaxes');
const { create_user_activity } = require('../activity/activityMethods');
// const { placeSimulateOrder } = require('../../simulated-broker-apis/simulated-broker-operations');
// const { dd_ticker_list } = require('../../../models/symbolModels/symbolModel');
// const { angelOneIndividualOrderStatus } = require('../brokerApis/angelOneApis/angelOneMethods');

let smart_api = new SmartAPI({
    api_key: process.env.API_KEY, // PROVIDE YOUR API KEY HERE
    // OPTIONAL : If user has valid access token and refresh token then it can be directly passed to the constructor.
    // access_token: "YOUR_ACCESS_TOKEN",
    // refresh_token: "YOUR_REFRESH_TOKEN"
});

const placeLimitOrder = async (transactiontype, tradingsymbol, symboltoken, exchangeType, ordertype, price, quantity) => {
    try {
        const token = TOTP.generate(process.env.TOTP_SECRET);

        const sessionData = await smart_api.generateSession(
            "P481181",
            "2023",
            `${token.otp}`
        );

        console.log("sessionData", sessionData);
        let requestData = req.body;
        const transactiontype = requestData.transactiontype;
        const tradingsymbol = requestData.tradingsymbol;
        const symboltoken = requestData.symboltoken;
        const exchangeType = requestData.exchangeType;
        const ordertype = requestData.ordertype;
        const price = requestData.price;
        const quantity = requestData.quantity;

        console.log("requestData------->", requestData);

        const placedOrder = await smart_api.placeOrder({
            variety: "NORMAL",
            // tradingsymbol: "SBIN-EQ",
            tradingsymbol: tradingsymbol,
            // symboltoken: "3045",
            symboltoken: symboltoken,
            transactiontype: transactiontype,
            exchange: exchangeType,
            ordertype: ordertype,
            producttype: "LIMIT",
            duration: "DAY",
            price: price,
            squareoff: "0",
            stoploss: "0",
            quantity: quantity,
        });

        return { status: true, message: "Order placed succesfully", data: placedOrder }
    } catch (err) {
        console.log(err);
        return { status: false, error: err }
    }
}
//change here  the most  

const realTradingBroker = async (order) => {
    const {
        orderType,
        userId,
        broker_uid,
        units,
        orderObject,
    } = order;

    try {
        const user = {
            broker: "AngelOne",
            userId: userId
        }
        const traTradingService = await TradingService.create(user);
        let executedUnits = 0;
        let executedPrice = null;
        let status = "Pending";
        const orderDetailsRes = await traTradingService.getOrderDetails({ broker_uid: broker_uid });
        if (orderDetailsRes?.status == "complete" || orderDetailsRes?.orderstatus == "complete") {
            status = "Executed";
            const orderUnits = convertToUnits(units);
            const totalOfFilledAndUnfilledShares = convertToUnits(orderDetailsRes.filledshares) + convertToUnits(orderDetailsRes.unfilledshares);
            const alreadyFilledShares = Math.abs(orderUnits) - totalOfFilledAndUnfilledShares;
            const closeUnits = alreadyFilledShares + convertToUnits(orderDetailsRes.filledshares);
            const filledUnits = Math.abs(convertToUnits(closeUnits));
            executedUnits = orderType == "BUY" ? convertToUnits(filledUnits) : -convertToUnits(filledUnits);
        } else if (orderDetailsRes.status == "rejected") {
            status = "Rejected";
        }
        executedPrice = convertToCurrency(orderDetailsRes.averageprice);
        const tradeBook = await traTradingService.getTradeBook(orderObject.order_id);
        let orderTradeList = [];
        if (Array.isArray(tradeBook?.data)) {
            orderTradeList = getOrderTradeByOrderId(tradeBook?.data, orderDetailsRes.orderid);
        }

        let totalBrokerage = 0;
        let totalOtherCharges = 0;
        for (const orderTrade of orderTradeList) {
            const brokerageParametersObj = {
                userId: userId,
                product_type: orderTrade.producttype,
                transaction_type: orderType,
                price: orderTrade.fillprice,
                quantity: orderTrade.fillsize,
                symbol_name: orderObject.order_stock_name,
                exchange: orderObject.order_exchange
            }

            // const brokerageAndTaxes = await traTradingService.calculateBrokerageAndTaxes(brokerageParametersObj);
            // const { brokerage, otherCharges } = brokerageAndTaxesCalculator(brokerageAndTaxes);
            // totalBrokerage += convertToCurrency(brokerage);
            // totalOtherCharges += convertToCurrency(otherCharges);
        }

        let cashGain = calculateParametersFromOrderTradeList(orderTradeList, calculateCashGainUsingTrade);
        let closedUnits = calculateParametersFromOrderTradeList(orderTradeList, calculateTotalExecutedUnitsUsingTrade);
        let closedPrice = calculateExecutionPrice(cashGain, closedUnits, orderType);

        if (orderTradeList.length == 0 || closedPrice == 0 || closedUnits == 0) {
            closedUnits = executedUnits;
            closedPrice = executedPrice;
            cashGain = -executedUnits * executedPrice;
        }


        console.log("cashGain, closedUnits, closedPrice, orderTradeList", cashGain, closedUnits, closedPrice, orderTradeList);

        await create_user_activity(
            `Calculate cashGain, closedUnits, closedPrice for orderId: ${orderObject.order_id} = ${cashGain}, ${closedUnits}, ${closedPrice}.`,
            userId,
            orderObject.order_ladder_id || null,
            {},
            "Calculate Details",
            2,
            null,
        );
        return {
            executedUnits: closedUnits,
            executedPrice: closedPrice,
            orderType,
            status,
            brokerage: totalBrokerage,
            otherCharges: totalOtherCharges,
            cashGain: cashGain
        };

    } catch (error) {
        console.error("Error in realTradingBroker:", error);
        throw error;
    }
};

const brokerageAndTaxesCalculator = (brokerageAndTaxes) => {
    let brokerage = 0;
    let otherCharges = 0;
    if (brokerageAndTaxes && brokerageAndTaxes["charges"] && Array.isArray(brokerageAndTaxes["charges"])) {
        const charges = brokerageAndTaxes["charges"][0];
        if (Array.isArray(charges["breakup"])) {
            for (const totalChargesBreakUp of charges["breakup"]) {
                if (totalChargesBreakUp.name == "Angel One Brokerage") {
                    brokerage = convertToCurrency((totalChargesBreakUp.amount).toFixed(2))
                }

                if (totalChargesBreakUp.name == "External Charges") {
                    if (Array.isArray(totalChargesBreakUp["breakup"])) {
                        for (const externalCharges of totalChargesBreakUp["breakup"]) {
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

    return { brokerage: brokerage, otherCharges: otherCharges }
}


const getOrderTradeByOrderId = (tradeBookData, orderId) => {
    const orderTradeList = [];
    for (const trade of tradeBookData) {
        if (trade.orderid == orderId) {
            orderTradeList.push(trade);
        }
    }
    return orderTradeList;
}

const getOrderTradeBySameStockAndExchange = (tradeBookData, stockDetails) => {
    const { ticker, exchange } = stockDetails;
    const tickerName = ticker.split("-")[0];

    const orderTradeList = [];
    for (const trade of tradeBookData) {
        if (trade.tradingsymbol == tickerName && trade.exchange == exchange) {
            orderTradeList.push(trade);
        }
    }
    return orderTradeList;
}

const calculateDPChargesForUser = async () => {
    try {
        const positionList = await dd_positions.findAll({ where: { postn_position_status: "OPEN", postn_trading_mode: "REAL", isDeletedPosition: false }, raw: true })

        for (const position of positionList) {
            const userId = position.postn_user_id;
            try {
                const brokerDetails = await dd_broker.findOne({ where: { reg_id: userId }, raw: true });
                const user = { broker: brokerDetails.broker_name, userId: userId };
                const tradingService = await TradingService.create(user);

                const ticker = position.postn_ticker_id;
                const exchange = position.postn_exchange;

                const tradeBook = await tradingService.getTradeBook();
                let orderTradeList = [];
                if (Array.isArray(tradeBook?.data)) {
                    const obj = { ticker: ticker, exchange: exchange };
                    orderTradeList = getOrderTradeBySameStockAndExchange(tradeBook?.data, obj);
                }
                let flag = false;
                if (orderTradeList.length > 0) {
                    flag = isTheirAnyDeliveryTradeHappened(orderTradeList)
                }

                if (flag == true) {
                    await addUserDPCharges(userId);
                }

            } catch (error) {
                await create_user_activity(
                    "Error from calculateDPChargesForUser function",
                    userId,
                    null,
                    { error: error.message },
                    "Logging Bugs",
                    4,
                    null,
                    ""
                );

            }
        }

    } catch (error) {

    }
}

const isTheirAnyDeliveryTradeHappened = (orderTradeList) => {
    let flag = false;
    for (const orderTrade of orderTradeList) {
        if (orderTrade.producttype == 'DELIVERY') {
            return true;
        }
    }
    return flag;
}

const addUserDPCharges = async (userId) => {
    const brokerageAndTaxes = await dd_brokerage_and_taxes.findOne({
        where: { reg_id: userId },
        order: [['createdAt', 'DESC']],
        attributes: ['cumulative_charges']
    });

    const brokerAndTaxObj = {
        reg_id: userId,
        cumulative_charges: convertToCurrency(brokerageAndTaxes.cumulative_charges) + 23.60,
        tax_and_other_charges: 23.60
    }

    await dd_brokerage_and_taxes.create(brokerAndTaxObj);
}

const calculateParametersFromOrderTradeList = (orderTradeList, logic) => {
    let totalValue = 0;
    for (const orderTrade of orderTradeList) {
        totalValue += logic(orderTrade);
    }
    return totalValue;
}

const calculateCashGainUsingTrade = (orderTrade) => {
    const tradeExecutionPrice = convertToCurrency(convertToCurrency((orderTrade.fillprice)).toFixed(2));
    const tradeExecutedUnits = convertToUnits(orderTrade.fillsize);
    const sign = orderTrade.transactiontype === "BUY" ? -1 : 1;

    const tradeValue = sign * tradeExecutionPrice * tradeExecutedUnits;
    return convertToCurrency(tradeValue.toFixed(2)); // ✅ 6994.80

}

const calculateTotalExecutedUnitsUsingTrade = (orderTrade) => {
    const sign = orderTrade.transactiontype === "BUY" ? 1 : -1;
    return sign * convertToUnits(orderTrade.fillsize);
}

const calculateExecutionPrice = (cashGain, closedUnits, type) => {
    return convertToCurrency((- cashGain / closedUnits).toFixed(5));
}

module.exports = {
    placeLimitOrder,
    realTradingBroker,
    calculateDPChargesForUser
}