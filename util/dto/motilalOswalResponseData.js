const {
    angelOnePlaceOrderDTO,
    angelOneModifyOrderDTO,
    angelOneCancelOrderDTO,
    angelOneOrderBookDTO,
    angelOneOrderStatusDTO,
    angelOneFundAndMarginDTO,
    angelOneTradeBookDTO,
    angelOneGetHoldingsDTO,
    angelOnePortfolioDTO
} = require("./baseResponseData");


/* -------------------------------------------------------------------------- */
/* Helpers */
/* -------------------------------------------------------------------------- */

const isSuccess = (response) => {
    const stat = response?.data?.stat || response?.data?.status;
    return stat?.toUpperCase() === "SUCCESS";
};

const extractMotilalError = (data, fallback = "UNKNOWN_ERROR") =>
    (data?.message?.trim() ||
        data?.error?.trim() ||
        data?.errorMessage?.trim()) || fallback;

const mapMotilalInitialStatus = (success) =>
    success ? "SUCCESS" : "FAILED";

const parseMotilalOrderStatus = (status = "") => {
    switch (status.toUpperCase()) {
        case "COMPLETE":
        case "EXECUTED":
        case "TRADED":
            return "complete";
        case "CANCELLED":
            return "cancelled";
        case "CANCEL":
            return "cancelled";
        case "REJECTED":
        case "ERROR":
            return "rejected";
        case "OPEN":
        case "PENDING":
        case "SENT":
        case "CONFIRM":
        case "TRIGGER PENDING":
            return "open";
        case "EXPIRED":
            return "expired";
        default:
            return "unknown";
    }
};

const getMotilalProductType = (prd = "") => {
    switch (prd.toUpperCase()) {
        case "CNC": return "DELIVERY";
        case "MIS": return "INTRADAY";
        case "NRML": return "MARGIN";
        case "MTF": return "MTF";
        default: return "INTRADAY";
    }
};

const getMotilalOrderType = (type = "") => {
    switch (type.toUpperCase()) {
        case "LIMIT": return "LIMIT";
        case "SL": return "STOPLOSS_LIMIT";
        case "SL-M": return "STOPLOSS_MARKET";
        default: return "MARKET";
    }
};

const getTransactionType = (v = "") =>
    ["BUY", "SELL"].includes(v.toUpperCase()) ? v.toUpperCase() : "";

/* -------------------------------------------------------------------------- */
/* Orders */
/* -------------------------------------------------------------------------- */

const motilalPlaceOrderDTO = (response, script = "UNKNOWN") => {
    const data = response?.data || {};
    const success = isSuccess(response);

    return angelOnePlaceOrderDTO({
        status: success,
        message: mapMotilalInitialStatus(success),
        errorcode: success ? "" : extractMotilalError(data),
        data: {
            script,
            orderid: data?.uniqueorderid || "",
            uniqueorderid: data?.uniqueorderid || ""
        }
    });
};

const motilalModifyOrderDTO = (response, orderid = "") => {
    const success = isSuccess(response);
    const data = response?.data || {};

    return angelOneModifyOrderDTO({
        status: success,
        message: mapMotilalInitialStatus(success),
        errorcode: success ? "" : extractMotilalError(data),
        data: { orderid, uniqueorderid: orderid }
    });
};

const motilalCancelOrderDTO = (response, orderid = "") => {
    const success = isSuccess(response);
    const data = response?.data || {};

    return angelOneCancelOrderDTO({
        status: success,
        message: mapMotilalInitialStatus(success),
        errorcode: success ? "" : extractMotilalError(data),
        data: { orderid, uniqueorderid: orderid }
    });
};

/* -------------------------------------------------------------------------- */
/* Holdings */
/* -------------------------------------------------------------------------- */

const motilalGetHoldingsDTO = (response, ltpMap = {}) => {
    const rows = Array.isArray(response?.data?.data)
        ? response.data.data
        : [];

    const success = isSuccess(response);

    return angelOneGetHoldingsDTO({
        status: success,
        message: mapMotilalInitialStatus(success),
        errorcode: success ? "" : extractMotilalError(response?.data),
        data: success
            ? rows.map(h =>
                mapMotilalHoldingToAngelOneDTO(
                    h,
                    ltpMap[h?.nsesymboltoken || h?.bsescripcode]
                )
            )
            : []
    });
};

/* -------------------------------------------------------------------------- */
// /* Portfolio */Profile 
/* -------------------------------------------------------------------------- */

