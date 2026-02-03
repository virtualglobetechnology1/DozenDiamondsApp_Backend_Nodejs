const { Redis } = require("ioredis");
const { dd_broker } = require("../../../models/broker/brokerModel")
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel")
const { dd_user_configurations } = require("../../../util/associations")
const { ZERODHA_LOGIN_URL } = require("./zerodhaApiConstant")
const { KiteConnect } = require('kiteconnect')
const ShortUniqueId = require("short-unique-id");
const { InternalServerError, BadRequestError } = require("../../errorhandler/responseHandler")
const { redisOptions } = require("../../../util/redisConfig");
const { dd_orders } = require("../../../models/order/orderModel")
// const dd_zerodha_order_book = require("../../../models/ZerodhaOrderBook/zerodhaOrderBook")
const moment = require("moment");

const { dd_ladders_implementation } = require("../../../models/ladder/ladderModels");
const { Op } = require("sequelize");
const { convertToCurrency } = require("../../reuse/conversion");
const { getLatestStockPrice } = require("../../stock/stockMethods");
const uid = new ShortUniqueId({ length: 13, dictionary: "number" });
const redis = new Redis(redisOptions);

const saveCredsToDB = async (id, apiKey, apiSecret) => {
    const isBrokerPresent = await dd_broker.findOne({
        where: {
            reg_id: id,
            broker_name: "Zerodha"
        }
    });

    if (!isBrokerPresent) {
        const brokerDetail = await dd_broker.create({
            broker_name: "Zerodha",
            reg_id: id,
            broker_api_credentials: {
                api_key: apiKey,
                api_secret: apiSecret
            }
        });
        return brokerDetail.broker_id;
    } else {
        await dd_broker.update(
            {
                broker_api_credentials: {
                    api_key: apiKey,
                    api_secret: apiSecret
                }
            },
            {
                where: {
                    reg_id: id,
                    broker_name: "Zerodha"
                }
            }
        );
        return isBrokerPresent.broker_id;
    }
};


const generateLoginUrl = async (broker_id) => {
    const broker = await dd_broker.findByPk(broker_id)
    // console.log(broker.broker_id);
    const creds = broker?.broker_api_credentials

    return `${ZERODHA_LOGIN_URL}?api_key=${creds.api_key}&redirect_params=${encodeURIComponent(`broker_id=${broker_id}`)}`
}



const generateAccessToken = async (broker_id, requestToken) => {
    try {
        const broker = await dd_broker.findByPk(broker_id)
        const userId = broker?.reg_id
        const creds = broker?.broker_api_credentials
        const kc = new KiteConnect({ api_key: creds.api_key })
        const session = await kc.generateSession(requestToken, creds.api_secret)
        console.log(session);

        const tokens = {
            access_token: session?.access_token,
            public_token: session?.public_token
        }

        await dd_broker.update({
            broker_other_details: tokens
        }, {
            where: {
                broker_id: broker_id,
                broker_name: "Zerodha"
            }
        })

        await dd_user_configurations.update({
            broker_id: broker?.broker_id
        }, {
            where: {
                reg_id: userId
            }
        })
        return session
    } catch (error) {
        console.error("Error generating access token:", error);
        throw new InternalServerError("Failed to generate access token");
    }
}

async function getKiteInstance(userID) {
    const accessToken = await dd_broker.findOne({
        where: {
            reg_id: userID,
            broker_name: "Zerodha"
        },
        raw: true
    })

    if (!accessToken) {
        throw new Error("Access token not found for user");
    }

    const kc = new KiteConnect({ api_key: accessToken.broker_api_credentials.api_key });
    kc.setAccessToken(accessToken.broker_other_details.access_token);

    return kc;
}

const ZERODHA_HEADER = (api_key, access_token) => {
    return {
        "X-Kite-Version": "3",
        "Authorization": `token ${api_key}:${access_token}`,
        "Content-Type": "application/x-www-form-urlencoded"
    }
}



