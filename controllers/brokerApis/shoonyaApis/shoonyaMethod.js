const axios = require("axios");
const { dd_broker } = require("../../../models/broker/brokerModel")
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel")
const { NotFoundError, BadRequestError } = require("../../errorhandler/responseHandler")
const { SHOONYA_CUSTOMER_CANCEL_ORDER_API, SHOONYA_CUSTOMER_GET_LIVE_MARKET_DATA_URL, SHOONYA_CUSTOMER_GTT_CANCEL_ORDER_API, SHOONYA_CUSTOMER_GTT_PLACE_ORDER_API, SHOONYA_CUSTOMER_LIMITS_ORDER_API, SHOONYA_CUSTOMER_MODIFY_ORDER_API, SHOONYA_CUSTOMER_ORDER_BOOK_API, SHOONYA_CUSTOMER_PLACE_ORDER_API, SHOONYA_CUSTOMER_SINGLE_ORDER_STATUS_API, SHOONYA_CUSTOMER_HOLDING_API, SHOONYA_CUSTOMER_GTT_LIST, SHOONYA_CUSTOMER_LOGIN_API, SHOONYA_CUSTOMER_TRADE_BOOK_API } = require("./shoonyaApiConstant")
const { dd_orders } = require("../../../models/order/orderModel");
const ShortUniqueId = require("short-unique-id");
const { v4: uuidv4 } = require("uuid");
const { authenticator } = require("otplib");
const { dd_shoonya_order_book } = require("../../../models/ShoonyaOrderBook/shoonyaOrderBook");
const { getUserIdsWithOpenOrders, fetchUserNormalOpenOrder } = require("../angelOneApis/angelOneMethods");
const { sendAngelAutoLoginFailedEmail } = require("../angelOneApis/angelOneApiFailureEmail");
const { create_user_activity } = require("../../activity/activityMethods");
const { getLatestStockPrice } = require("../../stock/stockMethods");

const uid = new ShortUniqueId({ length: 13, dictionary: "number" });

const SHOONYA_HEADER = () => {
    return {
        'Content-Type': 'application/x-www-form-urlencoded'
    }
}



const shoonyaPlaceOrder = async (placeOrderObject, orderObject) => {
    try {

        console.log("inside order for shoonya ")
        console.log("orderObject___", placeOrderObject, orderObject)
        const requiredFields = ["exch", "tsym", "qty", "prc", "prd", "trantype", "prctyp", "ret", "ticker_id", "userID"]
        const orderFields = Object.keys(placeOrderObject)

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: exch, tsym, qty, prc, prd, trantype, prctyp, ret, ticker_id, userID"
            );
        }

        const { exch, tsym, qty, prc, prd, trantype, prctyp, ret, userID, ticker_id } = placeOrderObject

        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SHOONYA" }, raw: true });

        const jKeys = accessToken?.broker_other_details?.susertoken
        const userid = accessToken?.broker_api_credentials?.userid
        const act_id = accessToken?.broker_other_details?.actid

        const remoteOrderId = uid.rnd();

        let formattedSym;
        if (exch == "NSE") {
            formattedSym = tsym.endsWith("-EQ") ? tsym : `${tsym}-EQ`
        } else if (exch == "BSE") {
            formattedSym = tsym.replace("-EQ", "");
        } else {
            formattedSym = tsym;
        }

        const url = SHOONYA_CUSTOMER_PLACE_ORDER_API
        const headers = SHOONYA_HEADER;

        const jData = JSON.stringify({
            uid: String(userid),
            actid: String(act_id),
            exch: String(exch),
            tsym: String(formattedSym),
            qty: String(qty),
            prc: String(prc),
            prd: String(prd),
            trantype: String(trantype),
            prctyp: String(prctyp),
            ret: String(ret),
            remarks: String(remoteOrderId)
        });

        const payload = `jData=${jData}&jKey=${jKeys}`;

        const response = await axios.post(url, payload, headers);
        console.log("response782", response)
        if (response?.data?.stat == "Ok") {
            return response
        } else {
            return response
        }
    } catch (error) {
        throw error;
    }
}
//seprate  functions


