
const { genericGTTCancelOrderDTO, genericGTTModifyOrderDTO, genericGTTPlaceOrderDTO, genericGTTGetOrderDTO, genericFundAndMarginDTO, genericPlaceOrderDTO, genericModifyOrderDTO, genericCancelOrderDTO, genericOrderStatusDTO } = require("./baseResponseData");


const mapInitialStatus = (status) => {
    switch (status?.toUpperCase()) {
        case "PENDING":
        case "VALIDATION_PENDING":
        case "OPEN":
        case "TRIGGER_PENDING":
        case "MODIFY_VALIDATION_PENDING":
        case "MODIFY_PENDING":
        case "AFTER_MARKET_ORDER":
        case "SCHEDULED":
            return "NEW";

        case "CANCELLED":
        case "REJECTED":
        case "CANCEL_VALIDATION_PENDING":
        case "CANCEL_PENDING":
            return "CANCELLED";

        case "COMPLETE":
        case "PARTIALLY_FILLED":
        case "PARTIALLY_COMPLETE":
            return "EXECUTED";

        default:
            return "UNKNOWN";
    }

}

const getExchange = (exchange) => {
    if (!exchange) return "UNKNOWN";

    if (exchange.startsWith("NSE")) return "NSE";
    if (exchange.startsWith("BSE")) return "BSE";

    switch (exchange) {
        case "B": return "BSE";
        case "N": return "NSE";
        default: return "UNKNOWN";
    }
};

const getProductTypeUpstox = (productType) => {
    switch (productType) {
        case 'D':
            return "DELIVERY";
        case 'I':
            return "INTRADAY";
        case 'M':
            return "MARGIN";
        case 'C':
            return "COVER_ORDER";
        case 'O':
            return "BRACKET_ORDER";
        default:
            return "UNKNOWN";
    }
};


const parseOrderStatusUpstox = (status) => {
  switch (status?.toLowerCase()) {
    case "complete":
      return "complete";
    case "partially filled":
    case "partial":
      return "partial";
    case "cancelled":
        return "cancelled";
    case "rejected":
      return "rejected";
    case "open":
    case "trigger pending":
    case "validation pending":
    case "put order req received":
      return "open";
    default:
      return "rejected";
  }
};


const parseUpstoxDate = (dateMicroStr) => {
    if (!dateMicroStr) return "";
    const microTs = parseInt(dateMicroStr, 10);
    if (isNaN(microTs)) return "";
    const msTs = Math.floor(microTs / 1000);
    const date = new Date(msTs);
    // Format "YYYY-MM-DD HH:mm:ss"
    return date.toISOString().replace("T", " ").split(".")[0];
};


const gttPlaceOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.data?.status?.toLowerCase() === "success";
    return genericGTTPlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : response?.data?.status,
        data: {
            id: response?.data?.data?.gtt_order_ids?.[0] || null
        }
    })
}

const gttModifyOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.data?.status?.toLowerCase() === "success";
    return genericGTTModifyOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : response?.data?.status,
        data: {
            id: response?.data?.data?.gtt_order_ids?.[0] || null
        }
    })
}

const gttCancelOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.data?.status?.toLowerCase() === "success";
    return genericGTTCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : response?.data?.status,
        data: {
            id: response?.data?.data?.gtt_order_ids?.[0] || null
        }
    })
}

const gttGetOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.status?.toLowerCase() == "success"
    const rawData = response?.data?.[0]
    console.log("rawData", rawData)
    return genericGTTGetOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : response?.status,
        data: {
            status: mapInitialStatus(rawData?.rules[0].status),
            createddate: parseUpstoxDate(rawData?.created_at),
            updatedate: null,
            expirydate: parseUpstoxDate(rawData?.expires_at),
            clientid: "",
            tradingsymbol: rawData.trading_symbol,
            symboltoken: rawData.instrument_token,
            exchange: getExchange(rawData?.exchange),
            transactiontype: rawData?.rules[0].transaction_type,
            producttype: getProductTypeUpstox(rawData?.product),
            price: '',
            qty: rawData?.quantity,
            triggerprice: rawData?.rules[0].trigger_price,
            disclosedqty: "0"
        }
    })
}

const fundAndMarginResponse = (response, script = "UNKNOW") => {
    console.log("response", response)
    const status = response?.status?.toLowerCase() == "success"
    const rawData = response?.data?.equity

    return genericFundAndMarginDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : response?.status,
        data: {
            net: rawData?.available_margin?.toString() ?? "0",
            availablecash: rawData?.notional_cash?.toString() ?? "0",
            availableintradaypayin: rawData?.payin_amount?.toString() ?? "0",
            availablelimitmargin: rawData?.adhoc_margin?.toString() ?? "0",
            collateral: "0",
            m2munrealized: "0",
            m2mrealized: "0",
            utiliseddebits: rawData?.used_margin?.toString() ?? "0",
            utilisedspan: rawData?.span_margin?.toString() ?? "0",
            utilisedoptionpremium: "0",
            utilisedholdingsales: "0",
            utilisedexposure: rawData?.exposure_margin?.toString() ?? "0",
            utilisedturnover: "0",
            utilisedpayout: "0"
        }

    })
}


