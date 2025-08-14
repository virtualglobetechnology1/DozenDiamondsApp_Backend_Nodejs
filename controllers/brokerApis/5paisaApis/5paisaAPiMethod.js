const moment = require("moment");
const { Op } = require("sequelize");
const ShortUniqueId = require("short-unique-id");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { BadRequestError, errorResponse, InternalServerError, NotFoundError, AuthorizationError } = require("../../errorhandler/responseHandler");
const { dd_orders } = require("../../../models/order/orderModel");
const { PANCH_PAISA_CUSTOMER_PLACE_ORDER, PANCH_PAISA_CUSTOMER_MODIFY_ORDER, PANCH_PAISA_CUSTOMER_CANCEL_ORDER, PANCH_PAISA_CUSTOMER_ORDER_STATUS, PANCH_PAISA_CUSTOMER_VTT_ORDER, PANCH_PAISA_CUSTOMER_MARKET_SNAPSHOT, PANCH_PAISA_CUSTOMER_MODIFY_VTT_ORDER, PANCH_PAISA_CUSTOMER_CANCEL_VTT_ORDER, PANCH_PAISA_CUSTOMER_GET_VTT_ORDER, PANCH_PAISA_CUSTOMER_FUNDS_AND_MARGIN, PANCH_PAISA_CUSTOMER_GET_ALL_HOLDING, PANCH_PAISA_CUSTOMER_ORDER_BOOK } = require('./5paisaApiConstant');
const { dd_panch_paisa_order_book } = require("../../../models/PanchPaisaOrderBook/panchPaisaOrderBook");
const uid = new ShortUniqueId({ length: 13, dictionary: "number" });

const PANCH_PAISA_HEADER = (token) => {
    return {
        'Content-Type': 'application/json',
        'Authorization': `bearer ${token}`
    }
}


const panchPaisaPlaceOrder = async (placeOrderObject, orderObject) => {
    try {
        console.log("orderObject___", orderObject)
        const requiredFields = ["Exchange", "Price", "ExchangeType", "tickerId", "OrderType", "Qty", "IsIntraday", "iOrderValidity", "AHPlaced", "userID"]
        const orderFields = Object.keys(placeOrderObject);

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: Price , Exchange ,ExchangeType ,tickerId , OrderType , Qty ,IsIntraday ,iOrderValidity,AHPlaced or userID"
            );
        }


        const { Price, Exchange, ExchangeType, tickerId, OrderType, Qty, IsIntraday, iOrderValidity, AHPlaced, userID } = placeOrderObject
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "5PAISA" }, raw: true });

        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId
        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_id: tickerId }, raw: true })
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const url = PANCH_PAISA_CUSTOMER_PLACE_ORDER;
        const headers = PANCH_PAISA_HEADER(token)
        const remoteOrderId = uid.rnd();
        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                Exchange: Exchange,
                ExchangeType: ExchangeType,
                ScripCode: stockDetails?.ticker_security_code,
                Price: Price,
                OrderType: OrderType,
                Qty: Qty,
                IsIntraday: IsIntraday,
                iOrderValidity: iOrderValidity,
                AHPlaced: AHPlaced,
                RemoteOrderID: remoteOrderId
            }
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


        if (responseData?.body?.Message == "Success") {
            const orderStatusResponse = await panchPaisaIndividualOrderStatus(orderObject?.order_user_id, orderObject?.order_exchange, remoteOrderId)
            const exchangeOrderId = orderStatusResponse?.body?.OrdStatusResLst?.[0]?.ExchOrderID;
            console.log("exchangeOrderId",exchangeOrderId)
            
                orderObject.broker_order_id = String(exchangeOrderId);
                orderObject.broker_uid = remoteOrderId
                const order = await dd_orders.create(orderObject);
                console.log("Created Panch Paisa Order" ,order)
                if (!orderObject.order_original_id) {
                    await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
                }
                return responseData;
           
        } else {
            return responseData
        }
    } catch (error) {
        throw error;
    }
}




const panchPaisaModifyOrder = async (modifyOrderObject, orderObject) => {
    try {
        console.log("orderObject__", orderObject)

        const { userID, Qty, ExchangeOrderID, Price } = modifyOrderObject;

        const accessToken = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "5PAISA" },
            raw: true,
        });


        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId

        const url = PANCH_PAISA_CUSTOMER_MODIFY_ORDER;
        const headers = PANCH_PAISA_HEADER(token);

        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: exchange, ticker: tradingsymbol }, raw: true });
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ExchangeOrderID: ExchangeOrderID,
                Price: Price,
                Qty: Qty
            }
        }

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity,
        })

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

}