const shoonyaModifyOrder = async (modifyOrderObject, orderObject) => {
    try {

        console.log("orderObject___", modifyOrderObject, orderObject)
        const requiredFields = ["exch", "norenordno", "prctyp", "tsym", "qty", "prc", "prd", "trantype", "prctyp", "ret", "ticker_id", "userID"]
        const orderFields = Object.keys(modifyOrderObject)

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: uid , actid ,exch ,tsym , qty , prc ,trgprc ,prd ,trantype,prctyp or ret"
            );
        }

        const { exch, norenordno, tsym, qty, prd, trantype, prctyp, ret, prc, ticker_id, userID } = modifyOrderObject

        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SHOONYA" }, raw: true });

        const jKeys = accessToken?.broker_other_details?.susertoken
        const userid = accessToken?.broker_api_credentials?.userid
        const act_id = accessToken?.broker_other_details?.actid

        let formattedSym;
        if (exch == "NSE") {
            formattedSym = tsym.endsWith("-EQ") ? tsym : `${tsym}-EQ`
        } else if (exch == "BSE") {
            formattedSym = tsym.replace("-EQ", "");
        } else {
            formattedSym = tsym;
        }

        const url = SHOONYA_CUSTOMER_MODIFY_ORDER_API
        const headers = SHOONYA_HEADER


        const jData = JSON.stringify({
            exch: exch,
            norenordno: norenordno,
            tsym: formattedSym,
            qty: qty,
            uid: userid,
            prc: prc,
            prd: prd,
            trantype: trantype,
            trgprc: 0,
            prctyp: prctyp,
            ret: ret,
            actid: act_id

        })

        const payload = `jData=${jData}&jKey=${jKeys}`;
        const response = await axios.post(url, payload, headers);
        console.log("response158", response)
        if (response?.data?.stat == "Ok") {
            return {
                ...response,
                remoteOrderId: orderObject.broker_uid
            }
        } else {
            return response
        }

    } catch (error) {
        throw error;
    }
}

const shoonyaCancelOrder = async (orderid, userID) => {
    try {

        console.log("orderid, userID", orderid, userID);
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SHOONYA" }, raw: true });
        const jKeys = accessToken?.broker_other_details?.susertoken
        const userid = accessToken?.broker_api_credentials?.userid;
        const url = SHOONYA_CUSTOMER_CANCEL_ORDER_API;

        const cancelOrderObj = {
            norenordno: orderid,
            uid: userid
        }
        const headers = SHOONYA_HEADER
        console.log("cancelOrderObj",cancelOrderObj);

        const jData = JSON.stringify(cancelOrderObj)
        console.log("jData_________", jData);


        const payload = `jData=${jData}&jKey=${jKeys}`;
        const response = await axios.post(url, payload, headers)
        console.log("response", response)
        if (response?.data?.stat == "Ok") {
            return response
        } else {
            return response
        }
    } catch (error) {
        throw error
    }
} //  ticker , user id 

const shooonyaIndividualOrderStatus = async (userID, uniqueorderid, exchange) => {
    try {
        console.log("userID, uniqueorderid, exchange", userID, uniqueorderid, exchange);
        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_other_details?.susertoken
        const userid = accessToken?.broker_api_credentials?.userid
        const act_id = accessToken?.broker_other_details?.actid


        const url = SHOONYA_CUSTOMER_SINGLE_ORDER_STATUS_API
        const headers = SHOONYA_HEADER

        const jData = JSON.stringify({
            uid: userid,
            norenordno: uniqueorderid,
            actid: act_id,
            exch: exchange
        })

        console.log("jData__________", jData);


        const payload = `jData=${jData}&jKey=${jKeys}`;
        const response = await axios.post(url, payload, headers)
        console.log("response____________", response);

        if (response?.data) {
            return response
        } else {
            return response
        }


    } catch (error) {
        throw error
    }
}

