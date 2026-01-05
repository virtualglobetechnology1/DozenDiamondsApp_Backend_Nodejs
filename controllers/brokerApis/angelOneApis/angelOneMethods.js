const { dd_angel_one_daily_order_book } = require("../../../models/AngelOneOrderBook/angelOneDailyOrderBook");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_ladders_implementation } = require("../../../models/ladder/ladderModels");
const { dd_orders } = require("../../../models/order/orderModel");
const { dd_orders_trades } = require("../../../models/ordersTrades/ordersTradesModel");
const { dd_stock } = require("../../../models/stock/stockModel");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { BadRequestError, errorResponse, InternalServerError, NotFoundError, AuthorizationError } = require("../../errorhandler/responseHandler");
const { convertToCurrency, convertToUnits } = require("../../reuse/conversion");
const { getLtpStockListByTokenSymbolsAngelOne } = require("../brokesltpMethods");

const { ANGEL_ONE_PLACE_ORDER_URL, ANGEL_ONE_COOKIE, ANGEL_ONE_INDIVIDUAL_ORDER_STATUS_URL, ANGEL_ONE_CANCEL_ORDER_URL, ANGEL_ONE_FUNDS_AND_MARGINS_URL, ANGEL_ONE_CREATE_RULE_URL, ANGEL_ONE_CANCEL_RULE_URL, ANGEL_ONE_ORDER_BOOK_URL, ANGEL_ONE_RULE_DETAILS_URL, ANGEL_ONE_RULE_MODIFY_URL, ANGEL_ONE_LTP_DATA_URL, ANGEL_ONE_LIVE_MARKET_DATA_URL, ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_ALL_HOLDINGS_URL, ANGEL_ONE_MODIFY_ORDER_URL, ANGEL_ONE_CUSTOMER_LOGIN_URL, ANGEL_ONE_TRADE_BOOK_URL, ANGEL_ONE_BROKERAGE_CALCULATOR, ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_HOLDINGS_URL } = require("./angelOneApiConstant");
const { Op, Sequelize } = require("sequelize");
const { TOTP } = require("totp-generator");
const moment = require("moment");
const { handleAngelOneErrorStatus } = require("../../websocket/angelOneWebSocket/brokerWebSocketMethods");
const { angel_one_raw_orderbook } = require("../../../models/AngelOneOrderBook/angelOneRawOrderBook");
const { angel_one_raw_trade_book } = require("../../../models/AngelOneOrderBook/angelOneRawTradeBook");
const angel_one_user_rms_limit = require("../../../models/AngelOneOrderBook/angelOneRMSLimit");
const { sendAngelAutoLoginFailedEmail } = require("./angelOneApiFailureEmail");
const { create_user_activity } = require("../../activity/activityMethods");
const fs = require("fs");

const ANGEL_ONE_HEADER = (token, apiKey) => {
    if (!token) {
        return {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-UserType': 'USER',
            'X-SourceID': 'WEB',
            'X-ClientLocalIP': 'CLIENT_LOCAL_IP',
            'X-ClientPublicIP': 'CLIENT_PUBLIC_IP',
            'X-MACAddress': 'MAC_ADDRESS',
            'X-PrivateKey': apiKey
        };
    }
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'X-PrivateKey': apiKey,
        'Accept': 'application/json',
        'X-UserType': 'USER',
        'X-SourceID': 'WEB',
        'X-ClientLocalIP': 'CLIENT_LOCAL_IP',
        'X-ClientPublicIP': 'CLIENT_PUBLIC_IP',
        'X-MACAddress': 'MAC_ADDRESS'
    }
}

/**
 * Fetches order book data from the Angel One API for all users,
 * and bulk inserts the data into the database concurrently.
 */
const fillDataInAngelOneRawOrderBookTable = async () => {
    console.log("fillDataInAngelOneRawOrderBookTable called");
    let userBrokerData;

    try {
        userBrokerData = await dd_broker.findAll({
            where: { broker_name: "ANGELONE" },
            raw: true
        });

        if (!userBrokerData || userBrokerData.length === 0) {
            console.log("No ANGELONE broker data found.");
            return;
        }

    } catch (dbError) {
        console.error("Database Error: Failed to fetch user data:", dbError);
        throw new Error("Initial database query failed.");
    }

    const processingPromises = userBrokerData.map(async (singleUserData) => {
        const { reg_id, broker_other_details, broker_api_credentials } = singleUserData;
        const token = broker_other_details?.jwtToken;
        const apiKey = broker_api_credentials?.api_key;
        const userId = reg_id;

        if (!token || !apiKey) {
            console.warn(`Skipping user ${userId}: Missing token or API key.`);
            return;
        }

        try {
            const url = ANGEL_ONE_ORDER_BOOK_URL;
            const headers = ANGEL_ONE_HEADER(token, apiKey);

            const response = await fetch(url, {
                method: 'GET',
                headers: headers
            });

            if (!response.ok) {
                throw new Error(`HTTP Error ${response.status} for user ${userId}: ${response.statusText}`);
            }

            const responseData = await response.json();

            if (responseData?.status === true && Array.isArray(responseData?.data) && responseData.data.length > 0) {

                const fillingData = await angel_one_raw_orderbook.bulkCreate(
                    responseData.data.map(order => {

                        const filltimeUTC = returnUTCtime(order.filltime);

                        return {
                            ...order,
                            filltime: filltimeUTC,
                            reg_id: userId
                        };
                    })
                );
            } else {
                console.log(`No order book data received for user ${userId}. Status: ${responseData?.status}`);
            }
        } catch (err) {
            console.error(`Error processing user ${userId}:`, err.message || err);
        }
    });

    await Promise.all(processingPromises);

    console.log("fillDataInAngelOneRawOrderBookTable finished processing all users.");
};
const angelOnePlaceOrder = async (placeOrderObject, orderObject) => {
    try {
        console.log("orderObject___", orderObject)
        const requiredFields = ["transactiontype", "ordertype", "quantity", "tradingsymbol", "userID", "exchange"];
        const orderFields = Object.keys(placeOrderObject);
        const variety = "NORMAL";

        const duration = "DAY";
        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: transactiontype, ordertype, quantity, or tradingsymbol"
            );
        }

        const { transactiontype, ordertype, quantity, tradingsymbol, price, userID, exchange, productType } = placeOrderObject;

        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: exchange, ticker: tradingsymbol }, raw: true });
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;
        const tokenSymbolList = {
            NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
            BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
        };

        const data1 = await getLtpStockListByTokenSymbolsAngelOne(tokenSymbolList, userID);

        const url = ANGEL_ONE_PLACE_ORDER_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const requestBody = {
            variety: variety,
            tradingsymbol: data1?.fetched[0]?.tradingSymbol,
            symboltoken: data1?.fetched[0]?.symbolToken,
            transactiontype: transactiontype,
            exchange: exchange,
            ordertype: ordertype,
            producttype: productType,
            duration: duration,
            price: price,
            quantity: quantity,
            squareoff: "0",
            stoploss: "0",
        }

        console.log("requestBody____", requestBody);

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new InternalServerError(`Error: ${response.statusText}`);
        }
        const responseData = await response.json();
        console.log("responseData", responseData)
        return responseData;
    } catch (error) {
        throw error;
    }
}

