const  { genericCancelOrderDTO, genericGTTCancelOrderDTO, genericGTTGetOrderDTO, genericGTTModifyOrderDTO, genericGTTPlaceOrderDTO, genericModifyOrderDTO, genericPlaceOrderDTO } = require("./baseResponseData");


const parseShoonyaOrderStatus = (status) => {
    if (!status) return "rejected";

    switch (status.toUpperCase()) {
        case "COMPLETE":
            return "complete";
        case "PARTIALLY EXECUTED":
            return "partial";
        case "CANCELLED":
            return "cancelled";
        case "REJECTED":
        case "REPLACE REJECTED":
            return "rejected";
        case "OPEN":
        case "PLACED":
            return "open";
        default:
            return "rejected"; // fallback for unknown statuses
    }
};

const mapInitialStatus = (ai_t) => {
    if (!ai_t) return "UNKNOWN";

    switch (ai_t.toUpperCase()) {
        case "LTP_B_O":
        case "LTP_S_O":
        case "PROFIT_B_O":
        case "PROFIT_S_O":
        case "SL_B_O":
        case "SL_S_O":
            return "NEW";
        case "CANCELLED":
        case "CAN_B_O":
        case "CAN_S_O":
            return "CANCELLED";
        case "EXECUTED":
        case "E_B_O":
        case "E_S_O":
            return "EXECUTED";
        default:
            return "UNKNOWN";    // Any unknown type
    }
};

const getExchange = (exchange) => {
    switch (exchange) {
        case "B": return "BSE";
        case "N": return "NSE";
        default: return "UNKNOW";

    }
}

const placeOrderResponseDTO = (response, script = "UNKNOWN", remoteOrderId) => {
    const status = response?.data?.stat?.toLowerCase() === "ok";
    return genericPlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: {
            script,
            orderid: response?.data?.norenordno || null,
            uniqueorderid: remoteOrderId
        }
    });
};

const modifyOrderResponseDTO = (response, script = "UNKNOWN" ,remoteOrderId ) => {
    const status = response?.data?.stat?.toLowerCase() === "ok";

    return genericModifyOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: {
            orderid: response?.data?.result || null,
            uniqueorderid: remoteOrderId
        }
    })
}

const cancelOrderResponseDTO = (response, script = "UNKNOW",remoteOrderId) => {
    const status = response?.data?.stat?.toLowerCase() === "ok";

    return genericCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: {
            orderid: response?.data?.result || null,
            uniqueorderid: remoteOrderId
        }
    })
}

const orderStatusResponseDTO = (response, script = "UNKNOWN") => {
    const rawData = response?.data?.[0] || {}

    const status = rawData?.stat?.toLowerCase() === "ok";
    return genericOrderStatusDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : rawData?.stat,
        data: {
            variety: rawData?.prd || "",
            ordertype: rawData?.prctyp || "",
            producttype: rawData?.s_prdt_ali || "",
            duration: rawData?.ret || "",
            price: rawData?.prc || 0,
            triggerprice: rawData?.ti || 0,
            quantity: rawData?.qty || "0",
            disclosedquantity: rawData?.dscqty || "0",
            tradingsymbol: rawData?.tsym || "",
            exchange: rawData?.exch || "",
            symboltoken: rawData?.token || "",
            averageprice: rawData?.avgprc || 0,
            filledshares: rawData?.fillshares || "0",
            unfilledshares: (parseFloat(rawData?.qty) - parseFloat(rawData?.fillshares || 0)).toString(),
            orderid: rawData?.norenordno || "",
            text: rawData?.status || "",
            status: parseShoonyaOrderStatus(rawData?.status) || "",
            orderstatus: rawData?.status || "",
            exchtime: rawData?.exch_tm || "",
            updatetime: rawData?.norentm || "",
            uniqueorderid: rawData?.exchordid || ""
        }
    })
}


const gttPlaceOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.data?.stat == "OI created";

    return genericGTTPlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : response?.data?.stat,
        data: {
            id: response?.data?.al_id
        }
    })
}

const gttModifyOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.data?.stat == "OI created";

    return genericGTTModifyOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : response?.data?.stat,
        data: {
            id: response?.data?.al_id
        }
    })
}

const gttCancelOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.data?.sta.toLowerCase() === "ok";

    return genericGTTCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.sta,
        errorcode: status ? "" : response?.data?.sta,
        data: {
            id: response?.data?.al_id
        }
    })
}

const gttGetOrderResponse = (response, script = "UNKNOW") => {
    const rawData = response?.data?.[0] || {};
    const status = rawData?.stat?.toLowerCase() === "ok";

    return genericGTTGetOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : rawData?.remarks,
        data: {
            status: mapInitialStatus(rawData?.ai_t),
            createddate: rawData?.norentm || null,
            updatedate: rawData?.upd_tm || null,
            expirydate: null,
            clientid: rawData?.actid || "",
            tradingsymbol: rawData?.tsym || "",
            symboltoken: rawData?.token?.toString() || "",
            exchange: getExchange(rawData?.exch),
            transactiontype: rawData?.trantype === "B" ? "BUY" : "SELL",
            producttype: rawData?.prd || rawData?.place_order_params?.s_prdt_ali || "",
            price: rawData?.prc?.toString() || "0",
            qty: rawData?.qty?.toString() || "0",
            triggerprice: rawData?.place_order_params?.ti?.toString() || "0",
            disclosedqty: "0"
        }
    })
}


const fundAndMarginResponse = (response, script = "UNKNOW") => {
    console.log("response_fundAndMarginResponse", response)

    const rawData = response?.data?.[0] || {};
    const status = rawData?.stat?.toLowerCase() === "ok";

    return genericFundAndMarginDTO({
        status,
        message: status ? "SUCCESS" : rawData?.stat,
        errorcode: status ? "" : rawData?.stat,
        data: {
            net: rawData?.mr_eqt_a?.toString() ?? "0",
            availablecash: rawData?.cash?.toString() ?? "0",
            availableintradaypayin: rawData?.payin?.toString() ?? "0",
            availablelimitmargin: rawData?.turnoverlmt?.toString() ?? "0",
            collateral: rawData?.brkcollamt?.toString() ?? "0",
            m2munrealized: rawData?.blk_amt?.toString() ?? "0",
            m2mrealized: rawData?.cbu?.toString() ?? "0",
            utiliseddebits: rawData?.brkage_e_c?.toString() ?? "0",
            utilisedspan: rawData?.marginused?.toString() ?? "0",
            utilisedoptionpremium: rawData?.peak_mar?.toString() ?? "0",
            utilisedholdingsales: "0",
            utilisedexposure: rawData?.margincurper?.toString() ?? "0",
            utilisedturnover: rawData?.turnover?.toString() ?? "0",
            utilisedpayout: rawData?.payout?.toString() ?? "0"
        }
    })
}




module.exports = { placeOrderResponseDTO, modifyOrderResponseDTO, cancelOrderResponseDTO, orderStatusResponseDTO, gttPlaceOrderResponse, gttModifyOrderResponse, gttCancelOrderResponse, gttGetOrderResponse ,fundAndMarginResponse }