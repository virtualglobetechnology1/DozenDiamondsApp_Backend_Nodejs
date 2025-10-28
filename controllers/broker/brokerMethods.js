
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
        const traTradingService = new TradingService(user);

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
        executedPrice = orderDetailsRes.averageprice;

        const tradeBook = await traTradingService.getTradeBook();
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

            const brokerageAndTaxes = await traTradingService.calculateBrokerageAndTaxes(brokerageParametersObj);
            const { brokerage, otherCharges } = brokerageAndTaxesCalculator(brokerageAndTaxes);
            totalBrokerage += convertToCurrency(brokerage);
            totalOtherCharges += convertToCurrency(otherCharges);
        }

        return {
            executedUnits,
            executedPrice: executedPrice,
            orderType,
            status,
            brokerage: totalBrokerage,
            otherCharges: totalOtherCharges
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

module.exports = {
    placeLimitOrder,
    realTradingBroker
}