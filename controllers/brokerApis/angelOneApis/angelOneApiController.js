const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_user_configurations } = require("../../../util/associations");
const {
  errorResponse,
  successResponse,
  BadRequestError,
  NotFoundError,
  InternalServerError,
} = require("../../errorhandler/responseHandler");
const { convertToUnits, convertToCurrency } = require("../../reuse/conversion");
const fetch = require("node-fetch");
const {
  getLtpStockListByTokenSymbolsAngelOne,
} = require("../brokesltpMethods");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const {
  ANGEL_ONE_CUSTOMER_LOGIN_URL,
  ANGEL_ONE_CUSTOMER_PROFILE_URL,
  ANGEL_ONE_LOG_OUT_URL,
  ANGEL_ONE_FUNDS_AND_MARGINS_URL,
  ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_HOLDINGS_URL,
  ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_ALL_HOLDINGS_URL,
  ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_POSITION_URL,
  ANGEL_ONE_CUSTOMER_PORTFOLIO_CONVERT_POSITION_URL,
  ANGEL_ONE_PLACE_ORDER_URL,
  ANGEL_ONE_MODIFY_ORDER_URL,
  ANGEL_ONE_CANCEL_ORDER_URL,
  ANGEL_ONE_ORDER_BOOK_URL,
  ANGEL_ONE_TRADE_BOOK_URL,
  ANGEL_ONE_LTP_DATA_URL,
  ANGEL_ONE_INDIVIDUAL_ORDER_STATUS_URL,
  ANGEL_ONE_LIVE_MARKET_DATA_URL,
  ANGEL_ONE_COOKIE,
  ANGEL_ONE_CREATE_RULE_URL,
  ANGEL_ONE_RULE_DETAILS_URL,
  ANGEL_ONE_CANCEL_RULE_URL,
  ANGEL_ONE_RULE_LIST_URL,
  ANGEL_ONE_CANDLE_DATA,
  ANGEL_ONE_RULE_MODIFY_URL,
  ANGEL_ONE_BROKERAGE_CALCULATION_URL,
  ANGEL_ONE_BROKERAGE_CALCULATOR
} = require("./angelOneApiConstant");
const { ANGEL_ONE_HEADER } = require("./angelOneMethods");
const {
  closeWebSocketConnection,
  angelOneWebsocketOrderStatus,
} = require("../../websocket/angelOneWebSocket/brokerWebSocketController");
const { notificationQueue } = require("../../../checkQueue");
const moment = require("moment-timezone");
const {
  dd_user_account_details,
} = require("../../../models/userAcount/userAccountModel");
const { dd_recent_run } = require("../../../models/recentRun/recentRunModel");
const {
  handleAngelOneErrorStatus,
} = require("../../websocket/angelOneWebSocket/brokerWebSocketMethods");
const { messaging } = require("firebase-admin");
const { TOTP } = require("totp-generator");
const { error } = require("winston");
const { head } = require("../../../routes/v1/positionRoutes");
const { angel_one_raw_orderbook } = require("../../../models/AngelOneOrderBook/angelOneRawOrderBook");
const { Op } = require("sequelize");
const angel_one_brokerage_summary = require("../../../models/AngelOneOrderBook/angelOneBrokerageSummary");
const { create_user_activity } = require("../../activity/activityMethods");

