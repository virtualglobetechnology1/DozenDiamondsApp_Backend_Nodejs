const { commonAngelOneResponseDto } = require("./baseResponseData");


const parseShoonyaOrderStatus = (status) => {
    if (!status) return "rejected";

    switch (status.toUpperCase()) {
        case "COMPLETE":
            return "complete";
        case "PARTIALLY EXECUTED":
            return "partial";
        case "CANCELLED":
            return "cancelled";
        case "CANCELED":
            return "cancelled";
        case "REJECTED":
        case "REPLACE REJECTED":
            return "rejected";
        case "OPEN":
        case "PLACED":
            return "open";
        default:
            return "rejected"; // fallback for unknown statuses
    }
};

const mapInitialStatus = (ai_t) => {
    if (!ai_t) return "UNKNOWN";

    switch (ai_t.toUpperCase()) {
        case "LTP_B_O":
        case "LTP_S_O":
        case "PROFIT_B_O":
        case "PROFIT_S_O":
        case "SL_B_O":
        case "SL_S_O":
            return "NEW";
        case "CANCELLED":
        case "CAN_B_O":
        case "CAN_S_O":
            return "CANCELLED";
        case "EXECUTED":
        case "E_B_O":
        case "E_S_O":
            return "EXECUTED";
        default:
            return "UNKNOWN";    // Any unknown type
    }
};

const getExchange = (exchange) => {
    switch (exchange) {
        case "B": return "BSE";
        case "N": return "NSE";
        default: return "UNKNOW";

    }
}

const placeOrderResponseDTO = (response, script = "UNKNOWN", remoteOrderId) => {
    const status = response?.data?.stat?.toLowerCase() === "ok";
    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: {
            script,
            orderid: response?.data?.norenordno || null,
            uniqueorderid: response?.data?.norenordno
        }
    });
};

const getAllHoldingResponseDTO = (
    shoonyaResponse,
    script = "UNKNOWN",
    remoteOrderId = null
) => {
    const raw = shoonyaResponse?.data || [];
    const status = Array.isArray(raw)
    console.log("shoonyaResponse__________", raw);

    const mappedData = mapShoonyaHoldingToAngelDTO(raw);

    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: mappedData
    });
};

const getHoldingResponseDTO = (
    shoonyaResponse,
    script = "UNKNOWN",
    remoteOrderId = null
) => {
    const raw = shoonyaResponse?.data || [];
    const status = Array.isArray(raw);

    const holdings = status
        ? raw.map(item => {
            const symbol = item?.exch_tsym?.[0] || {};

            const quantity = Number(item?.holdqty || 0);
            const usedQty = Number(item?.usedqty || 0);
            const btstQty = Number(item?.btstqty || 0);
            const colQty = Number(item?.colqty || 0);
            const avgPrice = Number(item?.upldprc || 0);

            return {
                tradingsymbol: symbol.tsym || "UNKNOWN",
                exchange: symbol.exch || "NSE",
                isin: null,                     // Shoonya does not provide ISIN
                t1quantity: btstQty,
                realisedquantity: quantity - usedQty,
                quantity,
                authorisedquantity: 0,
                product: "DELIVERY",
                collateralquantity: colQty,
                collateraltype: null,
                haircut: 0,
                averageprice: avgPrice,
                ltp: 0,                         // Not available in Shoonya holdings
                symboltoken: symbol.token || "",
                close: 0,
                profitandloss: 0,
                pnlpercentage: 0
            };
        })
        : [];

    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: holdings
    });
};


const mapShoonyaHoldingToAngelDTO = (shoonyaHoldings = []) => {
    let totalInvValue = 0;

    const holdings = shoonyaHoldings.map(item => {
        const symbol = item?.exch_tsym?.[0] || {};

        const quantity = Number(item?.holdqty || 0);
        const usedQty = Number(item?.usedqty || 0);
        const btstQty = Number(item?.btstqty || 0);
        const colQty = Number(item?.colqty || 0);
        const avgPrice = Number(item?.upldprc || 0);

        const investedValue = quantity * avgPrice;
        totalInvValue += investedValue;

        return {
            tradingsymbol: symbol.tsym || "UNKNOWN",
            exchange: symbol.exch || "NSE",
            isin: null,                     // Shoonya does not provide ISIN
            t1quantity: btstQty,
            realisedquantity: quantity - usedQty,
            quantity,
            authorisedquantity: 0,
            product: "DELIVERY",
            collateralquantity: colQty,
            collateraltype: null,
            haircut: 0,
            averageprice: avgPrice,
            ltp: 0,                         // Not available in Shoonya holdings
            symboltoken: symbol.token || "",
            close: 0,
            profitandloss: 0,
            pnlpercentage: 0
        };
    });

    return {
        holdings,
        totalholding: {
            totalholdingvalue: 0,           // Requires LTP
            totalinvvalue: Number(totalInvValue.toFixed(2)),
            totalprofitandloss: 0,
            totalpnlpercentage: 0
        }
    };
};