const shoonyaLimitsMethod = async (userID) => {
    try {
        console.log("userId", userID)
        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_other_details?.susertoken
        const userid = accessToken?.broker_api_credentials?.userid
        const act_id = accessToken?.broker_other_details?.actid

        const url = SHOONYA_CUSTOMER_LIMITS_ORDER_API
        const headers = SHOONYA_HEADER

        const jData = JSON.stringify({
            uid: userid,
            actid: act_id
        })

        const payload = `jData=${jData}&jKey=${jKeys}`;
        const response = await axios.post(url, payload, headers)
        console.log(response, "response")
        if (response?.stat == "Ok") {
            return response
        } else {
            return response
        }
    } catch (error) {
        throw error
    }
}


const shoonyaCreateGTTOrderMethod = async (gttOrderObject, orderObject) => {
    try {
        console.log("orderObject___", orderObject, gttOrderObject)

        const requiredFields = ["tsym", "exch", "validity",
            "trantype", "prctyp", "prd", "ret", "qty", "prc", "userID"]

        const orderFields = Object.keys(gttOrderObject)

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: tsym, exch, ai_t, validity, remarks,trantype, prctyp, prd, ret,  qty, prc or  userID"
            );
        }

        const { tsym, exch, validity, trantype, prctyp, ret, qty, prc, prd, userID } = gttOrderObject

        let formattedSym;
        if (exch === "NSE") {
            formattedSym = tsym.endsWith("-EQ") ? tsym : `${tsym}-EQ`;
        } else if (exch === "BSE") {
            formattedSym = tsym.replace("-EQ", "");
        } else {
            formattedSym = tsym;
        }

        console.log(formattedSym, "3099")

        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_other_details?.susertoken
        const userid = accessToken?.broker_api_credentials?.userid
        const act_id = accessToken?.broker_other_details?.actid

        const LatestPriceUrl = SHOONYA_CUSTOMER_GET_LIVE_MARKET_DATA_URL;
        const headers = SHOONYA_HEADER

        const jDatas = JSON.stringify({
            uid: userid,
            exch: exch,
            token: tsym,
            jKey: jKeys
        })

        const payloads = `jData=${jDatas}&jKey=${jKeys}`;


        const responseData = await axios.post(LatestPriceUrl, payloads, headers);

        const ltp = parseFloat(responseData.data.lp);
        console.log("LTP:", ltp);


        const url = SHOONYA_CUSTOMER_GTT_PLACE_ORDER_API
        console.log("triggerPrice356", triggerPrice)

        const jData = JSON.stringify({
            uid: String(userid),
            tsym: String(formattedSym),
            exch: String(exch),
            ai_t: trantype === "B" ? "LTP_B_O" : "LTP_S_O",
            validity: String(validity),
            trantype: String(trantype),
            prctyp: String(prctyp),
            prd: String(prd),
            ret: String(ret),
            actid: String(act_id),
            qty: String(qty),
            prc: String(ltp),
            d: String(prc)
        })


        const payload = `jData=${jData}&jKey=${jKeys}`;

        console.log("payload", payload)

        const response = await axios.post(url, payload, headers)
        console.log(response, "response")
        if (response?.stat == "Oi created") {
            orderObject.broker_gtt_id = response?.al_id
            const order = await dd_orders.create(orderObject);
            if (!orderObject.order_original_id) {
                await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
            }
            return response;
        }
        return response
    }
    catch (error) {
        console.error("Error placing GTT:", error.response?.data || error.message);
        throw error;
    }
}

