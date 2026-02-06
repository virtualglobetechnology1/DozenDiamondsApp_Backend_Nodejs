const axios = require('axios');
const crypto = require('crypto');
const { authenticator } = require('otplib');
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_user_configurations } = require("../../../util/associations");
const { dd_orders } = require("../../../models/order/orderModel");
const { convertToUnits } = require("../../reuse/conversion");
//const { SHOONYA_CUSTOMER_LOGIN_API } = require('./shoonyaApiConstant');


// const {
//   BASE_URL,
//   SHOONYA_CUSTOMER_LOGIN_API,
//   SHOONYA_CUSTOMER_PLACE_ORDER_API,
//   SHOONYA_CUSTOMER_MODIFY_ORDER_API,
//   SHOONYA_CUSTOMER_CANCEL_ORDER_API,
//   SHOONYA_CUSTOMER_LIMITS_ORDER_API,
//   SHOONYA_CUSTOMER_GTT_PLACE_ORDER_API,
//   SHOONYA_CUSTOMER_GTT_CANCEL_ORDER_API,
//   SHOONYA_CUSTOMER_ORDER_BOOK_API,
//   SHOONYA_CUSTOMER_GET_LIVE_MARKET_DATA_URL,
//   SHOONYA_CUSTOMER_HOLDING_API,
//   SHOONYA_CUSTOMER_GTT_LIST
// } = require('./shoonyaConstants');



const { v4: uuidv4 } = require("uuid");
//const { dd_broker } = require("../../../models/broker/brokerModel")
const { SHOONYA_CUSTOMER_LOGIN_API, SHOONYA_CUSTOMER_CANCEL_ORDER_API, SHOONYA_CUSTOMER_GET_LIVE_MARKET_DATA_URL, SHOONYA_CUSTOMER_GTT_CANCEL_ORDER_API, SHOONYA_CUSTOMER_GTT_PLACE_ORDER_API, SHOONYA_CUSTOMER_LIMITS_ORDER_API, SHOONYA_CUSTOMER_MODIFY_ORDER_API, SHOONYA_CUSTOMER_ORDER_BOOK_API, SHOONYA_CUSTOMER_PLACE_ORDER_API, SHOONYA_CUSTOMER_SINGLE_ORDER_STATUS_API, SHOONYA_CUSTOMER_HOLDING_API, SHOONYA_CUSTOMER_GTT_LIST } = require("./shoonyaApiConstant")
//const { dd_broker } = require("../../../models/broker/brokerModel");
//onst { dd_user_configurations } = require("../../../util/associations");
const {
  errorResponse,
  successResponse,
  BadRequestError,
  NotFoundError,
  InternalServerError,
} = require("../../errorhandler/responseHandler");
//const { convertToUnits } = require("../../reuse/conversion");
const fetch = require("node-fetch");
const {
  getLtpStockListByTokenSymbolsAngelOne,
} = require("../brokesltpMethods");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { dd_recent_run } = require('../../../models/recentRun/recentRunModel');
const { dd_user_account_details } = require('../../../models/userAcount/userAccountModel');
const TradingService = require('../../../broker/tradingService');
const { shoonyaOrderBookMethod } = require('./shoonyaMethod');

const SHOONYA_HEADER = () => {
  return {
    'Content-Type': 'application/x-www-form-urlencoded'
  }
}

//why  we using uuid ...