const panchPaisaCancelOrder = async (orderid, userID) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "5PAISA" }, raw: true });

        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId
        const url = PANCH_PAISA_CUSTOMER_CANCEL_ORDER;
        const headers = PANCH_PAISA_HEADER(token);

        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ExchOrderID: orderid
            }
        }

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        })

        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }

        const responseData = await response.json();
        if (responseData?.status == true) {
            return responseData;
        } else {
            // await handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error
    }
}

const panchPaisaIndividualOrderStatus = async (userID, Exchange, uniqueorderid) => {
    try {
        console.log("panchPaisaIndividualOrderStatus", userID, Exchange, uniqueorderid)
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "5PAISA" }, raw: true })
      
        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId

        const url = PANCH_PAISA_CUSTOMER_ORDER_STATUS;
        const headers = PANCH_PAISA_HEADER(token);

        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ClientCode: clientCode,
                OrdStatusReqList: [
                    {
                        Exch: Exchange == "NSE" ? "N" : "B",
                        RemoteOrderID: uniqueorderid
                    }
                ]


            }
        }

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        })


        const responseData = await response.json();
        console.log("responseData",responseData , responseData?.body?.OrdStatusResLst)
        responseData.uniqueorderid = uniqueorderid;
        if (responseData?.body?.Status == 0) {
            return responseData ;
        } else {
            // await handleAngelOneErrorStatus(responseData);
        }

    } catch (error) {
        throw error;
    }
}

const panchPaisaCreateVTTOrder = async (vttDetails, orderObject) => {
    try {
        const allowedFields = ["Exch", "ExchType", "InitialTriggerPrice", "Quantity", "BuySell", "Symbol"]
        const requestBodyObject = vttDetails;
        const isValidated = Object.keys(requestBodyObject).every(keys => allowedFields.includes(keys));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: Exch, ExchType, InitialTriggerPrice, Quantity, BuySell or Symbol"
            );
        }

        const { Exch, ExchType, InitialTriggerPrice, Quantity, BuySell, Symbol } = vttDetails;
        const accessToken = await dd_broker.findOne({ where: { reg_id: orderObject?.order_user_id, broker_name: "5PAISA" }, raw: true });
        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId
        console.log("orderObject",orderObject)
        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: orderObject.order_exchange, ticker_id: orderObject.order_ticker_id }, raw: true });
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const url = PANCH_PAISA_CUSTOMER_VTT_ORDER
        const headers = PANCH_PAISA_HEADER(token);

        const tokenSymbolList = {
            Exch: Exch,
            ExchType: ExchType,
            ScripCode: stockDetails?.ticker_security_code
        }
        //1199723
        const data = getLtpStockListByTokenSymbolsPanchPaisa(tokenSymbolList, orderObject?.order_user_id)

        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ClientCode: clientCode,
                Exch: Exch,
                ExchType: ExchType,
                ScripCode: stockDetails?.ticker_security_code,
                InitialTriggerPrice: InitialTriggerPrice,
                Quantity: Quantity,
                BuySell: BuySell,
                Symbol: Symbol,
                MatchingCondition: InitialTriggerPrice > data[0]?.LastTradedPrice
                    ? "GT" : "LT"
            }
        }

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        })

        const responseData = await response.json();
        if (responseData?.body?.Message == "Success") {
            if (orderObject) {
                orderObject.broker_gtt_id = responseData.body?.VTTOrderId;
                const order = await dd_orders.create(orderObject);
                if (!orderObject.order_original_id) {
                    await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
                }
                return responseData;
            }
            return responseData;
        }

    } catch (error) {
        throw error;
    }
}



