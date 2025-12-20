const TradingService = require("../../broker/tradingService");
const { dd_broker } = require("../../models/broker/brokerModel");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { dd_stock } = require("../../models/stock/stockModel");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { dd_user_configurations } = require("../../util/associations");
const {
  ANGEL_ONE_HEADER,
} = require("../brokerApis/angelOneApis/angelOneMethods");
const {
  errorResponse,
  successResponse,
  NotFoundError,
  BadRequestError,
  InternalServerError,
  UnauthorizedError,
} = require("../errorhandler/responseHandler");
const {
  cancelRealOrder,
  cancelGTTRealOrder,
} = require("../order/orderMethods");
const { convertToUnits } = require("../reuse/conversion");
const {
  createRealTradingOrder,
} = require("../websocket/angelOneWebSocket/brokerWebSocketService");
const {
  ANGEL_ONE_CUSTOMER_PROFILE_URL,
} = require("../brokerApis/angelOneApis/angelOneApiConstant");
const { system_constants } = require("../../models/system/systemConstants");
const toggleTradingMode = async (req, res) => {
  try {
    const { trading_mode } = req.body;
    if (!trading_mode) {
      return errorResponse(
        res,
        new BadRequestError(
          "Missing trading_mode",
          400,
          "Trading mode is required."
        ),
        req.url
      );
    }

    const tradingMode = trading_mode.toUpperCase();
    const userId = convertToUnits(req.userId);
    console.log("here is the user in the function:", userId);

    // Check if REAL mode and verify question status first
    if (tradingMode === "REAL") {
      const userConfiguration = await dd_user_configurations.findOne({
        where: { reg_id: userId },
        attributes: [
          "isQuestionSolvedInRealTrade",
          "webinar_otp_verified",
          "broker_id",
        ],
        raw: true,
      });

      const isQuestionSolvedInRealTrade =
        userConfiguration?.isQuestionSolvedInRealTrade;
      const webinar_otp_verified = userConfiguration?.webinar_otp_verified;

      if (!isQuestionSolvedInRealTrade) {
        return successResponse(
          res,
          200,
          "Quiz not passed. User remains in PAPER trading mode.",
          {
            isQuestionSolvedInRealTrade: false,
          }
        );
      }

      if (!webinar_otp_verified) {
        return successResponse(
          res,
          200,
          "You are not allowed to start trading. Please verify the webinar OTP.",
          { webinar_otp_verified: false }
        );
      }

      if (userConfiguration?.broker_id) {
        const brokerDetails = await dd_broker.findOne(
          { where: userConfiguration?.broker_id },
          { raw: true }
        );

        if (brokerDetails?.broker_name == "AngelOne") {
          const token = brokerDetails?.broker_other_details?.jwtToken;
          const apiKey = brokerDetails?.broker_api_credentials?.api_key;
          const url = ANGEL_ONE_CUSTOMER_PROFILE_URL;
          const headers = ANGEL_ONE_HEADER(token, apiKey);

          const response = await fetch(url, {
            method: "GET",
            headers: headers,
          });
          const data = await response.json();
          console.log("data", data);
          if (data.success == false && data.errorCode == "AG8001") {
            return errorResponse(
              res,
              new UnauthorizedError(
                "Session Expired",
                401,
                "Your session has expired. Please log in again to continue.",
                { tokenExpired: true }
              ),
              req.url
            );
          }
        }
        else {
          const user = {
            broker: brokerDetails?.broker_name,
            userId: userId
          }
          const traTradingService = await TradingService.create(user);
          const response = await traTradingService.getFundsAndMargin(userId);
          if (response.status == true) {
            console.log("User Can switch trading mode");
          }
        }

      }

      // Now update trading mode
      const configurationStatus = await dd_user_configurations.update(
        { trading_mode: tradingMode },
        { where: { reg_id: userId }, raw: true }
      );

      if (!configurationStatus[0]) {
        return errorResponse(
          res,
          new NotFoundError(
            "User not found",
            404,
            "No matching user found for the provided ID."
          ),
          req.url
        );
      }

      const existingAccount = await dd_user_account_details.findOne({
        where: {
          account_user_id: userId,
          account_trading_mode: tradingMode,
          isAccountDetailsDeleted: false,
        },
        raw: true,
      });

      const recent_run = await dd_recent_run.findOne({
        where: { user_id: userId, trading_mode: tradingMode },
        raw: true,
      });

      if (trading_mode == "REALTIME-PAPER" && !existingAccount) {
        await dd_user_account_details.create({
          account_user_id: userId,
          account_funds_in_play: 1000000,
          account_cash_left: 1000000,
          account_cash_deposit: 1000000,
          account_unallocated_cash: 1000000,
          account_cash_for_new_ladders: 1000000,
          account_trading_mode: tradingMode,
          recent_run: recent_run?.recent_run_id,
        });
      }

      const responseData = {
        trading_mode: tradingMode,
      };

      if (tradingMode === "REAL") {
        responseData.isQuestionSolvedInRealTrade = true;
      }

      return successResponse(
        res,
        200,
        "Trading mode updated successfully",
        responseData
      );
    } else {
      const configurationStatus = await dd_user_configurations.update(
        { trading_mode: tradingMode },
        { where: { reg_id: userId }, raw: true }
      );

      if (!configurationStatus[0]) {
        return errorResponse(
          res,
          new NotFoundError(
            "User not found",
            404,
            "No matching user found for the provided ID."
          ),
          req.url
        );
      }

      const existingAccount = await dd_user_account_details.findOne({
        where: {
          account_user_id: userId,
          account_trading_mode: tradingMode,
          isAccountDetailsDeleted: false,
        },
        raw: true,
      });

      const recent_run = await dd_recent_run.findOne({
        where: { user_id: userId, trading_mode: tradingMode },
        raw: true,
      });

      if (trading_mode == "REALTIME-PAPER" && !existingAccount) {
        await dd_user_account_details.create({
          account_user_id: userId,
          account_funds_in_play: 1000000,
          account_cash_left: 1000000,
          account_cash_deposit: 1000000,
          account_unallocated_cash: 1000000,
          account_cash_for_new_ladders: 1000000,
          account_trading_mode: tradingMode,
          recent_run: recent_run?.recent_run_id,
        });
      }

      const responseData = {
        trading_mode: tradingMode,
      };

      return successResponse(
        res,
        200,
        "Trading mode updated successfully",
        responseData
      );
    }
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "Something went wrong while updating trading mode"
      ),
      req.url
    );
  }
};

