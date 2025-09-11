
require('dotenv').config();
const {
    SmartAPI,
    WebSocket,
    WebSocketClient,
    WebSocketV2,
} = require("smartapi-javascript");
const { TOTP } = require("totp-generator");

const { convertToUnits } = require('../reuse/conversion');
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
    const TradingService = require('../../broker/tradingService');
    const {
        orderType,
        userId,
        broker_uid,
        units,
        broker_order_id
    } = order;
      
    try {

        console.log(order,"order79")
        const user = {
            broker: "Zerodha",
            userId: 8261
        }
        const traTradingService = new TradingService(user);
      console.log("traTradingService85",traTradingService)
        let executedUnits = 0;
        let executedPrice = null;
        let status = "Pending";
        const orderDetailsRes = await traTradingService.getOrderDetails(order);
        console.log(orderDetailsRes,"orderDetailsRes")
        if (orderDetailsRes?.status == "complete" || orderDetailsRes?.orderstatus == "complete" || orderDetailsRes?.status == "rejected" ) {
            status = "Executed";
            const orderUnits = convertToUnits(units);
            const totalOfFilledAndUnfilledShares = convertToUnits(orderDetailsRes?.filledshares) + convertToUnits(orderDetailsRes?.unfilledshares);
            const alreadyFilledShares = Math.abs(orderUnits) - totalOfFilledAndUnfilledShares;
            const closeUnits = alreadyFilledShares + convertToUnits(orderDetailsRes?.filledshares);
            const filledUnits = Math.abs(convertToUnits(closeUnits));
            executedUnits = orderType == "BUY" ? convertToUnits(filledUnits) : -convertToUnits(filledUnits);
        } else if (orderDetailsRes?.status == "Rejected") {
            status = "Rejected";
        }
        executedPrice = orderDetailsRes.averageprice;
       
        return {
            executedUnits,
            executedPrice: executedPrice,
            orderType,
            status,
        };
    
    } catch (error) {
        console.error("Error in realTradingBroker:", error);
        throw error;
    }
};




module.exports = {
    placeLimitOrder,
    realTradingBroker
}