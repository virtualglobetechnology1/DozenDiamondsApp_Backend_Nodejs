const { convertToUnits, convertToCurrency } = require("../../controllers/reuse/conversion");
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
} = require("./baseResponseData");

// -------------------------------
// Helpers
// -------------------------------
const isSuccess = (response) => response.brokerResponse?.status === 200;

const mapInitialStatus = (status) => {
    switch (status) {
        case "FullyExecuted": return "EXECUTED";
        case "Cancelled": return "CANCELLED";
        case "InProcess": return "NEW";
        case "Pending": return "NEW";
        case "Open": return "NEW";
        case "open": return "NEW";
        default: return "unknown";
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
    switch ((status || "")) {
        case "FullyExecuted": return "complete";
        // case "partially executed": return "partial";
        case "Cancelled": return "cancelled";
        case "Rejected": return "rejected";
        case "InProcess": return "open";
        case "Pending": return "open";
        case "Open": return "open";
        case "open": return "open";
        default: return "unknown";
    }
};

// -------------------------------
// AngelOne GTT / Funds / Order Status Responses
// -------------------------------
const fundAndMarginResponse = (response) => {
    const status = isSuccess(response);
    const equityMargin = response?.brokerResponse?.data[0];
    return angelOneFundAndMarginDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse.data?.message || "rejected",
        errorcode: status ? "" : response?.brokerResponse.data?.errormsg || response?.head?.statusDescription,
        data: {
            status: status,
            net: (convertToCurrency(equityMargin?.currentCashBalance || 0) + convertToCurrency(equityMargin?.nonCashLimit || 0)) ?? "0",
            availablecash: equityMargin?.currentCashBalance?.toString() ?? "0",
            availableintradaypayin: "0",
            availablelimitmargin: "0",
            collateral: equityMargin?.nonCashLimit?.toString() ?? "0",
            m2munrealized: equityMargin?.intradayMarginCash?.toString() ?? "0",
            m2mrealized: "0",
            utiliseddebits: "0",
            utilisedspan: equityMargin?.intradayMarginCash?.toString() ?? "0",
            utilisedoptionpremium: equityMargin?.fnoPremium?.toString() ?? "0",
            utilisedholdingsales: "0",
            utilisedexposure: "0",
            utilisedturnover: "0",
            utilisedpayout: "0"
        }
    })
};

const gttPlaceOrderResponse = (response) => {
    const status = isSuccess(response);
    return angelOneGTTPlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse.data?.message || "GTT order placement failed",
        errorcode: status ? "" : response?.brokerResponse.data?.errormsg || "GTT_PLACE_EXCEPTION",
        data: {
            id: response.brokerResponse?.data?.orderId
        }
    });
};


const gttCancelOrderResponse = (response) => {
    const status = isSuccess(response);
    return angelOneGTTCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse.data?.message || "rejected",
        errorcode: status ? "" : response?.brokerResponse.data?.errormsg || "UNKNOW_ERROR",
        data: {
            id: response.brokerResponse?.data?.orderId
        }
    })
};

const gttGetOrderResponse = (response) => {
    const status = isSuccess(response);
    return angelOneGTTGetOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.message || "rejected",
        errorcode: status ? "" : response?.data?.errorType || "UNKNOW_ERROR",
        data: {
            status: mapInitialStatus(response?.brokerResponse?.data?.orderStatus),
            createddate: (response?.brokerResponse?.data?.exchDateTime),
            updatedate: (response?.brokerResponse?.data?.updateDate),
            expirydate: null,
            clientid: response?.brokerResponse?.data?.customerId,
            tradingsymbol: response?.brokerResponse?.data?.tradingSymbol,
            symboltoken: response?.brokerResponse?.data?.scripCode.toString(),
            exchange: response?.brokerResponse?.data?.exchange == "NC" ? "NC" : "BC",
            producttype: "",
            price: response?.brokerResponse?.data?.orderPrice.toString(),
            qty: response?.brokerResponse?.data?.orderQty?.toString(),
            triggerprice: response?.brokerResponse?.data?.triggerPrice?.toString(),
            disclosedqty: response?.brokerResponse?.data?.disclosedQty
        }
    })
};