const angelOneModifyOrder = async (modifyOrderObject, orderObject) => {
    try {
        console.log("orderObject___", orderObject)

        const variety = "NORMAL";
        const duration = "DAY";

        const { ordertype, quantity, tradingsymbol, price, userID, exchange, productType, orderid } = modifyOrderObject;

        const accessToken = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "ANGELONE" },
            raw: true,
        });

        const token = accessToken?.broker_other_details?.jwtToken;
        const apiKey = accessToken?.broker_api_credentials?.api_key;

        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: exchange, ticker: tradingsymbol }, raw: true });
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;
        const tokenSymbolList = {
            NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
            BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
        };

        const data1 = await getLtpStockListByTokenSymbolsAngelOne(tokenSymbolList, userID);
        const url = ANGEL_ONE_MODIFY_ORDER_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const requestBody = {
            variety: variety,
            orderid: orderid,
            ordertype: ordertype,
            producttype: productType,
            duration: duration,
            price: price,
            quantity: quantity,
            tradingsymbol: data1?.fetched[0]?.tradingSymbol,
            symboltoken: data1?.fetched[0]?.symbolToken,
            exchange: exchange,
        };

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity,
        });

        if (!response.ok) {
            throw new InternalServerError(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        console.log("responseData", responseData);
        if (responseData?.status == true) {
            return responseData;
        }
        else {
            return responseData;
        }
    } catch (error) {
        throw error;
    }
};

