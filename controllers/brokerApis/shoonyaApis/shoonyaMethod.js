import axios from "axios";
import { dd_broker } from "../../../models/broker/brokerModel"
import { dd_ticker_list } from "../../../models/symbolModels/symbolModel"
import { NotFoundError } from "../../errorhandler/responseHandler"
import { SHOONYA_CUSTOMER_CANCEL_ORDER_API, SHOONYA_CUSTOMER_LIMITS_ORDER_API, SHOONYA_CUSTOMER_MODIFY_ORDER_API, SHOONYA_CUSTOMER_PLACE_ORDER_API, SHOONYA_CUSTOMER_SINGLE_ORDER_STATUS_API } from "./shoonyaApiConstant"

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

const shoonyaCancelOrder = async(orderid, userID ) =>{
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
        const response = await axios.post(url,payload,headers)
        
           if (response?.stat == "Ok") {
           return response
        } else {
            return response
        }
    } catch (error) {
         throw error
    }
}

const shooonyaIndividualOrderStatus = async(userID,uniqueorderid,exchange) => {
    try {
        const accessToken = await dd_broker.findOne({ where :{
             reg_id : userID ,
             broker_name: "SHOONYA"
        }}, {raw:true})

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
            uid:userid,
            norenordno:uniqueorderid,
            actid:actid,
            exch:exchange
        })

        

         const payload = 'jData=' + jData
        const response = await axios.post(url,payload,headers)

           if (response?.stat == "Ok") {
           return response
        } else {
            return response
        }


    } catch (error) {
         throw error
    }
}

const shoonyaLimitsMethod = async(userID) => {
    try {
          const accessToken = await dd_broker.findOne({ where :{
             reg_id : userID ,
             broker_name: "SHOONYA"
        }}, {raw:true})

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
            uid:userid,
            actid:actid
        })

        const payload = 'jData=' + jData
          const response = await axios.post(url,payload,headers)

           if (response?.stat == "Ok") {
           return response
        } else {
            return response
        }
    } catch (error) {
          throw error
    }
}



module.exports = { shoonyaPlaceOrder , shoonyaModifyOrder , shoonyaCancelOrder , shooonyaIndividualOrderStatus , shoonyaLimitsMethod }