const angelOneCustomerLogin = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.params.id);
    const { client_code, password, api_key, qr_key } = req.body;

    if (qr_key == null || qr_key == undefined || qr_key.trim() === "") {
      error.statusCode = 400;
      error.message = "Secret key is required";
      next(error);
    }

    const url = ANGEL_ONE_CUSTOMER_LOGIN_URL;
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-UserType': 'USER',
      'X-SourceID': 'WEB',
      'X-ClientLocalIP': 'CLIENT_LOCAL_IP',
      'X-ClientPublicIP': 'CLIENT_PUBLIC_IP',
      'X-MACAddress': 'MAC_ADDRESS',
      'X-PrivateKey': api_key
    };
    const totpGenerater = TOTP.generate(qr_key);
    const totp = totpGenerater.otp;
    console.log("here is the totp: ", totp);
    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        "clientcode": `${client_code}`,
        "password": `${password}`,
        "totp": `${totp}`,
        "state": "STATE_VARIABLE"
      }),
      maxBodyLength: Infinity,
    });

    const data = await response.json();
    console.log(data, "Data")
    if (data?.status) {
      const { jwtToken, refreshToken, feedToken } = data?.data;
      const isBrokerIdPresent = await dd_broker.findOne({
        where: { reg_id: userId, broker_name: "AngelOne" },
        raw: true,
      });

      if (isBrokerIdPresent == null) {
        const brokerDetail = await dd_broker.create({
          broker_name: "AngelOne",
          reg_id: userId,
          broker_api_credentials: {
            qr_key: qr_key,
            client_code: client_code,
            password: password,
            totp: totp,
            api_key: api_key,
          },
          broker_other_details: {
            jwtToken: data?.data?.jwtToken,
            refreshToken: data?.data?.refreshToken,
            feedToken: data?.data?.feedToken,
          },
          broker_warning_status: "ACTIVE"
        });
        const isBrokerIdUpdated = await dd_user_configurations.update(
          { broker_id: brokerDetail.dataValues?.broker_id },
          { where: { reg_id: userId } }
        );
        await notificationQueue.add(
          `notification:${userId}`,
          { delay: 20 * 60 * 60 * 1000 },

        );
      } else {
        const updatedBrokerDetail = await dd_broker.update(
          {
            broker_api_credentials: {
              qr_key: qr_key,
              client_code: client_code,
              password: password,
              totp: totp,
              api_key: api_key,
            },
            broker_other_details: {
              jwtToken: data?.data?.jwtToken,
              refreshToken: data?.data?.refreshToken,
              feedToken: data?.data?.feedToken,
            },
            broker_warning_status: "ACTIVE"
          },
          {
            where: { reg_id: userId, broker_name: "AngelOne" },
          }
        );
        // my-notification-queue
        // console.log("NotificationQueue",notificationQueue)

        const isBrokerIdUpdated = await dd_user_configurations.update(
          { broker_id: isBrokerIdPresent?.broker_id },
          { where: { reg_id: userId } }
        );

        // const job = await notificationQueue.add({ userId }, { delay: 20 * 60 * 60 * 1000 });
      }

      const fundsUrl = ANGEL_ONE_FUNDS_AND_MARGINS_URL; // define in env/config
      const headers = ANGEL_ONE_HEADER(jwtToken, api_key);

      const response = await fetch(fundsUrl, {
        method: "GET",
        headers,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new InternalServerError(
          `HTTP error ${response.status}: ${errorText}`
        );
      }

      const recent_run = await dd_recent_run.findOne({
        where: { user_id: userId, trading_mode: "REAL" },
        raw: true,
      });

      const FundsData = await response.json();
      console.log("Funds Data: ", FundsData);

      const unallocatedCash = FundsData?.data?.availablecash;
      console.log("unallocatedCash", unallocatedCash);

      if (unallocatedCash !== undefined) {
        const accountExists = await dd_user_account_details.findOne({
          where: {
            account_user_id: userId,
            account_trading_mode: "REAL",
            isAccountDetailsDeleted: 0,
          },
          raw: true,
        });
        console.log("accountExists", accountExists);
        if (!accountExists) {
          await dd_user_account_details.create({
            account_user_id: userId,
            account_funds_in_play: unallocatedCash,
            account_cash_left: unallocatedCash,
            account_cash_deposit: unallocatedCash,
            account_unallocated_cash: unallocatedCash,
            account_cash_for_new_ladders: unallocatedCash,
            account_trading_mode: "REAL",
            recent_run: recent_run?.recent_run_id,
          });
        }
      }
      await create_user_activity(
        `Login successful for user: ${userId}`,
        userId,
        {},
        'Login',
        1,
        null,
        "res"
      );
      await angelOneWebsocketOrderStatus(userId);
      return successResponse(res, 200, "Success", { broker_name: "AngelOne" });
    } else {
      throw new BadRequestError(data.message);
    }
  } catch (error) {
    next(error);
  }
};

