// Place ORder -- > Order Response156:  { order_id: '250812000870305' }
// Order Response156:  { order_id: '250812000886052' }


const { angelOneCancelOrderDTO, angelOneModifyOrderDTO, angelOnePlaceOrderDTO, angelOneGTTPlaceOrderDTO, angelOneGTTModifyOrderDTO, angelOneGTTCancelOrderDTO, angelOneOrderStatusDTO, angelOneGTTGetOrderDTO } = require("./baseResponseData");



// Order Response156:  { order_id: '250812000887837' }


// Order Details:  {
//   account_id: 'RGV980',
//   placed_by: 'RGV980',
//   order_id: '250812000870305',
//   exchange_order_id: null,
//   parent_order_id: null,
//   status: 'REJECTED',
//   status_message: 'Exchanges have temporarily restricted trading in your account. Please check this link for possible reasons. [Read more.](https://zrd.sh/ptt-rejection)',       
//   status_message_raw: 'EXCHANGE: NON-COMPLIANT CLIENT CODE : RGV980',
//   order_timestamp: 2025-08-12T06:11:03.000Z,
//   exchange_update_timestamp: null,
//   exchange_timestamp: null,
//   variety: 'regular',
//   modified: false,
//   exchange: 'BSE',
//   tradingsymbol: 'IDEA',
//   instrument_token: 136402436,
//   order_type: 'MARKET',
//   transaction_type: 'BUY',
//   validity: 'DAY',
//   validity_ttl: 0,
//   product: 'CNC',
//   quantity: 1,
//   disclosed_quantity: 0,
//   price: 0,
//   trigger_price: 0,
//   average_price: 0,
//   filled_quantity: 0,
//   pending_quantity: 0,
//   cancelled_quantity: 0,
//   market_protection: 0,
//   meta: {},
//   tag: '3350004718345',
//   tags: [ '3350004718345' ],
//   guid: '173684XgJILtZxRMQue'
// }

// Zerodha Funds and Margin Response:  {
//   equity: {
//     enabled: true,
//     net: 100,
//     available: {
//       adhoc_margin: 0,
//       cash: 0,
//       opening_balance: 0,
//       live_balance: 100,
//       collateral: 0,
//       intraday_payin: 100
//     },
//     utilised: {
//       debits: 0,
//       exposure: 0,
//       m2m_realised: 0,
//       m2m_unrealised: 0,
//       option_premium: 0,
//       payout: -0,
//       span: 0,
//       holding_sales: 0,
//       turnover: 0,
//       liquid_collateral: 0,
//       stock_collateral: 0,
//       equity: 0,
//       delivery: 0
//     }
//   },
//   commodity: {
//     enabled: true,
//     net: 0,
//     available: {
//       adhoc_margin: 0,
//       cash: 0,
//       opening_balance: 0,
//       live_balance: 0,
//       collateral: 0,
//       intraday_payin: 0
//     },
//     utilised: {
//       debits: 0,
//       exposure: 0,
//       m2m_realised: 0,
//       m2m_unrealised: 0,
//       option_premium: 0,
//       payout: -0,
//       span: 0,
//       holding_sales: 0,
//       turnover: 0,
//       liquid_collateral: 0,
//       stock_collateral: 0,
//       equity: 0,
//       delivery: 0
//     }
//   }
// }


// GTT Order Response 307: { trigger_id: 283835915 }


// Zerodha Get GTT Orders Response:  {
//   id: 283835915,
//   user_id: 'RGV980',
//   parent_trigger: null,
//   type: 'single',
//   created_at: '2025-08-13 00:44:57',
//   updated_at: '2025-08-13 00:44:57',
//   expires_at: '2026-08-13 00:44:57',
//   status: 'active',
//   condition: {
//     exchange: 'NSE',
//     last_price: 6.57,
//     tradingsymbol: 'IDEA',
//     trigger_values: [ 7.2 ],
//     instrument_token: 3677697
//   },
//   orders: [
//     {
//       exchange: 'NSE',
//       tradingsymbol: 'IDEA',
//       product: 'CNC',
//       order_type: 'LIMIT',
//       transaction_type: 'BUY',
//       quantity: 1,
//       price: 7.2,
//       result: null
//     }
//   ],
//   meta: {}
// }