const shoonyaCancelGTTOrderMethod = async (cancelOrderObject) => {
    try {
        console.log("orderObject___", cancelOrderObject)

        const requiredFields = ["al_id", "userID"]

        const orderFields = Object.keys(cancelOrderObject)

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: uid , al_id or UserID"
            );
        }

        const { al_id, userID } = cancelOrderObject

        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_other_details?.susertoken
        const userid = accessToken?.broker_api_credentials?.userid

        const url = SHOONYA_CUSTOMER_GTT_CANCEL_ORDER_API
        const headers = SHOONYA_HEADER


        const jData = JSON.stringify({
            uid: userid,
            al_id: al_id
        })


        const payload = `jData=${jData}&jKey=${jKeys}`;

        const response = await axios.post(url, payload, headers)
        console.log("response", response)
        if (response?.stat == "Oi delete success") {
            return response
        }


    } catch (error) {
        console.error("Error placing GTT:", error.response?.data || error.message);
        throw error;
    }
}


const shoonyaModifyGTTOrderMethod = async (modifyOrderObject, orderObject) => {
    try {
        console.log("orderObject___", orderObject)

        const requiredFields = ["al_id", "userID"]

        const orderFields = Object.keys(modifyOrderObject)

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: uid , al_id or UserID"
            );
        }

        const { al_id, userID, tsym, exch, ai_t, validity, trantype, prctyp, prd, ret, qty, prc } = modifyOrderObject

        await shoonyaCancelGTTOrderMethod({ al_id, userID }, orderObject)

        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_other_details?.susertoken
        const userid = accessToken?.broker_api_credentials?.userid
        const actid = accessToken?.broker_other_details?.actid

        const url = SHOONYA_CUSTOMER_GTT_PLACE_ORDER_API
        const headers = SHOONYA_HEADER


        let formattedSym;
        if (exch === "NSE") {
            formattedSym = tsym.endsWith("-EQ") ? tsym : `${tsym}-EQ`;
        } else if (exch === "BSE") {
            formattedSym = tsym.replace("-EQ", "");
        } else {
            formattedSym = tsym;
        }

        const LatestPriceUrl = SHOONYA_CUSTOMER_GET_LIVE_MARKET_DATA_URL;

        const jDatas = JSON.stringify({
            uid: userid,
            exch: exch,
            token: tsym,
            jKey: jKeys
        })

        const payloads = `jData=${jDatas}&jKey=${jKeys}`;


        const responseData = await axios.post(LatestPriceUrl, payloads, headers);

        const ltp = parseFloat(responseData.data.lp);
        console.log("LTP:", ltp);





        const jData = JSON.stringify({
            uid: String(userid),
            tsym: String(formattedSym),
            exch: String(exch),
            ai_t: trantype === "B" ? "LTP_B_O" : "LTP_S_O",
            validity: String(validity),
            trantype: String(trantype),
            prctyp: String(prctyp),
            prd: String(prd),
            ret: String(ret),
            actid: String(actid),
            qty: String(qty),
            prc: String(ltp),
            d: String(prc)
        })

        const payload = `jData=${jData}&jKey=${jKeys}`;

        const response = await axios.post(url, payload, headers)
        console.log(response, "response")
        if (response?.stat == "Oi created") {
            return response
        }


    } catch (error) {
        console.error("Error Modify GTT:", error.response?.data || error.message);
        throw error;
    }
}



const shoonyaListGTTMethod = async (userID, id) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_other_details?.susertoken
        const userid = accessToken?.broker_api_credentials?.userid

        const url = SHOONYA_CUSTOMER_GTT_LIST;
        const headers = SHOONYA_HEADER;

        const jData = JSON.stringify({
            uid: userid
        });

        const payload = `jData=${jData}&jKey=${jKeys}`;

        const response = await axios.post(url, payload, headers)
        console.log("response", response)
        if (response?.data?.length == 0) {
            throw new BadRequestError(response?.data?.emsg || "Failed to fetch Shoonya orders");
        }

        let gttOrders = [];

        if (id) {
            gttOrders = response.data.filter((order) => order.al_id === id);
        }
        console.log("gttOrders", gttOrders)
        return gttOrders

    } catch (error) {
        console.error("Error Modify GTT:", error.response?.data || error.message);
        throw error;
    }
}