const angelOneCustomerReLogin = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const { totp } = req.body;
    const url = ANGEL_ONE_CUSTOMER_LOGIN_URL;
    let isBrokerIdPresent = await dd_broker.findOne({
      attributes: ["broker_api_credentials", "broker_other_details"],
      where: { reg_id: userId, broker_name: "AngelOne" },
      raw: true,
    });


    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-UserType': 'USER',
      'X-SourceID': 'WEB',
      'X-ClientLocalIP': 'CLIENT_LOCAL_IP',
      'X-ClientPublicIP': 'CLIENT_PUBLIC_IP',
      'X-MACAddress': 'MAC_ADDRESS',
      'X-PrivateKey': isBrokerIdPresent?.broker_api_credentials?.api_key
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        "clientcode": `${isBrokerIdPresent?.broker_api_credentials?.client_code}`,
        "password": `${isBrokerIdPresent?.broker_api_credentials?.password}`,
        "totp": `${totp}`,
        "state": "STATE_VARIABLE"
      }),
      maxBodyLength: Infinity,
    });

    const data = await response.json();

    if (data?.status === false) {
      const desc = {
        status: false,
        message: data.message,
        errorcode: data.errorcode,
        data: null
      };

      return res.status(400).json({
        status: false,
        message: data.message,
        error: {
          description: desc,
          suggestion: data.suggestion || "Please try again later or contact support."
        }
      });
    }




    if (data?.status == true) {
      const updatedBrokerDetail = await dd_broker.update(
        {
          broker_other_details: {
            jwtToken: data?.data?.jwtToken,
            refreshToken: data?.data?.refreshToken,
            feedToken: data?.data?.feedToken,
          },
          broker_warning_status: "ACTIVE",
        },
        {
          where: { reg_id: userId, broker_name: "AngelOne" },
        }
      );

      const fundsUrl = ANGEL_ONE_FUNDS_AND_MARGINS_URL;
      const authHeaders = ANGEL_ONE_HEADER(isBrokerIdPresent?.broker_other_details?.jwtToken, isBrokerIdPresent?.broker_api_credentials?.api_key);
      const fundResponse = await fetch(fundsUrl, {
        method: "GET",
        headers: authHeaders,
      });

      if (!fundResponse.ok) {
        const errorText = await fundResponse.text();
        throw new Error(`Fund API Error ${fundResponse.status}: ${errorText}`);
      }

      const FundsData = await fundResponse.json();
      const unallocatedCash = FundsData?.data?.availablecash;
      const netCash = FundsData?.data?.net;

      if (unallocatedCash !== undefined) {

        const accountExists = await dd_user_account_details.findOne({
          where: {
            account_user_id: userId,
            account_trading_mode: "REAL",
            isAccountDetailsDeleted: 0,
          },
          raw: true,
        });

        if (accountExists) {

          await dd_user_account_details.update(
            {
              account_funds_in_play: unallocatedCash,
              account_cash_left: unallocatedCash,
              account_cash_deposit: unallocatedCash,
              account_unallocated_cash: unallocatedCash,
              account_cash_for_new_ladders: unallocatedCash,
            },
            {
              where: {
                account_user_id: userId,
                account_trading_mode: "REAL",
                isAccountDetailsDeleted: 0,
              },
            }
          );
        } else {
          // Get recent run
          const recent_run = await dd_recent_run.findOne({
            where: { user_id: userId, trading_mode: "REAL" },
            raw: true,
          });

          // Create new account
          await dd_user_account_details.create({
            account_user_id: userId,
            account_funds_in_play: unallocatedCash,
            account_cash_left: unallocatedCash,
            account_cash_deposit: unallocatedCash,
            account_unallocated_cash: unallocatedCash,
            account_cash_for_new_ladders: unallocatedCash,
            account_trading_mode: "REAL",
            recent_run: recent_run?.recent_run_id,
          });
        }
      }
      return successResponse(res, 200, "Success", {
        message: "You have successfully re-logged in to AngelOne",
      });
    }
  } catch (err) {
    console.log(err);
    return errorResponse(
      res,
      500,
      "Internal Server Error",
      {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
      },
      err.message
    );
  }
};

const angelOneCustomerProfile = async (req, res) => {
  try {
    const userId = req.params.id;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userId },
      raw: true,
    });
    if (accessToken.broker_name == "AngelOne") {
      const token = accessToken?.broker_other_details?.jwtToken;
      const apiKey = accessToken?.broker_api_credentials?.api_key;
      const url = ANGEL_ONE_CUSTOMER_PROFILE_URL;
      const headers = ANGEL_ONE_HEADER(token, apiKey);

      const response = await fetch(url, {
        method: "GET",
        headers: headers,
      });
      const data = await response.json();
      console.log("data1422", data);
      if (data?.message == "SUCCESS") {
        data.data.lastlogintime = moment(accessToken?.updated_at)
          .tz("Asia/Kolkata")
          .format("DD/MM/YYYY, hh:mm:ss A");
        data.data.broker = "Angel One";
        return res.status(200).send({ data: data });
      } else {
        return errorResponse(res, 400, data?.message, data?.status);
      }
    }
    else {
      const TradingService = require("../../../broker/tradingService");
      const user = {
        broker: accessToken?.broker_name,
        userId: userId
      }
      const traTradingService = await TradingService.create(user);
      const response = await traTradingService.getCustomerProfileData(userId);
      if (response.status == true) {
        response.data.lastlogintime = moment(accessToken?.updated_at)
          .tz("Asia/Kolkata")
          .format("DD/MM/YYYY, hh:mm:ss A");
        return res.status(200).send({ data: response });
      }

    }

  } catch (err) {
    console.log(err);
    return errorResponse(
      res,
      500,
      "Internal Server Error",
      {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
      },
      err.message
    );
  }
};

const angelOneLogout = async (req, res) => {
  try {
    const userId = req.params.id;
    const { clientcode } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userId, broker_name: "AngelOne" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_LOG_OUT_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const body = {
      clientcode: clientcode,
    };
    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(body),
      size: Infinity,
    });
    const data = await response.json();
    if (data?.message == "SUCCESS") {
      return res.status(200).send({ data: data });
    } else {
      return errorResponse(res, 400, data?.message, data?.status);
    }
  } catch (err) {
    console.log(err);
    return errorResponse(
      res,
      500,
      "Internal Server Error",
      {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
      },
      err.message
    );
  }
};