const zerodhaPlaceOrder = async (placeOrderObject, orderObject) => {
    try {
        console.log("Zerodha Place Input:", placeOrderObject, "\nOrder DB Object:", orderObject);

        /* 1. Validate broker account */
        const broker = await dd_broker.findOne({
            where: {
                reg_id: orderObject.order_user_id,
                broker_name: "Zerodha"
            },
            raw: true
        }); 

        if (!broker) {
            throw new NotFoundError("Zerodha account not found.");
        }

        /* 2. Required fields validation */
        const requiredFields = [
            "tradingsymbol",
            "exchange",
            "transaction_type",
            "order_type",
            "quantity",
            "product",
            "validity"
        ];

        const payloadKeys = Object.keys(placeOrderObject);
        const isValidated = requiredFields.every(f => payloadKeys.includes(f));

        if (!isValidated) {
            throw new BadRequestError(
                `Missing required parameters: ${requiredFields.join(", ")}`
            );
        }

        /* 3. Extract fields */
        const {
            tradingsymbol,
            exchange,
            transaction_type,
            order_type,
            quantity,
            product,
            price,
            trigger_price,
            disclosed_quantity,
            validity
        } = placeOrderObject;

        /* 4. Generate remote order id */
        // const remoteOrderId = crypto.randomUUID().replace(/-/g, '').slice(0, 20);

        /* 5. Prepare Zerodha payload */
        const payload = {
            tradingsymbol,
            exchange,
            transaction_type,
            order_type,
            quantity,
            product,
            price: price || 0,
            trigger_price: trigger_price || 0,
            disclosed_quantity: disclosed_quantity || 0,
            validity,
            tag: "KOSH_ORDER"
        };

        console.log("Zerodha PLACE Payload:", payload);

        /* 6. Get Kite instance */
        const kc = await getKiteInstance(orderObject.order_user_id);

        /* 7. Place order */
        const response = await kc.placeOrder("regular", payload);

        console.log("Zerodha PLACE Response:", response);

        if (!response?.order_id) {
            throw new BadRequestError("Zerodha order placement failed.");
        }

        return response;

    } catch (error) {
        console.error("ZERODHA PLACE ORDER ERROR:", error?.message);
        throw error;
    }
};







const zerodhaModifyOrder = async (modifyOrderObject, orderObject) => {
    try {
        console.log("orderObject__", orderObject);
        const variety = "regular";
        const { user_id, order_id, quantity, order_type, price } = modifyOrderObject;
        const kc = await getKiteInstance(user_id);
        const params = {
            quantity: quantity,
            price: price,
            order_type: order_type,
            validity: "DAY"
        }

        const response = await kc.modifyOrder(variety, order_id, params);
        console.log("Zerodha Modify Order Response: ", response);
        return response;

    }
    catch (error) {
        throw error;
    }
}

const zerodhaIndividualOrderStatus = async (orderId, userID) => {
    try {

        const kc = await getKiteInstance(userID);
        console.log("kc249", orderId, userID)
        const responseData = await kc.getOrders();
        console.log("responseData", responseData)
        const orderDetails = responseData.find(
            (o) => String(o.order_id) === String(orderId)
        );

        console.log("orderDetails256", orderDetails)
        if (!orderDetails) {
            // throw new BadRequestError(`Order with ID ${orderId} not found`);
        }

        return orderDetails;

    }
    catch (error) {
        throw error;
    }
}

const zerodhaCancelOrder = async (orderid, userID) => {
    try {
        const kc = await getKiteInstance(userID);
        const variety = "regular";

        const response = await kc.cancelOrder(variety, orderid)

        return response;

    } catch (error) {
        throw error;
    }
}

const zerodhaGetFundsAndMargin = async (userID) => {
    try {
        const kc = await getKiteInstance(userID);
        const response = await kc.getMargins();
        // console.log("Zerodha Funds and Margin Response: ", response);
        return response;
    } catch (error) {
        throw error;
    }
}


const getCustomerProfile = async (userID) => {
    try {
        const kc = await getKiteInstance(userID);
        const profile = await kc.getProfile();
        return profile
    } catch (error) {
        throw error;
    }
}

const getZerodhaCustomerPortflioGetAllHoldings = async (userId) => {
    try {
        const kc = await getKiteInstance(userId);
        const holding = await kc.getHoldings();
        return holding;

    } catch (error) {
        throw error;
    }
}

const getZerodhaOrderBook = async (userId) => {
    try {
        const kc = await getKiteInstance(userId);
        const orderBook = await kc.getOrders();
        return orderBook;
    } catch (error) {
        throw error;
    }
}
const zerodhaTradeBookMethod = async (userId) => {
    try {
        const kc = await getKiteInstance(userId);
        const orderTrade = await kc.getTrades();
        console.log("Zerodha Trades Response: ", orderTrade);
        return orderTrade;
    } catch (error) {
        throw error;
    }
}

const getZerodhaOrderDetails = async (userId, orderId, api_order_book_details) => {
    try {
        console.log("userId, orderId , api_order_book_details", userId, orderId, api_order_book_details);
        if (!orderId || !Array.isArray(api_order_book_details)) return [];

        const order = api_order_book_details.find(
            o => String(o.order_id) === String(orderId)
        );

        return order;
    } catch (error) {
        throw error;
    }
}





