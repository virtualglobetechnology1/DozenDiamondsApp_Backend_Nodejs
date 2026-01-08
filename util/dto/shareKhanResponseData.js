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
    angelOneGTTGetOrderDTO,
    angelOneTradeBookDTO,
    angelOneGetAllHoldingsDTO,
    angelOneGetHoldingsDTO,
    angelOnePortfolioDTO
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
        case "AfterHour": return "open";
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
            net: (convertToCurrency(equityMargin?.currentCashBalance || 0) + convertToCurrency(equityMargin?.nonCashLimit || 0)).toString() ?? "0",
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
        message: status ? "SUCCESS" : response?.brokerResponse.data?.message || "rejected",
        errorcode: status ? "" : response?.brokerResponse.data?.errormsg || "UNKNOW_ERROR",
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

const getTradeBookResponse = (response) => {
    const status = isSuccess(response);
    const data = response?.brokerResponse?.data;

    if (!status || !data) {
        return angelOneTradeBookDTO({
            status: false,
            message: response?.brokerResponse?.message || "rejected",
            errorcode: response?.brokerResponse?.errorMsg || "UNKNOWN_ERROR",
            data: []
        });
    }

    const fillQty = convertToCurrency(data.execQty || 0);
    const fillPrice = convertToCurrency(data.execPrice || 0);
    const tradeValue = (fillQty * fillPrice).toFixed(2);

    return angelOneTradeBookDTO({
        status: true,
        message: "SUCCESS",
        errorcode: "",
        data: [{
            exchange: data.exchange === "NC" ? "NSE" :"BSE",
            producttype:  "DELIVERY",
            tradingsymbol: `${data.tradingSymbol}-EQ` || "",
            instrumenttype: data.instrumentType || "",
            symbolgroup: data.segment || "EQ",
            strikeprice: data.strikePrice || "-1",
            optiontype: data.optionType || "",
            expirydate: data.expiryDate || "",
            marketlot: "1",
            precision: "2",
            multiplier: "-1",
            tradevalue: tradeValue,
            transactiontype: data.buySell === "B" ? "BUY" : "SELL",
            fillprice: fillPrice.toFixed(2),
            fillsize: fillQty.toString(),
            orderid: data.orderId || "",
            fillid: data.exchOrderId || "",
            filltime: data.exchDateTime
                ? data.exchDateTime.split(" ")[1]?.split(".")[0]
                : ""
        }]
    });
};
const getOrderBookBookResponse = (response) => {
    const status = isSuccess(response);
    return angelOneOrderBookDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse?.data?.message || "rejected",
        errorcode: status ? "" : response?.brokerResponse?.data?.errormsg || "UNKNOWN_ERROR",
        data: response.brokerResponse.data.map(mapSharekhanOrderToAngelOneDTO),
    })
};

const mapSharekhanStatus = (status) => {
    switch (status) {
        case "FullyExecuted":
            return "complete";
        case "Cancelled":
            return "cancelled";
        case "Rejected":
            return "rejected";
        case "Open":
            return "open";
        case "AfterHour":
            return "open";
        default:
            return status.toLowerCase();
    }
};


const mapSharekhanOrderToAngelOneDTO = (order) => {
    const filledQty = Number(order.execQty || 0);
    const totalQty = Number(order.orderQty || 0);

    return {
        variety: "NORMAL",
        ordertype: order.priceType?.toUpperCase() || LIMIT,
        producttype: "INTRADAY", // or DELIVERY based on your logic
        duration: "DAY",
        price: String(order.orderPrice || "0"),
        triggerprice: "0",
        quantity: String(totalQty),
        disclosedquantity: "0",
        squareoff: "0",
        stoploss: "0",
        trailingstoploss: "0",
        tradingsymbol: `${order.tradingSymbol}-EQ`,
        transactiontype: order.buySell === "B" ? "BUY" : "SELL",
        exchange: order.exchange === "NC" ? "NSE" : "BSE",
        symboltoken: order.scripCode || null,
        instrumenttype: "",
        strikeprice: "-1",
        optiontype: "",
        expirydate: "",
        lotsize: "1",
        cancelsize: String(filledQty),
        averageprice: String(order.execPrice || "0"),
        filledshares: String(filledQty),
        unfilledshares: String(totalQty - filledQty),
        orderid: order.orderId,
        text: order.errorMsg || "",
        status: mapSharekhanStatus(order.orderStatus),
        orderstatus: mapSharekhanStatus(order.orderStatus),
        updatetime: order.lastModTime,
        exchtime: order.lastModTime,
        exchorderupdatetime: order.lastModTime,
        fillid: "",
        filltime: "",
        parentorderid: "",
        uniqueorderid: order.orderId,
        exchangeorderid: order.orderId,
    };
};




