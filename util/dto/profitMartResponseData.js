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
        case "REJECT": return "rejected";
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
        data: success ? rows.map(mapProfitmartOrderToAngelOneDTO) : []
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

    return angelOneFundAndMarginDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(data),
        data: success ? data : {}
    });
};

/* ------------------------------- */
/* Holdings / Portfolio */
/* ------------------------------- */

const profitmartGetAllHoldingsDTO = (response) => {
    const rows = response?.data || [];
    const first = rows[0] || {};
    const statusText = mapProfitmartInitialStatus(first?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    const holdings = success ? rows.map(mapProfitmartHoldingToAngelOneDTO) : [];

    return angelOneGetAllHoldingsDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(first),
        data: {
            holdings,
            totalholding: {
                totalholdingvalue: holdings.reduce((s, h) => s + h.quantity * h.averageprice, 0),
                totalinvvalue: holdings.reduce((s, h) => s + h.quantity * h.averageprice, 0),
                totalprofitandloss: 0,
                totalpnlpercentage: 0
            }
        }
    });
};

const profitmartGetHoldingsDTO = (response) => {
    const rows = response?.data || [];
    const first = rows[0] || {};
    const statusText = mapProfitmartInitialStatus(first?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    return angelOneGetHoldingsDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(first),
        data: success ? rows.map(mapProfitmartHoldingToAngelOneDTO) : []
    });
};

const profitmartGetPortfolioDTO = (response) => {
    const data = response?.data || {};
    const statusText = mapProfitmartInitialStatus(data?.stat);
    const success = isSuccess(response) && statusText === "SUCCESS";

    return angelOnePortfolioDTO({
        status: success,
        message: statusText,
        errorcode: success ? "" : extractProfitmartError(data),
        data: {
            clientcode: data?.clientid,
            name: data?.name,
            email: "",
            mobileno: "",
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

const mapProfitmartHoldingToAngelOneDTO = (h) => {
    const qty = Number(h?.qty || 0);
    const avg = Number(h?.avgprc || 0);

    return {
        tradingsymbol: h?.tsym,
        exchange: getProfitmartExchange(h?.exch),
        isin: "",
        t1quantity: 0,
        realisedquantity: qty,
        quantity: qty,
        authorisedquantity: 0,
        product: "DELIVERY",
        collateralquantity: 0,
        haircut: 0,
        averageprice: avg,
        ltp: 0,
        symboltoken: "",
        close: 0,
        profitandloss: 0,
        pnlpercentage: 0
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