// Zerodha Cancel GTT Order Response:  { trigger_id: 283835915 }



// Zerodha Order Book Response:  [
//   {
//     account_id: 'RGV980',
//     placed_by: 'RGV980',
//     order_id: '250813000659277',
//     exchange_order_id: '1755064127333099955',
//     parent_order_id: null,
//     status: 'COMPLETE',
//     status_message: null,
//     status_message_raw: null,
//     order_timestamp: 2025-08-13T05:56:10.000Z,
//     exchange_update_timestamp: '2025-08-13 11:26:10',
//     exchange_timestamp: 2025-08-13T05:56:10.000Z,
//     variety: 'regular',
//     modified: false,
//     exchange: 'BSE',
//     tradingsymbol: 'IDEA',
//     instrument_token: 136402436,
//     order_type: 'LIMIT',
//     transaction_type: 'BUY',
//     validity: 'DAY',
//     validity_ttl: 0,
//     product: 'CNC',
//     quantity: 1,
//     disclosed_quantity: 0,
//     price: 6.46,
//     trigger_price: 0,
//     average_price: 6.46,
//     filled_quantity: 1,
//     pending_quantity: 0,
//     cancelled_quantity: 0,
//     market_protection: 0,
//     meta: {},
//     tag: null,
//     guid: '19Xquhlgdnjepdz'
//   }
// ]

const parseOrderStatusZerodha = (status) => {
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


const placeOrderResponseDTO = (response , script = "UNKNOWN",remoteOrderId) =>{
    const hasOrderId = !!response.order_id;

    return angelOnePlaceOrderDTO({
      status:hasOrderId,
      message: hasOrderId ? "SUCCESS" : "FAILED",
      errorcode : hasOrderId ? "" : "UNKNOWN_ERROR",
      data :{
          script,
          orderid:response?.order_id || null,
          uniqueorderid: remoteOrderId
      }
    })
}

const modifyOrderResponseDTO = (response , script = "UNKNOWN",remoteOrderId) =>{
    const status = !!response?.order_id;

    return angelOneModifyOrderDTO({
        status,
        message:status ? "SUCCESS" : "FAILED",
        errorcode : status ? "" : "UNKNOWN_ERROR",
        data:{
            orderid: response?.order_id || null,
            uniqueorderid: remoteOrderId,
        }
    })
}

const cancelOrderResponseDTO = (response, script = "UNKNOWN" , remoteOrderId) => {
    const status = !!response?.order_id;

    return angelOneCancelOrderDTO({
       status,
         message: status ? "SUCCESS" : "FAILED",
         errorcode: status ? "" : "UNKNOWN_ERROR",
         data:{
             orderid: response?.order_id || null,
             uniqueorderid: remoteOrderId,
         }
    })
}

const orderStatusResponseDTO = (response) =>{
    const rawData  = response || {};
    const status = !!rawData?.status;
    

     return angelOneOrderStatusDTO({
        status,
        message : status ? "SUCCESS" : "FAILED",
        errorcode:status ? "" : rawData?.status_message || "UNKNOWN_ERROR",
        data:{
            variety: rawData?.variety,
            ordertype: rawData?.order_type ,
             producttype: rawData?.product,
               duration: rawData?.validity || "",
            price: rawData?.price ?? 0,
            triggerprice: rawData?.trigger_price ?? 0,
            quantity: String(rawData?.quantity ?? 0),
            disclosedquantity: String(rawData?.disclosed_quantity ?? 0),
            tradingsymbol: rawData?.tradingsymbol || "",
            exchange: rawData?.exchange || "",
            symboltoken: String(rawData?.instrument_token ?? ""),
            averageprice: rawData?.average_price ?? 0,
            filledshares: String(rawData?.filled_quantity ?? 0),
            unfilledshares: String(rawData?.pending_quantity ?? 0),
            orderid: String(rawData?.order_id || ""),
            text: rawData?.status || "",
            status: parseOrderStatusZerodha(rawData?.status),
            orderstatus: parseOrderStatusZerodha(rawData?.status),
            exchtime: rawData?.exchange_timestamp || null,
            updatetime: rawData?.order_timestamp || null,
            uniqueorderid: rawData?.tag || rawData?.tags?.[0] || ""
        }
     })
}


const gttPlaceOrderResponse = (response, script = "UNKNOW") => {
     const status = !!response?.trigger_id;

    return angelOneGTTPlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOW_ERROR",
        data: {
            id: response?.trigger_id || null,
        }
    })
}