const shoonyaCustomerLogin = async (req, res) => {
  console.log("\n========== SHOONYA LOGIN FLOW START ==========\n");
  try {
    const userId = convertToUnits(req.params.id);
    const { userid, pwd, vc, apiKey, imei, totp_secret } = req.body;

    console.log("[STEP 1] Incoming Request Params:", { userId });
    console.log("[STEP 2] Incoming Request Body:", { userid, vc, apiKey, imei });

    if (!userid || !pwd || !vc || !apiKey || !imei || !totp_secret) {
      console.warn("[VALIDATION ERROR] Missing required parameters.");
      return res.status(400).json({
        status: false,
        message: "Missing required fields in request body"
      });
    }

    // Generate TOTP (factor2)
    const totp = authenticator.generate(totp_secret);
    console.log("[STEP 3] Generated TOTP (factor2):", totp);

    // Create SHA256 hash of userid|apiKey
    const appkey = crypto.createHash('sha256')
      .update(`${userid}|${apiKey}`)
      .digest('hex');
    console.log("[STEP 4] Generated AppKey (sha256 of userid|apiKey):", appkey);

    // Hash password
    const hashPass = crypto.createHash('sha256')
      .update(pwd)
      .digest('hex');

    const pwd_hash = hashPass;
    console.log("[STEP 5] Hashed Password Created.");

    // Build login payload
    const jData = {
      apkversion: "1.0.0",
      uid: userid,
      pwd: hashPass,
      factor2: totp,
      imei,
      source: "API",
      vc,
      appkey
    };
    const payload = "jData=" + JSON.stringify(jData);
    console.log("[STEP 6] Final Payload to Shoonya:", payload);

    // Make Shoonya login request
    console.log("[STEP 7] Sending POST Request to Shoonya API:", SHOONYA_CUSTOMER_LOGIN_API);
    const response = await axios.post(SHOONYA_CUSTOMER_LOGIN_API, payload, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });

    console.log("[STEP 8] Received Response from Shoonya:");
    console.log(JSON.stringify(response.data, null, 2));

    if (response?.data?.stat === 'Ok') {
      console.log("[STEP 9] Login Successful, Updating Database...");

      const existingBroker = await dd_broker.findOne({
        where: { reg_id: userId, broker_name: "SHOONYA" },
        raw: true
      });

      if (!existingBroker) {
        console.log("[DB INSERT] Creating new broker entry...");
        const brokerDetail = await dd_broker.create({
          broker_name: "SHOONYA",
          reg_id: userId,
          broker_api_credentials: { userid, vc, appkey, apiKey, imei, totp_secret, pwd_hash, pwd },
          broker_other_details: {
            susertoken: response.data.susertoken,
            susertokenspl: response.data.susertokenspl,
            actid: response.data.actid
          },
          broker_warning_status: "ACTIVE",
        });

        console.log("[DB UPDATE] Updating user configuration with new broker_id...");
        await dd_user_configurations.update(
          { broker_id: brokerDetail.dataValues.broker_id },
          { where: { reg_id: userId } }
        );
      } else {
        console.log("[DB UPDATE] Updating existing broker record...");
        await dd_broker.update(
          {
            broker_api_credentials: { userid, vc, appkey, apiKey, imei, totp_secret, pwd_hash, pwd },
            broker_other_details: {
              susertoken: response.data.susertoken,
              susertokenspl: response.data.susertokenspl,
              actid: response.data.actid
            },
            broker_warning_status: "ACTIVE",
          },
          { where: { reg_id: userId, broker_name: "SHOONYA" } }
        );
      }

      const user = { userId: userId };
      const TradingService = require("../../../broker/tradingService");
      const traTradingService = await TradingService.create(user);
      const fundsResponse = await traTradingService.getFundsAndMargin();

      const currentCashBalance = fundsResponse?.availablecash;
      console.log("Shoonya Available Margin:", currentCashBalance);

      if (currentCashBalance !== undefined) {
        const recentRun = await dd_recent_run.findOne({
          where: { user_id: userId, trading_mode: "REAL" },
          raw: true,
        });

        const accountExists = await dd_user_account_details.findOne({
          where: {
            account_user_id: userId,
            account_trading_mode: "REAL",
            isAccountDetailsDeleted: 0,
          },
          raw: true,
        });

        if (!accountExists) {
          await dd_user_account_details.create({
            account_user_id: userId,
            account_funds_in_play: currentCashBalance,
            account_cash_left: currentCashBalance,
            account_cash_deposit: currentCashBalance,
            account_unallocated_cash: currentCashBalance,
            account_cash_for_new_ladders: currentCashBalance,
            account_trading_mode: "REAL",
            recent_run: recentRun?.recent_run_id,
          });
        } else {
          // await dd_user_account_details.update(
          //   {
          //     account_funds_in_play: currentCashBalance,
          //     account_cash_left: currentCashBalance,
          //     account_cash_deposit: currentCashBalance,
          //     account_unallocated_cash: currentCashBalance,
          //     account_cash_for_new_ladders: currentCashBalance,
          //   },
          //   {
          //     where: {
          //       account_user_id: userId,
          //       account_trading_mode: "REAL",
          //       isAccountDetailsDeleted: 0,
          //     },
          //   }
          // );
          // const { motilalWebsocketOrderStatus } = require("../../websocket/motilalOswalWebsocket/brokerWebSocketController");
          // await motilalWebsocketOrderStatus(userId);
        }
      }


      console.log("[STEP 10] Database updated successfully.");
      console.log("\n========== SHOONYA LOGIN SUCCESS ==========\n");

      return res.status(200).json({
        status: true,
        message: "success",
        data: { broker_name: "SHOONYA" }
      });
    } else {
      console.warn("[STEP 11] Login Failed:", response.data);
      return res.status(400).json({
        status: false,
        message: "Shoonya Login Failed",
        data: response.data
      });
    }

  } catch (error) {
    console.error("\n========== SHOONYA LOGIN ERROR ==========");
    console.error("Error Message:", error.message);
    if (error.response) {
      console.error("Error Response Data:", error.response.data);
    }
    if (error.code === 'ECONNABORTED') {
      console.error("Request Timeout: The Shoonya API may not be reachable or is too slow.");
    }
    console.error("=========================================\n");

    return res.status(500).json({
      status: false,
      message: "An error occurred during Shoonya login",
      error: error.message
    });
  }
};

