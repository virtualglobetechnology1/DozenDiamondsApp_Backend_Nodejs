const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { BadRequestError, errorResponse, InternalServerError, NotFoundError, AuthorizationError } = require("../../errorhandler/responseHandler");
const { dd_orders } = require("../../../models/order/orderModel");
const { PANCH_PAISA_CUSTOMER_PLACE_ORDER, PANCH_PAISA_CUSTOMER_MODIFY_ORDER, PANCH_PAISA_CUSTOMER_CANCEL_ORDER, PANCH_PAISA_CUSTOMER_ORDER_STATUS, PANCH_PAISA_CUSTOMER_VTT_ORDER, PANCH_PAISA_CUSTOMER_MARKET_SNAPSHOT, PANCH_PAISA_CUSTOMER_MODIFY_VTT_ORDER, PANCH_PAISA_CUSTOMER_CANCEL_VTT_ORDER, PANCH_PAISA_CUSTOMER_GET_VTT_ORDER, PANCH_PAISA_CUSTOMER_FUNDS_AND_MARGIN, PANCH_PAISA_CUSTOMER_GET_ALL_HOLDING, PANCH_PAISA_CUSTOMER_ORDER_BOOK } = require('./5paisaApiConstant')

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
                AHPlaced: AHPlaced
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
        console.log("responseData", responseData)
        if (responseData?.body?.Message == "Success") {
            if (orderObject) {
                orderObject.broker_order_id = responseData?.body?.BrokerOrderID;
                const order = await dd_orders.create(orderObject);
                if (!orderObject.order_original_id) {
                    await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
                }
                return responseData;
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
                        Exch: Exchange,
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
        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: orderObject.order_exchange, ticker: orderObject.order_ticker_id }, raw: true });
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
        const allowedFields = ["VTTOrderId", "InitialTriggerPrice", "Qty"]
        const requestBodyObject = vttDetails;

        const isValidated = Object.keys(requestBodyObject).every(keys => allowedFields.includes(keys));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: VTTOrderId, InitialTriggerPrice or Qty "
            );
        }

        const { VTTOrderId, InitialTriggerPrice, Qty } = vttDetails;
        const accessToken = await dd_broker.findOne({ where: { reg_id: orderObject?.order_user_id, broker_name: "5PAISA" }, raw: true });
        const token = accessToken?.broker_other_details?.accessToken;
        const appKey = accessToken?.broker_other_details?.Key;
        const clientCode = accessToken?.broker_api_credentials?.clientId

        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: orderObject.order_exchange, ticker: orderObject.order_ticker_id }, raw: true });
        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const url = PANCH_PAISA_CUSTOMER_MODIFY_VTT_ORDER;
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
            return responseData;
        } else {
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

        return vttOrders;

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
            return responseData?.body?.EquityMargin
        }

    } catch (error) {
        throw error;
    }
}

const getPanchPaisaCustomerPortflioGetAllHoldings = async(userId) =>{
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

        if(responseData?.body?.Message == "Success" ){
            return responseData?.body?.Data
        }else{
            return responseData
        }
    } catch (error) {
         throw error;
    }
}

const panchPaisaOrderBookMethod = async(userId) =>{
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

        const response = await fetch(url ,{
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        })

         const requestBody = {
            head: {
                key: appKey
            },
            body: {
                ClientCode: clientCode
            }
        } 

         const responseData = await response.json();
        if (responseData?.status == true) {
            return responseData;
        }
        else {
            // await handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;
        
    }
}

const verifyOrderBookOfUser = async(userId) =>{
    try {
  
        console.log("In verifyOrderBookOfUser", userId);
        const api_order_book_details = await panchPaisaOrderBookMethod(userId);
        console.log("api_order_book_details", api_order_book_details);
        if(api_order_book_details?.body?.status == 0){
              const db_order_book_details = await fetchOrderBookFromDb(userId);
              const db_order_book_details_set = new Set(db_order_book_details.map(order => `${order.uniqueorderid}-${order.status}`));

              
        }

    } catch (error) {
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
    getPanchPaisaCustomerPortflioGetAllHoldings
}