const angelOneIndividualOrderStatus = async (userID, uniqueorderid) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = ANGEL_ONE_INDIVIDUAL_ORDER_STATUS_URL + uniqueorderid;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const response = await fetch(url, {
            method: 'GET',
            headers: headers
        });

        if (!response.ok) {
            throw new BadRequestError(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        console.log("responseData in angelOneIndividualOrderStatus", responseData);
        if (responseData?.status == true) {
            return responseData.data;
        } else {
            await handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;
    }
}

const angelOneCancelOrder = async (orderid, userID) => {
    try {
        // orderid is broker_order_id
        const variety = "NORMAL";
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = ANGEL_ONE_CANCEL_ORDER_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);
        const requestBody = {
            variety: variety,
            orderid: orderid,
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        if (responseData?.status == true) {
            return responseData;
        } else {
            await handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error
    }
}

const angelOneFundsAndMarginsMethod = async (req, next, broker_other_details, broker_api_credentials, lad_cash_allocated) => {
    try {
        const userId = req.params.id;
        const token = broker_other_details?.jwtToken;
        const apiKey = broker_api_credentials?.api_key;
        const url = ANGEL_ONE_FUNDS_AND_MARGINS_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const response = await fetch(url, {
            method: 'GET',
            headers: headers
        });

        const data = await response.json();
        // console.log("data_________ from margin", data)
        if (data?.status) {
            const { data: brokerData } = data
            let availableCashInBrokerAccount = convertToCurrency(brokerData.availablecash);

            const ladderList = await dd_ladders_implementation.findAll({
                where: {
                    lad_user_id: userId,
                    lad_deleted: { [Op.eq]: 0 },
                    lad_trading_mode: "REAL",
                    isDeleteLadImp: false
                },
                raw: true
            });

            if (ladderList.length > 0) {
                for (const ladderDetails of ladderList) {
                    ladderDetails.lad_initial_buy_executed // false mean initial buy not executed
                    if (ladderDetails.lad_initial_buy_executed == true) {
                        const holdingOrder = await dd_orders.findOne({
                            attributes: ["order_id", "order_open_price", "order_units"],
                            where: {
                                order_type: "BUY",
                                order_status: "OPEN",
                                order_trading_mode: "REAL",
                                isDeletedOrders: false,
                                order_follow_up: "Cash_holding_order",
                                order_ladder_id: ladderDetails.lad_id
                            },
                            raw: true
                        });

                        console.log("__holdingOrder", holdingOrder);


                        if (holdingOrder) {
                            const holdingOrderValue = convertToCurrency(holdingOrder.order_open_price) * convertToUnits(holdingOrder.order_units);
                            availableCashInBrokerAccount = availableCashInBrokerAccount - holdingOrderValue;
                        }

                        const replicateOrderList = await dd_orders.findAll({
                            attributes: ["order_id", "order_open_price", "order_units"],
                            where: {
                                order_type: "BUY",
                                order_status: "OPEN",
                                order_trading_mode: "REAL",
                                isDeletedOrders: false,
                                order_follow_up: "replicate_trade_no_follow_up"
                            },
                            raw: true
                        });

                        if (replicateOrderList.length > 0) {
                            for (const replicateOrder of replicateOrderList) {
                                const replicateOrderValue = convertToCurrency(replicateOrder.order_open_price) * convertToUnits(replicateOrder.order_units);
                                availableCashInBrokerAccount = availableCashInBrokerAccount - replicateOrderValue;
                            }
                        }
                    }
                    else {
                        if (holdingOrder) {
                            availableCashInBrokerAccount = availableCashInBrokerAccount - convertToCurrency(ladderDetails.lad_cash_allocated);
                        }
                    }
                }
            }
            const availableCash = availableCashInBrokerAccount;
            if (convertToCurrency(availableCash) >= convertToCurrency(lad_cash_allocated)) {
                next();
            } else {
                throw new BadRequestError(`The allocated cash for the ladder must be less than or equal to the ${availableCash}.`);
            }
        } else {
            await handleAngelOneErrorStatus(data);
        }
    } catch (error) {
        throw error;
    }
}

const handleAngelOneError = (errorCode) => {
    if (errorCode == "AG8001" || errorCode == "AG8002" || errorCode == "AG8003" || errorCode == "AB8050" || errorCode == "AB8051") {
        return true;
    }
    return false;
}

const angelOneCreateRuleMethod = async (ruleDetails, orderObject) => {
    try {
        const allowedFields = ["tradingsymbol", "symboltoken", "exchange", "transactiontype", "qty", "triggerprice", "disclosedqty"];
        const requestBodyObject = ruleDetails;

        const isValidated = Object.keys(requestBodyObject).every(keys => allowedFields.includes(keys));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: tradingsymbol, symboltoken, exchange, transactiontype, qty or triggerprice"
            );
        }

        const { exchange, tradingsymbol, transactiontype, triggerprice, qty } = ruleDetails;
        const accessToken = await dd_broker.findOne({ where: { reg_id: orderObject.order_user_id, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: exchange, ticker: tradingsymbol }, raw: true });
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;
        const tokenSymbolList = {
            NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
            BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
        };

        const data1 = await getLtpStockListByTokenSymbolsAngelOne(tokenSymbolList, orderObject.order_user_id);

        const url = ANGEL_ONE_CREATE_RULE_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const requestBody = {
            tradingsymbol: data1?.fetched[0]?.tradingSymbol,
            symboltoken: data1?.fetched[0]?.symbolToken,
            exchange: exchange,
            transactiontype: transactiontype,
            producttype: "DELIVERY",
            price: triggerprice,
            qty: qty,
            triggerprice: triggerprice,
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new BadRequestError(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        console.log("response____", responseData);

        return responseData;
    } catch (error) {
        throw error;
    }
}

const angelOneCancelRuleMethod = async (userID, ruleDetails) => {
    try {
        const allowedFields = ["id", "tradingsymbol", "exchange"]
        const requestBodyObject = ruleDetails;

        const isValidated = Object.keys(requestBodyObject).every(keys => allowedFields.includes(keys));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: id, tradingsymbol, or exchange"
            );
        }

        const { exchange, tradingsymbol } = ruleDetails;
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: exchange, ticker: tradingsymbol }, raw: true });
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;
        const tokenSymbolList = {
            NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
            BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
        };

        const data1 = await getLtpStockListByTokenSymbolsAngelOne(tokenSymbolList, userID);

        const url = ANGEL_ONE_CANCEL_RULE_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const requestBody = {
            id: requestBodyObject.id,
            symboltoken: data1?.fetched[0]?.symbolToken,
            exchange: exchange,
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new InternalServerError(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        if (responseData?.status == true) {
            return responseData;
        } else {
            console.log("__responseData__", responseData);
            await handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;
    }
}

const angelOneListRuleMethod = async (userID, id) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = ANGEL_ONE_RULE_DETAILS_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);
        const requestBody = { id: id };

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new BadRequestError(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        console.log("response____", responseData)
        if (responseData?.message == "SUCCESS") {
            return responseData;
        } else {
            await handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;
    }
}

const angelOneModifyRuleMethod = async (ruleDetails, orderObject) => {
    try {
        const allowedFields = ["id", "tradingsymbol", "exchange", "transactiontype", "qty", "triggerprice"];
        const requestBodyObject = ruleDetails;

        const isValidated = Object.keys(requestBodyObject).every(keys => allowedFields.includes(keys));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: id, tradingsymbol, or exchange"
            );
        }

        const { exchange, tradingsymbol } = ruleDetails;
        const accessToken = await dd_broker.findOne({ where: { reg_id: orderObject.order_user_id, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: exchange, ticker: tradingsymbol }, raw: true });
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;
        const tokenSymbolList = {
            NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
            BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
        };

        const data1 = await getLtpStockListByTokenSymbolsAngelOne(tokenSymbolList, orderObject.order_user_id);

        const url = ANGEL_ONE_RULE_MODIFY_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const requestBody = {
            id: ruleDetails.id,
            tradingsymbol: data1?.fetched[0]?.tradingSymbol,
            symboltoken: data1?.fetched[0]?.symbolToken,
            exchange: exchange,
            transactiontype: ruleDetails.transactiontype,
            producttype: "DELIVERY",
            price: ruleDetails.triggerprice,
            qty: ruleDetails.qty,
            triggerprice: ruleDetails.triggerprice,
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        console.log("responseData_____", responseData);

        if (responseData?.message == "SUCCESS") {
            orderObject.broker_gtt_id = responseData?.data?.id;
            await dd_orders.create(orderObject);
            return responseData;
        } else {
            await handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;
    }
}

