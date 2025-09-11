const axios = require("axios");
const { errorResponse, InternalServerError, BadRequestError } = require("../../errorhandler/responseHandler");
const { dd_brokers, dd_broker } = require("../../../models/broker/brokerModel");
const { UPSTOX_REDIRECT_URL, UPSTOX_LOGIN_URL, UPSTOX_FUND_AND_MARGIN_API, UPSTOX_GET_PROFILE_API, UPSTOX_GET_HOLDING_API, UPSTOX_GET_OPTIONS_CONTRACTS_API, UPSTOX_CREATE_GTT_ORDER_API, UPSTOX_MARKET_QUOTE_API, UPSTOX_MODIFY_GTT_ORDER_API, UPSTOX_CANCEL_GTT_ORDER_API, UPSTOX_LIST_GTT_ORDER_API, UPSTOX_PLACE_ORDER_API, UPSTOX_MODIFY_ORDER_API, UPSTOX_CANCEL_ORDER_API, UPSTOX_SINGLE_ORDER_STATUS_API, UPSTOX_ORDER_BOOK_API } = require("./upstoxApisConstant");
const { dd_user_configurations } = require("../../../util/associations");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { dd_stock } = require("../../../models/stock/stockModel");
const { dd_orders } = require("../../../models/order/orderModel");
const moment = require("moment")
const { Op } = require("sequelize");
const ShortUniqueId = require("short-unique-id");
const { dd_upstox_order_book } = require("../../../models/upstox/upstoxOrderBook");
const uid = new ShortUniqueId({ length: 13, dictionary: "number" });
const UPSTOX_HEADER = (token) => {
  return {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  }
}

const saveCredsToDB = async (id, client_id, clientSecret, redirect_uri) => {

  const isBrokerPresent = await dd_broker.findOne({
    where: {
      reg_id: id,
      broker_name: "UPSTOX"
    }
  })

  if (!isBrokerPresent) {
    const brokerDetail = await dd_broker.create({
      broker_name: "UPSTOX",
      reg_id: id,
      broker_api_credentials: {
        client_id: client_id,
        redirect_uri: redirect_uri,
        client_secret: clientSecret

      }
    })
    return brokerDetail.broker_id
  } else {
    const current = isBrokerPresent.broker_api_credentials || {}
    console.log("Current API Key: ", current)
    // const credsChanged = current.client_id !== client_id || current.clientSecret !== clientSecret
    const credsChanged =
      current.client_id !== client_id ||
      current.client_secret !== clientSecret ||
      current.redirect_uri !== redirect_uri;

    // if (credsChanged) {
    await dd_broker.update(
      {
        broker_api_credentials: {
          client_id: client_id,
          redirect_uri: redirect_uri,
          client_secret: clientSecret
        },
      },
      {
        where: {
          reg_id: id,
          broker_name: "UPSTOX"
        }
      })
    // }
    return isBrokerPresent.broker_id
  }
}

const generateLoginUrl = async (broker_id, redirectUrl) => {
  const broker = await dd_broker.findByPk(broker_id)
  console.log(broker.broker_id, broker_id);
  const creds = broker?.broker_api_credentials

  return `${UPSTOX_REDIRECT_URL}?response_type=code&client_id=${creds.client_id}&redirect_uri=${encodeURIComponent(
    redirectUrl
  )}&state=${broker_id}`
}


const generateAccessToken = async (state, code) => {
  try {
    const broker = await dd_broker.findByPk(state)
    const userId = broker?.reg_id
    const creds = broker?.broker_api_credentials
    console.log("creds", creds)
    const body = new URLSearchParams({
      code,
      client_id: creds?.client_id,
      client_secret: creds?.client_secret,
      redirect_uri: creds?.redirect_uri,
      grant_type: "authorization_code",
    })
    console.log("body", body)
    const response = await axios.post(
      UPSTOX_LOGIN_URL,
      body,
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    )


    const tokens = {
      access_token: response?.data?.access_token
    }
    await dd_broker.update({
      broker_other_details: tokens
    }, {
      where: {
        broker_id: state,
        broker_name: "UPSTOX"
      }
    })

    await dd_user_configurations.update({
      broker_id: broker?.broker_id
    }, {
      where: {
        reg_id: userId
      }
    })

    return response?.data



  } catch (error) {
    console.error("Error generating access token:", error.message);
    throw new InternalServerError("Failed to generate access token");
  }
}