const gttModifyOrderResponse = (response, script = "UNKNOW") => {
    const status = !!response?.trigger_id;
    return angelOneGTTModifyOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOW_ERROR",
        data: {
            id: response?.trigger_id || null,
        }
    })
}

const gttCancelOrderResponse = (response , script = "UNKNOW") => {
    const status = !!response?.trigger_id;
    return angelOneGTTCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOW_ERROR",
        data:{
            id: response?.trigger_id || null,
        }
    })
}

const fundAndMarginResponse = (response , script= "UNKNOWN") => {

    const status = !!response?.equity;
     const equityMargin = response?.equity || {};
    const available = equityMargin?.available || {};
    const utilised = equityMargin?.utilised || {};

    return angelOneFundAndMarginDTO({
        status,
        message:status ? "SUCCESS" : "FAILED",
        errorcode:status ? "":"UNKNOWN_ERROR",
        data:{
            net: available?.net?.toString() ?? "0",
            availablecash:available?.cash?.toString() ?? "0",
            availableintradaypayin : available?.intraday_payin?.toString() ?? "0",
            availablelimitmargin:"0",
            collateral :available?.collateral?.toString() ?? "0",
            m2munrealized : utilised?.m2m_unrealised?.toString() ??"0",
            m2mrealized: utilised?.m2mrealized?.toString() ??"0",
            utiliseddebits: utilised?.debits?.toString() ?? "0",
            utilisedspan: utilised?.span?.toString() ?? "0",
             utilisedoptionpremium: utilised?.option_premium?.toString() ?? "0",
            utilisedholdingsales: utilised?.holding_sales?.toString() ?? "0",
            utilisedexposure: utilised?.exposure?.toString() ?? "0",
            utilisedturnover: utilised?.turnover?.toString() ?? "0",
            utilisedpayout: utilised?.payout?.toString() ?? "0"
        }

    })
}

const gttGetOrderResponse = (response, script = "UNKNOW") => {
     const status = !!response?.id;
   const rawData = response || {};
    const condition = rawData?.condition || {};
    const orderDetails = rawData?.orders?.[0] || {};

    return angelOneGTTGetOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" :"UNKNOW_ERROR",
        data: {
            status: rawData?.status || "UNKNOWN",
            createddate: rawData?.created_at || null,
            updatedate: rawData?.updated_at || null,
            expirydate: rawData?.expires_at || null,
            clientid: rawData?.user_id || "",
            tradingsymbol: condition?.tradingsymbol || orderDetails?.tradingsymbol || "",
            symboltoken: String(condition?.instrument_token || ""),
            exchange: condition?.exchange || orderDetails?.exchange || "",
            transactiontype: orderDetails?.transaction_type || "",
            producttype: orderDetails?.product || "",
            price: orderDetails?.price ?? 0,
            qty: orderDetails?.quantity?.toString() || "0",
            triggerprice: condition?.trigger_values?.[0]?.toString() || "0",
            disclosedqty: "0",
            parent_trigger: rawData?.parent_trigger || null,
            type: rawData?.type || "single",
            meta: rawData?.meta || {}
           
        }
    })
}

module.exports = {
    placeOrderResponseDTO,
    modifyOrderResponseDTO,
    cancelOrderResponseDTO,
    gttPlaceOrderResponse,
    gttModifyOrderResponse,
    gttCancelOrderResponse,
    fundAndMarginResponse,
    orderStatusResponseDTO,
    gttGetOrderResponse
}