const angelOneModifyGTTOrder = async (ruleDetails, orderObject) => {
    try {
        const allowedFields = ["id", "tradingsymbol", "exchange", "transactiontype", "qty", "triggerprice"];
        const requestBodyObject = ruleDetails;

        const isValidated = Object.keys(requestBodyObject).every(keys => allowedFields.includes(keys));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: id, tradingsymbol, or exchange"
            );
        }

        const { exchange, tradingsymbol } = ruleDetails;
        const accessToken = await dd_broker.findOne({ where: { reg_id: orderObject.order_user_id, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: exchange, ticker: tradingsymbol }, raw: true });
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;
        const tokenSymbolList = {
            NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
            BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
        };

        const data1 = await getLtpStockListByTokenSymbolsAngelOne(tokenSymbolList, orderObject.order_user_id);

        const url = ANGEL_ONE_RULE_MODIFY_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const requestBody = {
            id: ruleDetails.id,
            symboltoken: data1?.fetched[0]?.symbolToken,
            exchange: exchange,
            qty: ruleDetails.qty,
            triggerprice: ruleDetails.triggerprice,
            price: ruleDetails.triggerprice,
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new InternalServerError(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        console.log("responseData_____", responseData);

        if (responseData?.status == true) {
            return responseData;
        } else {
            return responseData;
        }
    } catch (error) {
        throw error;
    }
}

const createAngelOnePlaceOrderObject = (orderObject, options = {}) => {
    const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";
    const productType = options?.productType === "INTRADAY" ? "INTRADAY" : "DELIVERY";
    console.log("options", productType);

    const placeOrderObject = {
        transactiontype: orderObject.order_type,
        ordertype: orderType,
        quantity: orderObject.order_type == "BUY" ? orderObject.order_units : -orderObject.order_units,
        tradingsymbol: orderObject.order_stock_name,
        userID: orderObject.order_user_id,
        exchange: orderObject.order_exchange,
        productType: productType
    }

    if (orderType == "LIMIT") placeOrderObject.price = orderObject.order_open_price;
    return placeOrderObject;
}

const getAngelOneLiveMarketData = async (req_body, user_id) => {
    try {
        const userID = user_id;
        const { mode, exchangeTokens } = req_body;

        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = ANGEL_ONE_LIVE_MARKET_DATA_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const requestBody = {
            mode: mode,
            exchangeTokens: exchangeTokens
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });


        const responseData = await response.json();
        if (responseData.status) {
            return responseData.data.fetched[0];
        } else {
            await handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;
    }
}


const cancelOrderAndOrderTradesFromDb = async (order_id) => {
    await dd_orders_trades.update(
        { ot_order_status: "CANCELED" },
        { where: { ot_order_id: order_id, ot_order_status: "OPEN" } }
    );

    await dd_orders.update(
        { order_status: "CANCELED" },
        { where: { order_id: order_id, order_status: "OPEN" } }
    );
}

const cancelOrderAndOrderTradesDueToSubscription = async (order_id) => {


    await dd_orders.update(
        { order_status: "CANCELLED_BY_SUBSCRIPTION" },
        { where: { order_id: order_id, order_status: "OPEN" } }
    );
};


const angelOneOrderBookMethod = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = ANGEL_ONE_ORDER_BOOK_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const response = await fetch(url, {
            method: 'GET',
            headers: headers,
        });

        if (!response.ok) {
            return false;
        }

        const responseData = await response.json();
        if (responseData?.status == true) {
            return responseData;
        } else {
            handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;
    }
}

const checkAngelOneCashDetails = async (new_cash_added, userId) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        if (!token || !apiKey) {
            throw new BadRequestError("Missing authentication details for AngelOne.");
        }

        const url = ANGEL_ONE_FUNDS_AND_MARGINS_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const response = await fetch(url, {
            method: 'GET',
            headers: headers
        });
        const data = await response.json();

        if (data?.status && data?.data) {
            const { data: brokerData } = data
            if (convertToCurrency(brokerData.availablecash) >= convertToCurrency(new_cash_added)) {
                return true;
            } else {
                throw new BadRequestError(`The new cash added must be less than or equal to the available cash balance in your AngelOne account.`);
            }
        } else {
            await handleAngelOneErrorStatus(data);
        }


    } catch (error) {
        throw error;
    }
}

const fetchOrderBookFromDb = async (userId) => {
    try {
        const todayDate = new Date();
        const previousDate = new Date(moment().subtract(1, 'days').format("YYYY-MM-DD"));

        const db_order_book_details = await dd_angel_one_daily_order_book.findAll({
            where: {
                reg_id: userId,
                created_at: {
                    [Op.gte]: previousDate,
                    [Op.lte]: todayDate,
                },
            },
            raw: true
        });

        return db_order_book_details;
    } catch (error) {
        console.error(error);
        throw error;
    }
}