// CDSL and NSDL
const authenicationCDSLNSDL = async (req, res) => {
  let code = 500;
  try {
    const { nsdl_csdl_status } = req.body;

    const tradingMode = req.current_trading_mode;
    const userId = convertToUnits(req.userId);
    const brokerName = req.brokerName;

    const authStatus = await dd_broker.findOne({
      where: { reg_id: userId, broker_name: brokerName },
      raw: true,
    });
   


    const user = {
      broker: "AngelOne",
      userId: userId,
    };


    const traTradingService = await TradingService.create(user);

    if (authStatus?.auth_status === "authorized") {
      return successResponse(res, 200, "Broker Already Authorized", {
        broker_status: "authorized",
      });
    }

    if (tradingMode !== "REAL") {
      code = 400;
      throw new Error("Invalid trading Mode");
    }

    if (
      tradingMode === "REAL" &&
       (authStatus?.auth_status === "not_authorized" || authStatus?.auth_status === "in-process")  &&
      nsdl_csdl_status === "YES"
    ) {
      await dd_broker.update(
        { auth_status: "in-process" },
        { where: { reg_id: userId, broker_name: "AngelOne" }, raw: true }
      );

      console.log("here is the successResponse executing");

      

      const DDPIReferenceStock = await system_constants.findOne({ where: { key: "DDPI_reference_stock" }, raw: true });
      if(!DDPIReferenceStock.value.stock || !DDPIReferenceStock.value.exchange){
        throw new Error("Error in the ddpi reference stock, sell order stock");
      }
      const ticker_id = DDPIReferenceStock.value.ticker_id;
      const ltp_data = await traTradingService.getMarketData(ticker_id);
      const exchange = DDPIReferenceStock.value.exchange;
      const stock = DDPIReferenceStock.value.stock;
      const sellOrderObject = {
        order_type: "SELL",
        order_status: "OPEN",
        order_ladder_name: "",
        order_user_id: userId,
        order_position_id: null,
        order_ladder_id: null,
        order_automated: 1,
        order_open_price: ltp_data.upperCircuit,
        order_trading_mode: "REAL",
        order_units: -1,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: exchange,
        order_ticker_id: ticker_id,
        order_stock_name: stock,
        order_lad_unsold_stocks_cash_gain: "0",
        isDeletedOrders: false,
      };

      let orderDetails = await createRealTradingOrder(sellOrderObject, {
        productType: "INTRADAY",
      });

      console.log("orderDetails",orderDetails)

      const orderDetailsRes = await traTradingService.getOrderDetails({
        broker_uid: orderDetails.createOrderList[0]?.broker_uid,
      });

      console.log("orderDetailsRes",orderDetailsRes)
      if (
        orderDetailsRes?.status === "open" ||
        orderDetailsRes?.orderstatus === "open"
      ) {
        await dd_broker.update(
          { auth_status: "authorized" },
          { where: { reg_id: userId, broker_name: "AngelOne" }, raw: true }
        );

        if (orderDetails?.createOrderList.length > 0) {
          if (orderDetails.createOrderList[0].broker_gtt_id) {
            await cancelGTTRealOrder(orderDetails.createOrderList[0]);
          } else {
            await cancelRealOrder(orderDetails.createOrderList[0]);
          }
        }

        return successResponse(res, 200, "Broker Authorized", {
          broker_status: "authorized",
        });
      } else {
        await dd_broker.update(
          { auth_status: "not_authorized" },
          { where: { reg_id: userId, broker_name: "AngelOne" }, raw: true }
        );

        return successResponse(res, 200, "Broker Not Authorized", {
          broker_status: "unauthorized",
        });
      }
    } 
  } catch (error) {
    console.log("error", error.message);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        code || 500,
        "Something went wrong in authenicationCSDLNSDL"
      ),
      req.url
    );
  }
};


const getAuthenicationCDSLNSDL = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const brokerName = req.brokerName;
    const authStatus = await dd_broker.findOne({
      where: {
        reg_id: userId,
        broker_name: brokerName,
      },
      raw: true,
    });
    return res.status(200).send({
      status: true,
      message: "Broker Authorized Status",
      data: { broker_status: authStatus?.auth_status },
    });
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "Something went wrong in getAuthenicationCSDLNSDL"
      ),
      req.url
    );
  }
};
module.exports = {
  toggleTradingMode,
  authenicationCDSLNSDL,
  getAuthenicationCDSLNSDL,
};
