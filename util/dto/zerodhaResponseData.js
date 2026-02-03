
const {
    angelOnePlaceOrderDTO,
    angelOneModifyOrderDTO,
    angelOneCancelOrderDTO,
    angelOneOrderBookDTO,
    angelOneTradeBookDTO,
    angelOneGetHoldingsDTO,
    angelOnePortfolioDTO,
    angelOneFundAndMarginDTO,
    angelOneOrderStatusDTO
} = require("./baseResponseData");

/* ---------------------------------- */
/* Helpers */
/* ---------------------------------- */

const isSuccess = (response) => response ? true : false;

const parseZerodhaOrderStatus = (status = "") => {
    switch (status.toUpperCase()) {
        case "COMPLETE": return "complete";
        case "PARTIAL": return "partial";
        case "CANCELLED": return "cancelled";
        case "REJECTED": return "rejected";
        case "OPEN":
        case "TRIGGER PENDING":
            return "open";
        default:
            return "rejected";
    }
};

const mapZerodhaInitialStatus = (status = "") => {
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
        case "BSE":
        case "NFO":
        case "BFO":
        case "MCX":
            return exchange;
        default:
            return "UNKNOWN";
    }
};

/* ---------------------------------- */
/* Orders */
/* ---------------------------------- */

const zerodhaPlaceOrderResponseDTO = (response, script = "UNKNOWN") => {
    const data = response || {};
    const initialStatus = mapZerodhaInitialStatus(data?.status);
    const success = isSuccess(response);
    console.log("response", response);

    return angelOnePlaceOrderDTO({
        status: success,
        message: data ? "SUCCESS" : "FAILED",
        errorcode: success ? "" : "ZRD_ERR",
        data: {
            script,
            orderid: data?.order_id || "",
            uniqueorderid: data?.order_id || ""
        }
    });
};

const zerodhaModifyOrderResponseDTO = (response, orderid = "") => {
    const data = response || {};
    const initialStatus = mapZerodhaInitialStatus(data?.status);
    const success = isSuccess(response) && initialStatus !== "REJECTED";
    const finalOrderId = orderid || data?.order_id || "";

    return angelOneModifyOrderDTO({
        status: success,
        message: initialStatus,
        errorcode: success ? "" : "ZRD_MOD_ERR",
        data: {
            orderid: finalOrderId,
            uniqueorderid: finalOrderId
        }
    });
};


const zerodhaGetOrderDetailsResponseDTO = (response, orderid = "") => {
    const data = response || {};
    const status = data ? true : false;

    return angelOneOrderStatusDTO({
        status,
        message: status ? "SUCCESS" : response?.brokerResponse?.data?.message || "Failed to fetch order status",
        errorcode: status ? "" : response?.brokerResponse?.data?.errormsg || "ORDER_STATUS_EXCEPTION",
        data: status ? {
            variety: "",
            ordertype: "",
            producttype: "",
            duration: "",
            price: response?.price,
            triggerprice: 0,
            quantity: String(response?.quantity),
            disclosedquantity: "0",
            tradingsymbol: response?.tradingsymbol,
            exchange: response?.exchange == "NSE" ? "NSE" : "BSE",
            symboltoken: String(response?.instrument_token),
            averageprice: response?.average_price,
            filledshares: String(response?.filled_quantity),
            unfilledshares: String(response?.pending_quantity),
            orderid: String(response?.order_id),
            text: response?.errormsg || "",
            status: parseZerodhaOrderStatus(response?.status),
            orderstatus: parseZerodhaOrderStatus(response?.status),
            exchtime: (response?.exchange_timestamp),
            updatetime: (response?.exchange_update_timestamp),
            uniqueorderid: response?.order_id
        } : {}
    });
};

const zerodhaCancelOrderResponseDTO = (response, orderid = "") => {
    const data = response ? response : {};
    const success = response ? true : false;
    const initialStatus = mapZerodhaInitialStatus(data?.status);
    const finalOrderId = orderid || data?.order_id || "";
    return angelOneCancelOrderDTO({
        status: success,
        message: initialStatus,
        errorcode: success ? "" : "ZRD_CAN_ERR",
        data: {
            orderid: finalOrderId,
            uniqueorderid: finalOrderId
        }
    });
};

/* ---------------------------------- */
/* Order Book / Trades */
/* ---------------------------------- */

const zerodhaGetOrdersBookResponseDTO = (response) => {
    const rows = Array.isArray(response) ? response : [];
    const success = Array.isArray(response) ? true : false;

    return angelOneOrderBookDTO({
        status: success,
        message: success ? "Orders fetched successfully" : "Failed to fetch orders",
        errorcode: success ? "" : "ZRD_ORD_BOOK_ERR",
        data: success ? rows.map(mapZerodhaOrderToAngelOneDTO) : []
    });
};

const zerodhaGetTradeBookResponseDTO = (response) => {
    const rows = Array.isArray(response) ? response : [];
    const success = Array.isArray(response) ? true : false;

    return angelOneTradeBookDTO({
        status: success,
        message: success ? "Trades fetched successfully" : "Failed to fetch trades",
        errorcode: success ? "" : "ZRD_TRADEBOOK_ERR",
        data: success ? rows.map(mapZerodhaTradeToAngelOneDTO) : []
    });
};

/* ---------------------------------- */
/* Holdings / Profile */
/* ---------------------------------- */

