const axios = require("axios") ;
const { dd_broker } = require( "../../../models/broker/brokerModel")
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel") 
const { NotFoundError } = require( "../../errorhandler/responseHandler")
const { SHOONYA_CUSTOMER_CANCEL_ORDER_API, SHOONYA_CUSTOMER_GET_LIVE_MARKET_DATA_URL, SHOONYA_CUSTOMER_GTT_CANCEL_ORDER_API, SHOONYA_CUSTOMER_GTT_PLACE_ORDER_API, SHOONYA_CUSTOMER_LIMITS_ORDER_API, SHOONYA_CUSTOMER_MODIFY_ORDER_API, SHOONYA_CUSTOMER_ORDER_BOOK_API, SHOONYA_CUSTOMER_PLACE_ORDER_API, SHOONYA_CUSTOMER_SINGLE_ORDER_STATUS_API } = require("./shoonyaApiConstant") 
const { dd_orders } = require("../../../models/order/orderModel"); 

const { v4: uuidv4 } = require("uuid");



const SHOONYA_HEADER = () => {
    return {
        'Content-Type': 'application/x-www-form-urlencoded'
    }
}


const shoonyaPlaceOrder = async (placeOrderObject, orderObject) => {
    try {
        console.log("orderObject___", orderObject)
        const requiredFields = ["exch", "tsym", "qty", "prc", "trgprc", "prd", "trantype", "prctyp", "ret", "ticker_id", "userID"]
        const orderFields = Object.keys(placeOrderObject)

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: uid , actid ,exch ,tsym , qty , prc ,trgprc ,prd ,trantype,prctyp or ret"
            );
        }

        const { exch, tsym, qty, prc, trgprc, prd, trantype, prctyp, ret, userID } = placeOrderObject

        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SHOONYA" }, raw: true });

        const jKeys = accessToken?.broker_api_credentials?.susertoken
        const userid = accessToken?.broker_other_details?.userid

        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_id: tickerId }, raw: true })
        if (stockDetails == null) {
            throw new NotFoundError("Stock Not Found")
        }

        const remoteOrderId = uuidv4();
        const formattedSym = tsym.endsWith('-EQ') ? tsym : `${tsym}-EQ`;


        const url = SHOONYA_CUSTOMER_PLACE_ORDER_API
        const headers = SHOONYA_HEADER

        const jData = {}
        jData = JSON.stringify({
            jKey: jKeys,
            uid: userid,
            exch: exch,
            tsym: formattedSym,
            qty: qty,
            prc: prc,
            trgprc: trgprc,
            prd: prd,
            trantype: trantype,
            prctyp: prctyp,
            ret: ret,
            remarks: remoteOrderId
        })


        const payload = 'jData=' + jData

        const response = await axios.post(url, payload, headers);

        if (response?.stat == "Ok") {

            orderObject.broker_order_id = response?.norenordno
            orderObject.broker_uid = remoteOrderId

            const order = await dd_orders.create(orderObject);
            if (!orderObject.order_original_id) {
                await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
            }
            return response;
        } else {
            return response
        }
    } catch (error) {
        throw error;
    }
}

const shoonyaModifyOrder = async (modifyOrderObject, orderObject) => {
    try {

        console.log("orderObject___", orderObject)
        const requiredFields = ["exch", "norenordno", "prctyp", "tsym", "qty", "prc", "trgprc", "prd", "trantype", "prctyp", "ret", "ticker_id", "userID"]
        const orderFields = Object.keys(modifyOrderObject)

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: uid , actid ,exch ,tsym , qty , prc ,trgprc ,prd ,trantype,prctyp or ret"
            );
        }

        const { exch, norenordno, tsym, qty, prc, trgprc, prd, trantype, prctyp, ret, userID } = modifyOrderObject

        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SHOONYA" }, raw: true });

        const jKeys = accessToken?.broker_api_credentials?.susertoken
        const userid = accessToken?.broker_other_details?.userid

        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_id: tickerId }, raw: true })
        if (stockDetails == null) {
            throw new NotFoundError("Stock Not Found")
        }

        const formattedSym = tsym.endsWith('-EQ') ? tsym : `${tsym}-EQ`;

        const url = SHOONYA_CUSTOMER_MODIFY_ORDER_API
        const headers = SHOONYA_HEADER

        const jData = {}
        jData = JSON.stringify({
            jKey: jKeys,
            exch: exch,
            norenordno: norenordno,
            tsym: formattedSym,
            uid: userid
        })

        const payload = 'jData=' + jData
        const response = await axios.post(url, payload, headers);

        if (response?.stat == "Ok") {
            return response
        } else {
            return response
        }

    } catch (error) {
        throw error;
    }
}

