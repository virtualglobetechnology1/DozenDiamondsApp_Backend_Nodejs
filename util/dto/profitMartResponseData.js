const { convertToUnits, convertToCurrency } = require("../../controllers/reuse/conversion");
const {
    angelOnePlaceOrderDTO,
    angelOneModifyOrderDTO,
    angelOneCancelOrderDTO,
    angelOneOrderBookDTO,
    angelOneOrderStatusDTO,
    angelOneFundAndMarginDTO,
    angelOneGTTPlaceOrderDTO,
    angelOneGTTModifyOrderDTO,
    angelOneGTTCancelOrderDTO,
    angelOneTradeBookDTO,
    angelOneGetAllHoldingsDTO,
    angelOneGetHoldingsDTO,
    angelOnePortfolioDTO
} = require("./baseResponseData");

/* ------------------------------- */
/* Helpers */
/* ------------------------------- */

const isSuccess = (response) => response?.status === 200;

const extractProfitmartError = (data, fallback = "UNKNOWN_ERROR") =>
    data?.emsg || data?.message || fallback;

const mapProfitmartInitialStatus = (status) => {
    switch (status) {
        case "Ok": return "SUCCESS";
        case "Not_Ok": return "FAILED";
        default: return "UNKNOWN";
    }
};

const parseProfitmartOrderStatus = (status) => {
    switch (status) {
        case "COMPLETE": return "complete";
        case "CANCELLED": return "cancelled";
        case "REJECTED": return "rejected";
        case "PENDING": return "open";
        case "OPEN": return "open";
        default: return "unknown";
    }
};

const getProfitmartExchange = (exchange) => {
    switch (exchange) {
        case "NSE": return "NSE";
        case "BSE": return "BSE";
        case "NFO": return "NSE_FO";
        case "MCX": return "MCX";
        case "CDS": return "CDS";
        case "BFO": return "BSE_FO";
        case "BCD": return "BCD";
        default: return "UNKNOWN";
    }
};

const getProfitmartProductType = (prd) => {
    switch (prd) {
        case "C": return "DELIVERY";
        case "I": return "INTRADAY";
        case "M": return "MARGIN";
        case "H": return "COVER";
        case "B": return "BRACKET";
        case "F": return "MTF";
        default: return "INTRADAY";
    }
};

/* ------------------------------- */
/* Orders */
/* ------------------------------- */

const profitmartPlaceOrder = (response, script = "UNKNOWN") => {
    const data = response?.data || {};
    const statusText = mapProfitmartInitialStatus(data?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    return angelOnePlaceOrderDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(data),
        data: {
            script,
            orderid: data?.norenordno || "",
            uniqueorderid: data?.norenordno || ""
        }
    });
};


const profitmartModifyOrder = (response) => {
    const data = response?.data || {};
    const statusText = mapProfitmartInitialStatus(data?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    return angelOneModifyOrderDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(data),
        data: {
            orderid: data?.result || "",
            uniqueorderid: data?.result || ""
        }
    });
};

const profitmartCancelOrder = (response) => {
    const data = response?.data || {};
    const statusText = mapProfitmartInitialStatus(data?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    return angelOneCancelOrderDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(data),
        data: {
            orderid: data?.result || "",
            uniqueorderid: data?.result || ""
        }
    });
};

/* ------------------------------- */
/* Order Book / Status / Trades */
/* ------------------------------- */

const profitmartGetOrdersForDay = (response) => {
    const rows = response?.data || [];
    const first = rows[0] || {};
    const statusText = mapProfitmartInitialStatus(first?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    return angelOneOrderBookDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(first),
        data: success ? rows.map(mapProfitmartOrderBookToAngelOneDTO) : []
    });
};

const PROFITMART_STATUS_PRIORITY = {
    COMPLETE: 4,
    CANCELLED: 4,
    REJECTED: 4,
    OPEN: 3,
    PENDING: 2
};

const getPriorityOrderByOrderId = (orders, orderId) => {
    const filtered = orders.filter(
        o => o.norenordno == orderId
    );

    if (!filtered.length) return {};

    return filtered.reduce((best, current) => {
        const bestPriority =
            PROFITMART_STATUS_PRIORITY[best.status] || 0;
        const currentPriority =
            PROFITMART_STATUS_PRIORITY[current.status] || 0;

        return currentPriority > bestPriority ? current : best;
    });
};