const modifyOrderResponseDTO = (response, script = "UNKNOWN", remoteOrderId) => {
    const status = response?.data?.stat?.toLowerCase() === "ok";

    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: {
            orderid: response?.data?.result || null,
            uniqueorderid: remoteOrderId
        }
    })
}

const cancelOrderResponseDTO = (response, script = "UNKNOW", remoteOrderId) => {
    const status = response?.data?.stat?.toLowerCase() === "ok";

    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : "UNKNOWN_ERROR",
        data: {
            orderid: response?.data?.result || null,
            uniqueorderid: response?.data?.result
        }
    })
}

const orderStatusResponseDTO = (response, script = "UNKNOWN") => {
    const rawData = response?.data?.[0] || {}

    const status = rawData?.stat?.toLowerCase() === "ok";
    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : rawData?.stat,
        data: {
            variety: rawData?.prd || "",
            ordertype: rawData?.prctyp || "",
            producttype: rawData?.s_prdt_ali || "",
            duration: rawData?.ret || "",
            price: rawData?.prc || 0,
            triggerprice: rawData?.ti || 0,
            quantity: rawData?.qty || "0",
            disclosedquantity: rawData?.dscqty || "0",
            tradingsymbol: rawData?.tsym || "",
            exchange: rawData?.exch || "",
            symboltoken: rawData?.token || "",
            averageprice: rawData?.avgprc || 0,
            filledshares: rawData?.fillshares || "0",
            unfilledshares: (Number(rawData?.qty) - Number(rawData?.fillshares || 0)).toString(),
            orderid: rawData?.norenordno || "",
            text: rawData?.status || "",
            status: parseShoonyaOrderStatus(rawData?.status) || "",
            orderstatus: parseShoonyaOrderStatus(rawData?.status) || "",
            exchtime: rawData?.exch_tm || "",
            updatetime: rawData?.norentm || "",
            uniqueorderid: rawData?.norenordno || ""
        }
    })
}

const orderBookResponseDTO = (response, script = "UNKNOWN") => {
    const rawData = response?.data || []
    const status = true;

    if (!Array.isArray(rawData) || rawData.length === 0) {
        return commonAngelOneResponseDto({
            status,
            message: "SUCCESS",
            errorcode: "",
            data: []
        });
    }

    const data = rawData.map(order => {
        const qty = Number(order?.qty || 0);
        const filled = Number(order?.fillshares || 0);

        return {
            variety: "NORMAL",
            ordertype: order?.prctyp === "MKT" ? "MARKET" : "LIMIT",
            producttype: order?.prd === "C" ? "INTRADAY" : "DELIVERY",
            duration: order?.ret || "DAY",

            price: order?.prc || "0",
            triggerprice: "0",
            quantity: order?.qty || "0",
            disclosedquantity: "0",

            squareoff: "0",
            stoploss: "0",
            trailingstoploss: "0",

            tradingsymbol: order?.tsym || "",
            transactiontype: order?.trantype === "B" ? "BUY" : "SELL",
            exchange: order?.exch || "",
            symboltoken: order?.token || null,

            instrumenttype: "",
            strikeprice: "-1",
            optiontype: "",
            expirydate: "",

            lotsize: "1",
            cancelsize: order?.qty || "0",

            averageprice: order?.avgprc || "0",
            filledshares: order?.fillshares || "0",
            unfilledshares: String(qty - filled),

            orderid: order?.norenordno || "",
            text: order?.rejreason || "",
            status: parseShoonyaOrderStatus(order?.status),
            orderstatus: parseShoonyaOrderStatus(order?.status),

            exchtime: order?.exch_tm || "",
            updatetime: order?.norentm || "",

            fillid: "",
            filltime: "",
            parentorderid: "",
            uniqueorderid: order?.norenordno || "",
            exchangeorderid: order?.exchordid || ""
        };
    });
    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : rawData?.stat,
        data
    })
}


const tradeBookResponseDTO = (response, script = "UNKNOWN") => {
    const rawData = response?.data || [];
    const status = true;

    if (!Array.isArray(rawData) || rawData.length === 0) {
        return commonAngelOneResponseDto({
            status: true,
            message: "SUCCESS",
            errorcode: "",
            data: []
        });
    }

    const data = rawData.map(trade => {
        const qty = Number(trade?.flqty || trade?.fillshares || 0);
        const price = Number(trade?.flprc || 0);

        return {
            exchange: trade?.exch || "",
            producttype: trade?.prd === "C" ? "INTRADAY" : "DELIVERY",
            tradingsymbol: trade?.tsym || "",

            instrumenttype: "",
            symbolgroup: "EQ",
            strikeprice: "-1",
            optiontype: "",
            expirydate: "",

            marketlot: "1",
            precision: "2",
            multiplier: "-1",

            tradevalue: (qty * price).toFixed(2),
            transactiontype: trade?.trantype === "B" ? "BUY" : "SELL",

            fillprice: price.toFixed(2),
            fillsize: qty.toString(),

            orderid: trade?.norenordno || "",
            fillid: trade?.flid || "",
            filltime: trade?.exch_tm?.split(" ")[0] || ""
        };
    });

    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : rawData?.[0]?.stat,
        data
    });
};


const gttPlaceOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.data?.stat == "OI created";

    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : response?.data?.stat,
        data: {
            id: response?.data?.al_id
        }
    })
}

const gttModifyOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.data?.stat == "OI created";

    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : response?.data?.stat,
        data: {
            id: response?.data?.al_id
        }
    })
}

const gttCancelOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.data?.sta.toLowerCase() === "ok";

    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : response?.data?.sta,
        errorcode: status ? "" : response?.data?.sta,
        data: {
            id: response?.data?.al_id
        }
    })
}

const gttGetOrderResponse = (response, script = "UNKNOW") => {
    const rawData = response?.data?.[0] || {};
    const status = rawData?.stat?.toLowerCase() === "ok";

    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : rawData?.remarks,
        data: {
            status: mapInitialStatus(rawData?.ai_t),
            createddate: rawData?.norentm || null,
            updatedate: rawData?.upd_tm || null,
            expirydate: null,
            clientid: rawData?.actid || "",
            tradingsymbol: rawData?.tsym || "",
            symboltoken: rawData?.token?.toString() || "",
            exchange: getExchange(rawData?.exch),
            transactiontype: rawData?.trantype === "B" ? "BUY" : "SELL",
            producttype: rawData?.prd || rawData?.place_order_params?.s_prdt_ali || "",
            price: rawData?.prc?.toString() || "0",
            qty: rawData?.qty?.toString() || "0",
            triggerprice: rawData?.place_order_params?.ti?.toString() || "0",
            disclosedqty: "0"
        }
    })
}

const liveMarketDateResponse = (response, script = "UNKNOW") => {
    const rawData = response?.data?.[0] || {};
    const status = rawData?.stat?.toLowerCase() === "ok";

    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : "FAILED",
        errorcode: status ? "" : rawData?.remarks,
        data: {
            status: mapInitialStatus(rawData?.ai_t),
            createddate: rawData?.norentm || null,
            updatedate: rawData?.upd_tm || null,
            expirydate: null,
            clientid: rawData?.actid || "",
            tradingsymbol: rawData?.tsym || "",
            symboltoken: rawData?.token?.toString() || "",
            exchange: getExchange(rawData?.exch),
            transactiontype: rawData?.trantype === "B" ? "BUY" : "SELL",
            producttype: rawData?.prd || rawData?.place_order_params?.s_prdt_ali || "",
            price: rawData?.prc?.toString() || "0",
            qty: rawData?.qty?.toString() || "0",
            triggerprice: rawData?.place_order_params?.ti?.toString() || "0",
            disclosedqty: "0"
        }
    })
}


const fundAndMarginResponse = (response, script = "UNKNOW") => {
    console.log("response_fundAndMarginResponse", response)

    const rawData = response?.data || {};
    const status = rawData?.stat?.toLowerCase() === "ok";

    const net =
        Number(rawData.cash) +
        Number(rawData.payin) -
        Number(rawData.payout) -
        Number(rawData.blk_amt);


    return commonAngelOneResponseDto({
        status,
        message: status ? "SUCCESS" : rawData?.stat,
        errorcode: status ? "" : rawData?.stat,
        data: {
            net: net?.toString() ?? "0",
            availablecash: rawData?.payin?.toString() ?? "0",
            availableintradaypayin: rawData?.payin?.toString() ?? "0",
            availablelimitmargin: rawData?.mr_eqt_a?.toString() ?? "0",
            collateral: rawData?.brkcollamt?.toString() ?? "0",
            m2munrealized: "0.00",
            m2mrealized: "0.00",
            utiliseddebits: "0.00",
            utilisedspan: "0.00",
            utilisedoptionpremium: "0.00",
            utilisedholdingsales: "0.00",
            utilisedexposure: "0.00",
            utilisedturnover: "0.00",
            utilisedpayout: rawData?.payout?.toString() ?? "0"
        }
    })
}




module.exports = { placeOrderResponseDTO, modifyOrderResponseDTO, cancelOrderResponseDTO, orderStatusResponseDTO, liveMarketDateResponse, gttPlaceOrderResponse, gttModifyOrderResponse, gttCancelOrderResponse, gttGetOrderResponse, fundAndMarginResponse, tradeBookResponseDTO, orderBookResponseDTO, getAllHoldingResponseDTO, getHoldingResponseDTO }