const shoonyaCancelOrder = async (orderid, userID) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SHOONYA" }, raw: true });

        const jKeys = accessToken?.broker_api_credentials?.susertoken
        const userid = accessToken?.broker_other_details?.userid

        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_id: tickerId }, raw: true })
        if (stockDetails == null) {
            throw new NotFoundError("Stock Not Found")
        }

        const url = SHOONYA_CUSTOMER_CANCEL_ORDER_API
        const headers = SHOONYA_HEADER

        const jData = {}
        jData = JSON.stringify({
            jKey: jKeys,
            norenordno: orderid,
            uid: userid
        })

        const payload = 'jData=' + jData
        const response = await axios.post(url, payload, headers)

        if (response?.stat == "Ok") {
            return response
        } else {
            return response
        }
    } catch (error) {
        throw error
    }
}

const shooonyaIndividualOrderStatus = async (userID, uniqueorderid, exchange) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_api_credentials?.susertoken
        const userid = accessToken?.broker_other_details?.userid
        const actid = accessToken?.broker_other_details?.actid

        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_id: tickerId }, raw: true })
        if (stockDetails == null) {
            throw new NotFoundError("Stock Not Found")
        }

        const url = SHOONYA_CUSTOMER_SINGLE_ORDER_STATUS_API
        const headers = SHOONYA_HEADER

        const jData = {}
        jData = JSON.stringify({
            jKey: jKeys,
            uid: userid,
            norenordno: uniqueorderid,
            actid: actid,
            exch: exchange
        })



        const payload = 'jData=' + jData
        const response = await axios.post(url, payload, headers)

        if (response?.stat == "Ok") {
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
        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_api_credentials?.susertoken
        const userid = accessToken?.broker_other_details?.userid
        const actid = accessToken?.broker_other_details?.actid

        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_id: tickerId }, raw: true })
        if (stockDetails == null) {
            throw new NotFoundError("Stock Not Found")
        }

        const url = SHOONYA_CUSTOMER_LIMITS_ORDER_API
        const headers = SHOONYA_HEADER

        const jData = {}
        jData = JSON.stringify({
            jKey: jKeys,
            uid: userid,
            actid: actid
        })

        const payload = 'jData=' + jData
        const response = await axios.post(url, payload, headers)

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
        console.log("orderObject___", orderObject)

        const requiredFields = ["uid", "tsym", "exch", "ai_t", "validity", "remarks", "trantype", "prctyp", "prd", "ret", "actid", "qty", "prc", "userID"]

        const orderFields = Object.keys(gttOrderObject)

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: uid , actid ,exch ,tsym , qty , prc ,trgprc ,prd ,trantype,prctyp or ret"
            );
        }

        const { tsym, exch, ai_t, validity, trantype, prctyp, ret, qty, prc, userID } = gttOrderObject

        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_api_credentials?.susertoken
        const userid = accessToken?.broker_other_details?.userid
        const actid = accessToken?.broker_other_details?.actid

        const url = SHOONYA_CUSTOMER_GTT_PLACE_ORDER_API
        const headers = SHOONYA_HEADER

        const jData = {}
        jData = JSON.stringify({
            jKey: jKeys,
            uid: userid,
            tsym: tsym,
            exch: exch,
            ai_t: ai_t,
            validity: validity,
            remarks: "GTT",
            trantype: trantype,
            prctyp: prctyp,
            prd: "C",
            ret: ret,
            actid: actid,
            qty: qty,
            prc: prc
        })

        const payload = 'jData=' + jData

        const response = await axios.post(url, payload, headers)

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

const shoonyaCancelGTTOrderMethod = async (cancelOrderObject, orderObject) => {
    try {
        console.log("orderObject___", orderObject)

        const requiredFields = [ "al_id", "userID"]

        const orderFields = Object.keys(cancelOrderObject)

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: uid , al_id or UserID"
            );
        }

        const {  al_id, userID } = cancelOrderObject

        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_api_credentials?.susertoken
        const userid = accessToken?.broker_other_details?.userid

        const url = SHOONYA_CUSTOMER_GTT_CANCEL_ORDER_API
         const headers = SHOONYA_HEADER

         const jData = {}
            jData = JSON.stringify({
                jKey: jKeys,
                uid:userid,
                al_id:al_id
            })

          const payload = 'jData=' + jData
        const response = await axios.post(url,payload,headers)

          if(response?.stat == "Oi delete success"){
             return response
          }


    } catch (error) {
        console.error("Error placing GTT:", error.response?.data || error.message);
        throw error;
    }
}