const panchPaisaModifyVTTOrder = async (vttDetails, orderObject) => {
    try {

        console.log("vttDetails, orderObject",vttDetails, orderObject)
        const allowedFields = ["VTTOrderId", "InitialTriggerPrice", "Qty" , "Exch"]
        const requestBodyObject = vttDetails;

        const isValidated = Object.keys(requestBodyObject).every(keys => allowedFields.includes(keys));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: VTTOrderId, InitialTriggerPrice or Qty "
            );
        }

        const { VTTOrderId, InitialTriggerPrice, Qty ,Exch } = vttDetails;
        const accessToken = await dd_broker.findOne({ where: { reg_id: orderObject?.order_user_id, broker_name: "5PAISA" }, raw: true });
        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId

        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: orderObject.order_exchange, ticker_id: orderObject.order_ticker_id }, raw: true });
         console.log(stockDetails,"stockDetails")
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const url = PANCH_PAISA_CUSTOMER_MODIFY_VTT_ORDER;
        const headers = PANCH_PAISA_HEADER(token);

        const tokenSymbolList = {
            Exch: Exch,
            ExchType: "C",
            ScripCode: stockDetails?.ticker_security_code
        }
        //1199723
        const data = getLtpStockListByTokenSymbolsPanchPaisa(tokenSymbolList, orderObject?.order_user_id)

        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ClientCode: clientCode,
                VTTOrderId: VTTOrderId,
                Qty: Qty,
                InitialTriggerPrice: InitialTriggerPrice,
                MatchingCondition: InitialTriggerPrice > data[0]?.LastTradedPrice
                    ? "GT" : "LT"
            }
        }

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        })

        const responseData = await response.json();
        if (responseData?.body?.Message == "Success") {
            if (orderObject) {
                orderObject.broker_gtt_id = responseData.body?.VTTOrderId;
                 await dd_orders.create(orderObject);
                 return responseData;
                } 
                return responseData;
            }
          
    } catch (error) {
        throw error;
    }
}

const panchPaisaCancelVTTOrder = async (userId, vttDetailsObj) => {
    try {
        const allowedFields = ["VTTOrderId"];
        const requestBodyObject = vttDetailsObj;
        const isValidated = Object.keys(requestBodyObject).every(keys => allowedFields.includes(keys));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: id, tradingsymbol, or exchange"
            );
        }

        const { VTTOrderId } = vttDetailsObj;
        const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "5PAISA" }, raw: true });
        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId

        const url = PANCH_PAISA_CUSTOMER_CANCEL_VTT_ORDER;
        const headers = PANCH_PAISA_HEADER(token);

        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ClientCode: clientCode,
                VTTOrderId: VTTOrderId
            }
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        const responseData = await response.json();
        if (responseData?.status == true) {
            return responseData;
        } else {
            console.log("responseData", responseData)
        }


    } catch (error) {
        throw error;
    }
}

const getLtpStockListByTokenSymbolsPanchPaisa = async (tokenSymbolList, userId) => {
    try {
        console.log("inside of symbols", tokenSymbolList, userId);
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "5PAISA" },
            raw: true,
        });

        if (!accessToken) {
            throw new Error("Access token details not found for PanchPaisa.");
        }

        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId

        const url = PANCH_PAISA_CUSTOMER_MARKET_SNAPSHOT
        const headers = PANCH_PAISA_HEADER(token);

        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ClientCode: clientCode,
                Count: 1,
                Data: [
                    {
                        Exchange: tokenSymbolList?.Exch,
                        ExchangeType: tokenSymbolList?.ExchType || "C",
                        ScripCode: tokenSymbolList?.ScripCode
                    }
                ]
            }
        }

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        })

        return response?.body?.Message == "Success"
            ? response?.body?.Data : response?.body


    }
    catch (error) {
        console.error("Error Fetching LTP:", error)
        throw error
    }
}


const panchPaisaVttOrderList = async (userID, id) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "5PAISA" } })
        if (!accessToken) {
            throw new Error("Access token details not found for PanchPaisa.");
        }

        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId

        const url = PANCH_PAISA_CUSTOMER_GET_VTT_ORDER;
        const headers = PANCH_PAISA_HEADER(token);

        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ClientCode: clientCode
            }
        }

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        })

        const responseData = await response.json();
        if (responseData?.body?.Status !== 0 || !responseData?.body?.VTTOrderData) {
            throw new Error("Failed to fetch VTT orders.");
        }

        let vttOrders = responseData.body.VTTOrderData;

        // Filter by VTTOrderId if 'id' is provided
        if (id) {
            vttOrders = vttOrders.filter(order => order.VTTOrderId === String(id));
        }

        return {
            body: {
                ClientCode: clientCode,
                Message: "Success",
                Status: 0,
                VTTOrderData: vttOrders,
                
            }
        };

    } catch (error) {
        throw error;
    }
}

const panchPaisaFundsAndMargins = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "5PAISA" },
            raw: true
        });


        if (!accessToken) {
            throw new NotFoundError("Broker account not found.");
        }

        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId

        const url = PANCH_PAISA_CUSTOMER_FUNDS_AND_MARGIN;
        const headers = PANCH_PAISA_HEADER(token);

        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ClientCode: clientCode
            }
        }

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        })

        const responseData = await response.json();
        console.log("responseData", responseData);
        
        if (responseData?.head?.statusDescription == "Success") {
            return responseData
        }

    } catch (error) {
        throw error;
    }
}