const zerodhaGetHoldingsResponseDTO = (response, ltpMap = {}) => {
    const rows = Array.isArray(response) ? response : [];
    const success = Array.isArray(response) ? true : false;

    return angelOneGetHoldingsDTO({
        status: success,
        message: success ? "Holdings fetched successfully" : "Failed to fetch holdings",
        errorcode: success ? "" : "ZRD_HOLD_ERR",
        data: success
            ? rows.map(h =>
                mapZerodhaHoldingToAngelOneDTO(
                    h,
                    ltpMap[h?.instrument_token]
                )
            )
            : []
    });
};

const zerodhaGetProfileResponseDTO = (response) => {
    const success = isSuccess(response);

    return angelOnePortfolioDTO({
        status: success,
        message: success ? "SUCCESS" : "FAILED",
        errorcode: success ? "" : "ZRD_PROFILE_ERR",
        data: mapZerodhaProfileToAngelOneDTO(response || {})
    });
};



const zerodhaGetFundAndMarginResponseDTO = (response) => {
    const status = isSuccess(response);
    const equity = response?.equity || {};

    return angelOneFundAndMarginDTO({
        status,
        message: status ? "SUCCESS" : "REJECTED",
        errorcode: status ? "" : "ZRD_FUND_ERR",
        data: {
            net: equity?.net?.toString() ?? "0",

            availablecash: equity?.available?.live_balance?.toString() ?? "0",
            availableintradaypayin: equity?.available?.intraday_payin?.toString() ?? "0",
            availablelimitmargin: "0",

            collateral: equity?.available?.collateral?.toString() ?? "0",

            m2munrealized: equity?.utilised?.m2m_unrealised?.toString() ?? "0",
            m2mrealized: equity?.utilised?.m2m_realised?.toString() ?? "0",

            utiliseddebits: equity?.utilised?.debits?.toString() ?? "0",
            utilisedspan: equity?.utilised?.span?.toString() ?? "0",
            utilisedoptionpremium: equity?.utilised?.option_premium?.toString() ?? "0",
            utilisedholdingsales: equity?.utilised?.holding_sales?.toString() ?? "0",
            utilisedexposure: equity?.utilised?.exposure?.toString() ?? "0",
            utilisedturnover: equity?.utilised?.turnover?.toString() ?? "0",
            utilisedpayout: equity?.utilised?.payout?.toString() ?? "0"
        }
    });
};



/* ---------------------------------- */
/* Mappers */
/* ---------------------------------- */

const mapZerodhaProfileToAngelOneDTO = (z = {}) => ({
    clientcode: z?.user_id || "",
    name: z?.user_name || "",
    email: z?.email || "",
    mobileno: "",
    exchanges: z?.exchanges || [],
    products: z?.products || [],
    lastlogintime: "",
    broker: "ZERODHA"
});

const mapZerodhaHoldingToAngelOneDTO = (h = {}, ltp = 0) => {
    const qty = Number(h?.quantity || 0);
    const avg = Number(h?.average_price || 0);
    const price = Number(ltp || h?.last_price || 0);

    return {
        isin: h?.isin || "",
        tradingsymbol: h?.tradingsymbol || "",
        exchange: h?.exchange || "",
        symboltoken: String(h?.instrument_token || ""),
        quantity: qty,
        t1quantity: Number(h?.t1_quantity || 0),
        collateralquantity: Number(h?.collateral_quantity || 0),
        averageprice: avg,
        ltp: price,
        pnl: Number(((price - avg) * qty).toFixed(2))
    };
};

const mapZerodhaOrderToAngelOneDTO = (o = {}) => {
    const totalQty = Number(o?.quantity || 0);
    const filledQty = Number(o?.filled_quantity || 0);

    return {
        symboltoken: o?.instrument_token || "",
        orderid: o?.order_id || "",
        uniqueorderid: o?.order_id || "",
        tradingsymbol: o?.tradingsymbol || "",
        exchange: getZerodhaExchange(o?.exchange),
        transactiontype: o?.transaction_type || "",
        ordertype: o?.order_type || "",
        producttype: o?.product || "",
        price: String(o?.price ?? 0),
        quantity: String(totalQty),
        filledshares: String(filledQty),
        unfilledshares: String(Math.max(totalQty - filledQty, 0)),
        status: parseZerodhaOrderStatus(o?.status),
        ordertime: o?.order_timestamp || "",
    };
};

const mapZerodhaTradeToAngelOneDTO = (t = {}) => ({
    exchange: t?.exchange || "NSE",
    producttype: t?.product || "",
    tradingsymbol: t?.tradingsymbol || "",
    tradevalue: t?.quantity && t?.average_price
        ? t.quantity * t.average_price
        : 0,
    transactiontype: t?.transaction_type || "BUY",
    fillprice: t?.average_price || 0,
    fillsize: String(t?.quantity || 0),
    orderid: t?.order_id || "",
    fillid: t?.trade_id || "",
    filltime: t?.fill_timestamp || ""
});

/* ---------------------------------- */
/* Exports */
/* ---------------------------------- */

module.exports = {
    zerodhaPlaceOrderResponseDTO,
    zerodhaModifyOrderResponseDTO,
    zerodhaCancelOrderResponseDTO,
    zerodhaGetOrdersBookResponseDTO,
    zerodhaGetTradeBookResponseDTO,
    zerodhaGetHoldingsResponseDTO,
    zerodhaGetProfileResponseDTO,
    zerodhaGetFundAndMarginResponseDTO,
    zerodhaGetOrderDetailsResponseDTO
};