const insertNewOrderBookInDb = async (orderList, userId) => {
    try {
        const orderStatus = {
            OPEN: "open",
            CLOSED: "complete",
            CANCELED: "cancelled",
            REJECTED_BY_BROKER: "rejected",
        }

        let message = [];

        if (!Array.isArray(orderList) || orderList.length === 0) return [];

        const newOrderIds = orderList.map(order => order?.uniqueorderid).filter(Boolean);
        if (newOrderIds.length === 0) return [];

        const todayDate = new Date();
        const previousDate = new Date(moment().subtract(1, 'days').format("YYYY-MM-DD"));

        const system_generated_order = await dd_orders.findAll({
            where: { order_user_id: userId, broker_uid: { [Op.in]: newOrderIds }, isDeletedOrders: false },
            attributes: ["broker_uid", "order_status"],
            raw: true
        });

        const system_generated_order_ids_Set = new Set(system_generated_order.map(order => `${order.broker_uid}-${orderStatus[order.order_status]}`));

        const system_generated_order_to_create = orderList.filter(order => system_generated_order_ids_Set.has(`${order.uniqueorderid}-${order.status}`));
        const user_generated_order_to_create = orderList.filter(order => !system_generated_order_ids_Set.has(`${order.uniqueorderid}-${order.status}`));

        const existingOrders = await dd_angel_one_daily_order_book.findAll({
            where: {
                uniqueorderid: { [Op.in]: newOrderIds },
                created_at: {
                    [Op.gte]: previousDate,
                    [Op.lte]: todayDate,
                },
            },
            attributes: ["id", "uniqueorderid", "status"],
            raw: true
        });

        // Map existing orders by `uniqueorderid`
        const existingOrdersSet = new Set(existingOrders.map(order => `${order.uniqueorderid}-${order.status}`));

        // Function to filter new orders based on status
        const filterNewOrders = (orders, creator) => {
            return orders
                .filter(order => {
                    return !existingOrdersSet.has(`${order.uniqueorderid}-${order.status}`);
                })
                .map(order => ({ ...order, reg_id: userId, order_creator: creator }));
        };

        // Filter new orders
        const newUserOrders = filterNewOrders(user_generated_order_to_create, "USER");
        const newSystemOrders = filterNewOrders(system_generated_order_to_create, "KOSH");

        if (newUserOrders.length > 0) {
            message.push(`This order generated by user : ${newUserOrders.map(o => o.uniqueorderid).join(", ")}`);
            await dd_angel_one_daily_order_book.bulkCreate(newUserOrders);
        }

        if (newSystemOrders.length > 0) {
            await dd_angel_one_daily_order_book.bulkCreate(newSystemOrders);
        }

        return message;

    } catch (error) {
        throw error;
    }
}

const verifyOrderBookOfUser = async (userId) => {
    try {
        console.log("In verifyOrderBookOfUser")
        const api_order_book_details = await angelOneOrderBookMethod(userId);
        if (api_order_book_details?.status == true) {

            const db_order_book_details = await fetchOrderBookFromDb(userId);
            const db_order_book_details_set = new Set(db_order_book_details.map(order => `${order.uniqueorderid}-${order.status}`));

            if (api_order_book_details.data) {
                const newOrderBookDetails = api_order_book_details.data.filter(order => !db_order_book_details_set.has(`${order.uniqueorderid}-${order.status}`));
                const message = await insertNewOrderBookInDb(newOrderBookDetails, userId);
                return message;
            }
        }
    } catch (error) {
        throw error;
    }
}

const verifyOrderBookOfAllUser = async () => {
    try {
        // console.log("In verifyOrderBookOfAllUser");
        const real_trading_users = await dd_broker.findAll({
            where: { broker_name: "ANGELONE" },
            attributes: ["reg_id"],
            raw: true
        });

        if (!real_trading_users.length) {
            console.log("No users found for AngelOne.");
            return;
        }

        for (const user of real_trading_users) {
            const api_order_book_details = await angelOneOrderBookMethod(user.reg_id);
            if (api_order_book_details?.status == true) {
                const db_order_book_details = await fetchOrderBookFromDb(user.reg_id);
                const db_order_book_details_set = new Set(db_order_book_details.map(order => `${order.uniqueorderid}-${order.status}`));
                // console.log("db_order_book_details_set", db_order_book_details_set);

                if (api_order_book_details?.data) {
                    const newOrderBookDetails = api_order_book_details.data.filter(order => !db_order_book_details_set.has(`${order.uniqueorderid}-${order.status}`));
                    console.log("newOrderBookDetails", newOrderBookDetails);
                    const message = await insertNewOrderBookInDb(newOrderBookDetails, user.reg_id);
                    return message;
                }
            }
        }
    } catch (error) {
        console.log("error in verifyOrderBookOfAllUser", error);
    }
}

const fetchUserNormalOpenOrder = async (user_id, trading_mode) => {
    return await dd_orders.findAll({ where: { order_user_id: user_id, order_status: "OPEN", isDeletedOrders: false, order_trading_mode: trading_mode, order_follow_up: { [Op.ne]: "Cash_holding_order" }, broker_uid: { [Op.ne]: null }, broker_gtt_id: null }, raw: true });
}

const getUserIdsWithOpenOrders = async () => {
    try {
        const userIds = await dd_orders.findAll({ where: { order_status: "OPEN", order_trading_mode: "REAL", order_follow_up: { [Op.ne]: "Cash_holding_order" }, isDeletedOrders: false }, attributes: ["order_user_id"], raw: true });
        const userIdsSet = new Set(userIds.map((user) => user.order_user_id));
        if (userIdsSet.size > 0) return [...userIdsSet];
        else return []

    } catch (error) {
        throw error;
    }
}

const handleCancelOrdersByBroker = async (orderObject) => {
    await dd_orders.update(
        { order_status: "CANCELED", order_cancelled_by_broker: "YES", },
        { where: { broker_uid: orderObject.broker_uid } }
    )
}