const angelOneFundsAndMargins = async (req, res) => {
  try {
    const userId = req.params.id;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userId },
      raw: true,
    });

    if (accessToken.broker_name == "AngelOne") {
      if (!accessToken) {
        throw new NotFoundError("Broker account not found.");
      }

      const token = accessToken?.broker_other_details?.jwtToken;
      const apiKey = accessToken?.broker_api_credentials?.api_key;

      if (!token || !apiKey) {
        throw new NotFoundError("Missing broker API credentials.");
      }

      const url = ANGEL_ONE_FUNDS_AND_MARGINS_URL;
      const headers = ANGEL_ONE_HEADER(token, apiKey);

      const response = await fetch(url, {
        method: "GET",
        headers: headers,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new InternalServerError(
          `HTTP error ${response.status}: ${errorText}`
        );
      }

      const data = await response.json();

      if (data?.status) {
        return res.status(200).send({ data: data });
        // return data.data;
      } else {
        throw new BadRequestError(
          `${data.message}, Please log in with your broker account.`
        );
      }
    } else {
      const TradingService = require("../../../broker/tradingService");
      const user = {
        broker: accessToken?.broker_name,
        userId: userId
      }
      const traTradingService = await TradingService.create(user);
      const response = await traTradingService.getFundsAndMargin(userId);
      if (response) {
        return res.status(200).send({
          data: {
            status: true,
            message: "SUCCESS",
            data: response
          }
        });
      } else {
        return errorResponse(res, 400, "Failed", response?.status);
      }
    }


  } catch (error) {
    console.log("error", error);

   return errorResponse(
      res,
      new InternalServerError(
        error,
        500,
        error?.message
      ),
      req.url
    );
  }
};

const angelOneCustomerPortfolioGetHoldings = async (req, res) => {
  try {
    const userId = req.params.id;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userId },
      raw: true,
    });
    if (accessToken.broker_name == "AngelOne") {
      const token = accessToken?.broker_other_details?.jwtToken;
      const apiKey = accessToken?.broker_api_credentials?.api_key;
      const url = ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_HOLDINGS_URL;
      const headers = ANGEL_ONE_HEADER(token, apiKey);
      const response = await fetch(url, {
        method: "GET",
        headers: headers,
      });

      const data = await response.json();
      if (data?.status == true) {
        res.status(200).send({ data: data });
      } else {
        return errorResponse(res, 400, "Failed", data?.status);
      }
    } else {
      const TradingService = require("../../../broker/tradingService");
      const user = {
        broker: accessToken?.broker_name,
        userId: userId
      }

      const traTradingService = await TradingService.create(user);
      const response = await traTradingService.getCustomerPortfolioGetHoldings(userId);
      if (response.status == true) {
        return res.status(200).send({ data: response });
      }
    }

  } catch (err) {
    console.log("error in holding", err);
    return errorResponse(
      res,
      new InternalServerError(
        err,
        500,
        err?.message
      ),
      req.url
    );
  }
};

const getAngelOneCustomerPortfolioGetAllHoldings = async (req, res) => {
  try {
    const userID = req.params.id;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID },
      raw: true,
    });

    if (accessToken.broker_name == "AngelOne") {
      const token = accessToken?.broker_other_details?.jwtToken;
      const apiKey = accessToken?.broker_api_credentials?.api_key;

      const url = ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_ALL_HOLDINGS_URL;
      const headers = ANGEL_ONE_HEADER(token, apiKey);
      const response = await fetch(url, {
        method: "GET",
        headers: headers,
      });

      const data = await response.json();
      console.log("data", data);

      if (data?.message == "SUCCESS") {
        return res.status(200).send({ data: data });
      } else {
        return errorResponse(res, 400, "Failed", data?.status);
      }
    } else {
      const TradingService = require("../../../broker/tradingService");
      const user = {
        broker: accessToken?.broker_name,
        userId: userID
      }
      const traTradingService = await TradingService.create(user);
      const response = await traTradingService.getCustomerPortfolioGetAllHoldings(userID);
      if (response.status == true) {
        return res.status(200).send({ data: response });
      } else {
        return errorResponse(res, 400, "Failed", response?.status);
      }
    }

  } catch (error) {
    console.log(error);

    return errorResponse(
      res,
      new InternalServerError(
        error,
        500,
        error?.message
      ),
      req.url
    );
  }
};

const getAngelOneCustomerPortfolioGetPosition = async (req, res) => {
  try {
    const userID = req.params.id;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_POSITION_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const response = await fetch(url, {
      method: "GET",
      headers: headers,
    });

    const data = await response.json();
    console.log("data", data);

    if (data?.message == "SUCCESS") {
      return res.status(200).send({ data: data }); // Return the response data; data)
    } else {
      return errorResponse(res, 400, "Failed", data?.status);
    }
  } catch (error) {
    console.log(error);

    return errorResponse(res, 500, "Internal Server Error", {
      code: "SERVER_ERROR",
      description: "An unexpected error occurred on the server.",
      suggestion:
        "Please try again later or contact support if the issue persists.",
    });
  }
};