const getUpstoxFundMargin = async (userId) => {
  try {
    console.log("userId", userId)
    const accessToken = await dd_broker.findOne({
      where: {
        reg_id: userId,
        broker_name: "UPSTOX"
      }
    }, { raw: true })

    if (!accessToken) {
      throw new Error("Access token not found for user");
    }

    const url = UPSTOX_FUND_AND_MARGIN_API;
    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)

    const response = await axios.get(url, { headers });
    console.log("response782", response.data)

    return response.data;

  } catch (error) {
    throw error
  }
}

const getUpstoxCustomerProfile = async (userId) => {
  try {
    console.log("userId", userId)
    const accessToken = await dd_broker.findOne({
      where: {
        reg_id: userId,
        broker_name: "UPSTOX"
      }
    }, { raw: true })

    if (!accessToken) {
      throw new Error("Access token not found for user");
    }

    const url = UPSTOX_GET_PROFILE_API;
    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)

    const response = await axios.get(url, { headers });

    return response.data;

  } catch (error) {
    throw error
  }
}

const getUpstoxCustomerPortflioGetAllHoldings = async (userId) => {
  try {
    console.log("userId", userId)
    const accessToken = await dd_broker.findOne({
      where: {
        reg_id: userId,
        broker_name: "UPSTOX"
      }
    }, { raw: true })

    if (!accessToken) {
      throw new Error("Access token not found for user");
    }

    const url = UPSTOX_GET_HOLDING_API;
    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)

    const response = await axios.get(url, { headers });
    console.log("response", response.data)
    return response.data;

  } catch (error) {
    throw error
  }
}


const upstoxCreateGTTOrderMethod = async (gttOrderObject, orderObject) => {
  try {
    console.log("ordeerObject__", orderObject, gttOrderObject)

    const requiredFields = [
      "type", "quantity", "product", "trigger_price", "transaction_type", "userID", "tickerId"
    ]

    const orderFields = Object.keys(gttOrderObject)

    const isValidated = requiredFields.every(order => orderFields.includes(order));

    if (!isValidated) {
      throw new BadRequestError(
        "Missing required parameters:type,quantity,product,trigger_price,transaction_type or userID"
      );
    }

    const { type, quantity, product, trigger_price, transaction_type, userID, tickerId } = gttOrderObject
    const { order_exchange } = orderObject

    const accessToken = await dd_broker.findOne({
      where: {
        reg_id: userID,
        broker_name: "UPSTOX"
      }
    }, { raw: true })

    const stockDetails = await dd_ticker_list.findOne({ where: { ticker_id: tickerId }, raw: true })
    if (stockDetails == null) {
      throw new NotFoundError("Stock Not Found")
    }


    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)
    const ltpUrl = `${UPSTOX_MARKET_QUOTE_API}?instrument_key=${order_exchange}_EQ|${stockDetails?.ticker_isin_no}`;

    const responses = await axios.get(ltpUrl, { headers });

    let trigger_type = "ABOVE";

    const firstItem = Object.values(responses.data.data)[0];
    const lastPrice = firstItem.last_price;

    if (lastPrice < trigger_price) {
      trigger_type = "ABOVE";
    } else {
      trigger_type = "BELOW";
    }


    const url = UPSTOX_CREATE_GTT_ORDER_API;

    const payload = JSON.stringify({
      type: type,
      quantity: quantity,
      product: product,
      rules: [
        {
          strategy: "ENTRY",
          trigger_type: trigger_type,
          trigger_price: trigger_price
        }
      ],
      instrument_token: `${order_exchange}_EQ|${stockDetails?.ticker_isin_no}`,
      transaction_type: transaction_type

    })
 
    const response = await axios.post(url, payload, { headers })
    console.log("response236", response?.data?.data?.gtt_order_ids[0])
    if (response?.data?.status == "success") {
      orderObject.broker_gtt_id = response?.data?.data?.gtt_order_ids[0]
      const order = await dd_orders.create(orderObject);
      if (!orderObject.order_original_id) {
        await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
      }
      return response;
    }
    return response
  } catch (error) {
    console.error("Error placing GTT:", error.message);
    throw error;
  }
}

