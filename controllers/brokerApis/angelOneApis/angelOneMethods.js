const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_ladders_implementation } = require("../../../models/ladder/ladderModels");
const { dd_orders } = require("../../../models/order/orderModel");
const { dd_orders_trades } = require("../../../models/ordersTrades/ordersTradesModel");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { BadRequestError, errorResponse, InternalServerError, NotFoundError } = require("../../errorhandler/responseHandler");
const { convertToCurrency } = require("../../reuse/conversion");
const { getLtpStockListByTokenSymbolsAngelOne } = require("../brokesltpMethods");
const { ANGEL_ONE_PLACE_ORDER_URL, ANGEL_ONE_COOKIE, ANGEL_ONE_INDIVIDUAL_ORDER_STATUS_URL, ANGEL_ONE_CANCEL_ORDER_URL, ANGEL_ONE_FUNDS_AND_MARGINS_URL, ANGEL_ONE_CREATE_RULE_URL, ANGEL_ONE_CANCEL_RULE_URL, ANGEL_ONE_ORDER_BOOK_URL } = require("./angelOneApiConstant");
const { Op } = require("sequelize");

const ANGEL_ONE_HEADER = (token, apiKey) => {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'X-PrivateKey': `${apiKey}`,
        'Accept': 'application/json',
        "Cookie": ANGEL_ONE_COOKIE.STRING,
        'X-UserType': 'USER',
        'X-SourceID': 'WEB',
        'X-ClientLocalIP': 'CLIENT_LOCAL_IP',
        'X-ClientPublicIP': 'CLIENT_PUBLIC_IP',
        'X-MACAddress': 'MAC_ADDRESS'
    }
}

const angelOnePlaceOrder = async (orderObject) => {
    try {
        console.log("orderObject___", orderObject)
        const requiredFields = ["transactiontype", "ordertype", "quantity", "tradingsymbol", "userID", "exchange"];
        const orderFields = Object.keys(orderObject);
        const variety = "NORMAL";
        const producttype = "DELIVERY";
        const duration = "DAY";
        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: transactiontype, ordertype, quantity, or tradingsymbol"
            );
        }

        const { transactiontype, ordertype, quantity, tradingsymbol, price, userID, exchange } = orderObject;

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
            producttype: producttype,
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
            throw new Error(`Error: ${response.statusText}`);
        }
        const responseData = await response.json();
        console.log("responseData", responseData)
        if (responseData?.message == "SUCCESS") {
            return responseData;
        } else {
            throw new Error(responseData?.message)
        }
    } catch (error) {
        throw error;
    }
}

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
            throw new Error(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        console.log("responseData in angelOneIndividualOrderStatus", responseData);
        if (responseData?.status == true) {
            return responseData.data;
        } else {
            throw new Error(responseData.data?.message);
        }
    } catch (error) {
        throw new InternalServerError(error.message);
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
            throw new Error(responseData?.message)
        }
    } catch (error) {
        throw new InternalServerError(error.message)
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
        console.log("data_________ from margin", data)
        if (data?.status) {
            const { data: brokerData } = data
            const ladderDetails = await dd_ladders_implementation.findAll({
                where: {
                    lad_user_id: userId,
                    lad_deleted: { [Op.eq]: 0 }
                },
                raw: true
            });

            let total_cash_allocated = 0;
            if (ladderDetails.length > 0) {
                total_cash_allocated = ladderDetails.reduce((total, ladder) => total + convertToCurrency(ladder.lad_cash_allocated || 0), 0)
            }

            total_cash_allocated = lad_cash_allocated;
            if (convertToCurrency(brokerData.availablecash) >= convertToCurrency(total_cash_allocated)) {
                next();
            } else {
                throw new BadRequestError(`The allocated cash for the ladder must be less than or equal to the available cash balance in your AngelOne account.`);
            }
        } else {
            throw new BadRequestError(`${data.message}, Please log in with your broker.`);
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

const angelOneCreateRuleMethod = async (ruleDetails) => {
    try {
        const userID = req.params.id;
        const allowedFields = ["tradingsymbol", "symboltoken", "exchange", "transactiontype", "qty", "triggerprice", "disclosedqty"];
        const requestBodyObject = ruleDetails;

        const isValidated = Object.keys(requestBodyObject).every(keys => allowedFields.includes(keys));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: tradingsymbol, symboltoken, exchange, transactiontype, qty or triggerprice"
            );
        }

        const { exchange, tradingsymbol, transactiontype, triggerprice, qty } = ruleDetails;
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

        // return res.send(data1);
        const url = ANGEL_ONE_CREATE_RULE_URL;
        const headers = ANGEL_ONE_HEADER(token, apiKey);

        const requestBody = {
            tradingsymbol: data1?.fetched[0]?.tradingSymbol,
            symboltoken: data1?.fetched[0]?.symbolToken,
            exchange: exchange,
            transactiontype: transactiontype,
            producttype: "DELIVERY",
            price: data1?.fetched[0]?.ltp,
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
            throw new Error(`Error: ${response.statusText}`);
        }

        const data = await response.json();
        console.log("response____", data)
        if (data?.status == true) {
            return res.status(200).send({ data: data })
        } else {
            throw new BadRequestError(data?.message)
        }
    } catch (error) {
        throw error;
    }
}