const orderStatusByIdResponse = (response) => {
    const status = isSuccess(response);
    return angelOneOrderStatusDTO({
        status,
        message: status ? "SUCCESS" : response?.data?.message || "Failed to fetch order status",
        errorcode: status ? "" : response?.data?.errorType || "ORDER_STATUS_EXCEPTION",
        data: status ? {
            variety: "",
            ordertype: "",
            producttype: "",
            duration: "",
            price: response?.brokerResponse.data?.orderPrice,
            triggerprice: 0,
            quantity: String(response?.brokerResponse?.data?.orderQty),
            disclosedquantity: "0",
            tradingsymbol: response?.brokerResponse?.data?.tradingSymbol,
            exchange: response?.brokerResponse?.data?.exchange == "NC" ? "NC" : "BC",
            symboltoken: String(response?.brokerResponse?.data?.scripCode),
            averageprice: response?.brokerResponse?.data?.execPrice,
            filledshares: String(response?.brokerResponse?.data?.execQty),
            unfilledshares: String(convertToUnits(response?.brokerResponse?.data?.orderQty) - convertToUnits(response?.brokerResponse?.data?.execQty)),
            orderid: String(response?.brokerResponse?.data?.orderId),
            text: response?.brokerResponse?.data?.text || "",
            status: parseOrderStatus(response?.brokerResponse?.data?.orderStatus),
            orderstatus: parseOrderStatus(response?.brokerResponse?.data?.orderStatus),
            exchtime: (response?.brokerResponse?.data?.exchDateTime),
            updatetime: (response?.brokerResponse?.data?.updateDate),
            uniqueorderid: response?.uniqueorderid
        } : {}
    });
};

// -------------------------------
// Sharekhan Normal Orders / Trades / Holdings
// -------------------------------
const sharekhanPlaceOrder = (response, script = "UNKNOWN") => {
    const status = isSuccess(response);
    return angelOnePlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse.data?.Message || "Order failed",
        errorcode: status ? "" : response?.brokerResponse.data?.errormsg || "UNKNOWN_ERROR",
        data: {
            script,
            orderid: response.brokerResponse?.data?.orderId,
            uniqueorderid: response.brokerResponse?.data?.orderId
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

const sharekhanCancelOrderDTO = (response) => {
    const status = isSuccess(response);
    return angelOneCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse?.message || "Cancel failed",
        errorcode: status ? "" : response?.brokerResponse.data?.errormsg || "UNKNOWN_ERROR",
        data: {
            orderid: response?.brokerResponse.data?.orderId,
            uniqueorderid: response?.brokerResponse.data?.orderId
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

const sharekhanGetHoldingsDTO = (response) => {
    const status = isSuccess(response);
    return angelOneFundAndMarginDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse.data?.message || "Failed to fetch holdings",
        errorcode: status ? "" : response?.brokerResponse.data?.errormsg || "UNKNOWN_ERROR",
        data: mapSharekhanHoldingsToAngelOne(response?.brokerResponse)
    });
};

const mapSharekhanHoldingsToAngelOne = (shResponse = {}) => {
    const holdings = (shResponse.data || []).map(item => {
        const quantity = Number(item.aval ?? 0);
        const avgPrice = Number(item.holdPrice ?? 0);

        return {
            tradingsymbol: `${item.tradingSymbol}-EQ`,
            exchange: item.exchange,
            isin: null,
            t1quantity: 0,
            realisedquantity: Number(item.dp ?? 0),
            quantity,
            authorisedquantity: 0,
            product: "DELIVERY",
            collateralquantity: null,
            collateraltype: null,
            haircut: 0,
            averageprice: avgPrice,
            ltp: 0,
            symboltoken: null,
            close: 0,
            profitandloss: 0,
            pnlpercentage: 0
        };
    });

    const totalInvValue = holdings.reduce(
        (sum, h) => sum + h.quantity * h.averageprice,
        0
    );

    return {
        holdings,
        totalholding: {
            totalholdingvalue: totalInvValue,
            totalinvvalue: totalInvValue,
            totalprofitandloss: 0,
            totalpnlpercentage: 0
        }
    };
};



module.exports = {
    // AngelOne responses
    fundAndMarginResponse,
    gttPlaceOrderResponse,
    gttCancelOrderResponse,
    gttGetOrderResponse,
    orderStatusByIdResponse,
    sharekhanPlaceOrder,
    sharekhanModifyOrder,
    sharekhanCancelOrderDTO,
    sharekhanGetOrdersForDay,
    sharekhanGetTradesForDay,
    sharekhanGetTradesOfOrder,
    sharekhanGetHoldingsDTO
};