const getShoonyaLiveMarketData = async (req_body, user_id) => {
    try {
        const { getAngelOneSmartApiToken } = require("../angelOneApis/angelOneMethods");
        const { handleAngelOneErrorStatus } = require("../../websocket/angelOneWebSocket/brokerWebSocketMethods");
        const { mode, exchangeTokens } = req_body;
        const tokenDetails = await getAngelOneSmartApiToken();
        const url = ANGEL_ONE_LIVE_MARKET_DATA_URL;
        const headers = tokenDetails?.angelOneHeader;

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
            handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;
    }
}

const shoonyaGetLatestPrice = async (tickerDetails) => {
    // file in stockMethods
    // getLatestStockPrice
    const price = await getLatestStockPrice(tickerDetails);
    return {
        ltp: price
    };
}

const shoonyaOrderBookMethod = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "SHOONYA" }, raw: true });

        const uid = accessToken?.broker_api_credentials?.userid;
        const jKey = accessToken?.broker_other_details?.susertoken;
        const url = SHOONYA_CUSTOMER_ORDER_BOOK_API

        const headers = SHOONYA_HEADER

        const jData = JSON.stringify({ uid });

        const payload = `jData=${jData}&jKey=${jKey}`;
        const response = await axios.post(url, payload, { headers })
        if (!Array.isArray(response?.data)) {
            return [];
        } else if (Array.isArray(response?.data)) {
            return response
        } else {
            throw new Error(`Shoonya API Error: ${response}`);
        }


    } catch (error) {
        console.error("Error Order Book:", error.response?.data || error.message);
        throw error;
    }
}

const shoonyaTradeBookMethod = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "SHOONYA" }, raw: true });

        const uid = accessToken?.broker_api_credentials?.userid;
        const jKey = accessToken?.broker_other_details?.susertoken;
        const actid = accessToken?.broker_other_details?.actid

        const url = SHOONYA_CUSTOMER_TRADE_BOOK_API;
        const headers = SHOONYA_HEADER;
        const jData = JSON.stringify({ uid, actid });
        const payload = `jData=${jData}&jKey=${jKey}`;
        const response = await axios.post(url, payload, { headers })
        if (!Array.isArray(response?.data)) {
            return [];
        } else if (Array.isArray(response?.data)) {
            return response
        } else {
            throw new Error(`Shoonya API Error: ${response}`);
        }


    } catch (error) {
        console.error("Error Order Book:", error.response?.data || error.message);
        throw error;
    }
}