const convertPositionAngelOneCustomerPortfolio = async (req, res) => {
  try {
    const userID = req.params.id;
    const {
      exchange,
      symboltoken,
      oldproducttype,
      newproducttype,
      tradingsymbol,
      symbolname,
      instrumenttype,
      priceden,
      pricenum,
      genden,
      gennum,
      precision,
      multiplier,
      boardlotsize,
      buyqty,
      sellqty,
      buyamount,
      sellamount,
      transactiontype,
      quantity,
      type,
    } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_CUSTOMER_PORTFOLIO_CONVERT_POSITION_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      exchange: exchange,
      symboltoken: symboltoken,
      oldproducttype: oldproducttype,
      newproducttype: newproducttype,
      tradingsymbol: tradingsymbol,
      symbolname: symbolname,
      instrumenttype: instrumenttype,
      priceden: priceden,
      pricenum: pricenum,
      genden: genden,
      gennum: gennum,
      precision: precision,
      multiplier: multiplier,
      boardlotsize: boardlotsize,
      buyqty: buyqty,
      sellqty: sellqty,
      buyamount: buyamount,
      sellamount: sellamount,
      transactiontype: transactiontype,
      quantity: quantity,
      type: type,
    };
    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    const data = await response.json();
    console.log("data", data);

    if (data?.message == "SUCCESS") {
      return res.status(200).send({ data: data });
    } else {
      return errorResponse(res, 400, data?.message, data?.status);
    }
  } catch (error) {
    return errorResponse(res, 500, "Internal Server Error", {
      code: "SERVER_ERROR",
      description: "An unexpected error occurred on the server.",
      suggestion:
        "Please try again later or contact support if the issue persists.",
    });
  }
};
//why taken as controller here

//===========================================================================
const getAngelOnePlaceOrder = async (req, res) => {
  try {
    const userID = req.params.id;
    const {
      exchange,
      transactiontype,
      ordertype,
      variety,
      producttype,
      quantity,
      duration,
      tradingsymbol,
      price,
    } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const stockDetails = await dd_ticker_list.findOne({
      where: { ticker_exchange: exchange, ticker: tradingsymbol },
      raw: true,
    });
    if (stockDetails == null) {
      throw new NotFoundError("Stock not found.");
    }

    const { ticker_security_code: securityCode } = stockDetails;
    const tokenSymbolList = {
      NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
      BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
    };

    const data1 = await getLtpStockListByTokenSymbolsAngelOne(
      tokenSymbolList,
      userID
    );
    const url = ANGEL_ONE_PLACE_ORDER_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      variety: variety,
      tradingsymbol: data1?.fetched[0]?.tradingSymbol,
      symboltoken: data1?.fetched[0]?.symbolToken,
      transactiontype: transactiontype,
      exchange: exchange,
      ordertype: ordertype,
      producttype: producttype,
      duration: duration,
      price: price,
      quantity: quantity,
      squareoff: "0",
      stoploss: "0",
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    if (data?.message == "SUCCESS") {
      return res.status(200).send({ data: data });
    } else {
      await handleAngelOneErrorStatus(data);
    }
  } catch (error) {
    return errorResponse(res, error, req.url);
  }
};