const upstoxModifyGTTOrderMethod = async (modifygttOrderObject, orderObject) => {
  try {
    console.log("modifygttOrderObject , orderObject", modifygttOrderObject, orderObject)

    const requiredFields = [
      "gtt_order_id", "quantity", "trigger_price", "userID", "tickerId"
    ]

    const orderFields = Object.keys(modifygttOrderObject)

    const isValidated = requiredFields.every(order => orderFields.includes(order));

    if (!isValidated) {
      throw new BadRequestError(
        "Missing required parameters: gtt_order_id, quantity ,trigger_price ,tickerId  or  userID"
      );
    }

    const { gtt_order_id, quantity, trigger_price, userID, tickerId } = modifygttOrderObject;
    const { order_exchange } = orderObject

    const accessToken = await dd_broker.findOne({
      where: {
        reg_id: userID,
        broker_name: "UPSTOX"
      }
    }, { raw: true })

    const stockDetails = await dd_ticker_list.findOne({ where: { ticker_id: tickerId }, raw: true })
    if (stockDetails == null) {
      throw new NotFoundError("Stock Not Found")
    }

    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)
    const ltpUrl = `${UPSTOX_MARKET_QUOTE_API}?instrument_key=${order_exchange}_EQ|${stockDetails?.ticker_isin_no}`;

    const responses = await axios.get(ltpUrl, { headers });

    let trigger_type = "ABOVE";

    const firstItem = Object.values(responses.data.data)[0];
    const lastPrice = firstItem.last_price;

    if (lastPrice < trigger_price) {
      trigger_type = "ABOVE";
    } else {
      trigger_type = "BELOW";
    }


    const url = UPSTOX_MODIFY_GTT_ORDER_API;

    const payload = JSON.stringify({
      type: "SINGLE",
      quantity: quantity,
      gtt_order_id: gtt_order_id,
      rules: [
        {
          strategy: "ENTRY",
          trigger_type: trigger_type,
          trigger_price: trigger_price
        }
      ]
    })

    const response = await axios.put(url, payload, { headers })
    console.log("response236", response?.data, response?.data?.data?.gtt_order_ids[0])
    if (response?.data?.status == "success") {
      return response?.data
    }

  } catch (error) {
    console.error("Error Modify GTT:", error.response?.data || error.message);
    throw error
  }
}

const upstoxCancelGTTOrderMethod = async (cancelOrderObject) => {
  try {
    console.log("orderObject___", cancelOrderObject)

    const requiredFields = ["gtt_order_id", "userID"]

    const orderFields = Object.keys(cancelOrderObject)

    const isValidated = requiredFields.every(order => orderFields.includes(order));

    if (!isValidated) {
      throw new BadRequestError(
        "Missing required parameters: gtt_order_id or UserID"
      );
    }

    const { gtt_order_id, userID } = cancelOrderObject

    const accessToken = await dd_broker.findOne({
      where: {
        reg_id: userID,
        broker_name: "UPSTOX"
      }
    }, { raw: true })


    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)

    const url = UPSTOX_CANCEL_GTT_ORDER_API

    const body = {
      gtt_order_id: gtt_order_id
    }

    const response = await axios.delete(url, { headers, data: body })
    console.log("409", response.data);
    if (response?.data?.status == "success") {
      return response?.data
    }
  } catch (error) {
    console.error("Error Cancing GTT:", error.response?.data || error.message);
    throw error;
  }
}

