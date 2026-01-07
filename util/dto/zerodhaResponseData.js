const  { genericCancelOrderDTO, genericGTTCancelOrderDTO, genericGTTGetOrderDTO, genericGTTModifyOrderDTO, genericGTTPlaceOrderDTO, genericModifyOrderDTO, genericPlaceOrderDTO } = require("./baseResponseData");


const parseZerodhaOrderStatus = (status) => {
    if (!status) return "rejected";

    switch (status.toUpperCase()) {
        case "COMPLETE":
            return "complete";
        case "PARTIAL":
            return "partial";
        case "CANCELLED":
            return "cancelled";
        case "REJECTED":
            return "rejected";
        case "OPEN":
        case "TRIGGER PENDING":
            return "open";
        default:
            return "rejected";
    }
};

const mapZerodhaInitialStatus = (status) => {
    if (!status) return "UNKNOWN";

    switch (status.toUpperCase()) {
        case "OPEN":
        case "TRIGGER PENDING":
            return "NEW";
        case "CANCELLED":
            return "CANCELLED";
        case "COMPLETE":
            return "EXECUTED";
        case "REJECTED":
            return "REJECTED";
        default:
            return "UNKNOWN";
    }
};

const getZerodhaExchange = (exchange) => {
    switch (exchange) {
        case "NSE":
            return "NSE";
        case "BSE":
            return "BSE";
        case "NFO":
            return "NFO";
        case "BFO":
            return "BFO";
        case "MCX":
            return "MCX";
        default:
            return "UNKNOWN";
    }
};
const placeOrderResponseDTO = (response, script = "UNKNOWN", remoteOrderId) => {
    const status = !!response?.order_id;

    return genericPlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: {
            script,
            orderid: response?.order_id || null,
            uniqueorderid: remoteOrderId
        }
    });
};


module.exports = { placeOrderResponseDTO }