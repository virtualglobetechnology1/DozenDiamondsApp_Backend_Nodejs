const { genericCancelOrderDTO, genericGTTCancelOrderDTO, genericGTTGetOrderDTO, genericGTTModifyOrderDTO, genericGTTPlaceOrderDTO, genericModifyOrderDTO, genericPlaceOrderDTO } = require("./baseResponseData");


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

const placeOrderResponseDTO = (response, script = "UNKNOWN") => {
    const data = response?.data || {};
    const success = response?.status === "success";

    return angelOnePlaceOrderDTO({
        status: success,
        message: success ? "Order Placed Successfully" : "Order Failed",
        errorcode: success ? "" : "ZRD_ERR",
        data: {
            script,
            orderid: data?.order_id || "",
            uniqueorderid: data?.order_id || ""
        }
    });
};


const ModifyOrderResponseDTO = (response, orderid = "") => {
    const data = response?.data || {};
    const success = response?.status === "success";

    const finalOrderId = orderid || data?.order_id || "";

    return angelOneModifyOrderDTO({
        status: success,
        message: success ? "Order Modified Successfully" : "Modify Order Failed",
        errorcode: success ? "" : "ZRD_MOD_ERR",
        data: { orderid: finalOrderId, uniqueorderid: finalOrderId }
    });
};


const cancelOrderResponseDTO = (response, orderid = "") => {
    const data = response?.data || {};
    const success = response?.status === "success";

    const finalOrderId = orderid || data?.order_id || "";

    return angelOneCancelOrderDTO({
        status: success,
        message: success ? "Order Cancelled Successfully" : "Cancel Order Failed",
        errorcode: success ? "" : "ZRD_CAN_ERR",
        data: { orderid: finalOrderId, uniqueorderid: finalOrderId }
    });
};



const getOrdersBookResponseDTO = (response) => {
    const rows = Array.isArray(response?.data) ? response.data : [];
    const success = response?.status === "success";

    return angelOneOrderBookDTO({
        status: success,
        message: success ? "Orders fetched successfully" : "Failed to fetch orders",
        errorcode: success ? "" : "ZRD_ORD_BOOK_ERR",
        data: success ? rows.map(mapZerodhaOrderBookToAngelOneDTO) : []
    });
};

const getTradeBookResponseDTO = (response) => {
    const success = response?.status === "success";

    const rows = Array.isArray(response?.data)
        ? response.data
        : [];

    return angelOneTradeBookDTO({
        status: success,
        message: success ? "Trades fetched successfully" : "Failed to fetch trades",
        errorcode: success ? "" : "ZRD_TRADEBOOK_ERR",
        data: success ? rows.map(mapZerodhaTradeToAngelOneDTO) : []
    });
};

const getHoldingsResponseDTO = (response, ltpMap = {}) => {
    const success = response?.status === "success";

    const rows = Array.isArray(response?.data)
        ? response.data
        : [];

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



const getOrderDetailsResponseDTO = (response, orderId) => {
    const order = response?.data;

    if (!order || order?.order_id !== orderId) {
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
        data: mapZerodhaOrderToAngelOneDTO(order)
    });
};


const getProfileResponseDTO = (response) => {
    const data = response?.data || {};
    const success = response?.status === "success";

    return angelOnePortfolioDTO({
        status: success,
        message: success ? "SUCCESS" : "Failed to fetch profile",
        errorcode: success ? "" : "ZRD_PROFILE_ERR",
        data: mapZerodhaProfileToAngelOneDTO(data?.data),
    });
};


// ******************Mapper*************************



const mapZerodhaOrderToAngelOneDTO = (o = {}) => {
    return {
        orderid: o?.order_id || "",
        uniqueorderid: o?.order_id || "",

        exchange: o?.exchange || "",
        tradingsymbol: o?.tradingsymbol || "",

        transactiontype: o?.transaction_type || "",

        price: Number(o?.average_price || 0),
        quantity: Number(o?.quantity || 0),
        filledquantity: Number(o?.filled_quantity || 0),

        status: o?.status || "",
        ordertime: o?.order_timestamp || ""
    };
};

const mapZerodhaProfileToAngelOneDTO = (zerodhaData = {}) => {
    return {
        clientcode: zerodhaData?.user_id || "",
        name: zerodhaData?.user_name || "",
        email: zerodhaData?.email || "",
        mobileno: "",
        exchanges: zerodhaData?.exchanges || [],
        products: zerodhaData?.products || [],
        lastlogintime: "",
        broker: "ZERODHA",
    };
};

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


const mapZerodhaOrderBookToAngelOneDTO = (o = {}) => {
    const totalQty = Number(o?.quantity || 0);
    const filledQty = Number(o?.filled_quantity || 0);

    return {
        symboltoken: o?.instrument_token || "",

        orderid: o?.order_id || "",
        uniqueorderid: o?.order_id || "",

        tradingsymbol: o?.tradingsymbol || "",
        exchange: o?.exchange || "",

        transactiontype: o?.transaction_type || "",
        ordertype: o?.order_type || "",
        producttype: o?.product || "",

        price: String(o?.price ?? 0),
        quantity: String(totalQty),

        filledshares: String(filledQty),
        unfilledshares: String(Math.max(totalQty - filledQty, 0)),

        status: o?.status || "",
        ordertime: o?.order_timestamp || ""
    };
};


const mapZerodhaTradeToAngelOneDTO = (t = {}) => {
    return {
        exchange: t?.exchange || "NSE",

        producttype:
            t?.product === "NRML" ? "NORMAL"
                : t?.product === "CNC" ? "DELIVERY"
                    : t?.product || "",

        tradingsymbol: t?.tradingsymbol || "",

        instrumenttype: "",
        symbolgroup: "EQ",

        strikeprice: String(-1),
        optiontype: "",
        expirydate: "",

        marketlot: String(1),
        precision: String(2),
        multiplier: String(-1),

        tradevalue: t?.quantity && t?.average_price
            ? t.quantity * t.average_price
            : 0,

        transactiontype: t?.transaction_type || "BUY",

        fillprice: t?.average_price || 0,
        fillsize: String(t?.quantity || 0),

        orderid: t?.order_id || "",
        fillid: t?.trade_id || "",

        filltime: t?.fill_timestamp || "00:00:00",
    };
};



module.exports = { placeOrderResponseDTO }