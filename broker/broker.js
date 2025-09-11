const { dd_orders } = require("../models/order/orderModel");
const { Redis } = require("ioredis");
const { redisOptions } = require("../util/redisConfig");
const { convertToCurrency } = require("../controllers/reuse/conversion");
const { dd_recent_run } = require("../models/recentRun/recentRunModel");
const BrokerageCalculator = require("./brokerageCalculation");
const { dd_fcm_token } = require("../models/firebase/ddFCMTokenModel");
const { sendPushNotification } = require("../services/pushNotificationService");
const { orderQueue } = require("../checkQueue");
const { handleAngelOneErrorStatus } = require("../controllers/websocket/angelOneWebSocket/brokerWebSocketMethods");
const { FOMO_TIME_IN_MINUTES } = require("../helpers/constants/queueContant");
const { ANGEL_ONE_LIVE_MARKET_DATA_URL } = require("../controllers/brokerApis/angelOneApis/angelOneApiConstant");

const redis = new Redis(redisOptions);
const fetch = require("node-fetch");
const { SmartAPI } = require("smartapi-javascript");
const { TOTP } = require("totp-generator");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");
let smart_api = new SmartAPI({
  api_key: "cuIpqgKY",
});


class BrokerInterface {
  constructor() {
    this.accountService = require("../controllers/account/accountMethods")
  }

  adjustOrderPrice(orderObject) {
    const orderPrice = convertToCurrency(orderObject.order_open_price);
    const orderIsBuy = orderObject.order_type === "BUY";
    let tickSize = 0;

    if (orderObject.order_exchange === "NSE") {
      if (orderPrice < 250) tickSize = 0.01;
      else if (orderPrice < 1000) tickSize = 0.05;
      else if (orderPrice < 5000) tickSize = 0.10;
      else if (orderPrice < 10000) tickSize = 0.50;
      else if (orderPrice < 20000) tickSize = 1.00;
      else tickSize = 5.00;
    } else if (orderObject.order_exchange === "BSE") {
      tickSize = orderPrice < 100 ? 0.01 : 0.05;
    }

    if (tickSize > 0) {
      let remainder = (orderPrice % tickSize).toFixed(2);
      remainder = convertToCurrency(remainder);

      if (orderIsBuy && remainder != tickSize) {
        orderObject.order_open_price = (orderPrice - remainder).toFixed(2);
      } else if (!orderIsBuy && remainder != 0) {
        orderObject.order_open_price = (orderPrice + (tickSize - remainder)).toFixed(2);
      }
    }

    return orderObject;
  }

  async webSocketOrderStatus(order) {
    throw new Error("Method not implemented");
  }

  async restartWebSocket_2_POINT_0(token) {
    throw new Error("Method not implemented");
  }
  // async startAngelOneSocketPrice(userId) {
  //   throw new Error("Method not implemented");
  // }



  async getOrderBook(order) {
    throw new Error("Method not implemnted")
  }

  async placeOrder(order) {
    throw new Error("Method not implemented");
  }

  async placeDayOrder(order) {
    throw new Error("Method not implemented");
  }

  async placeGttOrder(order) {
    throw new Error("Method not implemented");
  }
  async modifyGttOrder(order) {
    throw new Error("Method not implemented");
  }

  async checkOrder(orderId) {
    throw new Error("Method not implemented");
  }

  async modifyOrder(orderId) {
    throw new Error("Method not implemented");
  }

  async cancelOrder(orderDetails) {
    throw new Error("Method not implemented");
  }

  async cancelGttOrder(orderDetails) {
    throw new Error("Method not implemented");
  }

  async checkOrderBook(userId) {
    throw new Error("Method not implemented");
  }

  async getOrderDetails(orderDetails) {
    throw new Error("Method not implemented");
  }

  async getGttOrderDetails(orderDetails) {
    throw new Error("Method not implemented");
  }

  // async getFundsAndMargin(userId) {
  //   throw new Error("Method not implemented");
  // }
  // async getCustomerPortfolioGetAllHoldings(userId) {
  //   throw new Error("Method not implemented");
  // }

  async getPosition(userId) {
    throw new Error("Method not implemented");
  }