const getAngelOneModifyOrder = async (req, res) => {
  try {
    const {
      exchange,
      tradingsymbol,
      variety,
      orderid,
      ordertype,
      producttype,
      symboltoken,
      quantity,
      duration,
      price,
    } = req.body;
    const userID = req.params.id;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_MODIFY_ORDER_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      variety: variety,
      orderid: orderid,
      ordertype: ordertype,
      producttype: producttype,
      duration: duration,
      price: price,
      quantity: quantity,
      tradingsymbol: tradingsymbol,
      symboltoken: symboltoken,
      exchange: exchange,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    if (!response.ok) {
      throw new InternalServerError(`Error: ${response.statusText}`);
    }

    const responseData = await response.json();
    console.log("responseData", responseData);
    if (responseData?.message == "SUCCESS") {
      return res.status(200).send({ data: responseData });
    } else {
      throw new BadRequestError(responseData?.message);
    }
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};

const angelOneCancelOrder = async (req, res) => {
  try {
    const { variety, orderid } = req.body;
    const userID = req.params.id;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_CANCEL_ORDER_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      variety: variety,
      orderid: orderid,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    if (data?.message == "SUCCESS") {
      return res.status(200).send({ data: data });
    } else {
      return errorResponse(res, 400, data?.message, data?.status);
    }
  } catch (error) {
    return errorResponse(res, 500, "Internal Server Error", {
      code: "SERVER_ERROR",
      description: "An unexpected error occurred on the server.",
      suggestion:
        "Please try again later or contact support if the issue persists.",
    });
  }
};

const angelOneOrderBook = async (req, res) => {
  try {
    const userID = req.params.id;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_ORDER_BOOK_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const response = await fetch(url, {
      method: "GET",
      headers: headers,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    if (data?.message == "SUCCESS") {
      return res.status(200).send({ data: data });
    } else {
      return errorResponse(res, 400, data?.message, data?.status);
    }
  } catch (error) {
    return errorResponse(res, 500, "Internal Server Error", {
      code: "SERVER_ERROR",
      description: "An unexpected error occurred on the server.",
      suggestion:
        "Please try again later or contact support if the issue persists.",
    });
  }
};
const angelOneBrokerageCalculatorController = async (req, res) => {
  try {
    const { userId, product_type, transaction_type, price, quantity, symbol_name, exchange } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userId, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const stockDetails = await dd_ticker_list.findOne({
      where: { ticker_exchange: exchange, ticker: symbol_name },
      raw: true,
    });

    if (stockDetails == null) {
      throw new NotFoundError("Stock not found.");
    }

    const { ticker_security_code: securityCode } = stockDetails;
    const tokenSymbolList = {
      NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
      BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
    };

    const data1 = await getLtpStockListByTokenSymbolsAngelOne(
      tokenSymbolList,
      userId
    );

    const url = ANGEL_ONE_BROKERAGE_CALCULATOR;
    const headers = ANGEL_ONE_HEADER(token, apiKey);
    console.log("Symbol token --", data1?.fetched[0]?.symbolToken);

    const requestBody = {
      "orders": [
        {
          "product_type": product_type,
          "transaction_type": transaction_type,
          "quantity": quantity,
          "price": price,
          "exchange": exchange,
          "symbol_name": data1?.fetched[0]?.tradingSymbol,
          "token": data1?.fetched[0]?.symbolToken
        }
      ]
    }

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });
    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const responseData = await response.json();

    let brokerage = 0;
    let otherCharges = 0;
    if (responseData.data && responseData.data["charges"] && Array.isArray(responseData.data["charges"])) {
      const charges = responseData.data["charges"][0];
      if (Array.isArray(charges["breakup"])) {
        for (const totalChargesBreakUp of charges["breakup"]) {
          if (totalChargesBreakUp.name == "Angel One Brokerage") {
            brokerage = convertToCurrency((totalChargesBreakUp.amount).toFixed(2))
          }

          if (totalChargesBreakUp.name == "External Charges") {
            if (Array.isArray(totalChargesBreakUp["breakup"])) {
              for (const externalCharges of totalChargesBreakUp["breakup"]) {
                otherCharges += convertToCurrency((externalCharges.amount).toFixed(2))
              }
            }
          }
          if (totalChargesBreakUp.name == "Taxes") {
            if (Array.isArray(totalChargesBreakUp["breakup"])) {
              for (const taxes of totalChargesBreakUp["breakup"]) {
                otherCharges += convertToCurrency((taxes.amount).toFixed(2))
              }
            }
          }
        }
      }
    }

    console.log("brokerage", "otherCharges", brokerage, otherCharges);


    if (responseData?.message == "SUCCESS") {
      return res.status(200).send(responseData.data);
    } else {
      return errorResponse(res, 400, responseData?.message, responseData?.status);
    }
  } catch (error) {
    console.log("error IN angelOneBrokerageCalculator", error);
    return errorResponse(res, error);
  }
};

const getAngelOneTradeBook = async (req, res) => {
  try {
    const userID = req.params.id;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_TRADE_BOOK_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const response = await fetch(url, {
      method: "GET",
      headers: headers,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    if (data?.message == "SUCCESS") {
      return res.status(200).send({ data: data });
    } else {
      return errorResponse(res, 400, data?.message, data?.status);
    }
  } catch (error) {
    return errorResponse(res, 500, "Internal Server Error", {
      code: "SERVER_ERROR",
      description: "An unexpected error occurred on the server.",
      suggestion:
        "Please try again later or contact support if the issue persists.",
    });
  }
};

const getAngelOneLTPData = async (req, res) => {
  try {
    const userID = req.params.id;
    const { exchange, tradingsymbol, symboltoken } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_LTP_DATA_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      exchange: exchange,
      tradingsymbol: tradingsymbol,
      symboltoken: symboltoken,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    if (data?.message == "SUCCESS") {
      return successResponse(res, 200, "Success", data);
    } else {
      return errorResponse(res, 400, data?.message, data?.status);
    }
  } catch (error) {
    return errorResponse(res, 500, "Internal Server Error", {
      code: "SERVER_ERROR",
      description: "An unexpected error occurred on the server.",
      suggestion:
        "Please try again later or contact support if the issue persists.",
    });
  }
};

const getAngelOneIndividualOrderStatus = async (req, res) => {
  try {
    const userID = req.params.id;
    const { uniqueorderid } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_INDIVIDUAL_ORDER_STATUS_URL + uniqueorderid;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const response = await fetch(url, {
      method: "GET",
      headers: headers,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    if (data?.message == "SUCCESS") {
      return successResponse(res, 200, "Success", data);
    } else {
      return errorResponse(res, 400, data?.message, data?.status);
    }
  } catch (error) {
    return errorResponse(res, 500, "Internal Server Error", {
      code: "SERVER_ERROR",
      description: "An unexpected error occurred on the server.",
      suggestion:
        "Please try again later or contact support if the issue persists.",
    });
  }
};

const getAngelOneLiveMarketData = async (req, res) => {
  try {
    const userID = req.params.id;
    const { mode, exchangeTokens } = req.body;

    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_LIVE_MARKET_DATA_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      mode: mode,
      exchangeTokens: exchangeTokens,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    const responseData = await response.json();
    // return successResponse(res, 200, "Success", responseData);
    // console.log("responseData___",responseData.data.fetched[0]);

    if (responseData.status) {
      return successResponse(res, 200, "Success", responseData);
    } else {
      throw new BadRequestError(responseData.message);
    }
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "Something went wrong in getAngelOneLiveMarketData"
      ),
      req.url
    );
  }
};

const angelOneCreateRule = async (req, res) => {
  try {
    const userID = req.params.id;
    const allowedFields = [
      "tradingsymbol",
      "symboltoken",
      "exchange",
      "transactiontype",
      "qty",
      "triggerprice",
      "disclosedqty",
    ];
    const requestBodyObject = req.body;

    const isValidated = Object.keys(requestBodyObject).every((keys) =>
      allowedFields.includes(keys)
    );

    if (!isValidated) {
      throw new BadRequestError(
        "Missing required parameters: tradingsymbol, symboltoken, exchange, transactiontype, price, qty, triggerprice or disclosedqty"
      );
    }

    const { exchange, tradingsymbol } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const stockDetails = await dd_ticker_list.findOne({
      where: { ticker_exchange: exchange, ticker: tradingsymbol },
      raw: true,
    });
    if (stockDetails == null) {
      throw new NotFoundError("Stock not found.");
    }

    const { ticker_security_code: securityCode } = stockDetails;
    const tokenSymbolList = {
      NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
      BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
    };

    const data1 = await getLtpStockListByTokenSymbolsAngelOne(
      tokenSymbolList,
      userID
    );

    const url = ANGEL_ONE_CREATE_RULE_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      tradingsymbol: data1?.fetched[0]?.tradingSymbol,
      symboltoken: data1?.fetched[0]?.symbolToken,
      exchange: exchange,
      transactiontype: requestBodyObject.transactiontype,
      producttype: "DELIVERY",
      price: requestBodyObject.triggerprice,
      qty: requestBodyObject.qty,
      triggerprice: requestBodyObject.triggerprice,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    console.log("response____", data);
    if (data?.status == true) {
      return res.status(200).send({ data: data });
    } else {
      throw new BadRequestError(data?.message);
    }
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};

const angelOneModifyRule = async (req, res) => {
  try {
    const userID = req.params.id;
    const { exchange, tradingsymbol, id, qty, triggerprice } = req.body;
    const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
    const token = accessToken?.broker_other_details?.jwtToken
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: exchange, ticker: tradingsymbol }, raw: true });
    if (stockDetails == null) {
      throw new NotFoundError("Stock not found.");
    }

    const { ticker_security_code: securityCode } = stockDetails;
    const tokenSymbolList = {
      NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
      BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
    };

    const data1 = await getLtpStockListByTokenSymbolsAngelOne(tokenSymbolList, userID);

    const url = ANGEL_ONE_RULE_MODIFY_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      id: id,
      symboltoken: data1?.fetched[0]?.symbolToken,
      exchange: exchange,
      qty: qty,
      triggerprice: triggerprice,
      price: data1?.fetched[0]?.ltp,
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity
    });

    if (!response.ok) {
      throw new InternalServerError(`Error: ${response.statusText}`);
    }

    const responseData = await response.json();
    console.log("responseData_____", responseData);

    if (responseData?.status == true) {
      return res.status(200).send({ data: responseData });
    } else {
      throw new BadRequestError(responseData?.message);
    }
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
}