const upstoxListGTTOrderMethod = async (userID, id) => {
  try {
    const accessToken = await dd_broker.findOne({
      where: {
        reg_id: userID,
        broker_name: "UPSTOX"
      }
    }, { raw: true })

    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)
    const url = `${UPSTOX_LIST_GTT_ORDER_API}?gtt_order_id=${id}`

    const response = await axios.get(url, { headers })
    console.log("response432", response.data)
    if (response.data.status == "success") {
      return response.data
    }
  } catch (error) {
    console.error("Error List GTT:", error.response?.data || error.message);
    throw error;
  }
}

const upstoxPlaceOrderMethod = async (placeOrderObject, orderObject) => {
  try {
    console.log("orderObject___", orderObject, placeOrderObject)
    const requiredFields = ["tickerId", "userID", "transaction_type", "quantity", "product", "order_type", "validity", "disclosed_quantity", "price"]
    const orderFields = Object.keys(placeOrderObject);

    const isValidated = requiredFields.every(order => orderFields.includes(order));


    if (!isValidated) {
      throw new BadRequestError(
        "Missing required parameters: Price , Exchange ,ExchangeType ,tickerId , OrderType , Qty ,IsIntraday ,iOrderValidity,AHPlaced or userID"
      );
    }

    const { tickerId, userID, transaction_type, quantity, product, order_type, validity, disclosed_quantity, price } = placeOrderObject
    const { order_exchange } = orderObject

    const accessToken = await dd_broker.findOne({
      where: {
        reg_id: userID,
        broker_name: "UPSTOX"
      }
    }, { raw: true })

    const stockDetails = await dd_ticker_list.findOne({ where: { ticker_id: tickerId }, raw: true })
    if (stockDetails == null) {
      throw new NotFoundError("Stock Not Found")
    }

    const remoteOrderId = uid.rnd();

    const url = UPSTOX_PLACE_ORDER_API;
    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)

    const payload = JSON.stringify({
      quantity: quantity,
      product: product,
      validity: validity,
      price: price,
      tag: remoteOrderId,
      instrument_token: `${order_exchange}_EQ|${stockDetails?.ticker_isin_no}`,
      order_type: order_type,
      transaction_type: transaction_type,
      disclosed_quantity: disclosed_quantity,
      trigger_price: 0,
      is_amo: false,
      slice: true
    })


    const response = await axios.post(url, payload, { headers })

    if (response?.data?.status == "success") {
      orderObject.broker_gtt_id = response?.data?.data?.order_ids[0]
      orderObject.broker_uid = remoteOrderId
      const order = await dd_orders.create(orderObject);
      if (!orderObject.order_original_id) {
        await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
      }
      return {
        ...response?.data,
        remoteOrderId: remoteOrderId
      };
    } else {
      return response?.data
    }


  } catch (error) {
    throw error;
  }
}

const upstoxModifyOrderMethod = async (modifyOrderObject, orderObject) => {
  try {
    console.log("orderobject___", modifyOrderObject, orderObject)

    const requiredFields = ["order_id", "userID", "quantity", "order_type", "validity", "disclosed_quantity", "price", "product"]
    const orderFields = Object.keys(modifyOrderObject);

    const isValidated = requiredFields.every(order => orderFields.includes(order));

    if (!isValidated) {
      throw new BadRequestError(
        "Missing required parameters: Price , Exchange ,ExchangeType ,tickerId , OrderType , Qty ,IsIntraday ,iOrderValidity,AHPlaced or userID"
      );
    }

    const { order_id, userID, quantity, order_type, validity, disclosed_quantity, price, product } = modifyOrderObject


    const accessToken = await dd_broker.findOne({
      where: {
        reg_id: userID,
        broker_name: "UPSTOX"
      }
    }, { raw: true })

    const url = UPSTOX_MODIFY_ORDER_API
    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)
    const payload = JSON.stringify({
      quantity: quantity,
      validity: validity,
      price: price,
      order_id: order_id,
      order_type: order_type,
      disclosed_quantity: disclosed_quantity,
      product: product
    })
    const response = await axios.put(url, payload, { headers })
    console.log(response?.data, "response")
    if (response?.data?.status == "success") {
      return {
        ...response?.data,
        remoteOrderId: orderObject.broker_uid
      }
    } else {
      return response?.data
    }

  } catch (error) {
    throw error;
  }
}