  async getLatestPrice(tickerId) {
    throw new Error("Method not implemented");
  }
  async getMarketData(tickerId ,userId) {
    const { ANGEL_ONE_HEADER } = require("../controllers/brokerApis/angelOneApis/angelOneMethods");
      try {
      console.log("here is the ticker_id of the marketData", tickerId ,userId);
      const stockDetails = await dd_ticker_list.findOne({
        where: { ticker_id: tickerId },
        raw: true,
      });
      const { ticker_exchange: exchange, ticker_security_code: symboltoken } =
        stockDetails;
      const req_body = {
        mode: "FULL",
        exchangeTokens: {
          [exchange]: [symboltoken],
        },
      };

       const token = TOTP.generate("26H3GR4F54R4FAHZMV7UABYTFY");
      let  sessionData = await smart_api.generateSession("C89902", "2255", token.otp);
      const { mode, exchangeTokens } = req_body;

       const url = ANGEL_ONE_LIVE_MARKET_DATA_URL;
       console.log("sessionData154", sessionData)
        const headers = ANGEL_ONE_HEADER(sessionData?.data?.jwtToken, "cuIpqgKY");

         const requestBody = {
            mode: mode,
            exchangeTokens: exchangeTokens
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        const responseData = await response.json();
        console.log("response171", responseData)
        if (responseData.status) {
            return responseData.data.fetched[0];
        } else {
            await handleAngelOneErrorStatus(responseData);
        }




    } catch (error) {
      throw error;
    }
  }

  async saveOrderToDB(orderObject, response) {
    orderObject.broker_order_id = response.data.orderid;
    orderObject.broker_uid = response.data.uniqueorderid;

    // const orderStatus = await kc.getOrders(response.order_id)
    const order = await dd_orders.create(orderObject);
    if (!orderObject.order_original_id) {
      await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
    }

    return order
  }

  async saveOrderToRedis(placeOrderObject, order) {
     console.log("order",order)
    const { tradingsymbol, transaction_type, exchange, Price } = placeOrderObject;
    const orderBook = "orderbook";
    const stockName = tradingsymbol;
    const upperCaseOrderType = transaction_type.toUpperCase();

    const orderKey = `${orderBook}:${stockName}:${exchange}:${upperCaseOrderType}`;
    const twoDigitPrice = convertToCurrency(parseFloat(Price).toFixed(2));

    const redisOutput = await redis.zadd(
      orderKey,
      twoDigitPrice,
      order.order_id
    );

    console.log("Pushed to Redis:", redisOutput, orderKey,order.order_id);
  }

  async saveGttOrderToDB(orderObject, response) {
    orderObject.broker_gtt_id = response?.data?.id
    const order = await dd_orders.create(orderObject);
    return order
  }


  async createOrder(orderObject, tradingMode, isInitialBuy) {
    try {
      let duplicateOrderList = [];
      let createOrderList = [];

      let isDuplicateOrder = await dd_orders.findOne({
        where: orderObject,
        raw: true,
      });

      const recent_run = await dd_recent_run.findOne({
        where: {
          user_id: orderObject?.order_user_id,
          trading_mode: orderObject?.order_trading_mode,
        },
        raw: true,
      });

      if (isDuplicateOrder) {
        duplicateOrderList.push(orderObject);
        return { status: false, duplicateOrderList, createOrderList };
      }

      if (recent_run) {
        orderObject.recent_run = recent_run?.recent_run_id;
      }

      this.adjustOrderPrice(orderObject);

      const brokerageCalculator = new BrokerageCalculator("Zerodha")
      await brokerageCalculator.loadBrokerDetails();
      const units = Math.abs(convertToUnits(orderObject.order_units));
      const price = convertToCurrency(orderObject.order_open_price);
      const brokerage = brokerageCalculator.calculationBrokerage(units, price);
      const tax_details = brokerageCalculator.taxCalculation(
        units,
        price,
        brokerage,
        orderObject.order_type == "BUY" ? true : false
      );

      orderObject.estimated_brokerage_cost = brokerage.toFixed(2);
      orderObject.estimated_total_tax_cost = tax_details.total.toFixed(2);
      const orderIsBuy = orderObject.order_type === "BUY";
      const orderDetails = await dd_orders.create(orderObject);
      if (tradingMode == "REALTIME-PAPER") {
        await addOrderInRedisOrderBook(
          orderObject.order_stock_name,
          orderObject.order_exchange,
          orderObject.order_open_price,
          orderDetails.order_id,
          orderIsBuy ? "buy" : "sell"
        );

      }

      console.log(orderDetails, orderDetails.dataValues.order_id, "here is the orderDetails281");
      orderObject.order_id = orderDetails.dataValues.order_id;
      createOrderList.push(orderDetails.dataValues);

      if (orderDetails?.dataValues?.order_trading_mode == "REALTIME-PAPER") {
        const fcmTokenDetails = await dd_fcm_token.findOne({
          where: {
            fcm_user_id: orderObject?.order_user_id,
          },
          order: [["created_at", "DESC"]],
          raw: true,
        });

        await sendPushNotification(
          [fcmTokenDetails?.fcm_token],
          "Order Executed",
          `${orderDetails.dataValues.order_type} ${orderDetails.dataValues.order_units} shares of ${orderDetails.dataValues.order_stock_name} at ₹${orderDetails.dataValues.order_open_price} on ${orderDetails.dataValues.order_exchange}.`
        );

        orderObject.order_id = orderDetails.dataValues.order_id;
        createOrderList.push(orderDetails.dataValues);

        if (
          isInitialBuy == true
        ) {
          console.log("Adding order to queue for processing...", orderQueue);
          await orderQueue.add(orderObject, {
            delay: 1000 * 60 * FOMO_TIME_IN_MINUTES, // 5 min
            removeOnComplete: true,
          });
        }
        await this.updateCountFieldsInAccountTbl(
          orderObject.order_user_id,
          tradingMode
        );

        return {
          status: true,
          duplicateOrderList,
          createOrderList,
        }
      }
    } catch (error) {
      console.log(error);

      throw error;
    }
    // return await this.orderService.createOrder(orderObject, tradingMode, isInitialBuy);
  }

  async fetchOrderDetailsbyUniqueID(RemoteOrderID) {
    return dd_orders.findOne({ where: { broker_uid: RemoteOrderID }, raw: true });
  }

  async fetchOrderDetailsByBrokerOrderId(brokerOrderID) {
    return dd_orders.findOne({ where: { broker_order_id: brokerOrderID }, raw: true });
  }

  async updateCountFieldsInAccountTbl(userID, trading_mode,transaction) {
    return await this.accountService.updateCountFieldsInAccountTbl(userID, trading_mode, transaction)
  }

  async handleCancelOrdersByBroker(orderObject) {
    await dd_orders.update(
      { order_status: "CANCELED", order_cancelled_by_broker: "YES", },
      { where: { broker_uid: orderObject.broker_uid } }
    )
  }

  async fetchUserNormalOpenOrder(user_id, trading_mode) {
    return await dd_orders.findAll({ where: { order_user_id: user_id, order_status: "OPEN", isDeletedOrders: false, order_trading_mode: trading_mode, order_follow_up: { [Op.ne]: "Cash_holding_order" }, broker_uid: { [Op.ne]: null }, broker_gtt_id: null }, raw: true });
  }

  async getUserIdsWithOpenOrders() {
    try {
      const userIds = await dd_orders.findAll({ where: { order_status: "OPEN", order_trading_mode: "REAL", isDeletedOrders: false }, attributes: ["order_user_id"], raw: true });
      const userIdsSet = new Set(userIds.map((user) => user.order_user_id));
      if (userIdsSet.size > 0) return [...userIdsSet];
      else return []

    } catch (error) {
      throw error;
    }
  }

  async fetchAllPreviousOrderCancelledByBroker() {
    const ordersCancelByBroker = await dd_orders.findAll({
      where: {
        order_status: "CANCELED",
        order_trading_mode: "REAL",
        order_cancelled_by_broker: "YES",
        isDeletedOrders: false,
        order_follow_up: { [Op.ne]: "Cash_holding_order" },
      },
      raw: true
    });

    const filteredOrders = {}
    ordersCancelByBroker.reduce((acc, order) => {
      if (!acc[order.order_original_id]) {
        acc[order.order_original_id] = 1
        if (filteredOrders[order.order_ticker_id]) {
          filteredOrders[order.order_ticker_id].push(order);
        } else {
          filteredOrders[order.order_ticker_id] = [order];
        }
      }
      return acc;
    }, {});

    return filteredOrders;
  }

async handlePlaceOrderResponse(responseData, orderObject) {
    if (responseData?.message == "SUCCESS" && orderObject) {
        orderObject.broker_order_id = responseData.data.orderid;
        orderObject.broker_uid = responseData.data.uniqueorderid;
        if (orderObject.order_status == "CANCELLED_BY_LADDER") {
            const updateOrderObject = {
                broker_order_id: orderObject.broker_order_id,
                broker_uid: orderObject.broker_uid,
                order_status: "OPEN"
            }
            await dd_orders.update(updateOrderObject, { where: { order_id: orderObject.order_id } });
        } else {
            const order = await dd_orders.create(orderObject);
            console.log(order, order.order_id, "here is the order_id407")
            orderObject.order_id =  order.order_id
            if (!orderObject.order_original_id) {
                await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
            }
            return responseData;
        }
    }
    return responseData;
}

async handlePlaceGTTOrderResponse(responseData, orderObject)  {
    if (responseData?.status == true) {
        if (orderObject) {
            orderObject.broker_gtt_id = responseData.data.id;
            if (orderObject.order_status == "CANCELLED_BY_LADDER") {
                const updateGttOrderObject = {
                    broker_gtt_id: orderObject.broker_gtt_id,
                    order_status: "OPEN",
                }
                await dd_orders.update(updateGttOrderObject, { where: { order_id: orderObject.order_id } });
            } else {
                const order = await dd_orders.create(orderObject);
                if (!orderObject.order_original_id) {
                    await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
                }
                return responseData;
            }
        }
        return responseData;
    } else {
        await handleAngelOneErrorStatus(responseData);
    }
    return responseData;
}
}

module.exports = {
  BrokerInterface
}