const zerodhaCreateGTTOrder = async (gttOrderObject, orderObject) => {
    try {
        console.log("gttOrderObject__", gttOrderObject);

        const requiredFields = ["tradingsymbol", "exchange", "transaction_type", "order_type", "quantity", "user_id", "trigger_values"];
        const misssingFields = requiredFields.filter(field => !(field in gttOrderObject));

        if (misssingFields.length > 0) {
            throw new BadRequestError(`Missing required parameters: ${misssingFields.join(", ")}`);
        }

        const { tradingsymbol, exchange, transaction_type, order_type, quantity, user_id, trigger_values } = gttOrderObject;

        const kc = await getKiteInstance(user_id);
        // const ltp = await kc.getLTP(`${exchange}:${tradingsymbol}`);
        // const lastPrice = ltp[`${exchange}:${tradingsymbol}`].last_price;

        const gttPayload = {
            trigger_type: kc.GTT_TYPE_SINGLE,
            tradingsymbol: tradingsymbol,
            exchange: exchange,
            trigger_values: Array.isArray(trigger_values) ? trigger_values : [trigger_values],
            last_price: 6.57, // Placeholder for last price, can be dynamic
            orders: [
                {
                    transaction_type: transaction_type,
                    quantity: quantity,
                    product: "CNC",
                    order_type: order_type,
                    price: trigger_values
                }
            ]
        }

        const response = await kc.placeGTT(gttPayload);
        console.log("GTT Order Response 307:", response);


        // orderObject.broker_gtt_id = response?.trigger_id;
        return response;

    } catch (error) {
        console.error("Error placing GTT:", error.response?.data || error.message);
        throw error;
    }
};


const zerodhaModifyGTTOrder = async (modifyOrderObject, orderObject) => {
    try {
        const requiredFields = ["trigger_id", "tradingsymbol", "exchange", "transaction_type", "order_type", "quantity", "user_id", "trigger_values"];
        const misssingFields = requiredFields.filter(field => !(field in modifyOrderObject));

        if (misssingFields.length > 0) {
            throw new BadRequestError(
                `Missing required parameters: ${misssingFields.join(", ")}`
            );
        }

        const { trigger_id, tradingsymbol, exchange, transaction_type, order_type, quantity, user_id, trigger_values } = modifyOrderObject;

        const kc = await getKiteInstance(user_id);

        const ltp = await kc.getLTP(`${exchange}:${tradingsymbol}`);
        const lastPrice = ltp[`${exchange}:${tradingsymbol}`].last_price;

        const gttPayload = {
            trigger_type: kc.GTT_TYPE_SINGLE,
            tradingsymbol: tradingsymbol,
            exchange: exchange,
            trigger_values: Array.isArray(trigger_values) ? trigger_values : [trigger_values],
            last_price: lastPrice, // Placeholder for last price, can be dynamic
            orders: [
                {
                    transaction_type: transaction_type,
                    quantity: quantity,
                    product: "CNC",
                    order_type: order_type,
                    price: trigger_values
                }
            ]
        }


        const response = await kc.modifyGTT(trigger_id, gttPayload);
        console.log("Zerodha Modify GTT Order Response: ", response);
        return response;
        // if (orderObject) {
        //     orderObject.broker_gtt_id = response.trigger_id;
        // await dd_orders.create(orderObject);
        //     return response;
        // }

    } catch (error) {
        console.error("Error Modify GTT:", error.response?.data || error.message);
        throw error;
    }
}

const zerodhaCancelGTTOrder = async (userId, gttDetailsObj) => {
    try {
        const allowedFields = ["trigger_id"]

        if (!gttDetailsObj?.trigger_id) {
            throw new BadRequestError("Missing required parameter: trigger_id");
        }


        const isValidated = Object.keys(gttDetailsObj).every(field => allowedFields.includes(field));

        if (!isValidated) {
            throw new BadRequestError("Invalid extra fields provided in request");
        }

        const { trigger_id } = gttDetailsObj;

        const kc = await getKiteInstance(userId);
        const response = await kc.deleteGTT(trigger_id);
        console.log("Zerodha Cancel GTT Order Response: ", response);
        return response;
    } catch (error) {
        throw error;
    }
}

const zerodhaGetGTTOrders = async (userId, trigger_id) => {
    try {
        if (!trigger_id) {
            throw new BadRequestError("Missing required parameter: trigger_id");
        }
        const kc = await getKiteInstance(userId);
        const response = await kc.getGTT(trigger_id);
        console.log("Zerodha Get GTT Orders Response: ", response);
        return response;

    } catch (error) {
        throw error;
    }
}