const shoonyaModifyGTTOrderMethod = async(modifyOrderObject , orderObject) => {
    try {
           console.log("orderObject___", orderObject)

        const requiredFields = [ "al_id", "userID"]

        const orderFields = Object.keys(modifyOrderObject)

        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: uid , al_id or UserID"
            );
        }

        const {  al_id, userID ,tsym, exch, ai_t, validity, trantype, prctyp, ret, qty, prc } = modifyOrderObject

        await shoonyaCancelGTTOrderMethod({al_id,userID},orderObject)

         const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

         const jKeys = accessToken?.broker_api_credentials?.susertoken
        const userid = accessToken?.broker_other_details?.userid
        const actid = accessToken?.broker_other_details?.actid

         const url = SHOONYA_CUSTOMER_GTT_PLACE_ORDER_API
        const headers = SHOONYA_HEADER

         const jData = {}
        jData = JSON.stringify({
            jKey: jKeys,
            uid: userid,
            tsym: tsym,
            exch: exch,
            ai_t: ai_t,
            validity: validity,
            remarks: "GTT",
            trantype: trantype,
            prctyp: prctyp,
            prd: "C",
            ret: ret,
            actid: actid,
            qty: qty,
            prc: prc
        })

        const payload = 'jData=' + jData

        const response = await axios.post(url,payload,headers)

        if(response?.stat == "Oi created"){
            return response
        }
            

    } catch (error) {
         console.error("Error Modify GTT:", error.response?.data || error.message);
        throw error;
    }
}

const shoonyaListGTTMethod = async(userID,id) =>{
    try {
        const accessToken = await dd_broker.findOne({
            where:{
                reg_id:userID,
                broker_name: "SHOONYA"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_api_credentials?.susertoken;
        const userid = accessToken?.broker_other_details?.userid;

          const url = SHOONYA_CUSTOMER_ORDER_BOOK_API;
        const headers = SHOONYA_HEADER;

          const jData = {}
          jData = JSON.stringify({
            jKey: jKeys,
            uid: userid
        }); 

        const payload = 'jData=' + jData

        const response = await axios.post(url,payload,headers)

        if (response?.data?.stat !== "Ok") {
            throw new BadRequestError(response?.data?.emsg || "Failed to fetch Shoonya orders");
        }

         let gttOrders = response.data.orders.filter((order) => order.remarks === "GTT");

        if (id) {
            gttOrders = gttOrders.filter((order) => order.al_id === id);
        }

        return gttOrders
      
    } catch (error) {
        console.error("Error Modify GTT:", error.response?.data || error.message);
        throw error;
    }
}


const getShoonyaLiveMarketData = async(req_body,user_id) =>{
    try {
        const userID = user_id;
        const { exch, token } = req_body;

        const accessToken = await dd_broker.findOne({where:{reg_id:userID , broker_name:"SHOONYA"} , raw:true})

        const jkey = accessToken?.broker_other_details?.susertoken;
        const uid = accessToken?.broker_api_credentials?.userid;

        const quoteUrl  = SHOONYA_CUSTOMER_GET_LIVE_MARKET_DATA_URL ;
        const headers = SHOONYA_HEADER

       const jData = {}
       jData = JSON.stringify({
           uid:uid,
           exch:exch,
           token:token,
           jKey:jkey
       })

        const payload = 'jData=' + jData
       const response = await axios.post(quoteUrl,payload,headers)

       if (response.stat === "Ok") {
            return response;
        } else {
            throw new Error(`Shoonya API Error: ${response.emsg}`);
        }


    } catch (error) {
         console.error("Error Modify GTT:", error.response?.data || error.message);
        throw error;
    }
}

const shoonyaOrderBookMethod = async(userId) => {
    try {
        const accessToken = await dd_broker.findOne({ where: { reg_id:userId , broker_name:"SHOONYA"}, raw:true});

         const uid = accessToken?.broker_api_credentials?.userid;
        const jKey = accessToken?.broker_other_details?.susertoken;
        const url = SHOONYA_CUSTOMER_ORDER_BOOK_API

        const headers =  SHOONYA_HEADER
        
       const jData = JSON.stringify({ uid });

       const payload = `jData=${jData}&jKey=${jKey}`;

         const response = await axios.post(url,payload,{headers})
          console.log("response" , response?.data)
           if (response?.data) {
            return response?.data;
        } else {
            throw new Error(`Shoonya API Error: ${response}`);
        }

        
    } catch (error) {
         console.error("Error Order Book:", error.response?.data || error.message);
        throw error;
    }
}


shoonyaOrderBookMethod(8261)
module.exports = { shoonyaPlaceOrder, shoonyaModifyOrder, shoonyaCancelOrder, shooonyaIndividualOrderStatus, shoonyaLimitsMethod, shoonyaCreateGTTOrderMethod  , shoonyaCancelGTTOrderMethod ,shoonyaModifyGTTOrderMethod , shoonyaListGTTMethod , getShoonyaLiveMarketData , shoonyaOrderBookMethod}