const verifyOrderCancelledByBroker = async () => {
    try {
        const TradingService = require("../../../broker/tradingService");
        console.log("In verifyOrderBookOfAllUser");
        const userIds = await getUserIdsWithOpenOrders();

        console.log("userIds__", userIds)

        for (const user_id of userIds) {
            try {
                const openOrderList = await fetchUserNormalOpenOrder(user_id, "REAL");
                console.log("openOrderList__", openOrderList)
                if (openOrderList.length > 0) {
                    const user = { broker: "AngelOne", userId: user_id }
                    const traTradingService = await TradingService.create(user);
                    const orderBook = await traTradingService.getOrderBook(user_id);
                    if (!orderBook?.data || !Array.isArray(orderBook.data)) {
                        await create_user_activity(
                            `${orderBook}`,
                            user_id,
                            null,
                            {},
                            "Calculate Details",
                            2,
                            null,
                            "res"
                        );
                        continue;
                    }

                    const cancelledSet = new Set();
                    const executedSet = new Set();

                    for (const ob of orderBook.data) {
                        const status = ob.status || ob.orderstatus;

                        if (status === "cancelled") {
                            cancelledSet.add(ob.uniqueorderid);
                        }

                        if (status === "complete") {
                            executedSet.add(ob.uniqueorderid);
                        }
                    }

                    for (const order of openOrderList) {
                        if (cancelledSet.has(order.broker_uid)) {
                            await handleCancelOrdersByBroker(order);
                        }
                    }

                    for (const order of openOrderList) {
                        if (executedSet.has(order.broker_uid)) {
                            await handleExecutionOrderForGoingToCancelOrder(order);
                        }
                    }
                }
            } catch (error) {
                await create_user_activity(
                    `Error occurred while cancel order at 6:00 pm : ${user_id}`,
                    user_id,
                    null,
                    { error: error.message },
                    "Logging Bugs",
                    4,
                    null
                );
                console.log("error in verifyOrderCancelledByBroker", error)
            }
        }

    } catch (error) {
        console.log("error in verifyOrderCancelledByBroker", error);
    }
}

const handleExecutionOrderForGoingToCancelOrder = async (order) => {
    try {
        const { executeOrderForRealTrading } = require("../../websocket/angelOneWebSocket/brokerWebSocketController");
        const ladderDetails = await dd_ladders_implementation.findByPk(order.order_ladder_id, { raw: true })
        const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
        await handleCorrespondingOrderCancelStateForExecutedOrder(order);
        await executeOrderForRealTrading(order, isInitialBuyExecuted, "", order.order_user_id, order.order_trading_mode);
    } catch (error) {
        await create_user_activity(
            `Error occurred while executing order at 6:00 pm : ${order.order_user_id}`,
            order.order_user_id,
            null,
            { error: error.message },
            "Logging Bugs",
            4,
            null
        );
    }

}

const handleCorrespondingOrderCancelStateForExecutedOrder = async (order) => {
    const correspondingOrder = await dd_orders.findOne({
        where: {
            previous_ladder_order_id: order?.previous_ladder_order_id || null,
            order_ladder_id: order.order_ladder_id,
            order_id: { [Op.ne]: order.order_id },
            order_type: order.order_type == "BUY" ? "SELL" : "BUY",
            order_status: "CANCELED",
            isDeletedOrders: false,
        },
        raw: true
    });

    if (correspondingOrder?.order_cancelled_by_broker == "YES") {
        await dd_orders.update(
            { order_status: "CANCELED", order_cancelled_by_broker: "NO", },
            { where: { order_id: correspondingOrder.order_id } }
        );
    }
}


const getAngelOneLTPData = async (requestData, userId) => {
    try {
        const userID = userId;
        const { exchange, tradingsymbol, symboltoken } = requestData
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = ANGEL_ONE_LTP_DATA_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const requestBody = {
            exchange: exchange,
            tradingsymbol: tradingsymbol,
            symboltoken: symboltoken
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new BadRequestError(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        // console.log(responseData);

        if (responseData?.message == "SUCCESS") {
            return responseData.data;
        } else {
            await handleAngelOneErrorStatus(responseData);
        }

    } catch (error) {
        throw error;
    }
}
// getAngelOneLTPData({
//     exchange: "NSE", tradingsymbol: "SWIGGY", symboltoken: 27066
// })

const angelOneFundsAndMargins = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "ANGELONE" },
            raw: true
        });

        if (!accessToken) {
            throw new NotFoundError("Broker account not found.");
        }

        const token = accessToken?.broker_other_details?.jwtToken;
        const apiKey = accessToken?.broker_api_credentials?.api_key;

        if (!token || !apiKey) {
            throw new NotFoundError("Missing broker API credentials.");
        }

        const url = ANGEL_ONE_FUNDS_AND_MARGINS_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const response = await fetch(url, {
            method: 'GET',
            headers
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new InternalServerError(`HTTP error ${response.status}: ${errorText}`);
        }

        const data = await response.json();

        if (data?.status) {
            return data.data;
        } else {
            await handleAngelOneErrorStatus(data);
        }

    } catch (error) {
        console.error("angelOneFundsAndMargins error:", error.message);
        throw error;
    }
}


const getAngelOneCustomerPortfolioGetAllHoldings = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "ANGELONE" },
            raw: true
        });

        const token = accessToken?.broker_other_details?.jwtToken;
        const apiKey = accessToken?.broker_api_credentials?.api_key;

        if (!token || !apiKey) {
            throw new NotFoundError("Missing token or API key for Angel One.");
        }

        const url = ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_ALL_HOLDINGS_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const response = await fetch(url, {
            method: 'GET',
            headers: headers
        });

        if (!response.ok) {
            throw new InternalServerError(`HTTP error ${response.status}`);
        }

        const data = await response.json();
        if (data?.status === true) {
            return data.data;
        } else {
            await handleAngelOneErrorStatus(data);
        }
    } catch (error) {
        throw error;
    }
};

