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
      broker: brokerName,
      userId: userId,
    };
    const traTradingService = new TradingService(user);

    if (authStatus?.auth_status == "authorized") {
      return successResponse(res, 200, "Broker Already Authorized", {
        broker_status: "authorized",
      });
    }
    // if (authStatus.broker_status == "INACTIVE") {
    //   code = 404;
    //   throw new Error("Broker Account is InActive");
    // }
    console.log("here is the authStatus:", authStatus);
    if (tradingMode != "REAL") {
      code = 400;
      throw new Error("Invalid trading Mode");
    }
    if (
      tradingMode == "REAL" &&
      authStatus?.auth_status == "not_authorized" &&
      nsdl_csdl_status == "YES"
    ) {
      // console.log("ladderDetails", ladderDetails);
      // if (ladderDetails.length > 0) {
      //   await dd_broker.update(
      //     { auth_status: "in-process" },
      //     { where: { reg_id: userId, broker_name: brokerName }, raw: true }
      //   );

      //   // console.log("ladderDetails", ladderDetails);
      //   // const currentPrice = await dd_stock.findOne({
      //   //     where: { ticker_id: ladderDetails[0].lad_ticker_id, ticker_name: ladderDetails[0].lad_ticker },
      //   //     raw: true
      //   // })

      //   const ltp_data = await traTradingService.getMarketData(
      //     ladderDetails[0].lad_ticker_id
      //   );
      //   // console.log("ltp_data", ltp_data.ltp);
      //   // console.log("ltp_data", ltp_data.upperCircuit);
      //   // console.log("ltp_data", ltp_data.lowerCircuit);
      //   // return;

      //   // const currentPriceIncreased = (currentPrice?.previous_close * 1.099).toFixed(2);
      //   // console.log("currentPriceIncreased", currentPriceIncreased);
      //   const sellOrderObject = {
      //     order_type: "SELL",
      //     order_status: "OPEN",
      //     order_ladder_name: ladderDetails[0].lad_name,
      //     order_user_id: userId,
      //     order_position_id: ladderDetails[0].lad_position_id,
      //     order_ladder_id: ladderDetails[0].lad_id,
      //     order_automated: 1,
      //     order_open_price: ltp_data.upperCircuit,
      //     order_trading_mode: ladderDetails[0].lad_trading_mode,
      //     order_units: -1,
      //     order_closed_units: 0,
      //     order_cash_gain: 0,
      //     order_realized_profit: 0,
      //     order_exchange: ladderDetails[0].lad_exchange,
      //     order_ticker_id: ladderDetails[0].lad_ticker_id,
      //     order_stock_name: ladderDetails[0].lad_ticker,
      //     isDeletedOrders: false,
      //   };
      //   // const currentPriceIncreased = (currentPrice?.previous_close * 1.099).toFixed(2);
      //   // console.log("currentPriceIncreased", currentPriceIncreased);

      //   let orderDetails = await createRealTradingOrder(sellOrderObject, {
      //     productType: "INTRADAY",
      //   });

      //   const orderDetailsRes = await traTradingService.getOrderDetails({
      //     broker_uid: orderDetails.createOrderList[0]?.broker_uid,
      //   });
      //   if (
      //     orderDetailsRes?.status == "open" ||
      //     orderDetailsRes?.orderstatus == "open"
      //   ) {
      //     const updatedBroker = await dd_broker.update(
      //       { auth_status: "authorized" },
      //       { where: { reg_id: userId, broker_name: "AngelOne" }, raw: true }
      //     );
      //     if (orderDetails?.createOrderList.length > 0) {
      //       if (orderDetails.createOrderList[0].broker_gtt_id) {
      //         await cancelGTTRealOrder(orderDetails.createOrderList[0]);
      //       } else {
      //         await cancelRealOrder(orderDetails.createOrderList[0]);
      //       }
      //     }
      //     return successResponse(res, 200, "Broker Authorized", {
      //       broker_status: "authorized",
      //     });
      //   } else {
      //     console.log("here are we in the code ");
      //     await dd_broker.update(
      //       { auth_status: "in-process" },
      //       { where: { reg_id: userId, broker_name: "AngelOne" }, raw: true }
      //     );
      //     return successResponse(res, 200, "Broker Not Authorized", {
      //       broker_status: "unauthorized",
      //     });
      //   }
      // } else {
      await dd_broker.update(
        { auth_status: "in-process" },
        { where: { reg_id: userId, broker_name: "AngelOne" }, raw: true }
      );
      successResponse(
        res,
        202,
        "CDSL and NSDL Authorization verification are in Processing",
        { broker_status: "in-process" }
      );

      // const currentPrice = await dd_stock.findOne({
      //     where: { ticker_id: 10075, ticker_name: "SUZLON" },
      //     raw: true
      // })
      console.log("here is the successResponse executing");
      const ticker_id = 533239;

      const ltp_data = await traTradingService.getMarketData(ticker_id);
      // console.log("ltp_data", ltp_data);

      // const currentPriceIncreased = (currentPrice?.previous_close * 1.099).toFixed(2);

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
        order_exchange: "BSE",
        order_ticker_id: "9335",
        order_stock_name: "SUZLON",
        isDeletedOrders: false,
      };

      let orderDetails = await createRealTradingOrder(sellOrderObject, {
        productType: "INTRADAY",
      });
      const orderDetailsRes = await traTradingService.getOrderDetails({
        broker_uid: orderDetails.createOrderList[0]?.broker_uid,
      });
      if (
        orderDetailsRes?.status == "open" ||
        orderDetailsRes?.orderstatus == "open"
      ) {
        await dd_broker.update(
          { auth_status: "authorized" },
          { where: { reg_id: userId, broker_name: "AngelOne" }, raw: true }
        );
        let orderDetails = await createRealTradingOrder(sellOrderObject, {
          productType: "INTRADAY",
        });
        const orderDetailsRes = await traTradingService.getOrderDetails({
          broker_uid: orderDetails.createOrderList[0]?.broker_uid,
        });
        if (
          orderDetailsRes?.status == "open" ||
          orderDetailsRes?.orderstatus == "open"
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
      // }
    } else if (authStatus?.auth_status == "in-process") {
      console.log("here is the data");
      successResponse(
        res,
        202,
        "CDSL and NSDL Authorization verification are in Processing",
        { broker_status: "in-process" }
      );
    } else {
      errorResponse(res, error, req.url);
    }
  } catch (error) {
    console.log("error", error);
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