const shoonyaOrderbook = async (req, res) => {
  console.log("\n========== SHOONYA LOGIN FLOW START ==========\n");
  try {
    const userId = convertToUnits(req.params.id);
    const order_book_details = await shoonyaOrderBookMethod(userId);
    console.log("order_book_details", order_book_details);
    if (Array.isArray(order_book_details?.data)) {
      return res.status(200).json(order_book_details.data);
    } else {
      return res.status(200).json([]);

    }

  } catch (error) {
    console.error("\n========== SHOONYA LOGIN ERROR ==========");
    console.error("Error Message:", error);
    return res.status(500).json({
      status: false,
      message: "An error occurred during Shoonya login",
      error: error.message
    });
  }
};
//=================ask ==================


const getShoonyaPlaceOrder = async (req, res) => {
  try {
    console.log("Shoonya Place Order API Called");

    const userID = req.params.id;
    console.log("User ID:", userID);

    const {
      exch,
      tsym,
      qty,
      prc,
      prd,
      trantype,
      prctyp,
      ret,
      ticker_id,
    } = req.body;
    console.log("Request Body:", req.body);

    const requiredFields = [
      "exch",
      "tsym",
      "qty",
      "prc",
      "prd",
      "trantype",
      "prctyp",
      "ret",
      "ticker_id",
    ];

    for (const field of requiredFields) {
      if (!req.body[field]) {
        console.error(`Missing required parameter: ${field}`);
        throw new BadRequestError(`Missing required parameter: ${field}`);
      }
    }

    console.log("Fetching broker details for SHOONYA...");
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "SHOONYA" },
      raw: true,
    });

    if (!accessToken) {
      console.error("Shoonya account not found for user:", userID);
      throw new NotFoundError("Shoonya account not found.");
    }

    const jKeys = accessToken?.broker_other_details?.susertoken;
    const userid = accessToken?.broker_api_credentials?.userid;
    const act_id = accessToken?.broker_other_details?.actid;

    console.log("Shoonya Broker Credentials:", {
      userid,
      act_id,
      jKeys: jKeys ? "Available" : "Missing",
    });

    console.log("Fetching stock details for ticker_id:", ticker_id);
    const stockDetails = await dd_ticker_list.findOne({
      where: { ticker_id },
      raw: true,
    });

    if (!stockDetails) {
      console.error("Stock not found for ticker_id:", ticker_id);
      //throw new NotFoundError("Stock not found.");
    }

    console.log("Stock Details Found:", stockDetails);

    let formattedSym;
    if (exch === "NSE") formattedSym = tsym.endsWith("-EQ") ? tsym : `${tsym}-EQ`;
    else if (exch === "BSE") formattedSym = tsym.replace("-EQ", "");
    else formattedSym = tsym;

    console.log("Formatted Symbol:", formattedSym);

    const remoteOrderId = "2333333";// geberate , uuid 
    console.log("Generated Remote Order ID:", remoteOrderId);

    const url = SHOONYA_CUSTOMER_PLACE_ORDER_API;
    const headers = SHOONYA_HEADER;

    const jData = JSON.stringify({
      uid: String(userid),
      actid: String(act_id),
      exch: String(exch),
      tsym: String(formattedSym),
      qty: String(qty),
      prc: String(prc),
      prd: String(prd),
      trantype: String(trantype),
      prctyp: String(prctyp),
      ret: String(ret),
      remarks: String(remoteOrderId),
    });

    const payload = `jData=${jData}&jKey=${jKeys}`;
    console.log("Request Payload to Shoonya:", payload);
    console.log("Shoonya API URL:", url);

    const response = await axios.post(url, payload, headers);
    console.log("Shoonya API Raw Response:", response.data);

    if (response?.data?.stat === "Ok") {
      console.log("Shoonya Order Placed Successfully");
      return res.status(200).send({
        success: true,
        data: {
          ...response.data,
          remoteOrderId,
        },
      });
    } else {
      console.error("Shoonya Order Failed:", response.data);
      return res.status(400).send({
        success: false,
        data: response?.data,
      });
    }
  } catch (error) {
    console.error("Error in getShoonyaPlaceOrder:", error);
    return errorResponse(res, error, req.url);
  }
};