const getAngelOneCustomerPortfolioGetHoldings = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "AngelOne" },
            raw: true,
        });

        const token = accessToken?.broker_other_details?.jwtToken;
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_HOLDINGS_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);
        const response = await fetch(url, {
            method: "GET",
            headers: headers,
        });

        const data = await response.json();
        console.log("data", data);

        if (data?.status === true) {
            return data;
        } else {
            handleAngelOneErrorStatus(data);
        }
    } catch (err) {
        console.log(err);
        throw err;
    }
};

const returnUTCtime = (dateString) => {
    const [hours, minutes, seconds] = dateString.split(':').map(Number);

    const now = new Date();
    now.setHours(hours, minutes, seconds, 0);

    const utcHours = now.getUTCHours().toString().padStart(2, '0');
    const utcMinutes = now.getUTCMinutes().toString().padStart(2, '0');
    const utcSeconds = now.getUTCSeconds().toString().padStart(2, '0');

    return `${utcHours}:${utcMinutes}:${utcSeconds}`;
}
const fillDataInAngelOneRawTradeBookTable = async () => {
    console.log("fillDataInAngelOneRawTradeBookTable called");
    let userBrokerData;

    try {
        userBrokerData = await dd_broker.findAll({
            where: { broker_name: "ANGELONE" },
            raw: true
        });

        if (!userBrokerData || userBrokerData.length === 0) {
            console.log("No ANGELONE broker data found.");
            return;
        }

    } catch (dbError) {
        console.error("Database Error: Failed to fetch user data:", dbError);
        throw new Error("Initial database query failed.");
    }

    const processingPromises = userBrokerData.map(async (singleUserData) => {
        const { reg_id, broker_other_details, broker_api_credentials } = singleUserData;
        const token = broker_other_details?.jwtToken;
        const apiKey = broker_api_credentials?.api_key;
        const userId = reg_id;

        if (!token || !apiKey) {
            console.warn(`Skipping user ${userId}: Missing token or API key.`);
            return;
        }

        try {
            const url = ANGEL_ONE_TRADE_BOOK_URL;
            const headers = ANGEL_ONE_HEADER(token, apiKey);

            const response = await fetch(url, {
                method: 'GET',
                headers: headers
            });

            if (!response.ok) {
                throw new Error(`HTTP Error ${response.status} for user ${userId}: ${response.statusText}`);
            }

            const responseData = await response.json();

            if (responseData?.status === true && Array.isArray(responseData?.data) && responseData.data.length > 0) {
                const fillingData = await angel_one_raw_trade_book.bulkCreate(
                    responseData.data.map(trade => {

                        const filltimeUTC = returnUTCtime(trade.filltime);

                        return {
                            ...trade,
                            filltime: filltimeUTC,
                            reg_id: userId
                        };
                    })
                );

            } else {
                console.log(`No order book data received for user ${userId}. Status: ${responseData?.status}`);
            }
        } catch (err) {
            console.error(`Error processing user ${userId}:`, err.message || err);
        }
    });

    await Promise.all(processingPromises);

    console.log("fillDataInAngelOneRawOrderBookTable finished processing all users.");
};
const fillDataInAngelOneUserRMSLimit = async () => {
    console.log("fillDataInAngelOneUserRMSLimit called");
    let userBrokerData;

    try {
        userBrokerData = await dd_broker.findAll({
            where: { broker_name: "ANGELONE" },
            raw: true
        });

        if (!userBrokerData || userBrokerData.length === 0) {
            console.log("No ANGELONE broker data found.");
            return;
        }

    } catch (dbError) {
        console.error("Database Error: Failed to fetch user data:", dbError);
        throw new Error("Initial database query failed.");
    }

    const processingPromises = userBrokerData.map(async (singleUserData) => {
        const { reg_id, broker_other_details, broker_api_credentials } = singleUserData;
        const token = broker_other_details?.jwtToken;
        const apiKey = broker_api_credentials?.api_key;
        const userId = reg_id;

        if (!token || !apiKey) {
            console.warn(`Skipping user ${userId}: Missing token or API key.`);
            return;
        }

        try {
            const url = ANGEL_ONE_FUNDS_AND_MARGINS_URL;
            const headers = ANGEL_ONE_HEADER(token, apiKey);

            const response = await fetch(url, {
                method: 'GET',
                headers: headers
            });

            if (!response.ok) {
                throw new Error(`HTTP Error ${response.status} for user ${userId}: ${response.statusText}`);
            }

            const responseData = await response.json();
            console.log("responseData", responseData);
            if (responseData?.status === true) {
                console.log("responseData", responseData);
                const fillingData = await angel_one_user_rms_limit.create({
                    ...responseData.data,
                    reg_id: userId,
                });

                console.log("fillingData", fillingData);

            } else {
                console.log(`No order book data received for user ${userId}. Status: ${responseData?.status}`);
            }
        } catch (err) {
            console.error(`Error processing user ${userId}:`, err.message || err);
        }
    });

    await Promise.all(processingPromises);

    console.log("fillDataInAngelOneRawOrderBookTable finished processing all users.");
};
const checkAngelOneLoginForUsers = async () => {
    try {
        const allBroker = await dd_broker.findAll({ where: { broker_name: "ANGELONE" }, raw: true });
        for (const broker of allBroker) {
            try {
                const userId = broker.reg_id;
                const qr_key = broker?.broker_api_credentials?.qr_key;
                const client_code = broker?.broker_api_credentials?.client_code;
                const password = broker?.broker_api_credentials?.password;

                const apiKey = broker?.broker_api_credentials?.api_key;
                const headers = ANGEL_ONE_HEADER(null, apiKey);
                if (!qr_key) {
                    throw new NotFoundError("Missing token or API key for Angel One.");
                }
                let count = 0;
                while (count < 3) {
                    const totpGenerater = TOTP.generate(qr_key);
                    const totp = totpGenerater.otp;

                    const url = ANGEL_ONE_CUSTOMER_LOGIN_URL;

                    const response = await fetch(url, {
                        method: "POST",
                        headers: headers,
                        body: JSON.stringify({
                            "clientcode": `${client_code}`,
                            "password": `${password}`,
                            "totp": `${totp}`,
                            "state": "STATE_VARIABLE"
                        }),
                        maxBodyLength: Infinity,
                    });
                    const data = await response.json();
                    if (data?.status == true) {
                        const updatedBrokerDetail = await dd_broker.update(
                            {
                                broker_api_credentials: {
                                    qr_key: qr_key,
                                    client_code: client_code,
                                    password: password,
                                    totp: totp,
                                    api_key: apiKey,
                                },
                                broker_other_details: {
                                    jwtToken: data?.data?.jwtToken,
                                    refreshToken: data?.data?.refreshToken,
                                    feedToken: data?.data?.feedToken,
                                },
                                broker_warning_status: "ACTIVE"
                            },
                            {
                                where: { reg_id: userId, broker_name: "AngelOne" },
                            }
                        );
                        const { angelOneWebsocketOrderStatus } = require("../../websocket/angelOneWebSocket/brokerWebSocketController");
                        await angelOneWebsocketOrderStatus(userId);

                        await create_user_activity(
                            `Angelone autologin  successful for user: ${userId}`,
                            userId,
                            null,
                            {},
                            "Login",
                            1,
                            null,
                            "res"
                        );
                        break;
                    }
                    if (count == 2) {
                        await sendAngelAutoLoginFailedEmail({
                            userId: broker.reg_id,
                            reason: "Invalid token",
                            time: new Date(),
                        });
                        // send email to the adrian saif and prateek for auto login failure.
                    }
                    count++;
                }

            }
            catch (err) {
                console.log("Error in checkAngelOneLoginForUsers inner", err)
            }
        }
    }
    catch (err) {
        console.error("Error in checkAngelOneLoginForUsers outer", err)
    }
}