const upstoxCancelOrderMethod = async (orderid, userID) => {
  try {
    console.log("orderobject___", orderid, userID)
    const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "UPSTOX" }, raw: true })
    const url = UPSTOX_CANCEL_ORDER_API;
    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)
    const payload = JSON.stringify({
      order_id: orderid
    })

    const response = await axios.delete(url, payload, { headers })
    console.log(response?.data, "response")

    if (response?.data?.status == "success") {
      return response?.data
    } else {
      return response?.data
    }
  } catch (error) {
    throw error;
  }
}

const upstoxIndividualOrderStatus = async (orderid, userID) => {
  try {
    const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "UPSTOX" }, raw: true })
    const url = `${UPSTOX_SINGLE_ORDER_STATUS_API}?order_id=${orderid}`;
    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)

    const response = await axios.get(url, { headers })
    console.log(response?.data, "response")
    if (response?.data?.status == "success") {
      return response?.data
    } else {
      return response?.data
    }
  } catch (error) {
    throw error;
  }
}

const getUpstoxLTPData = async (instrument_key, userID) => {
  try {
    const { exchange, ticker_issuer_name } = instrument_key

    const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "UPSTOX" }, raw: true })
    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)
    const url = `${UPSTOX_MARKET_QUOTE_API}?instrument_key=${exchange}_EQ|${ticker_issuer_name}`

    const response = await axios.get(url, { headers })
    console.log(response?.data, "response")
    if (response?.data?.status == "success") {
      return response?.data
    } else {
      return response?.data
    }


  } catch (error) {
    throw error;
  }
}

const upstoxOrderBookMethod = async(userId) => {
  try {
     const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "UPSTOX" }, raw: true })
    const headers = UPSTOX_HEADER(accessToken?.broker_other_details?.access_token)
    const url = UPSTOX_ORDER_BOOK_API;

    const response = await axios.get(url, { headers })
    console.log(response,"6411")
     if (response?.data?.status == "success") {
      console.log("resresponse?.data",response?.data)
      return response?.data
    } else {
      return response?.data
    }
  } catch (error) {
    throw error;
  }
}


const verifyOrderBookOfUserUpstox = async (userId) => {
  try {
    const api_order_book_details = await upstoxOrderBookMethod(userId); 
      console.log("apiResponse",api_order_book_details)
    
    if(api_order_book_details?.status == "success"){
      const db_order_book_details = await fetchOrderBookFromDb(userId)
      const db_order_book_details_set = new Set(db_order_book_details.map(order => `${order.uniqueorderid}-${order.status}`))
        if(api_order_book_details.data){
          const newOrderBookDetails = api_order_book_details.data.filter(order => !db_order_book_details_set.has(`${order.order_id}-${order.status}`))
          const message = await insertNewUpstoxOrdersInDb(newOrderBookDetails,userId)
          return message;
        }
    }

  } catch (error) {
    throw error;
  }
}