const fetchOrderBookFromDb = async (userId) => {
    try {
        const todayDate = new Date();
        const previousDate = new Date(moment().subtract(1, 'days').format("YYYY-MM-DD"));

        const db_order_book_details = await dd_shoonya_order_book.findAll({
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

        const newOrderIds = orderList.map(order => order?.norenordno).filter(Boolean);
        if (newOrderIds.length === 0) return [];

        const todayDate = new Date();
        const previousDate = new Date(moment().subtract(1, 'days').format("YYYY-MM-DD"));

        const system_generated_order = await dd_orders.findAll({
            where: { order_user_id: userId, broker_uid: { [Op.in]: newOrderIds }, isDeletedOrders: false },
            attributes: ["broker_uid", "order_status"],
            raw: true
        })

        const system_generated_order_ids_Set = new Set(system_generated_order.map(order => `${order.broker_uid}-${orderStatus[order.order_status]}`))

        const system_generated_order_to_create = orderList.filter(order => system_generated_order_ids_Set.has(`${order.uniqueorderid}-${order.status}`));
        const user_generated_order_to_create = orderList.filter(order => !system_generated_order_ids_Set.has(`${order.uniqueorderid}-${order.status}`));

        const existingOrders = await dd_shoonya_order_book.findAll({
            where: {
                uniqueorderid: { [Op.in]: newOrderIds },
                created_at: {
                    [Op.gte]: previousDate,
                    [Op.lte]: todayDate
                },
            },
            attributes: ["id", "norenordno", "status"],
            raw: true
        });

        const existingOrderSet = new Set(existingOrders.map(order => `${order.uniqueorderid}-${order.status}`))

        const filterNewOrders = (orders, creator) => {
            return orders
                .filter(order => {
                    return !existingOrderSet.has(`${order.uniqueorderid}-${order.status}`);
                })
                .map(order => ({ ...order, reg_id: userId, order_creator: creator }))
        };


        const newUserOrders = filterNewOrders(user_generated_order_to_create, "USER");
        const newSystemOrders = filterNewOrders(system_generated_order_to_create, "KOSH");

        if (newUserOrders.length > 0) {
            message.push(`This order generated by user : ${newUserOrders.map(o => o.uniqueorderid).join(", ")}`)
            await dd_shoonya_order_book.bulkCreate(newUserOrders);
        }

        if (newSystemOrders.length > 0) {
            await dd_shoonya_order_book.bulkCreate(newSystemOrders)
        }

        return message;
    } catch (error) {
        throw error;
    }
}

const verifyOrderBookOfUSer = async (userId) => {
    try {
        console.log("In verifyOrderBookOfUSer")
        const api_order_book_details = await shoonyaOrderBookMethod(userId);
        if (api_order_book_details?.stat == 'Ok') {

            const db_order_book_details = await fetchOrderBookFromDb(userId);
            const db_order_book_details_set = new Set(db_order_book_details)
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

const verifyOrderBookAllUser = async () => {
    try {
        const real_trading_users = await dd_broker.findAll({
            where: { broker_name: "SHOONYA" },
            attributes: ["reg_id"],
            raw: true
        })

        if (!real_trading_users.length) {
            console.log("No users found for Shoonya.");
            return;
        }

        for (const user of real_trading_users) {
            const api_order_book_details = await shoonyaOrderBookMethod(user.reg_id);
            if (api_order_book_details) {
                const db_order_book_details = await fetchOrderBookFromDb(user.reg_id);
                const db_order_book_details_set = new Set(db_order_book_details.map(order => `${order.uniqueorderid}-${order.status}`));
                if (api_order_book_details) {
                    const newOrderBookDetails = api_order_book_details.data.filter(order => !db_order_book_details_set.has(`${order.uniqueorderid}-${order.status}`));
                    const message = await insertNewOrderBookInDb(newOrderBookDetails, user.reg_id);
                    return message
                }
            }
        }
    } catch (error) {
        console.log(error);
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
        console.log("In verifyOrderCancelledByBroker");
        const userIds = await getUserIdsWithOpenOrders();

        console.log("userIds__", userIds)

        if (userIds.length > 0) {
            for (const user_id of userIds) {
                try {
                    const openOrderList = await fetchUserNormalOpenOrder(user_id, "REAL");
                    console.log("openOrderList__", openOrderList)
                    if (openOrderList.length > 0) {
                        const order_book_details = await shoonyaOrderBookMethod(user_id);
                        const order_book_details_set = new Set();
                        if (order_book_details) {
                            order_book_details.forEach((order_book) => {
                                if (order_book.status == "cancelled" || order_book.orderstatus == "cancelled") {
                                    order_book_details_set.add(order_book.uniqueorderid)
                                }
                            })
                        }

                        if (order_book_details_set.size > 0) {
                            for (const order of openOrderList) {
                                if (order_book_details_set.has(order.broker_uid)) {
                                    await handleCancelOrdersByBroker(order)
                                } else {
                                    await handleCancelOrdersByBroker(order);
                                }
                            }
                        }
                    }
                } catch (error) {
                    console.log("error in verifyOrderCancelledByBroker", error)
                }
            }
        }

    } catch (error) {
        console.log("error in verifyOrderCancelledByBroker", error);
        throw error;
    }
}

const getShoonyaCustomerGetAllHoldings = async (userId) => {
    try {
        const real_trading_users = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "SHOONYA" }, raw: true });


        const uid = real_trading_users?.broker_api_credentials?.userid;
        const jKeys = real_trading_users?.broker_other_details?.susertoken;
        const actid = real_trading_users?.broker_other_details?.actid

        const url = SHOONYA_CUSTOMER_HOLDING_API
        const headers = SHOONYA_HEADER


        const jData = JSON.stringify({
            uid: uid,
            actid: actid,
            prd: "C"
        })

        const payload = `jData=${jData}&jKey=${jKeys}`;

        const response = await axios.post(url, payload, headers)

        console.log(response?.data, "800")

    } catch (error) {
        throw error;
    }
}



const checkShoonyaLoginForUsers = async () => {
    try {
        const allBroker = await dd_broker.findAll({
            where: { broker_name: "SHOONYA" },
            raw: true
        });

        for (const broker of allBroker) {
            try {
                const userId = broker.reg_id;
                const creds = broker?.broker_api_credentials;

                if (!creds) {
                    console.log("Missing Shoonya credentials for user:", userId);
                    continue;
                }

                const { userid, vc, apiKey, imei, totp_secret, appkey, pwd_hash } = creds;

                if (!userid || !vc || !apiKey || !imei || !totp_secret || !pwd_hash) {
                    console.log("Invalid Shoonya credentials for user:", userId);
                    continue;
                }

                let count = 0;
                while (count < 3) {
                    // Generate new TOTP
                    const totp = authenticator.generate(totp_secret);

                    // Prepare final appkey
                    const finalAppKey = appkey
                        ? appkey
                        : crypto.createHash("sha256").update(`${userid}|${apiKey}`).digest("hex");

                    // Build login payload
                    const jData = {
                        apkversion: "1.0.0",
                        uid: userid,
                        pwd: pwd_hash,
                        factor2: totp,
                        imei,
                        source: "API",
                        vc,
                        appkey: finalAppKey
                    };

                    const payload = "jData=" + JSON.stringify(jData);

                    // Shoonya API request
                    const response = await axios.post(
                        SHOONYA_CUSTOMER_LOGIN_API,
                        payload,
                        { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
                    );

                    const data = response.data;

                    if (data?.stat == "Ok") {
                        // Update database
                        await dd_broker.update(
                            {
                                broker_api_credentials: {
                                    userid,
                                    vc,
                                    apiKey,
                                    imei,
                                    totp_secret,
                                    appkey: finalAppKey,
                                    pwd_hash
                                },
                                broker_other_details: {
                                    susertoken: data.susertoken,
                                    susertokenspl: data.susertokenspl,
                                    actid: data.actid
                                },
                                broker_warning_status: "ACTIVE"
                            },
                            { where: { reg_id: userId, broker_name: "SHOONYA" } }
                        );

                        await create_user_activity(
                            `Shoonya autologin successful for user: ${userId}`,
                            userId,
                            {},
                            'Login',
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



            } catch (err) {
                console.log("Error in checkShoonyaLoginForUsers inner:", err.message);
            }
        }
    } catch (err) {
        console.error("Error in checkShoonyaLoginForUsers outer:", err.message);
    }
};




module.exports = {
    shoonyaPlaceOrder,
    shoonyaModifyOrder,
    shoonyaCancelOrder,
    shooonyaIndividualOrderStatus,
    shoonyaLimitsMethod,
    shoonyaCreateGTTOrderMethod,
    shoonyaCancelGTTOrderMethod,
    shoonyaModifyGTTOrderMethod,
    shoonyaListGTTMethod,
    getShoonyaLiveMarketData,
    shoonyaOrderBookMethod,
    verifyOrderBookOfUSer,
    verifyOrderBookAllUser,
    verifyOrderCancelledByBroker,
    getShoonyaCustomerGetAllHoldings,
    checkShoonyaLoginForUsers,
    shoonyaGetLatestPrice,
    shoonyaTradeBookMethod
}