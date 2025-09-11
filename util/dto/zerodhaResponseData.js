const { genericCancelOrderDTO, genericModifyOrderDTO, genericPlaceOrderDTO, genericGTTPlaceOrderDTO, genericGTTModifyOrderDTO, genericGTTCancelOrderDTO, genericOrderStatusDTO, genericGTTGetOrderDTO, genericFundAndMarginDTO } = require("./baseResponseData");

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


const placeOrderResponseDTO = (response, script = "UNKNOWN", remoteOrderId) => {
    const hasOrderId = !!response.order_id;

    return genericPlaceOrderDTO({
        status: hasOrderId,
        message: hasOrderId ? "SUCCESS" : "FAILED",
        errorcode: hasOrderId ? "" : "UNKNOWN_ERROR",
        data: {
            script,
            orderid: response?.order_id || null,
            uniqueorderid: remoteOrderId
        }
    })
}

const modifyOrderResponseDTO = (response, script = "UNKNOWN", remoteOrderId) => {
    const status = !!response?.order_id;

    return genericModifyOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: {
            orderid: response?.order_id || null,
            uniqueorderid: remoteOrderId,
        }
    })
}

const cancelOrderResponseDTO = (response, script = "UNKNOWN", remoteOrderId) => {
    const status = !!response?.order_id;

    return genericCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: {
            orderid: response?.order_id || null,
            uniqueorderid: remoteOrderId,
        }
    })
}

const orderStatusResponseDTO = (response) => {
    const rawData = response || {};
    const status = !!rawData?.status;


    return genericOrderStatusDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : rawData?.status_message || "UNKNOWN_ERROR",
        data: {
            variety: rawData?.variety,
            ordertype: rawData?.order_type,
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

    return genericGTTPlaceOrderDTO({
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
    return genericGTTModifyOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOW_ERROR",
        data: {
            id: response?.trigger_id || null,
        }
    })
}

const gttCancelOrderResponse = (response, script = "UNKNOW") => {
    const status = !!response?.trigger_id;
    return genericGTTCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOW_ERROR",
        data: {
            id: response?.trigger_id || null,
        }
    })
}

const fundAndMarginResponse = (response, script = "UNKNOWN") => {

    const status = !!response?.equity;
    const equityMargin = response?.equity || {};
    const available = equityMargin?.available || {};
    const utilised = equityMargin?.utilised || {};

    return genericFundAndMarginDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: {
            net: available?.net?.toString() ?? "0",
            availablecash: available?.cash?.toString() ?? "0",
            availableintradaypayin: available?.intraday_payin?.toString() ?? "0",
            availablelimitmargin: "0",
            collateral: available?.collateral?.toString() ?? "0",
            m2munrealized: utilised?.m2m_unrealised?.toString() ?? "0",
            m2mrealized: utilised?.m2mrealized?.toString() ?? "0",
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

    return genericGTTGetOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOW_ERROR",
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

const orderBookResponseDTO = (response) => {
    console.log(response,"206")
    if (!response || !Array.isArray(response)) {
        console.error("Invalid response format. Expected an object with a 'data' array.");
        return [];
    }

     const mappedOrders =  response.map(order => {
        const originalStatus = order.status;
        let standardizedStatus;
        switch (originalStatus.toUpperCase()) {
            case 'CANCELLED':
                standardizedStatus = 'cancelled';
                break;
            case 'REJECTED':
                standardizedStatus = 'cancelled';
                break;
            case 'COMPLETE':
            case 'FILLED':
                standardizedStatus = 'filled';
                break;
            case 'OPEN':
            case 'PENDING':
            case 'VALIDATED':
            case 'TRIGGER PENDING':
                standardizedStatus = 'open';
                break;
            default:
                console.warn(`Unknown order status: ${originalStatus}`);
                standardizedStatus = 'unknown';
                break;
        }

        return {
            status: originalStatus,
            orderstatus: standardizedStatus
        };
    })

     return { data: mappedOrders };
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
    gttGetOrderResponse,
    orderBookResponseDTO
}