// ======================= CANCEL ORDER =======================
const getShoonyaCancelOrder = async (req, res) => {  // not  
  try {
    console.log("Shoonya Cancel Order API Called");

    const { orderid } = req.body;
    const userID = req.params.id;

    if (!orderid) {
      throw new BadRequestError("Missing required parameter: orderid");
    }
    const user = { userId: userID };
    const traTradingService = await TradingService.create(user);
    const orderToCancel = {
      broker_order_id: orderid,
      broker_uid: orderid,
    }
    const response = await traTradingService.cancelOrder(orderToCancel);
    return res.status(200).send({
      success: true,
      message: "Order cancelled successfully",
      data: response,
    });

  } catch (error) {
    console.error("Error in getShoonyaCancelOrder:", error);
    return errorResponse(res, 500, "Internal Server Error", error.message);
  }
};

// ======================= MODIFY ORDER =======================
const getShoonyaModifyOrder = async (req, res) => {
  try {
    console.log("Shoonya Modify Order API Called");

    const { orderid, qty, prc, tsym, exch } = req.body;
    const userID = req.params.id;

    if (!orderid || !qty || !prc || !tsym || !exch) {
      throw new BadRequestError("Missing one or more required fields");
    }

    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "SHOONYA" },
      raw: true,
    });

    if (!accessToken) {
      throw new BadRequestError("Shoonya account not found for this user");
    }

    const jKeys = accessToken?.broker_other_details?.susertoken;
    const userid = accessToken?.broker_api_credentials?.userid;

    const url = SHOONYA_CUSTOMER_MODIFY_ORDER_API;
    const jData = JSON.stringify({
      norenordno: orderid,
      uid: userid,
      qty: String(qty),
      prc: String(prc),
      tsym: tsym,
      exch: exch,
    });

    const payload = `jData=${jData}&jKey=${jKeys}`;
    const response = await axios.post(url, payload, { headers: SHOONYA_HEADER });

    console.log("Shoonya Modify Response:", response.data);

    if (response?.data?.stat === "Ok") {
      return res.status(200).send({
        success: true,
        message: "Order modified successfully",
        data: response.data,
      });
    } else {
      return errorResponse(res, 400, "Shoonya modify order failed", response.data);
    }
  } catch (error) {
    console.error("Error in getShoonyaModifyOrder:", error);
    return errorResponse(res, 500, "Internal Server Error", error.message);
  }
};