const profitmartGetOrderHistoryById = (response, orderId) => {
    const rows = response?.data || [];
    const first = rows[0] || {};
    const statusText = mapProfitmartInitialStatus(first?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";
    const filteredOrder = getPriorityOrderByOrderId(rows, orderId);
    return angelOneOrderStatusDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(first),
        data: success ? rows.map(mapProfitmartOrderToAngelOneDTO) : []
    });
};

const profitmartGetOrderDetails = (response, orderId) => {
    const rows = response?.data || [];
    const first = rows[0] || {};
    const statusText = mapProfitmartInitialStatus(first?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";
    const filteredOrder = getPriorityOrderByOrderId(rows, orderId);
    return angelOneOrderStatusDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(first),
        data: success ? mapProfitmartOrderToAngelOneDTO(filteredOrder) : {}
    });
};

const profitmartGetTradeReport = (response) => {
    const rows = response?.data || [];
    const first = rows[0] || {};
    const statusText = mapProfitmartInitialStatus(first?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    return angelOneTradeBookDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(first),
        data: success ? rows.map(mapProfitmartTradeToAngelOneDTO) : []
    });
};

/* ------------------------------- */
/* Funds / Margin */
/* ------------------------------- */

const profitmartGetLimits = (response) => {
    const data = response?.data || {};
    const statusText = mapProfitmartInitialStatus(data?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    if (!success) {
        return angelOneFundAndMarginDTO({
            status: false,
            message: statusText,
            errorcode: extractProfitmartError(data),
            data: {
                net: "0.00",
                availablecash: "0.00",
                availableintradaypayin: "0.00",
                availablelimitmargin: "0.00",
                collateral: "0.00",
                m2munrealized: "0.00",
                m2mrealized: "0.00",
                utiliseddebits: "0.00",
                utilisedspan: "0.00",
                utilisedoptionpremium: "0.00",
                utilisedholdingsales: "0.00",
                utilisedexposure: "0.00",
                utilisedturnover: "0.00",
                utilisedpayout: "0.00"
            }
        });
    }   
    
    const cash = convertToCurrency(data.cash || 0);
    const blockedAmount = convertToCurrency(data.blk_amt || 0);

    return angelOneFundAndMarginDTO({
        status: true,
        message: statusText,
        errorcode: "",
        data: {
            net: cash.toFixed(2),
            availablecash: (cash - blockedAmount).toFixed(2),
            availableintradaypayin: convertToCurrency(data.daycash || 0).toFixed(2),
            availablelimitmargin: convertToCurrency(data.turnoverlmt || 0).toFixed(2),
            collateral: convertToCurrency(data.brkcollamt || 0).toFixed(2),

            // Not provided by Profitmart in this API
            m2munrealized: "0.00",
            m2mrealized: "0.00",

            utiliseddebits: blockedAmount.toFixed(2),
            utilisedspan: "0.00",
            utilisedoptionpremium: "0.00",
            utilisedholdingsales: "0.00",
            utilisedexposure: "0.00",
            utilisedturnover: "0.00",
            utilisedpayout: convertToCurrency(data.payout || 0).toFixed(2)
        }
    })
    
};

/* ------------------------------- */
/* Holdings / Portfolio */
/* ------------------------------- */

const profitmartGetAllHoldingsDTO = (response, ltpMap = {}) => {
    const rows = Array.isArray(response?.data) ? response.data : [];

    // Profitmart: empty array = SUCCESS
    const success = isSuccess(response);

    const holdings = success
        ? rows.map(h => mapProfitmartHoldingToAngelOneDTO(h, ltpMap))
        : [];

    return angelOneGetAllHoldingsDTO({
        status: success,
        message: success ? "SUCCESS" : "FAILED",
        errorcode: success ? "" : extractProfitmartError(rows[0]),
        data: {
            holdings,
            totalholding: {
                totalholdingvalue: 0,
                totalinvvalue: 0,
                totalprofitandloss: 0,
                totalpnlpercentage: 0
            }
        }
    });
};



const profitmartGetHoldingsDTO = (response, ltpMap = {}) => {
    const rows = Array.isArray(response?.data) ? response.data : [];

    // Profitmart rule:
    // [] OR [{ stat: "Ok" }] => SUCCESS
    const success = isSuccess(response) &&
        (rows.length === 0 || rows.some(r => r?.stat === "Ok"));

    const data = success
        ? rows.map(h =>
            mapProfitmartHoldingToAngelOneDTO(
                h,
                ltpMap[h?.exch_tsym?.[0]?.token]
            )
        )
        : [];

    return angelOneGetHoldingsDTO({
        status: success,
        message: success ? "SUCCESS" : "FAILED",
        errorcode: success ? "" : extractProfitmartError(rows[0]),
        data
    });
};

const profitmartGetPortfolioDTO = (response) => {
    const data = response.data || {};
    const statusText = "SUCCESS";
    const success = isSuccess(response);

    console.log(angelOnePortfolioDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(data),
        data: {
            clientcode: data?.userId,
            name: data?.fullName,
            email: data.email,
            mobileno: data.mobileno,
            exchanges: (data?.exchanges || []).map(e => e.toLowerCase()),
            products: [],
            lastlogintime: "",
            broker: "PROFITMART"
        }
    }));
    
    return angelOnePortfolioDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(data),
        data: {
            clientcode: data?.userId,
            name: data?.fullName,
            email: data.email,
            mobileno: data.mobileno,
            exchanges: (data?.exchanges || []).map(e => e.toLowerCase()),
            products: [],
            lastlogintime: "",
            broker: "PROFITMART"
        }
    });
};