const fetchOrderBookFromDb = async (userId) => {
    try {
        const todayDate = new Date();
        const previousDate = new Date(moment().subtract(1, 'days').format("YYYY-MM-DD"));

        const db_order_book_details = await dd_zerodha_order_book.findAll({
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

const insertNewZerodhaOrderBookInDb = async (orderList, userId) => {
    try {
        const orderStatus = {
            OPEN: "open",
            COMPLETE: "complete",
            CANCELLED: "cancelled",
            REJECTED: "rejected"
        }

        if (!Array.isArray(orderList) || orderList.length == 0) return [];

        const newOrderIds = orderList.map(order => order?.order_id).filter(Boolean);
        if (newOrderIds.length === 0) return [];

        const todayDate = new Date();
        const previousDate = new Date(moment().subtract(1, 'days').format("YYYY-MM-DD"));

        const system_generated_order = await dd_orders.findAll({
            where: {
                order_user_id: userId,
                broker_uid: { [Op.in]: newOrderIds },
                isDeletedOrders: false
            },
            raw: true
        })

        const system_generated_order_ids_Set = new Set(
            system_generated_order.map(order => `${order.broker_uid}-${orderStatus[order.order_status]}`)
        );

        const system_generated_order_to_create = orderList.filter(order =>
            system_generated_order_ids_Set.has(`${order?.order_id}-${orderStatus[order?.status]}`)
        );


        const user_generated_order_to_create = orderList.filter(order =>
            !system_generated_order_ids_Set.has(`${order?.order_id}-${orderStatus[order?.status]}`)
        );


        const existingOrders = await dd_zerodha_order_book.findAll({
            where: {
                order_id: {
                    [Op.in]: newOrderIds
                },
                created_at: {
                    [Op.gte]: previousDate,
                    [Op.lte]: todayDate,
                },
            },
            attributes: ["id", "order_id", "status"],
            raw: true
        })

        const existingOrdersSet = new Set(existingOrders.map(o => `${o.order_id}-${o.status}`));

        const filterNewOrders = (orders, creator) =>
            orders.filter(order => !existingOrdersSet.has(`${order.order_id}-${order.status}`))
                .map(order => ({
                    account_id: order.account_id,
                    placed_by: order.placed_by,
                    order_id: order.order_id,
                    exchange_order_id: order.exchange_order_id,
                    parent_order_id: order.parent_order_id,
                    status: order.status,
                    order_timestamp: new Date(order.order_timestamp),
                    exchange_timestamp: order.exchange_timestamp ? new Date(order.exchange_timestamp) : null,
                    exchange: order.exchange,
                    tradingsymbol: order.tradingsymbol,
                    instrument_token: order.instrument_token,
                    order_type: order.order_type,
                    transaction_type: order.transaction_type,
                    validity: order.validity,
                    product: order.product,
                    quantity: order.quantity,
                    disclosed_quantity: order.disclosed_quantity,
                    price: order.price,
                    trigger_price: order.trigger_price,
                    average_price: order.average_price,
                    filled_quantity: order.filled_quantity,
                    pending_quantity: order.pending_quantity,
                    cancelled_quantity: order.cancelled_quantity,
                    tag: order.tag,
                    variety: order.variety,
                    reg_id: userId,
                    order_creator: creator
                }));

        const newUserOrders = filterNewOrders(user_generated_order_to_create, "USER");
        const newSystemOrders = filterNewOrders(system_generated_order_to_create, "KOSH");

        if (newUserOrders.length > 0) await dd_zerodha_order_book.bulkCreate(newUserOrders);
        if (newSystemOrders.length > 0) await dd_zerodha_order_book.bulkCreate(newSystemOrders);

        return newUserOrders.length ? [`Orders generated by user: ${newUserOrders.map(o => o.order_id).join(", ")}`] : [];
    } catch (error) {
        throw error;
    }
}

const verifyZerodhaOrderBookOfUser = async (userId) => {
    try {
        const api_order_book_details = await getZerodhaOrderBook(userId);

        if (Array.isArray(api_order_book_details) && api_order_book_details.length > 0) {
            const db_order_book_details = await fetchOrderBookFromDb(userId);

            const db_order_book_details_set = new Set(
                db_order_book_details.map(order => `${order.order_id}-${order.status}`)
            )

            const newOrders = api_order_book_details.filter(
                order => !db_order_book_details_set.has(`${order.order_id}-${order.status}`)
            )

            if (newOrders.length > 0) {
                const message = await insertNewZerodhaOrderBookInDb(newOrders, userId);
                return message;
            }
            return []
        }

    } catch (error) {
        throw error;
    }
}

const verifyZerodhaOrderBookforAllUser = async (real_trading_users) => {
    try {
        console.log("In VerifyZerodha scheduler");
        if (!real_trading_users || !Array.isArray(real_trading_users) || real_trading_users.length === 0) {
            console.log("No users found for Panch Paisa.");
            return;
        }
        for (const user of real_trading_users) {
            const api_order_book_details = await getZerodhaOrderBook(user.reg_id);


            if (!Array.isArray(apiOrders) || apiOrders.length === 0) {
                console.log(`No orders found for user ${user.reg_id}`);
                continue;
            }

            const db_order_book_details = await fetchOrderBookFromDb(user.reg_id);
            const db_order_book_details_set = new Set(
                db_order_book_details.map(order => `${order.order_id}-${order.status}`)
            );

            const newOrderBookDetails = api_order_book_details.filter(order =>
                !db_order_book_details_set.has(`${order.order_id}-${order.status}`)
            )

            if (newOrderBookDetails.length > 0) {
                await insertNewZerodhaOrderBookInDb(newOrderBookDetails, user.reg_id);
                console.log(`New orders inserted for user ${user.reg_id}`);
            }


        }
    } catch (error) {
        console.log("err in verifyPanchPaisaOrderBook", error);
        throw error;
    }
}


// const getZerodhaLiveMarketData = async (req_body, user_id) => {
//     try {
//         const { exchangeTokens } = req_body
//         const userID = user_id

//         const kc = await getKiteInstance(userID);

//         const instruments = exchangeTokens.map(token => `${token.exchange}:${token.tradingsymbol}`)

//         const responseData = await kc.getQuote(instruments);
//         console.log("responseData", responseData)

//         const formattedData = instruments.map(inst => ({
//             instruments: inst,
//             last_price: responseData[inst]?.last_price ?? 0,
//             open: responseData[inst]?.ohlc?.open ?? 0,
//             high: responseData[inst]?.ohlc?.high ?? 0,
//             low: responseData[inst]?.ohlc?.low ?? 0,
//             close: responseData[inst]?.ohlc?.close ?? 0,
//             volume: responseData[inst]?.volume ?? 0,
//             change: responseData[inst]?.change ?? 0
//         }))

//         return formattedData
//     } catch (error) {
//         console.error("Error fetching Zerodha live market data:", error);
//         throw error;
//     }
// }

const getZerodhaLTPData = async (requestData, userId) => {
    try {
        const { exchange, tradingsymbol } = requestData
        const kc = await getKiteInstance(userId);

        const instruments = `${exchange}:${tradingsymbol}`;

        const responseData = await kc.getQuote([instruments]);

        if (!responseData || !responseData[instruments]) {
            throw new Error(`LTP not found for ${instruments}`);
        }

        const ltpData = responseData[instruments];

        return {
            last_price: ltpData.last_price ?? 0,
            open: ltpData.ohlc?.open ?? 0,
            high: ltpData.ohlc?.high ?? 0,
            low: ltpData.ohlc?.low ?? 0,
            close: ltpData.ohlc?.close ?? 0,
            change: ltpData.change ?? 0,
            volume: ltpData.volume ?? 0
        };

    } catch (error) {
        console.error("Error fetching Zerodha LTP data:", error);
        throw error;
    }
}


const zerodhaGetLatestPrice = async (tickerDetails) => {
    // file in stockMethods
    // getLatestStockPrice
    const price = await getLatestStockPrice(tickerDetails);
    return {
        ltp: price
    };
}

const getZerodhaLiveMarketData = async (req_body, user_id) => {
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


module.exports = {
    saveCredsToDB,
    generateLoginUrl,
    generateAccessToken,
    zerodhaPlaceOrder,
    zerodhaModifyOrder,
    zerodhaIndividualOrderStatus,
    zerodhaCancelOrder,
    zerodhaGetFundsAndMargin,
    getZerodhaCustomerPortflioGetAllHoldings,
    getZerodhaOrderBook,
    zerodhaCreateGTTOrder,
    zerodhaModifyGTTOrder,
    zerodhaCancelGTTOrder,
    zerodhaGetGTTOrders,
    fetchOrderBookFromDb,
    insertNewZerodhaOrderBookInDb,
    verifyZerodhaOrderBookOfUser,
    verifyZerodhaOrderBookforAllUser,
    getCustomerProfile,
    getZerodhaLiveMarketData,
    getZerodhaLTPData,
    zerodhaTradeBookMethod,
    zerodhaGetLatestPrice,
    getZerodhaOrderDetails
}