const getPanchPaisaCustomerPortflioGetAllHoldings = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "5PAISA" },
            raw: true
        });

        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId

        const url = PANCH_PAISA_CUSTOMER_GET_ALL_HOLDING;
        const headers = PANCH_PAISA_HEADER(token);

        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ClientCode: clientCode
            }
        }

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        })

        const responseData = await response.json();

        if (responseData?.body?.Message == "Success") {
            return responseData?.body?.Data
        } else {
            return responseData
        }
    } catch (error) {
        throw error;
    }
}

const panchPaisaOrderBookMethod = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "5PAISA" },
            raw: true
        });

        if (!accessToken) {
            throw new NotFoundError("Broker account not found.");
        }
        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId

        const url = PANCH_PAISA_CUSTOMER_ORDER_BOOK;
        const headers = PANCH_PAISA_HEADER(token);



        const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ClientCode: clientCode
            }
        }
        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        })
        const responseData = await response.json();
        console.log("responseData", responseData);
        if (responseData?.body?.Message == "Success") {
            return responseData;
        }
        else {
            // await handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;

    }
}

const fetchOrderBookFromDb = async (userId) => {
    try {
        const todayDate = new Date();
        const previousDate = new Date(moment().subtract(1, 'days').format("YYYY-MM-DD"));

        const db_order_book_details = await dd_panch_paisa_order_book.findAll({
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

const insertNew5PaisaOrderBookInDb = async (orderList, userId) => {
    try {
        const orderStatus = {
            OPEN: "open",
            CLOSED: "complete",
            CANCELED: "cancelled",
            REJECTED_BY_BROKER: "rejected",
        }

        let message = [];
        if (!Array.isArray(orderList) || orderList.length === 0) return [];

        const newOrderIds = orderList.map(order => order?.BrokerOrderId).filter(Boolean);
        if (newOrderIds.length === 0) return [];

        const todayDate = new Date();
        const previousDate = new Date(moment().subtract(1, 'days').format("YYYY-MM-DD"));

        const system_generated_order = await dd_orders.findAll({
            where: {
                order_user_id: userId,
                broker_uid: { [Op.in]: newOrderIds }, isDeletedOrders: false
            },
            raw: true
        });



        const system_generated_order_ids_Set = new Set(system_generated_order.map(order => `${order.broker_uid}-${orderStatus[order.order_status]}`));

        const system_generated_order_to_create = orderList.filter(order => system_generated_order_ids_Set.has(`${order?.BrokerOrderId}-${orderStatus[order?.OrderStatus]}`));
        const user_generated_order_to_create = orderList.filter(order => !system_generated_order_ids_Set.has(`${order?.BrokerOrderId}-${orderStatus[order?.OrderStatus]}`));
        const existingOrders = await dd_panch_paisa_order_book.findAll({
            where: {
                BrokerOrderId: { [Op.in]: newOrderIds },
                created_at: {
                    [Op.gte]: previousDate,
                    [Op.lte]: todayDate,
                },
            },
            attributes: ["id", "BrokerOrderId", "OrderStatus"],
            raw: true
        });



        const existingOrdersSet = new Set(existingOrders.map(order => `${order.BrokerOrderId}-${order.OrderStatus}`));
        const filterNewOrders = (order, creator) => {
            return order
                .filter(order => {
                    return !existingOrdersSet.has(`${order.BrokerOrderId}-${order.OrderStatus}`);
                })
                .map(order => ({
                    ahprocess: order?.AHProcess,
                    afterhours: order?.AfterHours,
                    atmarket: order?.AtMarket,
                    averageprice: order?.AveragePrice,
                    brokerorderid: order?.BrokerOrderId,
                    brokerordertime: new Date(parseInt(order?.BrokerOrderTime.match(/\d+/)[0])),
                    buysell: order?.BuySell,
                    delvintra: order?.DelvIntra,
                    disclosedqty: order?.DisClosedQty,
                    exch: order?.Exch,
                    exchorderid: order?.ExchOrderID,
                    exchordertime: new Date(parseInt(order?.ExchOrderTime.match(/\d+/)[0])),
                    exchtype: order?.ExchType,
                    marketlot: order?.MarketLot,
                    oldorderqty: order?.OldorderQty,
                    orderrequestercode: order?.OrderRequesterCode,
                    orderstatus: order?.OrderStatus,
                    ordervalidupto: order?.OrderValidUpto,
                    ordervalidity: order?.OrderValidity,
                    parentbrokerorderid: order?.ParentBrokerOrderId || null,
                    pendingqty: order?.PendingQty,
                    qty: order?.Qty,
                    rate: order?.Rate,
                    reason: order?.Reason,
                    remoteorderid: order?.RemoteOrderID,
                    requesttype: order?.RequestType,
                    sltriggerrate: order?.SLTriggerRate,
                    sltriggered: order?.SLTriggered,
                    smoprofitrate: order?.SMOProfitRate,
                    smosllimitrate: order?.SMOSLLimitRate,
                    smosltriggerrate: order?.SMOSLTriggerRate,
                    smotrailingsl: order?.SMOTrailingSL,
                    scripcode: order?.ScripCode,
                    scripname: order?.ScripName,
                    terminalid: order?.TerminalId,
                    withsl: order?.WithSL,
                    reg_id: userId, order_creator: creator
                }))
        }


        const newUserOrders = filterNewOrders(user_generated_order_to_create, "USER");
        const newSystemOrders = filterNewOrders(system_generated_order_to_create, "KOSH");
        if (newUserOrders.length > 0) {
            message.push(`This order generated by user : ${newUserOrders.map(o => o.BrokerOrderId).join(", ")}`)
            await dd_panch_paisa_order_book.bulkCreate(newUserOrders);
        }

        if (newSystemOrders.length > 0) {
            await dd_panch_paisa_order_book.bulkCreate(newSystemOrders);
        }

        return message;
    } catch (error) {
        throw error;
    }
}

const verifyOrderBookOfUser = async (userId) => {
    try {

        const api_order_book_details = await panchPaisaOrderBookMethod(userId);
        if (api_order_book_details?.body?.Message == 'Success') {
            // const db_order_book_details = await fetchOrderBookFromDb(userId) || [];
            // console.log("db_order_book_details", db_order_book_details?.body?.OrderBookDetail);
            const db_order_book_details_set = new Set(api_order_book_details?.body?.OrderBookDetail.map(order => `${order.BrokerOrderId}-${order.OrderStatus}`));

            if (api_order_book_details?.body) {
                const newOrders = api_order_book_details.body.OrderBookDetail?.filter(
                    order => !db_order_book_details_set.has(`${order.BrokerOrderId}-${order.OrderStatus}`)
                );

                const message = await insertNew5PaisaOrderBookInDb(newOrders, userId);
                return message;
            }
        }

    } catch (error) {
        throw error;
    }
}

const verifyPanchPaisaOrderBookforAllUser = async (real_trading_users) => {
    try {
        console.log("In verifyPanchPaisaOrderBook scheduler");
        if (!real_trading_users || !Array.isArray(real_trading_users) || real_trading_users.length === 0) {
            console.log("No users found for Panch Paisa.");
            return;
        }
        for (const user of real_trading_users) {
            const api_order_book_details = await panchPaisaOrderBookMethod(user.reg_id);
            if (api_order_book_details?.body?.Message == 'Success') {
                const db_order_book_details = await fetchOrderBookFromDb(user.reg_id);
                const db_order_book_details_set = new Set(db_order_book_details?.body?.OrderBookDetail.map(order => `${order.BrokerOrderId}-${order.OrderStatus}`));

                if (api_order_book_details?.body) {
                    const newOrderBookDetails = api_order_book_details.body.OrderBookDetail?.filter(
                        order => !db_order_book_details_set.has(`${order.BrokerOrderId}-${order.OrderStatus}`));
                    const message = await insertNew5PaisaOrderBookInDb(newOrderBookDetails, user.reg_id);
                    return message;
                }
            }
        }
    } catch (error) {
        console.log("err in verifyPanchPaisaOrderBook", error);
        throw error;
    }
}



module.exports = {
    panchPaisaPlaceOrder,
    panchPaisaModifyOrder,
    panchPaisaCancelOrder,
    panchPaisaIndividualOrderStatus,
    panchPaisaCreateVTTOrder,
    panchPaisaModifyVTTOrder,
    panchPaisaCancelVTTOrder,
    panchPaisaVttOrderList,
    panchPaisaFundsAndMargins,
    getPanchPaisaCustomerPortflioGetAllHoldings,
    verifyOrderBookOfUser,
    verifyPanchPaisaOrderBookforAllUser
}