const angelOneBrokerageCalculatorMethod = async (object) => {
    try {
        const { userId, product_type, transaction_type, price, quantity, symbol_name, exchange } = object;
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "ANGELONE" },
            raw: true,
        });
        const token = accessToken?.broker_other_details?.jwtToken;
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const stockDetails = await dd_ticker_list.findOne({
            where: { ticker_exchange: exchange, ticker: symbol_name },
            raw: true,
        });

        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;
        const tokenSymbolList = {
            NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
            BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
        };

        const data1 = await getLtpStockListByTokenSymbolsAngelOne(
            tokenSymbolList,
            userId
        );

        const url = ANGEL_ONE_BROKERAGE_CALCULATOR;
        const headers = ANGEL_ONE_HEADER(token, apiKey);
        console.log("Symbol token --", data1?.fetched[0]?.symbolToken);

        const requestBody = {
            "orders": [
                {
                    "product_type": product_type,
                    "transaction_type": transaction_type,
                    "quantity": quantity,
                    "price": price,
                    "exchange": exchange,
                    "symbol_name": data1?.fetched[0]?.tradingSymbol,
                    "token": data1?.fetched[0]?.symbolToken
                }
            ]
        }

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity,
        });
        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        if (responseData?.status == true) {
            return responseData.data;
        } else {
            handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        console.log("error IN angelOneBrokerageCalculator", error);
        throw error;
    }
};


const angelOneTradeBookMethod = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = ANGEL_ONE_TRADE_BOOK_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const response = await fetch(url, {
            method: 'GET',
            headers: headers,
        });

        if (!response.ok) {
            return false;
        }

        const responseData = await response.json();
        if (responseData?.status == true) {
            return responseData;
        } else {
            handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;
    }
}

const getAngelOneSmartApiToken = async () => {
    let jwtToken = process.env.JWT_TOKEN;
    jwtToken = fs.readFileSync("smart-api-token.txt", "utf-8");
    console.log("jwtToken",jwtToken);
    
    const apiKey = process.env.API_KEY;
    const headers = ANGEL_ONE_HEADER(jwtToken, process.env.API_KEY);

    const tokenDetails = {
        token: "jwtToken",
        apiKey: apiKey,
        angelOneHeader: headers
    }
    
    return tokenDetails
}

module.exports = {
    fillDataInAngelOneUserRMSLimit,
    fillDataInAngelOneRawTradeBookTable,
    angelOnePlaceOrder,
    angelOneModifyOrder,
    angelOneIndividualOrderStatus,
    angelOneCancelOrder,
    handleAngelOneError,
    angelOneFundsAndMarginsMethod,
    angelOneCreateRuleMethod,
    angelOneCancelRuleMethod,
    ANGEL_ONE_HEADER,
    createAngelOnePlaceOrderObject,
    checkAngelOneCashDetails,
    angelOneOrderBookMethod,
    verifyOrderBookOfUser,
    verifyOrderBookOfAllUser,
    verifyOrderCancelledByBroker,
    getAngelOneLTPData,
    angelOneListRuleMethod,
    angelOneModifyRuleMethod,
    angelOneModifyGTTOrder,
    cancelOrderAndOrderTradesFromDb,
    getAngelOneLiveMarketData,
    angelOneFundsAndMargins,
    getAngelOneCustomerPortfolioGetAllHoldings,
    cancelOrderAndOrderTradesDueToSubscription,
    checkAngelOneLoginForUsers,
    fillDataInAngelOneRawOrderBookTable,
    angelOneBrokerageCalculatorMethod,
    angelOneTradeBookMethod,
    getAngelOneSmartApiToken,
    getAngelOneCustomerPortfolioGetHoldings
}