const angelOneRuleDetails = async (req, res) => {
  try {
    const userID = req.params.id;
    const { id } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_RULE_DETAILS_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      id: id,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    console.log("response", data);
    if (data?.status == true) {
      return successResponse(res, 200, "Success", data);
    } else {
      throw new NotFoundError(data.message);
      // return errorResponse(res, 400, data?.message, data?.status)
    }
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred in angelOne rule details."
      ),
      req.url
    );
    // return errorResponse(res, 500, error.message, error);
  }
};

const angelOneRuleList = async (req, res) => {
  try {
    const userID = req.params.id;
    const { status, page, count } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_RULE_LIST_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      status: status,
      page: page,
      count: count,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    if (data?.status == true) {
      return successResponse(res, 200, "Success", data);
    } else {
      throw new BadRequestError(data.message);
    }
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};

const angelOneCancelRule = async (req, res) => {
  try {
    const userID = req.params.id;
    const allowedFields = ["id", "tradingsymbol", "exchange"];
    const requestBodyObject = req.body;

    const isValidated = Object.keys(requestBodyObject).every((keys) =>
      allowedFields.includes(keys)
    );

    if (!isValidated) {
      throw new BadRequestError(
        "Missing required parameters: id, tradingsymbol, or exchange"
      );
    }

    const { exchange, tradingsymbol } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const stockDetails = await dd_ticker_list.findOne({
      where: { ticker_exchange: exchange, ticker: tradingsymbol },
      raw: true,
    });
    if (stockDetails == null) {
      throw new NotFoundError("Stock not found.");
    }

    const { ticker_security_code: securityCode } = stockDetails;
    const tokenSymbolList = {
      NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
      BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
    };

    const data1 = await getLtpStockListByTokenSymbolsAngelOne(
      tokenSymbolList,
      userID
    );

    // return res.send(data1);
    const url = ANGEL_ONE_CANCEL_RULE_URL;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const requestBody = {
      id: requestBodyObject.id,
      symboltoken: data1?.fetched[0]?.symbolToken,
      exchange: exchange,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    console.log("response____", data);
    if (data?.status == true) {
      return res.status(200).send({ data: data });
    } else {
      throw new BadRequestError(data?.message);
    }
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};

const handleAngelOneOrderStatusWS = async (req, res) => {
  try {
    const { closeOrOpen, userId } = req.body;
    if (closeOrOpen == true) {
      const TradingService = require("../../../broker/tradingService");
      const user = { userId: userId};
      const traTradingService = await TradingService.create(user);
      await traTradingService.webSocketOrderStatus(userId);
      res
        .status(200)
        .send({ message: "Open user socket connection successfull..." });
    } else {
      closeWebSocketConnection(userId);
      res
        .status(200)
        .send({ message: "Closed user socket connection successfull..." });
    }
  } catch (error) {
    errorResponse(error, 500, error.message, error);
  }
};

const getAngelOnePreviousDayCloseTickerPrice = async (req, res) => {
  try {
    const userID = req.params.id;
    const { exchange, symboltoken, fromdate, todate } = req.body;
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userID, broker_name: "ANGELONE" },
      raw: true,
    });
    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = ANGEL_ONE_CANDLE_DATA;
    const headers = ANGEL_ONE_HEADER(token, apiKey);

    const fromDate = `${fromdate} 00:00`;
    const toDate = `${todate} 23:59`;
    const interval = "ONE_DAY";

    const requestBody = {
      exchange: exchange,
      symboltoken: symboltoken,
      interval: interval,
      fromdate: fromDate,
      todate: toDate,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
      maxBodyLength: Infinity,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    console.log("response", data);
    if (data?.status == true) {
      return successResponse(res, 200, "Success", data);
    } else {
      throw new NotFoundError(data.message);
      // return errorResponse(res, 400, data?.message, data?.status)
    }
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};

const angelOneBrokerageCalculator = async (userId) => {
  try {
    const accessToken = await dd_broker.findOne({
      where: { reg_id: userId, broker_name: "ANGELONE" },
      raw: true,
    });

    const token = accessToken?.broker_other_details?.jwtToken;
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const headers = ANGEL_ONE_HEADER(token, apiKey);
    const url = ANGEL_ONE_BROKERAGE_CALCULATION_URL;
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD").toString();

    const orderbook = await angel_one_raw_orderbook.findAll({
      where: { createdAt: { [Op.gte]: today } },
      raw: true
    });

    for (let order of orderbook) {

      const product_type = order.producttype === "CNC" ? "DELIVERY" : order.producttype;
      const transaction_type = order.transactiontype === "BUY" ? "BUY" : "SELL";
      const quantity = parseInt(order.quantity);
      const price = parseFloat(order.price);
      const exchange = order.exchange;
      const symbol_name = order.tradingsymbol?.replace(/-EQ$/, '') || '';
      const tokenVal = order.symboltoken;

      const requestBody = {
        orders: [
          {
            product_type,
            transaction_type,
            quantity,
            price,
            exchange,
            symbol_name,
            token: tokenVal
          }
        ]
      };

      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(requestBody)
      });

      const result = await response.json();

      if (!result || !result.data || !result.data.summary || !result.data.charges) {
        console.warn(`Invalid response for ${symbol_name}:`, result);
        continue;
      }
      const { summary, charges } = result.data;

      const create = await angel_one_brokerage_summary.create({
        reg_id: userId,
        order_id: order.orderid || null,
        symbol_name,
        token: tokenVal,
        exchange,
        transaction_type,
        product_type,
        quantity,
        price,
        trade_value: summary.trade_value,
        total_charges: summary.total_charges,
        net_value: summary.trade_value - summary.total_charges,
        charges_breakup: charges,
        order_json_data: result.data,
      });
      console.log("Brokerage calculated and saved for order:", create);
    }

  } catch (error) {
    console.error("Error in angelOneBrokerageCalculator:", error);
  }
};

module.exports = {
  angelOneBrokerageCalculatorController,
  angelOneCustomerLogin,
  angelOneCustomerPortfolioGetHoldings,
  getAngelOneCustomerPortfolioGetAllHoldings,
  getAngelOneCustomerPortfolioGetPosition,
  angelOneCustomerProfile,
  convertPositionAngelOneCustomerPortfolio,
  getAngelOnePlaceOrder,
  getAngelOneModifyOrder,
  angelOneFundsAndMargins,
  angelOneLogout,
  angelOneCancelOrder,
  angelOneOrderBook,
  getAngelOneTradeBook,
  getAngelOneLTPData,
  getAngelOneIndividualOrderStatus,
  getAngelOneLiveMarketData,
  angelOneCreateRule,
  angelOneRuleDetails,
  angelOneCancelRule,
  angelOneRuleList,
  handleAngelOneOrderStatusWS,
  getAngelOnePreviousDayCloseTickerPrice,
  angelOneCustomerReLogin,
  angelOneModifyRule,
  angelOneBrokerageCalculator
};