const orderStatusByIdResponse = (response) => {
    const status = isSuccess(response);
    return angelOneOrderStatusDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse?.data?.message || "Failed to fetch order status",
        errorcode: status ? "" : response?.brokerResponse?.data?.errormsg || "ORDER_STATUS_EXCEPTION",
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
            text: response?.brokerResponse?.data?.errormsg || "",
            status: parseOrderStatus(response?.brokerResponse?.data?.orderStatus),
            orderstatus: parseOrderStatus(response?.brokerResponse?.data?.orderStatus),
            exchtime: (response?.brokerResponse?.data?.exchDateTime),
            updatetime: (response?.brokerResponse?.data?.updateDate),
            uniqueorderid: response?.brokerResponse?.data?.uniqueorderid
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
        message: status ? "SUCCESS" : response?.brokerResponse?.data?.message || "Order failed",
        errorcode: status ? "" : response?.brokerResponse?.data?.errormsg || "UNKNOWN_ERROR",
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

const sharekhanGetAllHoldingsDTO = (response) => {
    const status = isSuccess(response);
    return angelOneGetAllHoldingsDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse.data?.message || "Failed to fetch holdings",
        errorcode: status ? "" : response?.brokerResponse?.data?.errormsg || "UNKNOWN_ERROR",
        data: mapSharekhanAllHoldingsToAngelOne(response?.brokerResponse)
    });
};

const mapSharekhanAllHoldingsToAngelOne = (shResponse = {}) => {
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

const sharekhanGetHoldingsDTO = (response) => {
    const status = isSuccess(response);
    return angelOneGetHoldingsDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse.data?.message || "Failed to fetch holdings",
        errorcode: status ? "" : response?.brokerResponse?.data?.errormsg || "UNKNOWN_ERROR",
        data: response?.brokerResponse?.data?.map(mapSharekhanHoldingToAngelOneDTO) || [],
    });
};

const mapSharekhanHoldingToAngelOneDTO = (holding) => {
    const receivableQty = Number(holding.receivable || 0);
    const availableQty = Number(holding.aval || 0);

    return {
        tradingsymbol: `${holding.tradingSymbol}-EQ`,
        exchange: holding.exchange,
        isin: "",
        t1quantity: receivableQty,
        realisedquantity: availableQty,
        quantity: receivableQty + availableQty,
        authorisedquantity: Number(holding.dp || 0),
        product: "DELIVERY",
        collateralquantity: Number(holding.pledge || 0),
        collateraltype: null,
        haircut: 0,
        averageprice: Number(holding.holdPrice || 0),
        ltp: 0,
        symboltoken: "",
        close: 0,
        profitandloss: 0,
        pnlpercentage: 0,
    };
};

const sharekhanGetPortfolioDTO = (response) => {
    const status = isSuccess(response);
    return angelOnePortfolioDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse?.data?.message || "Failed to fetch holdings",
        errorcode: status ? "" : response?.brokerResponse?.data?.errormsg || "UNKNOWN_ERROR",
        data: mapSharekhanPortfolioToAngelOneDTO(response?.brokerResponse?.data),
    });
};

const mapSharekhanPortfolioToAngelOneDTO = (sharekhanData) => {
    return {
        clientcode: sharekhanData.customerId,
        name: sharekhanData.fullName,
        email: "",
        mobileno: "",
        exchanges: (sharekhanData.exchanges || []).map(mapSharekhanExchange),
        products: [],
        lastlogintime: "",
        broker: sharekhanData.broker,
    };
};

const mapSharekhanExchange = (ex) => {
    switch (ex) {
        case "NC": return "nse_cm";
        case "BC": return "bse_cm";
        default: return ex.toLowerCase();
    }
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
    sharekhanGetAllHoldingsDTO,
    getTradeBookResponse,
    getOrderBookBookResponse,
    sharekhanGetHoldingsDTO,
    sharekhanGetPortfolioDTO
};