const placeOrderResponseDTO = (response, script = "UNKNOWN", remoteOrderId) => {
    const status = response?.status?.toLowerCase() == "success"
    return genericPlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : response?.status,
        data: {
            script,
            orderid: response?.data?.[0]?.order_ids,
            uniqueorderid: remoteOrderId
        }

    })
}

const modifyOrderResponseDTO = (response, remoteOrderId) => {
    const status = response?.status?.toLowerCase() == "success"
    return genericModifyOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" :  response?.status,
        data: {
             orderid: response?.data?.[0]?.order_ids,
            uniqueorderid: remoteOrderId
        }
    })
}

const cancelOrderResponseDTO = (response,remoteOrderId ) => {
    const status = response?.status?.toLowerCase() == "success"
    return genericCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode : status ? "" :  response?.status,
        data:{
            orderid: response?.data?.[0]?.order_ids,
            uniqueorderid: remoteOrderId
        }
    })
}

const orderStatusResponseDTO = (response) => {
     const status = response?.status?.toLowerCase() == "success"
     const rawData = response?.data
     return genericOrderStatusDTO({
        status,
        message:status ? "SUCCESS" : "FAILED",
        errorcode :status? "" :  response?.status,
        data:{
            variety:rawData?.variety,
            ordertype:rawData?.order_type,
            producttype:rawData?.product,
            duration:rawData?.validity,
            price:rawData?.price ?? 0,
            triggerprice:rawData?.trigger_price ??0,
            quantity:String(rawData?.quantity),
            disclosedquantity:String(rawData?.disclosed_quantity ?? 0),
            tradingsymbol:rawData?.tradingsymbol || rawData?.trading_symbol,
            exchange:rawData?.exchange,
            symboltoken:String(rawData.instrument_token ?? ''),
            averageprice:rawData?.average_price ?? 0,
            filledshares:String(rawData.filled_quantity ?? 0),
            unfilledshares:String(rawData.pending_quantity ?? 0),
            orderid:String(rawData.order_id),
            text:rawData.status_message_raw || "",
            status:parseOrderStatusUpstox(rawData.status),
            orderstatus: parseOrderStatusUpstox(rawData.status),
            exchtime:rawData.exchange_timestamp,
            updatetime: rawData.order_timestamp || null,
            uniqueorderid: rawData.tag || ''


        }

     })
}
// data: [
//     {
//       type: 'SINGLE',
//       exchange: 'NSE_EQ',
//       quantity: 10,
//       product: 'D',
//       rules: [Array],
//       trading_symbol: 'TCS',
//       instrument_token: 'NSE_EQ|INE467B01029',
//       gtt_order_id: 'GTT-C25260800129370',
//       expires_at: 1787768999000000,
//       created_at: 1756192361000000
//     }
//   ],

// {
//   status: 'success',
//   data: { order_ids: [ '250826000601150' ] },
//   metadata: { latency: 22 }
// } response

// {
//   status: 'success',
//   data: { order_ids: [ '250827000001947' ] },
//   metadata: { latency: 30 }
// } 


//   status: 'success',
//   data: {
//     exchange: 'BSE',
//     product: 'D',
//     price: 7.01,
//     quantity: 2,
//     status: 'rejected',
//     guid: null,
//     tag: '348dd43f-8240-416b-a236-b73da8dd7450',
//     instrument_token: 'BSE_EQ|INE669E01016',
//     placed_by: '7FATNN',
//     tradingsymbol: 'IDEA',
//     trading_symbol: 'IDEA',
//     order_type: 'LIMIT',
//     validity: 'DAY',
//     trigger_price: 0,
//     disclosed_quantity: 0,
//     transaction_type: 'BUY',
//     average_price: 0,
//     filled_quantity: 0,
//     pending_quantity: 0,
//     status_message: 'You need to add Rs. 368.02 in your account to place this trade.',
//     status_message_raw: 'RMS:Margin Exceeds,Required:14.02, Available:-354.00 for entity account-7FATNN across exchange across segment across product ',
//     exchange_order_id: '',
//     parent_order_id: null,
//     order_id: '250827000001947',
//     variety: 'SIMPLE',
//     order_timestamp: '2025-08-27 11:33:13',
//     exchange_timestamp: null,
//     is_amo: false,
//     order_request_id: '1',
//     order_ref_id: 'UDAPI-I-qJzoS6JE2tr1moYc6ifm8jKR'
//   }
// }


module.exports = { gttPlaceOrderResponse, gttModifyOrderResponse, gttCancelOrderResponse, gttGetOrderResponse, fundAndMarginResponse, placeOrderResponseDTO  ,modifyOrderResponseDTO ,cancelOrderResponseDTO ,orderStatusResponseDTO}