/* ------------------------------- */
/* GTT */
/* ------------------------------- */

const profitmartGttPlaceOrder = (response, script = "UNKNOWN") => {
    const data = response?.data || {};
    const statusText = mapProfitmartInitialStatus(data?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    return angelOneGTTPlaceOrderDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(data),
        data: {
            script,
            orderid: data?.norenordno || ""
        }
    });
};

const profitmartGttModifyOrder = (response) => {
    const data = response?.data || {};
    const statusText = mapProfitmartInitialStatus(data?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    return angelOneGTTModifyOrderDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(data),
        data: {
            orderid: data?.result || ""
        }
    });
};

const profitmartGttCancelOrder = (response) => {
    const data = response?.data || {};
    const statusText = mapProfitmartInitialStatus(data?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    return angelOneGTTCancelOrderDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(data),
        data: {
            orderid: data?.result || ""
        }
    });
};

/* ------------------------------- */
/* Mappers */
/* ------------------------------- */

const mapProfitmartOrderToAngelOneDTO = (order) => {
    const filledQty = Number(order?.fillshares || 0);
    const totalQty = Number(order?.qty || 0);

    return {
        variety: "NORMAL",
        ordertype: order?.prctyp || "",
        producttype: getProfitmartProductType(order?.prd),
        duration: "DAY",
        price: String(order?.prc || "0"),
        triggerprice: String(order?.trgprc || "0"),
        quantity: String(totalQty),
        disclosedquantity: "0",
        tradingsymbol: order?.tsym,
        transactiontype: order?.trantype === "B" ? "BUY" : "SELL",
        exchange: getProfitmartExchange(order?.exch),
        symboltoken: order?.token,
        averageprice: String(order?.avgprc || "0"),
        filledshares: String(filledQty),
        unfilledshares: String(totalQty - filledQty),
        orderid: order?.norenordno,
        status: parseProfitmartOrderStatus(order?.status),
        orderstatus: parseProfitmartOrderStatus(order?.status),
        updatetime: order?.updtime,
        exchtime: order?.exchtime,
        uniqueorderid: order?.norenordno
    };
};

const parseProfitmartOrderStatusForOrderBook = (status) => {
    if (!status) return "unknown";
    status = status.toUpperCase();
    switch (status) {
        case "COMPLETE":
            return "complete";
        case "CANCELLED":
            return "cancelled";
        case "REJECT":
        case "REJECTED":
            return "rejected";
        case "PENDING":
        case "OPEN":
            return "open";
        default:
            return "unknown";
    }
};