const fetchOrderBookFromDb = async(userId) => {
  try {
       const todayDate = new Date();
       const previousDate = new Date(moment().subtract(1,'days').format("YYYY-MM-DD"));

       const db_order_book_details = await dd_upstox_order_book.findAll({
        where:{
          reg_id:userId,
          created_at:{
            [Op.gte]:previousDate,
            [Op.lte]:todayDate,
          },
        },
        raw:true
       })

       return db_order_book_details;
  } catch (error) {
     console.error(error);
        throw error;
  }
}
const insertNewUpstoxOrdersInDb = async(orderList,userId) =>{
  try {
    console.log("orderList,userId",orderList,userId)
    const orderStatus = {
      complete:"complete",
      open:"open",
      cancelled:"cancelled",
      rejected:"rejected"
    }
    
    let message = [];
    if(!Array.isArray(orderList) || orderList.length === 0) return []

    const newOrderIds = orderList.map(order => order.order_id).filter(Boolean);
    console.log("newOrderIds",newOrderIds)
    if(newOrderIds.length === 0) return [];
    
       const todayDate = new Date();
       const previousDate = new Date(moment().subtract(1,'days').format("YYYY-MM-DD"));

       const system_generated_order = await dd_orders.findAll({
        where:{
          order_user_id:userId,
          broker_uid:{[Op.in]:newOrderIds},
          isDeletedOrders:false
        },
        raw:true
       })

       const system_generated_order_ids_Set = new Set(system_generated_order.map(order => `${order.broker_uid}-${orderStatus[order.order_status]}`));

       const system_generated_order_to_create = orderList.filter(order => system_generated_order_ids_Set.has(`${order?.order_id}-${orderStatus[order?.status]}`))
       const user_generated_order_to_create = orderList.filter(order => !system_generated_order_ids_Set.has(`${order?.order_id}-${orderStatus[order?.status]}`))

        const existingOrders = await dd_upstox_order_book.findAll({
          where:{
                order_id:{[Op.in]:newOrderIds},
                created_at:{
                  [Op.gte]:previousDate,
                  [Op.lte]:todayDate
                }
          },
          attributes:["id","order_id","status"],
          raw:true
        })

        const existingOrderSet = new Set(existingOrders.map(order => `${order.order_id}-${order.status}`));
        const filterNewOrders = (order,creator) => {
          return order 
             .filter(order => {
              return !existingOrderSet.has(`${order.order_id}-${order.status}`);
             })
            .map(order =>({
              ...order,
              order_creator: creator
            }))
        }

          const newUserOrders = filterNewOrders(user_generated_order_to_create, "USER");
          const newSystemOrders = filterNewOrders(system_generated_order_to_create, "KOSH");

          if(newUserOrders.length > 0){
            message.push(`This order generated by user : ${newUserOrders.map(o => o.order_id).join(", ")}`)
            await dd_upstox_order_book.bulkCreate(newUserOrders)
          }

          if(newSystemOrders.length > 0){
            await dd_upstox_order_book.bulkCreate(newSystemOrders)
          }
  
          return message;
  } catch (error) {
     throw error;
  }
}

const verifyUpstoxOrderBookForAllUser = async(real_trading_users) => {
  try {
       console.log("In VerifyUpstoxOrderBook")
       if(!real_trading_users || !Array.isArray(real_trading_users) || real_trading_users.length === 0){
        console.log("No users found for UPSTOX")
        return;
       }

       for(const user of real_trading_users){
        const api_order_book_details = await upstoxOrderBookMethod(user.reg_id);
        if(api_order_book_details?.status == 'success'){
          const db_order_book_details = await fetchOrderBookFromDb(user.reg_id);
          const db_order_book_details_set = new Set(db_order_book_details?.map(order => `${order.order_id}-${order.status}`) || [])
          if(api_order_book_details?.status == 'success'){
            const newOrderBookDetails = api_order_book_details?.data.filter(
              order => !db_order_book_details_set.has(`${order.order_id}-${order.status}`)
            );
            const message = await insertNewUpstoxOrdersInDb(newOrderBookDetails,user.reg_id)
            return message;
          }
        }
       }
  } catch (error) {
    console.log("err in verifyUpstoxOrderBook", error);
        throw error;
  }
}

module.exports = {
 saveCredsToDB, generateLoginUrl, generateAccessToken, getUpstoxFundMargin, getUpstoxCustomerProfile,
  getUpstoxCustomerPortflioGetAllHoldings,
  upstoxCreateGTTOrderMethod,
  upstoxModifyGTTOrderMethod,
  upstoxCancelGTTOrderMethod,
  upstoxListGTTOrderMethod,
  upstoxPlaceOrderMethod,
  upstoxModifyOrderMethod,
  upstoxCancelOrderMethod,
  upstoxIndividualOrderStatus,
  getUpstoxLTPData,
  verifyOrderBookOfUserUpstox,
  verifyUpstoxOrderBookForAllUser
};