const motilalGetPortfolioDTO = (response) => {
    const rootData = response?.data || {};
    const data = rootData?.data || {};
    const success = isSuccess(response);

    return angelOnePortfolioDTO({
        status: success,
        message: mapMotilalInitialStatus(success),
        errorcode: success ? "" : extractMotilalError(rootData),
        data: {
            clientcode: data?.clientcode || "",
            name: data?.name || "",
            email: data?.email || null,
            mobileno: data?.mobileno || null,
            exchanges: (data?.exchanges || []).map(e => e.toLowerCase()),
            products: (data?.products || []).map(p => p.toLowerCase()),
            lastlogintime: "",
            broker: "MOTILAL"
        }
    });
};

const motilalGetProfileDTO = (response) => {
    const data = response?.data || {};
    const success = isSuccess(response);

    return angelOnePortfolioDTO({
        status: success,
        message: success ? "SUCCESS" : data?.message || "Failed to fetch profile",
        errorcode: success ? "" : extractMotilalError(data),
        data: mapMotilalProfileToAngelOneDTO(data?.data),
    });
};


/* -------------------------------------------------------------------------- */
/* Order Book / Trade Book */
/* -------------------------------------------------------------------------- */

const motilalGetOrdersBookDTO = (response) => {
    const rows = Array.isArray(response?.data?.data)
        ? response.data.data
        : [];

    const success = isSuccess(response);

    return angelOneOrderBookDTO({
        status: success,
        message: mapMotilalInitialStatus(success),
        errorcode: success ? "" : extractMotilalError(response?.data),
        data: success ? rows.map(mapMotilalOrderBookToAngelOneDTO) : []
    });
};

const motilalGetTradeBookDTO = (response) => {
    const rows = Array.isArray(response?.data?.data)
        ? response.data.data
        : [];

    const success = isSuccess(response);

    return angelOneTradeBookDTO({
        status: success,
        message: mapMotilalInitialStatus(success),
        errorcode: success ? "" : extractMotilalError(response?.data),
        data: success ? rows.map(mapMotilalTradeToAngelOneDTO) : []
    });
};

/* -------------------------------------------------------------------------- */
/* Order Details */
/* -------------------------------------------------------------------------- */


const motilalGetOrderDetailsDTO = (response, orderId) => {
    const rows = Array.isArray(response?.data?.data)
        ? response.data.data
        : [];

    const order = rows.find(
        o => o?.uniqueorderid === orderId || o?.orderid === orderId
    );

    if (!order) {
        return {
            status: false,
            message: "FAILED",
            errorcode: "ORDER_NOT_FOUND",
            data: {}
        };
    }

    return angelOneOrderStatusDTO({
        status: true,
        message: "SUCCESS",
        errorcode: "",
        data: mapMotilalOrderToAngelOneDTO(order)
    });
};

/* -------------------------------------------------------------------------- */
/* Funds & Margin */
/* -------------------------------------------------------------------------- */

const motilalFundAndMarginDTO = (response) => {
    const data = response?.data || {};
    const success = isSuccess(response);
    const amount = Number(data?.amount || 0);

    return angelOneFundAndMarginDTO({
        status: success,
        message: mapMotilalInitialStatus(success),
        errorcode: success ? "" : extractMotilalError(data),
        data: {
            net: amount,
            availablecash: amount,
            utilisedmargin: 0,
            totalmargin: amount
        }
    });
};


const motilalFundAndMarginDTOF = (response) => {

    const rows = response?.data || [];

    const success = response?.status === "SUCCESS";

    const getAmount = (srno) => {
        const item = rows.find(r => r.srno === srno);
        return item ? Number(item.amount) : 0;
    };

    return angelOneFundAndMarginDTO({
        status: success,
        message: success ? "SUCCESS" : "FAILED",
        errorcode: success ? "" : response?.errorcode || "UNKNOWN_ERROR",
        data: {
            net: getAmount(100),
            availablecash: getAmount(201),
            availablelimitmargin: getAmount(101),
            collateral: getAmount(220),
            utilisedmargin: getAmount(300),
            utilisedspan: getAmount(322),
            utilisedexposure: getAmount(323),
            m2munrealized: getAmount(422),
            m2mrealized: getAmount(423),
            totalmargin: getAmount(200)
        }
    });
};


/* -------------------------------------------------------------------------- */
/* Mappers */
/* -------------------------------------------------------------------------- */


