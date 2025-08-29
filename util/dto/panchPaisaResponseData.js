
const { genericPlaceOrderDTO, genericModifyOrderDTO, genericCancelOrderDTO, genericOrderBookDTO, genericGTTPlaceOrderDTO, genericGTTModifyOrderDTO, genericGTTCancelOrderDTO, genericGTTGetOrderDTO, genericOrderStatusDTO, genericFundAndMarginDTO } = require("./baseResponseData");

const mapInitialStatus = (status) => {
    switch (status) {
        case "P": return "NEW";
        case "C": return "CANCELLED";
        case "E": return "EXECUTED";
        default: return "UNKNOW";
    }
}

const getExchange = (exchange) => {
    switch (exchange) {
        case "B": return "BSE";
        case "N": return "NSE";
        default: return "UNKNOW";

    }
}


const getProductType = (exchType, IsSLTrigrered, IsProfitTrigrered) => {
    switch (exchType) {
        case 'C':
            if (IsSLTrigrered === "Y" || IsProfitTrigrered === "Y") {
                return "INTRADAY";
            }
            return "DELIVERY";
        case 'D':
            return "FUTURE";
        default:
            return "INTRADAY"
    }
}

    const parseFivePaisaDate = (dateStr) => {
        const match = dateStr?.match(/\/Date\((\d+)([+-]\d{4})?\)\//);
        if (!match) return "";
        const timestamp = parseInt(match[1], 10);
        const date = new Date(timestamp);
        return date.toISOString().replace("T", " ").split(".")[0]; // Convert to "YYYY-MM-DD HH:mm:ss"
    };


const parseOrderStatus = (status) => {
  switch ((status)) {
    case "Fully Executed":
      return "complete";
    case "partially executed":
      return "partial";
    case "cancelled":
        return "cancelled";
    case "rejected":
      return "rejected";
    case "Placed":
    case "waiting in q on exch link":
      return "open";
    default:
      return "rejected";
  }
};

const placeOrderResponseDTO = (response, script = "UNKNOWN" ,remoteOrderId) => {
    const message = response?.body?.Message?.toLowerCase() || "";
    const hasCircuitLimit = message.includes("circuit limit");
    // status is true if both head.status and body.Status are 0, OR if message contains 'circuit limit' (even if body.Status is 1)
    const status = (response?.head?.status === "0" && response?.body?.Status === 0) || hasCircuitLimit;
    console.log("response", response);
    return genericPlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.body?.Message || "rejected",
        errorcode: status ? "" : response?.body?.RMSResponseCode || "UNKNOWN_ERROR",
        data: {
            script,
            orderid: response?.body?.ExchOrderID,
            uniqueorderid: response?.body?.RemoteOrderID
        }
    });
};

const modifyOrderResponseDTO = (response, script = "UNKNOW") => {
    const status = response?.head?.status === "0" && response?.body?.Status === 0;

    return genericModifyOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.body?.Message || "rejected",
        errorcode: status ? "" : response?.body?.RMSResponseCode || "UNKNOWN_ERROR",
        data: {
            orderid: response?.body?.ExchOrderID,
            uniqueorderid: response?.body?.RemoteOrderID
        }
    })
};

const cancelOrderResponseDTO = (response, script = "UNKNOW") => {
    const status = response?.head?.status === "0" && response?.body?.Status === 0;

    return genericCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.body?.Message || "rejected",
        errorcode: status ? "" : response?.body?.RMSResponseCode || "UNKNOW_ERROR",
        data: {
            orderid: response?.body?.ExchOrderID,
            uniqueorderid: response?.body?.RemoteOrderID
        }
    })
}

const orderBookResponseDTO = (response, script = "UNKNOW") => {
    const status = response?.head?.status === "0" && response?.body?.Status === 0;

    return genericOrderBookDTO({
        status,
        message: status ? "SUCCESS" : response?.body?.Message || "rejected",
        errorcode: status ? "" : response?.body?.Message || "UNKNOW_ERROR",
        data: response?.body?.OrderBookDetail
    })
}


const  orderStatusResponseDTO = (response, script = "UNKNOW") => {
    console.log("Response",response)
    const rawData = response?.body?.OrdStatusResLst?.[0] || {};

    const isSuccess = response?.head?.status === "0" &&
        response?.body?.Status == 0 &&
        rawData?.Status;

    const status = isSuccess;

    return genericOrderStatusDTO({
        status,
        message: status ? "SUCCESS" : response?.body?.Message || "rejected",
        errorcode: status ? "" : response?.body?.Message || "UNKNOW_ERROR",
        data: {
            variety: "",
            ordertype: "",
            producttype: "",
            duration: "",
            price: rawData?.OrderRate,
            triggerprice: 0,
            quantity: String(rawData?.OrderQty),
            disclosedquantity: "0",
            tradingsymbol: rawData?.Symbol,
            exchange: rawData?.Exch === "N" ? "NSE" : "BSE",
            symboltoken: String(rawData?.ScripCode),
            averageprice: rawData?.AveragePrice,
            filledshares: String(rawData?.TradedQty),
            unfilledshares: String(rawData?.PendingQty),
            orderid: String(rawData?.ExchOrderID),
            text: rawData?.Status || "",
            status: parseOrderStatus(rawData?.Status),
            orderstatus: parseOrderStatus(rawData?.Status),
            exchtime: parseFivePaisaDate(rawData?.ExchOrderTime),
            updatetime: parseFivePaisaDate(rawData?.ExchOrderTime),
            uniqueorderid: response?.uniqueorderid
        }
    })
}


const gttPlaceOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.head?.status === "0" && response?.body?.Status === 0;

    return genericGTTPlaceOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.body?.Message || "rejected",
        errorcode: status ? "" : response?.body?.statusDescription || "UNKNOW_ERROR",
        data: {
            id: response?.body?.VTTOrderId
        }
    })
}

const gttModifyOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.head?.status === "0" && response?.body?.Status === 0;

    return genericGTTModifyOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.body?.Message || "rejected",
        errorcode: status ? "" : response?.body?.statusDescription || "UNKNOW_ERROR",
        data: {
            id: response?.body?.VTTOrderId
        }
    })
}

const gttCancelOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.head?.status === "0" && response?.body?.Status === 0;

    return genericGTTCancelOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.body?.Message || "rejected",
        errorcode: status ? "" : response?.body?.statusDescription || "UNKNOW_ERROR",
        data: {
            id: response?.body?.VTTOrderId
        }
    })
}


const gttGetOrderResponse = (response, script = "UNKNOW") => {
    const status = response?.body?.Status === 0;
    const rawData = response?.body?.VTTOrderData?.[0]
    return genericGTTGetOrderDTO({
        status,
        message: status ? "SUCCESS" : response?.body?.Message || "rejected",
        errorcode: status ? "" : response?.body?.Message || "UNKNOW_ERROR",
        data: {
            status: mapInitialStatus(rawData?.InitialStatus),
            createddate: parseFivePaisaDate(rawData?.CreatedOn),
            updatedate: parseFivePaisaDate(rawData?.ProfitTriggerTime),
            expirydate: null,
            clientid: response?.body?.ClientCode,
            tradingsymbol: rawData?.Symbol,
            symboltoken: rawData?.ScripCode?.toString(),
            exchange: getExchange(rawData?.Exch),
            transactiontype: rawData?.BuySell == "1" ? "BUY" : "SELL",
            producttype: getProductType(rawData?.ExchType, rawData?.IsSLTrigrered, rawData?.IsProfitTrigrered),
            price: rawData?.InitialLimitPrice?.toString(),
            qty: rawData?.Quantity?.toString(),
            triggerprice: rawData?.InitialTriggerPrice?.toString(),
            disclosedqty: "0"
        }
    })
}

const fundAndMarginResponse = (response, script = "UNKNOW") => {
    console.log("response", response)
    const status = response?.body?.Status === 0;
    const equityMargin = response?.body?.EquityMargin[0];
   
    return genericFundAndMarginDTO({
        status,
        message: status ? "SUCCESS" : response?.body?.Message || "rejected",
        errorcode: status ? "" : response?.body?.Message || response?.head?.statusDescription,
        data: {
            net: equityMargin?.Ledgerbalance?.toString() ?? "0",
            availablecash: equityMargin?.NetAvailableMargin?.toString() ?? "0",
            availableintradaypayin: "0",
            availablelimitmargin: "0",
            collateral: equityMargin?.TotalCollateralValue?.toString() ?? "0",
            m2munrealized: equityMargin?.TodaysLoss?.toString() ?? "0",
            m2mrealized: "0",
            utiliseddebits: "0",
            utilisedspan: equityMargin?.MarginUtilized?.toString() ?? "0",
            utilisedoptionpremium: equityMargin?.OptionsPremium?.toString() ?? "0",
            utilisedholdingsales: "0",
            utilisedexposure: "0",
            utilisedturnover: "0",
            utilisedpayout: "0"
        }
    })
}


module.exports = { placeOrderResponseDTO, modifyOrderResponseDTO, cancelOrderResponseDTO, orderStatusResponseDTO, gttPlaceOrderResponse, gttModifyOrderResponse, gttCancelOrderResponse, gttGetOrderResponse ,fundAndMarginResponse}






console.log(placeOrderResponseDTO({
    "body": {
        "BrokerOrderID": 0,
        "ClientCode": "",
        "Exch": "?",
        "ExchOrderID": "",
        "ExchType": "?",
        "LocalOrderID": 0,
        "Message": "Authentication Fails",
        "RMSResponseCode": 0,
        "ScripCode": 0,
        "Status": 9,
        "Time": "/Date(1637494442204+0530)/"
    },
    "head": {
        "responseCode": "5PPlaceOrdReqV1",
        "status": "0",
        "statusDescription": "Fail"
    }
}));