const mapProfitmartOrderBookToAngelOneDTO = (order) => {
    const filledQty = Number(order?.fillshares || 0);
    const totalQty = Number(order?.qty || 0);

    return {
        variety: "NORMAL",
        ordertype: order?.prctyp || "",
        producttype: getProfitmartProductType(order?.prd),
        duration: "DAY",
        price: String(order?.prc || "0"),
        triggerprice: String(order?.trgprc || "0"),
        quantity: String(totalQty),
        disclosedquantity: "0",
        tradingsymbol: order?.tsym,
        transactiontype: order?.trantype === "B" ? "BUY" : "SELL",
        exchange: getProfitmartExchange(order?.exch),
        symboltoken: order?.token,
        averageprice: String(order?.avgprc || "0"),
        filledshares: String(filledQty),
        unfilledshares: String(totalQty - filledQty),
        orderid: order?.norenordno,
        status: parseProfitmartOrderStatusForOrderBook(order?.status),
        orderstatus: parseProfitmartOrderStatusForOrderBook(order?.status),
        updatetime: order?.updtime,
        exchtime: order?.exchtime,
        uniqueorderid: order?.norenordno
    };
};

const mapProfitmartTradeToAngelOneDTO = (trade) => {
    const qty = convertToCurrency(trade?.flqty || 0);
    const price = convertToCurrency(trade?.flprc || 0);

    return {
        exchange: getProfitmartExchange(trade?.exch),
        producttype: getProfitmartProductType(trade?.prd),
        tradingsymbol: trade?.tsym,
        tradevalue: (qty * price).toFixed(2),
        transactiontype: trade?.trantype === "B" ? "BUY" : "SELL",
        fillprice: price.toFixed(2),
        fillsize: qty.toString(),
        orderid: trade?.norenordno,
        fillid: trade?.flid,
        filltime: trade?.exch_tm
    };
};

const mapProfitmartHoldingToAngelOneDTO = (h, ltpMap = {}) => {
    const scrip = h?.exch_tsym?.[0] || {};

    const qty = convertToCurrency(h?.holdqty || 0);
    const usedQty = convertToCurrency(h?.usedqty || 0);
    const avg = convertToCurrency(h?.upldprc || 0);

    const ltp = convertToCurrency(ltpMap?.[scrip.token]?.ltp || 0);
    const close = convertToCurrency(ltpMap?.[scrip.token]?.close || 0);

    const invValue = qty * avg;
    const curValue = qty * ltp;
    const pnl = ltp ? curValue - invValue : 0;
    const pnlPct = invValue ? (pnl / invValue) * 100 : 0;

    return {
        tradingsymbol: scrip.tsym,
        exchange: getProfitmartExchange(scrip.exch),
        isin: "",
        t1quantity: 0,
        realisedquantity: qty - usedQty,
        quantity: qty,
        authorisedquantity: usedQty,
        product: "DELIVERY",
        collateralquantity: convertToCurrency(h?.colqty || 0),
        collateraltype: null,
        haircut: 0,
        averageprice: convertToCurrency(avg.toFixed(2)),
        ltp: convertToCurrency(ltp.toFixed(2)),
        symboltoken: scrip.token,
        close: convertToCurrency(close.toFixed(2)),
        profitandloss: convertToCurrency(pnl.toFixed(2)),
        pnlpercentage: convertToCurrency(pnlPct.toFixed(2))
    };
};

/* ------------------------------- */
/* Exports */
/* ------------------------------- */

module.exports = {
    profitmartPlaceOrder,
    profitmartModifyOrder,
    profitmartCancelOrder,
    profitmartGetOrdersForDay,
    profitmartGetOrderHistoryById,
    profitmartGetTradeReport,
    profitmartGetLimits,
    profitmartGetAllHoldingsDTO,
    profitmartGetHoldingsDTO,
    profitmartGetPortfolioDTO,
    profitmartGttPlaceOrder,
    profitmartGttModifyOrder,
    profitmartGttCancelOrder,
    profitmartGetOrderDetails
};