const mapMotilalHoldingToAngelOneDTO = (h = {}, ltp = 0) => {
    const qty = Number(h?.dpquantity || 0);
    const avg = Number(h?.buyavgprice || 0);
    const price = Number(ltp || 0);

    return {
        isin: h?.scripisinno || "",
        tradingsymbol: h?.scripname || "",
        exchange: h?.exchange || (h?.nsesymboltoken ? "NSE" : "BSE"),
        symboltoken: String(h?.nsesymboltoken || h?.bsescripcode || ""),
        quantity: qty,
        t1quantity: Number(h?.blockedquantity || 0),
        collateralquantity: Number(h?.collateralquantity || 0),
        averageprice: avg,
        ltp: price,
        pnl: Number(((price - avg) * qty).toFixed(2))
    };
};


const mapMotilalOrderBookToAngelOneDTO = (o = {}) => {
    const totalQty = Number(o?.orderqty || 0);
    const filledQty = Number(o?.totalqtytraded || 0);

    return {
        symboltoken: o?.symboltoken,
        orderid: o?.orderid || "",
        uniqueorderid: o?.uniqueorderid || "",
        tradingsymbol: o?.symbol || "",
        exchange: o?.exchange || "",
        transactiontype: getTransactionType(o?.buyorsell),
        ordertype: getMotilalOrderType(o?.ordertype),
        producttype: getMotilalProductType(o?.producttype),
        price: String(o?.price || 0),
        quantity: String(totalQty),
        filledshares: String(filledQty),
        unfilledshares: String(Math.max(totalQty - filledQty, 0)),
        status: parseMotilalOrderStatus(o?.orderstatus),
        orderstatus: parseMotilalOrderStatus(o?.orderstatus),
        ordertime: o?.recordinserttime || ""
    };
};

const mapMotilalTradeToAngelOneDTO = (t = {}) => {

    console.log("TT__________",t);
    
    return ({
        exchange: t.exchange || "NSE",
        producttype:
            t.producttype === "NORMAL" ? "DELIVERY" : t.producttype,
        tradingsymbol: t.symbol
            ? `${t.symbol}-EQ`
            : "",
        instrumenttype: t.instrumenttype || "",
        symbolgroup: t.series || "EQ",
        strikeprice: String(t.strikeprice ?? -1),
        optiontype: t.optiontype === "XX" ? "" : t.optiontype,
        expirydate: t.expirydate || "",
        marketlot: String(t.lotsize ?? 1),
        precision: String(t.precision ?? 2),
        multiplier: String(t.multiplier ?? -1),
        tradevalue: t.tradevalue,
        transactiontype:
            t.buyorsell?.toUpperCase() === "SELL" ? "SELL" : "BUY",
        fillprice: t.tradeprice,
        fillsize: String(t.tradeqty),
        orderid: t.uniqueorderid,
        fillid: t.tradeno || "",
        filltime: "00:00:00",
    })
};

const mapMotilalOrderToAngelOneDTO = (o = {}) => ({
    orderid: o?.uniqueorderid || "",
    uniqueorderid: o?.uniqueorderid || "",
    exchange: o?.exchange || "",
    tradingsymbol: o?.symbol || "",
    transactiontype: getTransactionType(o?.buyorsell),
    price: Number(o?.price || 0),
    quantity: Number(o?.orderqty || 0),
    filledquantity: Number(o?.totalqtytraded || 0),
    status: parseMotilalOrderStatus(o?.orderstatus),
    ordertime: o?.recordinserttime || ""
});

const mapMotilalProfileToAngelOneDTO = (motilalData = {}) => {
    return {
        clientcode: motilalData.clientcode || "",
        name: motilalData.name || "",
        email: "",
        mobileno: "",
        exchanges: motilalData.exchanges || [],
        products: motilalData.products || [],
        lastlogintime: "",
        broker: "MOTILAL",
    };
};


/* -------------------------------------------------------------------------- */
/* Exports */
/* -------------------------------------------------------------------------- */

module.exports = {
    motilalGetProfileDTO,
    motilalPlaceOrderDTO,
    motilalModifyOrderDTO,
    motilalCancelOrderDTO,
    motilalGetHoldingsDTO,
    motilalGetPortfolioDTO,
    motilalGetOrdersBookDTO,
    motilalGetTradeBookDTO,
    motilalGetOrderDetailsDTO,
    motilalFundAndMarginDTO,
    motilalFundAndMarginDTOF
};







