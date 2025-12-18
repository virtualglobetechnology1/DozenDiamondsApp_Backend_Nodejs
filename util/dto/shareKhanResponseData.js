const {
    angelOnePlaceOrderDTO,
    angelOneModifyOrderDTO,
    angelOneCancelOrderDTO,
    angelOneOrderBookDTO,
    angelOneOrderStatusDTO,
    angelOneFundAndMarginDTO,
    angelOneGTTPlaceOrderDTO,
    angelOneGTTCancelOrderDTO,
    angelOneGTTGetOrderDTO
} = require("./angelOneBaseResponse");

// -------------------------------
// Helpers
// -------------------------------
const isSuccess = (response) => response?.status === 200;

const mapInitialStatus = (status) => {
    switch (status) {
        case "P": return "NEW";
        case "C": return "CANCELLED";
        case "E": return "EXECUTED";
        default: return "UNKNOWN";
    }
};

const getExchange = (exchange) => {
    switch (exchange) {
        case "B": return "BSE";
        case "N": return "NSE";
        default: return "UNKNOWN";
    }
};

const parseOrderStatus = (status) => {
    switch ((status || "").toLowerCase()) {
        case "fully executed": return "complete";
        case "partially executed": return "partial";
        case "cancelled":
        case "rejected": return "rejected";
        case "placed": return "open";
        default: return "unknown";
    }
};

// -------------------------------
// AngelOne GTT / Funds / Order Status Responses
// -------------------------------
const fundAndMarginResponse = (response) => {
    const status = isSuccess(response);
    return angelOneFundAndMarginDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.message || "Failed to fetch funds",
        errorcode: status ? "" : response?.data?.errorType || "FUNDS_EXCEPTION",
        data: status ? response?.data || [] : {}
    });
};

const gttPlaceOrderResponse = (response) => {
    const status = isSuccess(response);
    return angelOneGTTPlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.message || "GTT order placement failed",
        errorcode: status ? "" : response?.data?.errorType || "GTT_PLACE_EXCEPTION",
        data: status ? response?.data || {} : {}
    });
};

const gttCancelOrderResponse = (response) => {
    const status = isSuccess(response);
    return angelOneGTTCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.message || "GTT cancel failed",
        errorcode: status ? "" : response?.data?.errorType || "GTT_CANCEL_EXCEPTION",
        data: status ? response?.data || {} : {}
    });
};

const gttGetOrderResponse = (response) => {
    const status = isSuccess(response);
    return angelOneGTTGetOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.message || "Failed to fetch GTT orders",
        errorcode: status ? "" : response?.data?.errorType || "GTT_GET_EXCEPTION",
        data: status ? response?.data || [] : []
    });
};

const orderStatusByIdResponse = (response) => {
    const status = isSuccess(response);
    return angelOneOrderStatusDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.message || "Failed to fetch order status",
        errorcode: status ? "" : response?.data?.errorType || "ORDER_STATUS_EXCEPTION",
        data: status ? response?.data || {} : {}
    });
};

// -------------------------------
// Sharekhan Normal Orders / Trades / Holdings
// -------------------------------
const sharekhanPlaceOrder = (response, script = "UNKNOWN") => {
    const status = isSuccess(response) && response?.data?.Status === "Success";
    return angelOnePlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.Message || "Order failed",
        errorcode: status ? "" : response?.data?.ErrorCode || "UNKNOWN_ERROR",
        data: {
            script,
            orderid: response?.data?.OrderID,
            uniqueorderid: response?.data?.ClientOrderID
        }
    });
};

const sharekhanModifyOrder = (response) => {
    const status = isSuccess(response) && response?.data?.Status === "Success";
    return angelOneModifyOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.Message || "Modify failed",
        errorcode: status ? "" : response?.data?.ErrorCode || "UNKNOWN_ERROR",
        data: {
            orderid: response?.data?.OrderID,
            uniqueorderid: response?.data?.ClientOrderID
        }
    });
};

const sharekhanCancelOrder = (response) => {
    const status = isSuccess(response) && response?.data?.Status === "Success";
    return angelOneCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.Message || "Cancel failed",
        errorcode: status ? "" : response?.data?.ErrorCode || "UNKNOWN_ERROR",
        data: {
            orderid: response?.data?.OrderID,
            uniqueorderid: response?.data?.ClientOrderID
        }
    });
};

const sharekhanGetOrdersForDay = (response) => {
    const status = isSuccess(response);
    return angelOneOrderBookDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.Message || "Failed to fetch orders",
        errorcode: status ? "" : response?.data?.ErrorCode || "UNKNOWN_ERROR",
        data: status ? response?.data?.Orders || [] : []
    });
};

const sharekhanGetTradesForDay = (response) => {
    const status = isSuccess(response);
    return angelOneOrderBookDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.Message || "Failed to fetch trades",
        errorcode: status ? "" : response?.data?.ErrorCode || "UNKNOWN_ERROR",
        data: status ? response?.data?.Trades || [] : []
    });
};

const sharekhanGetTradesOfOrder = (response) => {
    const status = isSuccess(response);
    return angelOneOrderBookDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.Message || "Failed to fetch trades",
        errorcode: status ? "" : response?.data?.ErrorCode || "UNKNOWN_ERROR",
        data: status ? response?.data?.Trades || [] : []
    });
};

const sharekhanGetHoldings = (response) => {
    const status = isSuccess(response);
    return angelOneFundAndMarginDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.Message || "Failed to fetch holdings",
        errorcode: status ? "" : response?.data?.ErrorCode || "UNKNOWN_ERROR",
        data: status ? response?.data?.Holdings || [] : []
    });
};

module.exports = {
    // AngelOne responses
    fundAndMarginResponse,
    gttPlaceOrderResponse,
    gttCancelOrderResponse,
    gttGetOrderResponse,
    orderStatusByIdResponse,
    // Sharekhan mapped to AngelOne DTOs
    sharekhanPlaceOrder,
    sharekhanModifyOrder,
    sharekhanCancelOrder,
    sharekhanGetOrdersForDay,
    sharekhanGetTradesForDay,
    sharekhanGetTradesOfOrder,
    sharekhanGetHoldings
};