const angelOneCancelRuleMethod = async (ruleDetails) => {
    try {
        const userID = req.params.id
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
            throw new Error(`Error: ${response.statusText}`);
        }

        const data = await response.json();
        if (data?.status == true) {
            return res.status(200).send({ data: data })
        } else {
            throw new BadRequestError(data?.message)
        }
    } catch (error) {
        throw error;
    }
}

const createAngelOnePlaceOrderObject = (orderObject, product_type) => {
    let productType = "LIMIT";
    if (product_type) productType = product_type == "MARKET" ? "MARKET" : "LIMIT";

    const placeOrderObject = {
        transactiontype: orderObject.order_type,
        ordertype: productType,
        quantity: orderObject.order_type == "BUY" ? orderObject.order_units : -orderObject.order_units,
        tradingsymbol: orderObject.order_stock_name,
        userID: orderObject.order_user_id,
        exchange: orderObject.order_exchange
    }

    if (productType == "LIMIT") placeOrderObject.price = orderObject.order_open_price;
    return placeOrderObject;
}


const cancelRealOrder = async (userId, orderToCancel) => {
    try {
        if (orderToCancel) {
            const responseFromIndividualOrderStatus = angelOneIndividualOrderStatus(userId, orderToCancel.broker_uid);
            if (responseFromIndividualOrderStatus.status == "rejected") {
                await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
            } else {
                const responseFromCancelOrder = await angelOneCancelOrder(orderToCancel.broker_order_id, userId);
                if (responseFromCancelOrder.status == true) {
                    await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
                }
            }
        } else {
            console.log("Order does not exist to cancel.")
        }
    } catch (error) {
        throw error;
    }
};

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
            return responseData;
        }
    } catch (error) {
        throw error;
    }
}

// angelOneOrderBookMethod(4121)


const checkAngelOneCashDetails = async(new_cash_added,userId) =>{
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
        console.log("data_________ from margin", data)

        if (data?.status && data?.data) {
            const { data: brokerData } = data
            if (convertToCurrency(brokerData.availablecash) >= convertToCurrency(new_cash_added)) {
               return true;
            } else {
                throw new BadRequestError(`The new cash added must be less than or equal to the available cash balance in your AngelOne account.`);
            }
        }


    } catch (error) {
        throw error;
    }
}
module.exports = {
    angelOnePlaceOrder,
    angelOneIndividualOrderStatus,
    angelOneCancelOrder,
    handleAngelOneError,
    angelOneFundsAndMarginsMethod,
    angelOneCreateRuleMethod,
    angelOneCancelRuleMethod,
    ANGEL_ONE_HEADER,
    createAngelOnePlaceOrderObject,
    checkAngelOneCashDetails,
    cancelRealOrder,
}