const getShoonyaIndividualOrderStatus = async (req, res) => {
  try {
    console.log("Shoonya Individual Order Status API Called");

    const userID = req.params.id;
    const { uniqueorderid, exchange } = req.body;

    if (!uniqueorderid || !exchange) {
      throw new BadRequestError("Missing required parameters: uniqueorderid or exchange");
    }

    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "SHOONYA" },
      raw: true,
    });

    if (!accessToken) {
      throw new BadRequestError("Shoonya account not found for this user");
    }

    const jKeys = accessToken?.broker_other_details?.susertoken;
    const userid = accessToken?.broker_api_credentials?.userid;
    const act_id = accessToken?.broker_other_details?.actid;

    const url = SHOONYA_CUSTOMER_SINGLE_ORDER_STATUS_API;

    const jData = JSON.stringify({
      uid: userid,
      norenordno: uniqueorderid,
      actid: act_id,
      exch: exchange,
    });

    const payload = `jData=${jData}&jKey=${jKeys}`;

    console.log("Sending payload to Shoonya:", payload);

    const response = await axios.post(url, payload, { headers: SHOONYA_HEADER });

    if (response?.data?.stat === "Ok" || response?.data?.norenordno) {
      console.log("Shoonya Order Status Retrieved:", response.data);
      return successResponse(res, 200, "Shoonya order status fetched successfully", response.data);
    } else {
      return errorResponse(res, 400, "Shoonya order status fetch failed", response.data);
    }
  } catch (error) {
    console.error("Error in getShoonyaIndividualOrderStatus:", error);
    return errorResponse(res, 500, "Internal Server Error", {
      code: "SERVER_ERROR",
      description: "An unexpected error occurred on the server.",
      suggestion: "Please try again later or contact support if the issue persists.",
    });
  }
};



const shoonyaOrderBook = async (req, res) => {
  try {
    const userID = req.params.id;
    // Fetch Shoonya broker credentials
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "SHOONYA" },
      raw: true,
    });

    if (!accessToken) {
      return errorResponse(res, 404, "Shoonya account not found for user", null);
    }

    const uid = accessToken?.broker_api_credentials?.userid;
    const jKey = accessToken?.broker_other_details?.susertoken;
    const url = SHOONYA_CUSTOMER_ORDER_BOOK_API;
    const headers = SHOONYA_HEADER();

    const jData = JSON.stringify({ uid });
    const payload = `jData=${jData}&jKey=${jKey}`;

    const response = await axios.post(url, payload, { headers });

    console.log("Shoonya Order Book Response:", response?.data);

    if (response?.data?.emsg && response.data.emsg.includes("no data")) {
      return successResponse(res, 200, "No Orders Found", []);
    } else if (response?.data?.stat?.toLowerCase() === "ok") {
      return successResponse(res, 200, "Order Book Fetched Successfully", response.data);
    } else {
      return errorResponse(res, 400, "Shoonya API Error", response.data);
    }
  } catch (error) {
    console.error("Error fetching Shoonya Order Book:", error.response?.data || error.message);
    return errorResponse(res, 500, "Internal Server Error", {
      code: "SERVER_ERROR",
      description: error.message,
    });
  }
};


module.exports = {
  shoonyaCustomerLogin,
  getShoonyaPlaceOrder,
  getShoonyaModifyOrder,
  getShoonyaCancelOrder,
  getShoonyaIndividualOrderStatus,
  shoonyaOrderbook

};
// next task is to test  and expose this  api  .... 