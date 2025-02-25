// const { WebSocket } = require("ws");
// const { dd_broker } = require("../../models/broker/brokerModel");
// const { TOTP } = require("totp-generator");
// const { errorResponse, BadRequestError, AuthorizationError, InternalServerError, SessionRequestError } = require("../errorhandler/responseHandler");
// const { dd_orders } = require("../../models/order/orderModel");
// const { updateOrderStatusParameters, updateNumberOfTradesCountOfLadder, updateOrderPerformanceParameters, updateLadderRecentOrderAndPrevNextParameters, updateCumulativeExtraCashGenerated, handleLimitOrders, fetchAllOpenOrderOfByLadId, handleExecutionOfReduceTradeOrder, handleExecutionOfReplicateTradeOrder, executePartialNoFollowUpOrderForRealTrading, executeClosePositionSellOrderForRealTrading, executeDeleteLadderSellOrderForRealTrading,
//     // cancelPartialExecutedOrderForRealTrading
// } = require("../order/orderMethods");
// const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
// const { angelOneIndividualOrderStatus, cancelRealOrder, createAngelOnePlaceOrderObject, angelOnePlaceOrder, angelOneOrderBookMethod, verifyOrderBookOfUser } = require("../brokerApis/angelOneApis/angelOneMethods");
// const { dd_stock } = require("../../models/stock/stockModel");
// const { realTradingBroker } = require("../broker/brokerMethods");
// const { scheduleCronJob } = require("../cronScheduler/cronMethods");
// const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
// const { create_user_activity } = require("../activity/activityMethods");
// const { calculateCashGain, calculateCashNeededForCurrentOrder, calculateCashNeededForPreviousOrder, calculateRealizedProfitAndUnsoldStocksCashGain, calculateExtraCashGenerated } = require("../calculations/calculations");
// const { updateOrdersTradeStatusParameters, updateOrderTradesParameters } = require("../orderTrade/orderUpdateMethods");
// const { updateOrdersTradePerformanceParameters, updateOrdersTradeRelationParameters } = require("../orderTrade/orderTradeMethods");
// const { createTrade, updateTradeRelationParameters, findPreviousTradeId } = require("../trade/tradeMethods");
// const { updateLadderStatusParameters, updateLadderRelationParameters, updateLadderPerformanceParameters, updateLadderCalculatedParameters } = require("../ladder/ladderUpdateMethods");
// const { createOrUpdatePosition } = require("../position/positionMethods");
// const { updateOrderRelationParameters } = require("../order/orderUpdateMethods");
// const { updateAccountPerformanceParameters, updateAccountCalculatedValuesParameters } = require("../account/accountUpdateMethods");
// const { fetchDefaultBuySellQtyOfLadder, fetchLadderStepSize } = require("../reuse/reuseable2Methods");
// const { checkWithPrice } = require("../order/orderGenerationMethods");
// const { handleLimitOrdersValidations } = require("../order/orderValidationMethods");
// const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
// const { dd_positions } = require("../../models/position/positionModels");
// const { checkWithPricesDummy } = require("../dummy/checkWithPricesDummy");
// const moment = require('moment');
// const { Op, Sequelize } = require("sequelize");
// const { fetchLadderQuantity } = require("../reuse/reusableMethods");
// const { dd_trades } = require("../../models/trade/tradeModels");
// const { ANGEL_ONE_CUSTOMER_LOGIN_URL, ANGEL_ONE_COOKIE } = require("../brokerApis/angelOneApis/angelOneApiConstant");
// const {
//     SmartAPI
// } = require("smartapi-javascript");
// const { executeOrderForFomoBuySellOrderRealTrading } = require("../order/fomoOrderMethods");
// let smart_api = new SmartAPI({
//     api_key: "ud748TlJ", // PROVIDE YOUR API KEY HERE
//     // OPTIONAL : If user has valid access token and refresh token then it can be directly passed to the constructor.
//     // access_token: "YOUR_ACCESS_TOKEN",
//     // refresh_token: "YOUR_REFRESH_TOKEN"
// });
// const WEBSOCKET_URL = "wss://tns.angelone.in/smart-order-update";
// const { dd_angel_one_daily_order_book } = require("../../models/AngelOneOrderBook/angelOneDailyOrderBook");
// // const user_id = 4010;

// const userSockets = {}; // Object to store WebSocket instances per user

// let ws;
// const angelOneWebsocketOrderStatus = async (user_id) => {
//     try {
//         console.log("In angelOneWebsocketOrderStatus");
//         if (!user_id) {
//             // throw new BadRequestError("user_id not found");
//             return;
//         }
//         if (user_id && userSockets[user_id] && userSockets[user_id].readyState === WebSocket.OPEN) {
//             console.log("Connection already exists for user:", user_id);
//             // console.log("Connection already exists for user:", ws);
//             // setInterval(() => {
//             //     ws.ping();
//             // }, 5000)
//             return;
//         }

//         const dd_broker_details = await dd_broker.findOne({
//             where: { reg_id: user_id, broker_name: "AngelOne" },
//             raw: true,
//         });

//         if (!dd_broker_details || !dd_broker_details.broker_other_details.jwtToken) {
//             throw new BadRequestError("Authorization token not found.");
//         }

//         await new Promise((resolve, reject) => {
//             ws = new WebSocket(WEBSOCKET_URL, {
//                 headers: {
//                     Authorization: `Bearer ${dd_broker_details.broker_other_details.jwtToken}`,
//                 },
//             });

//             ws.on("open", () => {
//                 console.log("Connected to the WebSocket server.");
//                 ws.clientId = user_id;
//                 userSockets[user_id] = ws;


//                 // setInterval(() => {
//                 //     ws.ping();
//                 // }, 5000)

//                 resolve();


//             });

//             // ws.on('pong', (heartbeat) => {
//             //     console.log("pong from angelOneWebsocketOrderStatus", ws?.clientId);
//             // });


//             ws.on("message", (data) => {
//                 try {
//                     const response = JSON.parse(data);
//                     console.log("Received message:", response);
//                     if (response["order-status"]) {
//                         handleAngelOneOrderStatus(response["order-status"], response);
//                     }
//                 } catch (error) {
//                     throw error
//                 }
//             });

//             ws.on("error", (error) => {
//                 const user_id = Object.keys(userSockets).find((key) => userSockets[key] === ws);
//                 handleAngelOneWebSocketOrderStatusError(error, user_id, reject)
//             });

//             ws.on("close", () => {
//                 const user_id = Object.keys(userSockets).find((key) => userSockets[key] === ws);
//                 console.warn(`WebSocket connection closed for user ${user_id}. Removing from active sockets.`);
//                 delete userSockets[user_id];
//                 setTimeout(() => angelOneWebsocketOrderStatus(user_id), 5000); // Attempt reconnection after 5 seconds
//             });

//         });

//     } catch (error) {
//         throw error;
//     }
// }
// angelOneWebsocketOrderStatus(4121);
// async function handleAngelOneOrderStatus(orderStatus, response) {
//     try {
//         const brokerOrderId = response?.orderData?.orderid;
//         const orderObject = await fetchOrderDetailsByBrokerOrderId(brokerOrderId);
//         const ladderDetails = await fetchLadderDetails(orderObject?.order_ladder_id);

//         switch (orderStatus) {
//             case "AB00": // Order Open
//                 console.log("after-successful connection", response);
//                 break;

//             case "AB01": // Order Open
//                 console.log("Order created:", response);
//                 break;

//             case "AB02": // Order Cancelled
//                 console.log("Order cancelled:", response);
//                 if (response?.orderData?.text == "Exchange Mass cancel") {
//                     await handleCancelOrdersByBroker(orderObject);
//                 }
//                 break;
//             case "AB03": // Order Rejected
//                 await handleRejectedOrder(orderObject, ladderDetails);
//                 break;

//             case "AB04": // Order modified
//                 console.log("Order modified:", response);
//                 break;

//             case "AB05": // Order complete
//                 await handleCompletedOrder(orderObject, ladderDetails, "socket");
//                 break;

//             case "AB06": // after market order req received
//                 console.log("after market order req received", response);
//                 break;

//             case "AB07": // cancelled after market order
//                 console.log("cancelled after market order", response);
//                 break;

//             case "AB08": // modify after market order req received
//                 console.log("modify after market order req received");
//                 break;

//             case "AB09": // Order open pending ( partial executed )
//                 // await handlePartialOrder(orderObject, ladderDetails);
//                 break;

//             case "AB10": // Order open pending ( partial executed )
//                 console.log("trigger pending");
//                 break;

//             case "AB11": // Order open pending ( partial executed )
//                 // await handlePartialOrder(orderObject, ladderDetails);
//                 console.log("modify pending");
//                 break;

//             default:
//                 console.log("Unknown order status:", orderStatus, response);
//                 break;
//         }
//     } catch (error) {
//         throw error
//     }
// }

// async function handleRejectedOrder(orderObject, ladderDetails) {
//     try {
//         if (orderObject) {
//             const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
//             await executeOrderForRealTrading(orderObject, isInitialBuyExecuted, "", orderObject.order_user_id, orderObject.order_trading_mode);
//         }
//     } catch (error) {
//         console.log("Error in handleRejectedOrder: ", error);
//         throw error;
//     }
// }

// async function handleCompletedOrder(orderObject, ladderDetails, from) {
//     try {
//         console.log("from", from)
//         console.log("orderObject__handleCompletedOrder", orderObject)
//         if (orderObject) {// order already exist
//             const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
//             await executeOrderForRealTrading(orderObject, isInitialBuyExecuted, "", orderObject.order_user_id, orderObject.order_trading_mode);
//         }
//     } catch (error) {
//         console.log("Error in handleCompletedOrder: ", error);
//         // throw error;
//     }
// }

// async function handlePartialOrder(orderObject, ladderDetails) {
//     try {
//         console.log("Order is partially executed:");
//         // const responseMessage = await cancelPartialExecutedOrderForRealTrading(orderObject.order_user_id, orderObject.broker_order_id);
//         if (responseMessage === "SUCCESS") {
//             const statusResponse = await angelOneIndividualOrderStatus(orderObject.order_user_id, responseMessage.data.uniqueorderid);
//             if (statusResponse.orderstatus === "cancelled") {
//                 await executeOrderForRealTrading(orderObject, ladderDetails.lad_initial_buy_executed ? false : true, "", orderObject.order_user_id, orderObject.order_trading_mode, "PARTIALLY_CLOSED");
//             }
//         }
//     } catch (error) {
//         console.log("Error in handlePartialOrder: ", error);
//         throw error;
//     }
// }

// const handleAngelOneWebSocketOrderStatusError = (error, user_id, reject) => {
//     try {
//         const errorMessage = error.message;
//         if (errorMessage.split(" ").includes("403")) {
//             console.log("Your authorization token has expired. Please log in again with your broker account to continue.")
//             // implement re-login code for user to handle token expiration 
//             throw new AuthorizationError("Your authorization token has expired. Please log in again with your broker account to continue.", 403);
//         } else if (errorMessage.split(" ").includes("401")) {
//             throw new AuthorizationError("Your authorization token is invalid. Please log in again with your broker account to continue.", 401);
//         } else if (errorMessage.split(" ").includes("429")) {

//             throw new AuthorizationError("Connection limit exceeded. Please try again later.", 429);
//         } else {
//             throw new InternalServerError("WebSocket error:" + errorMessage);
//         }
//     } catch (error) {
//         reject(error);
//     }
// };

// async function fetchOrderDetailsByBrokerOrderId(brokerOrderId) {
//     return dd_orders.findOne({ where: { broker_order_id: brokerOrderId }, raw: true });
// }

// async function fetchLadderDetails(orderLadderId) {
//     return dd_ladders_implementation.findByPk(orderLadderId, { raw: true });
// }

// const executeOrderForRealTrading = async (
//     orderObject,
//     isInitialBuy,
//     res,
//     userId,
//     tradingMode,
//     order_status
// ) => {
//     try {
//         const order = {
//             id: orderObject.order_id,
//             units: orderObject.order_units,
//             price: orderObject.order_open_price,
//             productType: "LIMIT",
//             orderType: orderObject.order_type,
//             tickerId: orderObject.order_ticker_id,
//             userId: orderObject.order_user_id,
//             tradingMode: tradingMode,
//             broker_order_id: orderObject.broker_order_id,
//             broker_uid: orderObject.broker_uid,
//             order_status: order_status
//         };


//         console.log("orderObject in executeOrderForRealTrading", orderObject)

//         const ladderDetails = await dd_ladders_implementation.findByPk(
//             orderObject.order_ladder_id,
//             {
//                 raw: true,
//             }
//         );

//         let brokerOrderDetails = await realTradingBroker(order);

//         if (brokerOrderDetails.status == "Rejected") {
//             await cancelRealOrder(orderObject.order_user_id, orderObject);
//         }

//         if (orderObject.order_ladder_id == null &&
//             brokerOrderDetails.status == "Executed" &&
//             orderObject.order_follow_up == "NO_FOLLOW_UP"
//         ) {
//             await executeClosePositionSellOrderForRealTrading(
//                 res,
//                 orderObject,
//                 brokerOrderDetails,
//                 isInitialBuy
//             );
//         }
//         else if (parseInt(orderObject.order_open_price) < parseInt(ladderDetails.lad_target_price)) {
//             if (
//                 brokerOrderDetails.status == "Executed" &&
//                 orderObject.order_follow_up == "NO_FOLLOW_UP" &&
//                 orderObject.order_ladder_id !== null
//             ) {
//                 await executeDeleteLadderSellOrderForRealTrading(
//                     res,
//                     order,
//                     orderObject,
//                     brokerOrderDetails,
//                     ladderDetails,
//                     isInitialBuy
//                 );
//             } else if (
//                 brokerOrderDetails.status == "Executed" &&
//                 orderObject.order_follow_up == "PARTIAL_NO_FOLLOW_UP"
//             ) {
//                 await executePartialNoFollowUpOrderForRealTrading(
//                     res,
//                     orderObject,
//                     ladderDetails,
//                     brokerOrderDetails,
//                     order,
//                     userId,
//                 );
//             } else if (
//                 brokerOrderDetails.status == "Executed" &&
//                 orderObject.order_follow_up == "FomoBuyOrder"
//             ) {
//                 await executeOrderForFomoBuySellOrderRealTrading(
//                     orderObject,
//                     ladderDetails,
//                     res,
//                     userId,
//                     tradingMode,
//                     isInitialBuy,
//                 );
//             } else if (
//                 brokerOrderDetails.status == "Executed" &&
//                 orderObject.order_follow_up == "replicate_trade_no_follow_up"
//             ) {
//                 await handleExecutionOfReplicateTradeOrder(
//                     orderObject,
//                     ladderDetails,
//                     brokerOrderDetails,
//                     isInitialBuy,
//                     order,
//                     userId,
//                     res,
//                     createRealTradingOrder
//                 );
//             } else if (
//                 brokerOrderDetails.orderType == "SELL" &&
//                 brokerOrderDetails.status == "Executed" &&
//                 orderObject.order_follow_up == "reduce_trade_no_follow_up"
//             ) {
//                 await handleExecutionOfReduceTradeOrder(
//                     orderObject,
//                     ladderDetails,
//                     brokerOrderDetails,
//                     isInitialBuy,
//                     order,
//                     userId,
//                     res
//                 );
//             } else if (
//                 isInitialBuy == true &&
//                 brokerOrderDetails.status == "Executed" &&
//                 brokerOrderDetails.orderType == "BUY"
//             ) {
//                 // await scheduleCronJob(
//                 //     userId,
//                 //     orderObject.order_ladder_id,
//                 //     res,
//                 //     orderObject.order_id
//                 // );

//                 let type = `BUY Trade Execute`;
//                 let jsonData = {};

//                 jsonData.trade_exe_price = convertToCurrency(
//                     brokerOrderDetails.executedPrice
//                 );
//                 jsonData.ticketNumber = order.id;
//                 jsonData.buyQuantity = order.units;

//                 await create_user_activity(
//                     `${orderObject.order_stock_name} BUY Order Executed.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     jsonData,
//                     type,
//                     1,
//                     null,
//                     res
//                 );

//                 const cashGain = await calculateCashGain(
//                     brokerOrderDetails.executedUnits,
//                     brokerOrderDetails.executedPrice
//                 );

//                 await create_user_activity(
//                     `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );

//                 const extraCashGenerated = 0;

//                 await create_user_activity(
//                     `Extra cash generated for initial order ${order.id} : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );

//                 await updateOrdersTradeStatusParameters(
//                     orderObject.order_id,
//                     "CLOSED",
//                     brokerOrderDetails.executedUnits,
//                     cashGain,
//                     "BUY",
//                     brokerOrderDetails.executedPrice,
//                     res
//                 );

//                 await updateOrdersTradePerformanceParameters(
//                     orderObject.order_id,
//                     null,
//                     res
//                 );
//                 await updateOrdersTradeRelationParameters(
//                     orderObject.order_id,
//                     null,
//                     orderObject.order_ladder_id,
//                     null,
//                     res
//                 );

//                 await updateOrderStatusParameters(
//                     orderObject.order_id,
//                     "CLOSED",
//                     brokerOrderDetails.executedUnits,
//                     cashGain,
//                     brokerOrderDetails.executedPrice,
//                     res
//                 );
//                 await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
//                 await updateOrderPerformanceParameters(
//                     orderObject.order_id,
//                     null,
//                     extraCashGenerated,
//                     res
//                 );

//                 const createdTradeDetails = await createTrade(
//                     orderObject.order_id,
//                     cashGain,
//                     0,
//                     extraCashGenerated,
//                     res
//                 );

//                 await create_user_activity(
//                     `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Trade created",
//                     2,
//                     null,
//                     res
//                 );

//                 const cashNeededForCurrentOrder =
//                     await calculateCashNeededForCurrentOrder(
//                         orderObject,
//                         ladderDetails
//                     );
//                 await create_user_activity(
//                     `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );
//                 const cashNeededForPreviousOrder = ladderDetails.lad_cash_needed;
//                 const differenceInPrevAndCurrentcashNeededOfALadder =
//                     cashNeededForCurrentOrder - cashNeededForPreviousOrder;
//                 if (createdTradeDetails.status == true) {
//                     await updateLadderStatusParameters(
//                         createdTradeDetails.data.trade_ladder_id,
//                         cashGain,
//                         createdTradeDetails.data.trade_execution_price,
//                         createdTradeDetails.data.trade_total_units,
//                         true,
//                         orderObject.order_open_price,
//                         cashNeededForCurrentOrder,
//                         res
//                     );
//                     await updateLadderRelationParameters(
//                         createdTradeDetails.data.trade_ladder_id,
//                         createdTradeDetails.data.trade_id,
//                         null,
//                         res
//                     );
//                     await updateLadderPerformanceParameters(
//                         orderObject.order_ladder_id,
//                         extraCashGenerated,
//                         null,
//                         res
//                     );

//                     await updateLadderCalculatedParameters(
//                         orderObject.order_ladder_id,
//                         cashGain,
//                         res
//                     );

//                     await updateOrdersTradeRelationParameters(
//                         orderObject.order_id,
//                         createdTradeDetails.data.trade_id,
//                         null,
//                         null,
//                         res
//                     );
//                 }

//                 await updateLadderRecentOrderAndPrevNextParameters(
//                     orderObject.order_ladder_id,
//                     orderObject.order_id
//                 );

//                 const checkTickerPositionExist = await dd_positions.findOne({ where: { postn_ticker_id: orderObject.order_ticker_id, postn_user_id: orderObject.order_user_id, postn_trading_mode: orderObject.order_trading_mode, postn_position_status: "OPEN", isDeletedPosition: false } })

//                 const positionDetails = await createOrUpdatePosition(
//                     cashGain,
//                     brokerOrderDetails.executedUnits,
//                     0,
//                     extraCashGenerated,
//                     orderObject,
//                     cashGain,
//                     res
//                 );

//                 if (checkTickerPositionExist) {
//                     await updateLadderRelationParameters(orderObject.order_ladder_id, null, positionDetails.postn_id, res);
//                     await updateOrdersTradeRelationParameters(orderObject.order_id, null, null, positionDetails.postn_id, res);
//                     await updateOrderRelationParameters(orderObject.order_id, positionDetails.postn_id, res);
//                 }

//                 // console.log("positionDetails_____", positionDetails)

//                 await updateAccountPerformanceParameters(
//                     orderObject,
//                     0,
//                     extraCashGenerated
//                 );

//                 await updateAccountCalculatedValuesParameters(
//                     orderObject,
//                     cashGain,
//                     differenceInPrevAndCurrentcashNeededOfALadder
//                 );

//                 await updateCumulativeExtraCashGenerated(
//                     orderObject.order_ladder_id,
//                     orderObject.order_id,
//                     userId,
//                     res
//                 );

//                 if (createdTradeDetails.status == true) {
//                     await updateTradeRelationParameters(
//                         createdTradeDetails.data.trade_id,
//                         positionDetails.postn_id,
//                         res
//                     );
//                 }

//                 const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
//                     orderObject.order_ladder_id
//                 );

//                 await create_user_activity(
//                     `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
//                     order.userId,
//                     ladderDetails.lad_id,
//                     {},
//                     "Fetch Details",
//                     3,
//                     null,
//                     res
//                 );

//                 const ladderStepSize = await fetchLadderStepSize(
//                     orderObject.order_ladder_id
//                 );

//                 await create_user_activity(
//                     `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
//                     order.userId,
//                     ladderDetails.lad_id,
//                     {},
//                     "Fetch Details",
//                     3,
//                     null,
//                     res
//                 );

//                 const dummyPricesAndQtyObject = await checkWithPricesDummy(
//                     orderObject.order_open_price,
//                     ladderStepSize,
//                     ladderDefaultBuySellQty,
//                     res
//                 );

//                 const limitOrderBuyPrice = dummyPricesAndQtyObject.buyPrice;
//                 const limitOrderBuyQty = dummyPricesAndQtyObject.buyQty;
//                 const limitOrderSellPrice = dummyPricesAndQtyObject.sellPrice;
//                 const limitOrderSellQty = dummyPricesAndQtyObject.sellQty;

//                 await create_user_activity(
//                     `Validating new limit orders: \nBuy Price: ${limitOrderBuyPrice} and Buy Quantity: ${limitOrderBuyQty}, \nSell Price: ${limitOrderSellPrice} and Sell Quantity: ${limitOrderSellQty}`,
//                     order.userId,
//                     ladderDetails.lad_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );

//                 if (createdTradeDetails.status == true) {
//                     const orderValidationDetails = await handleLimitOrdersValidations(
//                         orderObject.order_id,
//                         orderObject.order_user_id,
//                         limitOrderBuyPrice,
//                         limitOrderBuyQty,
//                         limitOrderSellPrice,
//                         limitOrderSellQty,
//                         res
//                     );

//                     await handleLimitOrders(
//                         orderObject.order_id,
//                         orderObject.order_user_id,
//                         createdTradeDetails.data.trade_id,
//                         limitOrderBuyPrice,
//                         limitOrderBuyQty,
//                         limitOrderSellPrice,
//                         limitOrderSellQty,
//                         orderValidationDetails.tradesToSettle,
//                         res,
//                         createRealTradingOrder
//                     );
//                 }
//             } else if (
//                 isInitialBuy == false &&
//                 brokerOrderDetails.status == "Executed" &&
//                 brokerOrderDetails.orderType == "BUY"
//             ) {
//                 console.log("BUY Order Executed.");
//                 // await scheduleCronJob(
//                 //     userId,
//                 //     orderObject.order_ladder_id,
//                 //     res,
//                 //     orderObject.order_id
//                 // );

//                 let type = `BUY Trade Execute`;
//                 let jsonData = {};

//                 jsonData.trade_exe_price = convertToCurrency(
//                     brokerOrderDetails.executedPrice
//                 );
//                 jsonData.ticketNumber = order.id;
//                 jsonData.buyQuantity = order.units;

//                 await create_user_activity(
//                     `${orderObject.order_stock_name} BUY Order Executed.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     jsonData,
//                     type,
//                     1,
//                     null,
//                     res
//                 );

//                 type = `sellOrderClosed`;

//                 const cashGain = await calculateCashGain(
//                     brokerOrderDetails.executedUnits,
//                     brokerOrderDetails.executedPrice
//                 );

//                 await create_user_activity(
//                     `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );

//                 const extraCashGenerated = await calculateExtraCashGenerated(
//                     cashGain,
//                     orderObject.order_id,
//                     orderObject.order_ladder_id,
//                     res
//                 );

//                 await create_user_activity(
//                     `Extra cash generated for order ${order.id} : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );

//                 await updateOrdersTradeStatusParameters(
//                     orderObject.order_id,
//                     "CLOSED",
//                     brokerOrderDetails.executedUnits,
//                     cashGain,
//                     "BUY",
//                     brokerOrderDetails.executedPrice,
//                     res
//                 );
//                 await updateOrdersTradePerformanceParameters(
//                     orderObject.order_id,
//                     null,
//                     res
//                 );
//                 await updateOrdersTradeRelationParameters(
//                     orderObject.order_id,
//                     null,
//                     orderObject.order_ladder_id,
//                     null,
//                     res
//                 );

//                 await updateOrderStatusParameters(
//                     orderObject.order_id,
//                     "CLOSED",
//                     brokerOrderDetails.executedUnits,
//                     cashGain,
//                     brokerOrderDetails.executedPrice,
//                     res
//                 );
//                 await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
//                 await updateOrderPerformanceParameters(
//                     orderObject.order_id,
//                     null,
//                     extraCashGenerated,
//                     res
//                 );

//                 console.log("Updating cumulative extra cash generated.");
//                 await updateCumulativeExtraCashGenerated(
//                     orderObject.order_ladder_id,
//                     orderObject.order_id,
//                     userId,
//                     res
//                 );

//                 const createdTradeDetails = await createTrade(
//                     orderObject.order_id,
//                     cashGain,
//                     0,
//                     extraCashGenerated,
//                     res
//                 );

//                 await create_user_activity(
//                     `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Trade created",
//                     2,
//                     null,
//                     res
//                 );

//                 const cashNeededForCurrentOrder =
//                     await calculateCashNeededForCurrentOrder(
//                         orderObject,
//                         ladderDetails
//                     );

//                 await create_user_activity(
//                     `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );
//                 const cashNeededForPreviousOrder =
//                     await calculateCashNeededForPreviousOrder(ladderDetails);
//                 const differenceInPrevAndCurrentcashNeededOfALadder =
//                     cashNeededForCurrentOrder - cashNeededForPreviousOrder;
//                 if (createdTradeDetails.status == true) {
//                     await updateLadderStatusParameters(
//                         createdTradeDetails.data.trade_ladder_id,
//                         cashGain,
//                         createdTradeDetails.data.trade_execution_price,
//                         createdTradeDetails.data.trade_total_units,
//                         true,
//                         orderObject.order_open_price,
//                         cashNeededForCurrentOrder,
//                         res
//                     );

//                     await updateLadderRelationParameters(
//                         createdTradeDetails.data.trade_ladder_id,
//                         createdTradeDetails.data.trade_id,
//                         null,
//                         res
//                     );

//                     await updateLadderPerformanceParameters(
//                         orderObject.order_ladder_id,
//                         extraCashGenerated,
//                         null,
//                         res
//                     );

//                     await updateLadderCalculatedParameters(
//                         orderObject.order_ladder_id,
//                         cashGain,
//                         res
//                     );

//                     await updateOrdersTradeRelationParameters(
//                         orderObject.order_id,
//                         createdTradeDetails.data.trade_id,
//                         null,
//                         null,
//                         res
//                     );
//                 }

//                 await updateLadderRecentOrderAndPrevNextParameters(
//                     orderObject.order_ladder_id,
//                     orderObject.order_id
//                 );

//                 const positionDetails = await createOrUpdatePosition(
//                     cashGain,
//                     brokerOrderDetails.executedUnits,
//                     0,
//                     extraCashGenerated,
//                     orderObject,
//                     cashGain,
//                     res
//                 );

//                 console.log("positionDetails", positionDetails)
//                 await updateAccountPerformanceParameters(
//                     orderObject,
//                     0,
//                     extraCashGenerated
//                 );

//                 await updateAccountCalculatedValuesParameters(
//                     orderObject,
//                     cashGain,
//                     differenceInPrevAndCurrentcashNeededOfALadder
//                 );
//                 if (createdTradeDetails.status == true) {
//                     console.log("positionDetails____", positionDetails);
//                     await updateTradeRelationParameters(
//                         createdTradeDetails.data.trade_id,
//                         positionDetails.postn_id,
//                         res
//                     );
//                 }

//                 const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
//                     orderObject.order_ladder_id
//                 );

//                 await create_user_activity(
//                     `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
//                     order.userId,
//                     ladderDetails.lad_id,
//                     {},
//                     "Fetch Details",
//                     3,
//                     null,
//                     res
//                 );

//                 const ladderStepSize = await fetchLadderStepSize(
//                     orderObject.order_ladder_id
//                 );

//                 await create_user_activity(
//                     `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
//                     order.userId,
//                     ladderDetails.lad_id,
//                     {},
//                     "Fetch Details",
//                     3,
//                     null,
//                     res
//                 );

//                 const ladderQuantity = await fetchLadderQuantity(
//                     orderObject.order_ladder_id
//                 );

//                 await create_user_activity(
//                     `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
//                     order.userId,
//                     ladderDetails.lad_id,
//                     {},
//                     "Fetch Details",
//                     3,
//                     null,
//                     res
//                 );

//                 const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
//                     orderObject.order_ladder_id,
//                     orderObject.order_id,
//                     "BUY",
//                     res
//                 );

//                 const orderToCancel = await dd_orders.findOne({
//                     where: {
//                         previous_ladder_order_id:
//                             orderObject.previous_ladder_order_id,
//                         order_status: "OPEN",
//                         order_id: { [Op.ne]: orderObject.order_id }
//                     },
//                     raw: true,
//                 });

//                 if (orderToCancel) {
//                     await create_user_activity(
//                         `Order to cancel is ${orderToCancel.order_id}.`,
//                         userId,
//                         ladderDetails.lad_id,
//                         {},
//                         "Calculate Details",
//                         2,
//                         null,
//                         res
//                     );

//                     await cancelRealOrder(orderObject.order_user_id, orderToCancel);
//                     type = `sellOrderClosed`;
//                     await create_user_activity(
//                         `${orderToCancel.order_stock_name} Sell Order Closed. ${orderToCancel.order_id}`,
//                         order.userId,
//                         orderObject.order_ladder_id,
//                         jsonData,
//                         type,
//                         1,
//                         null,
//                         res
//                     );
//                 }

//                 // let price = null;
//                 // if (tradingMode == "SIMULATION-PAPER") {
//                 //     price = tickerActualPrice[0].us_simulated_price;
//                 // } else if (tradingMode == "REALTIME-PAPER") {
//                 //     price = tickerActualPrice[0].us_ltp_provided_by_broker;
//                 // } else if (tradingMode == "REAL") {
//                 //     price = tickerActualPrice[0].us_ltp_provided_by_broker;
//                 // }
//                 const result = await checkWithPrice(
//                     convertToCurrency(brokerOrderDetails.executedPrice),
//                     ladderQuantity,
//                     ladderOpenOrderDetails.sellPrice,
//                     ladderOpenOrderDetails.buyPrice,
//                     Math.abs(ladderOpenOrderDetails.sellQty),
//                     ladderOpenOrderDetails.buyQty,
//                     ladderStepSize,
//                     ladderDefaultBuySellQty
//                 );
//                 console.log("Price check result:", result);
//                 await create_user_activity(
//                     `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
//                     userId,
//                     ladderDetails.lad_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );


//                 console.log("here is the result", result);
//                 if (createdTradeDetails.status == true) {
//                     if (result[4] == true) {
//                         const limitOrderBuyPrice = result[2];
//                         const limitOrderBuyQty = result[3];
//                         const limitOrderSellPrice = result[0];
//                         const limitOrderSellQty = result[1];

//                         const orderValidationDetails = await handleLimitOrdersValidations(
//                             orderObject.order_id,
//                             orderObject.order_user_id,
//                             limitOrderBuyPrice,
//                             limitOrderBuyQty,
//                             limitOrderSellPrice,
//                             limitOrderSellQty,
//                             res
//                         );
//                         console.log("Order Validation Details:", orderValidationDetails);

//                         const orderListCreated = await handleLimitOrders(
//                             orderObject.order_id,
//                             orderObject.order_user_id,
//                             createdTradeDetails.data.trade_id,
//                             limitOrderBuyPrice,
//                             limitOrderBuyQty,
//                             limitOrderSellPrice,
//                             limitOrderSellQty,
//                             orderValidationDetails.tradesToSettle,
//                             res,
//                             createRealTradingOrder
//                         );
//                         console.log("Order List Created:", orderListCreated);
//                     }
//                 }
//             } else if (
//                 isInitialBuy == false &&
//                 brokerOrderDetails.status == "Executed" &&
//                 brokerOrderDetails.orderType == "SELL"
//             ) {
//                 // await scheduleCronJob(
//                 //     userId,
//                 //     orderObject.order_ladder_id,
//                 //     res,
//                 //     orderObject.order_id
//                 // );

//                 const trade = await dd_trades.findOne({
//                     where: {
//                         trade_ladder_id: orderObject.order_ladder_id,
//                         trade_status: "UNSETTLED",
//                     },
//                     order: [["createdAt", "DESC"]],
//                     raw: true,
//                 });

//                 const purchasePrice = trade.trade_execution_price;

//                 let type = `SELL Trade Execute`;
//                 let jsonData = {};

//                 jsonData.trade_exe_price = convertToCurrency(
//                     brokerOrderDetails.executedPrice
//                 );
//                 jsonData.ticketNumber = order.id;
//                 jsonData.sellQuantity = order.units;
//                 jsonData.profit = convertToCurrency((
//                     -order.units *
//                     (convertToCurrency(brokerOrderDetails.executedPrice) -
//                         convertToCurrency(purchasePrice))
//                 ).toFixed(2));

//                 await create_user_activity(
//                     `${orderObject.order_stock_name} Sell Order Executed.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     jsonData,
//                     type,
//                     1,
//                     null,
//                     res
//                 );

//                 console.log("at line number 3580");
//                 const cashGain = await calculateCashGain(
//                     brokerOrderDetails.executedUnits,
//                     brokerOrderDetails.executedPrice
//                 );

//                 await create_user_activity(
//                     `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );

//                 const extraCashGenerated = await calculateExtraCashGenerated(
//                     cashGain,
//                     orderObject.order_id,
//                     orderObject.order_ladder_id,
//                     res
//                 );

//                 await create_user_activity(
//                     `Extra cash generated for order ${order.id} : ${extraCashGenerated}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );

//                 const { totalRealizedProfit, totalUnsoldStockCashGain } =
//                     await calculateRealizedProfitAndUnsoldStocksCashGain(
//                         brokerOrderDetails.executedUnits,
//                         brokerOrderDetails.executedPrice,
//                         orderObject.order_ladder_id,
//                         extraCashGenerated,
//                         res
//                     );
//                 console.log("at line number 3600");
//                 await updateOrderTradesParameters(
//                     orderObject.order_id,
//                     brokerOrderDetails.executedUnits,
//                     brokerOrderDetails.executedPrice
//                 );

//                 console.log("realizedProfit", totalRealizedProfit);

//                 await updateOrdersTradePerformanceParameters(
//                     orderObject.order_id,
//                     totalRealizedProfit,
//                     res
//                 );
//                 await updateOrdersTradeRelationParameters(
//                     orderObject.order_id,
//                     null,
//                     orderObject.order_ladder_id,
//                     null,
//                     res
//                 );

//                 await updateOrderStatusParameters(
//                     orderObject.order_id,
//                     "CLOSED",
//                     brokerOrderDetails.executedUnits,
//                     cashGain,
//                     brokerOrderDetails.executedPrice,
//                     res
//                 );
//                 await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
//                 await updateOrderPerformanceParameters(
//                     orderObject.order_id,
//                     totalRealizedProfit,
//                     extraCashGenerated,
//                     res
//                 );

//                 const previousTradeId = await findPreviousTradeId(
//                     orderObject.order_ladder_id,
//                     orderObject.order_user_id,
//                     res
//                 );

//                 const cashNeededForCurrentOrder =
//                     await calculateCashNeededForCurrentOrder(
//                         orderObject,
//                         ladderDetails
//                     );

//                 await create_user_activity(
//                     `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
//                     order.userId,
//                     orderObject.order_ladder_id,
//                     {},
//                     "Calculate Details",
//                     2,
//                     null,
//                     res
//                 );
//                 const cashNeededForPreviousOrder =
//                     await calculateCashNeededForPreviousOrder(ladderDetails);
//                 const differenceInPrevAndCurrentcashNeededOfALadder =
//                     cashNeededForCurrentOrder - cashNeededForPreviousOrder;
//                 console.log("at line number 3650");
//                 await updateLadderStatusParameters(
//                     orderObject.order_ladder_id,
//                     cashGain,
//                     brokerOrderDetails.executedPrice,
//                     orderObject.order_units,
//                     true,
//                     orderObject.order_open_price,
//                     cashNeededForCurrentOrder,
//                     res
//                 );
//                 console.log("at line number 3661");
//                 await updateLadderRelationParameters(
//                     orderObject.order_ladder_id,
//                     previousTradeId,
//                     null,
//                     res
//                 );
//                 console.log("at line number 3668");
//                 await updateLadderPerformanceParameters(
//                     orderObject.order_ladder_id,
//                     extraCashGenerated,
//                     totalRealizedProfit,
//                     res
//                 );
//                 console.log("at line number 3675");
//                 await updateLadderCalculatedParameters(
//                     orderObject.order_ladder_id,
//                     totalUnsoldStockCashGain,
//                     res
//                 );
//                 console.log("at line number 3681");
//                 await updateOrdersTradeRelationParameters(
//                     orderObject.order_id,
//                     previousTradeId,
//                     null,
//                     null,
//                     res
//                 );
//                 console.log("at line number 3689");
//                 await updateLadderRecentOrderAndPrevNextParameters(
//                     orderObject.order_ladder_id,
//                     orderObject.order_id
//                 );
//                 console.log("at line number 3694");
//                 const positionDetails = await createOrUpdatePosition(
//                     cashGain,
//                     brokerOrderDetails.executedUnits,
//                     totalRealizedProfit,
//                     extraCashGenerated,
//                     orderObject,
//                     totalUnsoldStockCashGain,
//                     res
//                 );
//                 console.log("at line number 3704");
//                 await updateAccountPerformanceParameters(
//                     orderObject,
//                     totalRealizedProfit,
//                     extraCashGenerated
//                 );
//                 console.log("at line number 3710");
//                 await updateAccountCalculatedValuesParameters(
//                     orderObject,
//                     totalUnsoldStockCashGain,
//                     differenceInPrevAndCurrentcashNeededOfALadder
//                 );
//                 console.log("at line number 3716");
//                 await updateTradeRelationParameters(
//                     previousTradeId,
//                     positionDetails.postn_id,
//                     res
//                 );
//                 console.log("at line number 3722");
//                 let ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
//                     orderObject.order_ladder_id
//                 );

//                 await create_user_activity(
//                     `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
//                     order.userId,
//                     ladderDetails.lad_id,
//                     {},
//                     "Fetch Details",
//                     3,
//                     null,
//                     res
//                 );

//                 const ladderStepSize = await fetchLadderStepSize(
//                     orderObject.order_ladder_id
//                 );

//                 await create_user_activity(
//                     `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
//                     order.userId,
//                     ladderDetails.lad_id,
//                     {},
//                     "Fetch Details",
//                     3,
//                     null,
//                     res
//                 );

//                 const ladderQuantity = await fetchLadderQuantity(
//                     orderObject.order_ladder_id
//                 );

//                 await create_user_activity(
//                     `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
//                     order.userId,
//                     ladderDetails.lad_id,
//                     {},
//                     "Fetch Details",
//                     3,
//                     null,
//                     res
//                 );

//                 const openOrderDetails = await dd_orders.findAll({
//                     attributes: ["order_open_price", "order_units"],
//                     where: {
//                         order_status: "OPEN",
//                         order_ladder_id: ladderDetails.lad_id,
//                     },
//                     raw: true,
//                 });

//                 if (openOrderDetails.length < 2) {
//                     await updateOrderPerformanceParameters(
//                         orderObject.order_id,
//                         totalRealizedProfit,
//                         extraCashGenerated,
//                         res
//                     );

//                     await updateCumulativeExtraCashGenerated(
//                         orderObject.order_ladder_id,
//                         orderObject.order_id,
//                         userId,
//                         res
//                     );

//                     const ladderOpenOrderDetails = {
//                         sellPrice:
//                             ladderStepSize + parseFloat(orderObject.order_open_price),
//                         buyPrice:
//                             parseFloat(orderObject.order_open_price) - ladderStepSize,
//                         buyQty: ladderDefaultBuySellQty,
//                         sellQty: -ladderDefaultBuySellQty,
//                     };

//                     const orderValidationDetails = await handleLimitOrdersValidations(
//                         orderObject.order_id,
//                         orderObject.order_user_id,
//                         ladderOpenOrderDetails.buyPrice,
//                         ladderOpenOrderDetails.buyQty,
//                         ladderOpenOrderDetails.sellPrice,
//                         ladderOpenOrderDetails.sellQty,
//                         res
//                     );

//                     await handleLimitOrders(
//                         orderObject.order_id,
//                         orderObject.order_user_id,
//                         previousTradeId,
//                         ladderOpenOrderDetails.buyPrice,
//                         ladderOpenOrderDetails.buyQty,
//                         ladderOpenOrderDetails.sellPrice,
//                         ladderOpenOrderDetails.sellQty,
//                         orderValidationDetails.tradesToSettle,
//                         res,
//                         createRealTradingOrder
//                     );

//                 } else {
//                     const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
//                         orderObject.order_ladder_id,
//                         orderObject.order_id,
//                         "SELL",
//                         res
//                     );


//                     const orderToCancel = await dd_orders.findOne({
//                         where: {
//                             previous_ladder_order_id: orderObject.previous_ladder_order_id,
//                             order_status: "OPEN",
//                             order_id: { [Op.ne]: orderObject.order_id }
//                         },
//                         raw: true,
//                     });

//                     if (orderToCancel) {
//                         await create_user_activity(
//                             `Order to cancel is ${orderToCancel.order_id}.`,
//                             userId,
//                             ladderDetails.lad_id,
//                             {},
//                             "Calculate Details",
//                             2,
//                             null,
//                             res
//                         );
//                         await cancelRealOrder(orderObject.order_user_id, orderToCancel);

//                         type = `buyOrderClosed`;
//                         await create_user_activity(
//                             `${orderToCancel.order_stock_name} Buy Order Closed. ${orderToCancel.order_id}`,
//                             order.userId,
//                             orderObject.order_ladder_id,
//                             jsonData,
//                             type,
//                             1,
//                             null,
//                             res
//                         );
//                     }

//                     await updateOrderPerformanceParameters(
//                         orderObject.order_id,
//                         totalRealizedProfit,
//                         extraCashGenerated,
//                         res
//                     );

//                     console.log("at line number 3743");
//                     const result = await checkWithPrice(
//                         convertToCurrency(brokerOrderDetails.executedPrice),
//                         ladderQuantity,
//                         ladderOpenOrderDetails.sellPrice,
//                         ladderOpenOrderDetails.buyPrice,
//                         Math.abs(ladderOpenOrderDetails.sellQty),
//                         ladderOpenOrderDetails.buyQty,
//                         ladderStepSize,
//                         ladderDefaultBuySellQty
//                     );
//                     await create_user_activity(
//                         `Validating new limit order: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
//                         userId,
//                         ladderDetails.lad_id,
//                         {},
//                         "Calculate Details",
//                         2,
//                         null,
//                         res
//                     );
//                     console.log("at line number 3754");
//                     await updateCumulativeExtraCashGenerated(
//                         orderObject.order_ladder_id,
//                         orderObject.order_id,
//                         userId,
//                         res
//                     );
//                     console.log("at line number 3760");
//                     if (result[4] == true) {
//                         const limitOrderBuyPrice = result[2];
//                         let limitOrderBuyQty = result[3];
//                         const limitOrderSellPrice = result[0];
//                         let limitOrderSellQty = result[1];

//                         if (
//                             ladderQuantity <= ladderDefaultBuySellQty &&
//                             ladderQuantity != 0
//                         ) {
//                             limitOrderSellQty = ladderQuantity;
//                             limitOrderBuyQty = ladderDefaultBuySellQty;
//                         }
//                         console.log("at line number 3774");
//                         const orderValidationDetails = await handleLimitOrdersValidations(
//                             orderObject.order_id,
//                             orderObject.order_user_id,
//                             limitOrderBuyPrice,
//                             limitOrderBuyQty,
//                             limitOrderSellPrice,
//                             limitOrderSellQty,
//                             res
//                         );
//                         console.log("at line number 3784", orderValidationDetails);

//                         await handleLimitOrders(
//                             orderObject.order_id,
//                             orderObject.order_user_id,
//                             previousTradeId,
//                             limitOrderBuyPrice,
//                             limitOrderBuyQty,
//                             limitOrderSellPrice,
//                             limitOrderSellQty,
//                             orderValidationDetails.tradesToSettle,
//                             res,
//                             createRealTradingOrder
//                         );
//                     }
//                 }
//             }
//         }
//         else {
//             // await create_user_activity(
//             //   `Checking if ${orderObject.order_type
//             //   } order is executable. \nIs market price (${convertToCurrency(
//             //     price
//             //   ).toFixed(2)}) has reached to ${orderObject.order_type} order ${orderObject.order_id
//             //   } price (${convertToCurrency(orderObject.order_open_price).toFixed(
//             //     2
//             //   )}).`,
//             //   userId,
//             //   ladderDetails.lad_id,
//             //   {},
//             //   "Calculate Details",
//             //   2,
//             //   null,
//             //   res
//             // );

//             // if (brokerOrderDetails.status == "Rejected") {
//             //   await create_user_activity(
//             //     `${orderObject.order_type} order ${orderObject.order_id
//             //     } is not executed. Because market price (${convertToCurrency(
//             //       price
//             //     ).toFixed(2)}) ${orderObject.order_type == "BUY"
//             //       ? "is not smaller than or equal"
//             //       : "is not greater than or equal"
//             //     } to ${orderObject.order_type} price (${convertToCurrency(
//             //       orderObject.order_open_price
//             //     ).toFixed(2)}).`,
//             //     userId,
//             //     ladderDetails.lad_id,
//             //     {},
//             //     "Calculate Details",
//             //     2,
//             //     null,
//             //     res
//             //   );
//             // }

//             const buyOrder = await dd_orders.findOne({
//                 where: {
//                     order_type: "BUY",
//                     previous_ladder_order_id: orderObject.previous_ladder_order_id,
//                     order_status: "OPEN",
//                     order_id: { [Op.ne]: orderObject.order_id },
//                 },
//                 attributes: ["order_id"],
//                 raw: true,
//             });

//             if (buyOrder) {
//                 if (
//                     isInitialBuy == false &&
//                     brokerOrderDetails.status == "Executed" &&
//                     brokerOrderDetails.orderType == "SELL"
//                 ) {
//                     let type = `SELL Trade Execute`;
//                     let jsonData = {};

//                     const trade = await dd_trades.findOne({
//                         where: {
//                             trade_ladder_id: orderObject.order_ladder_id,
//                             trade_status: "UNSETTLED",
//                         },
//                         order: [["createdAt", "DESC"]],
//                         raw: true,
//                     });

//                     const purchasePrice = trade.trade_execution_price;

//                     jsonData.trade_exe_price = convertToCurrency(
//                         brokerOrderDetails.executedPrice
//                     );
//                     jsonData.ticketNumber = order.id;
//                     jsonData.sellQuantity = order.units;
//                     jsonData.profit = convertToCurrency(
//                         (
//                             -order.units *
//                             (convertToCurrency(brokerOrderDetails.executedPrice) -
//                                 convertToCurrency(purchasePrice))
//                         ).toFixed(2)
//                     );
//                     jsonData.level = 1;

//                     await create_user_activity(
//                         `${orderObject.order_stock_name} Sell Order Executed.`,
//                         order.userId,
//                         orderObject.order_ladder_id,
//                         jsonData,
//                         type,
//                         res
//                     );

//                     const cashGain = await calculateCashGain(
//                         brokerOrderDetails.executedUnits,
//                         brokerOrderDetails.executedPrice
//                     );

//                     await create_user_activity(
//                         `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
//                         order.userId,
//                         orderObject.order_ladder_id,
//                         {},
//                         "Calculate Details",
//                         2,
//                         null,
//                         res
//                     );
//                     const extraCashGenerated = await calculateExtraCashGenerated(
//                         cashGain,
//                         orderObject.order_id,
//                         orderObject.order_ladder_id,
//                         res
//                     );

//                     const { totalRealizedProfit, totalUnsoldStockCashGain } =
//                         await calculateRealizedProfitAndUnsoldStocksCashGain(
//                             brokerOrderDetails.executedUnits,
//                             brokerOrderDetails.executedPrice,
//                             orderObject.order_ladder_id,
//                             extraCashGenerated,
//                             res
//                         );

//                     await updateOrderTradesParameters(
//                         orderObject.order_id,
//                         brokerOrderDetails.executedUnits,
//                         brokerOrderDetails.executedPrice
//                     );

//                     await updateOrdersTradePerformanceParameters(
//                         orderObject.order_id,
//                         totalRealizedProfit,
//                         res
//                     );
//                     await updateOrdersTradeRelationParameters(
//                         orderObject.order_id,
//                         null,
//                         orderObject.order_ladder_id,
//                         null,
//                         res
//                     );

//                     await updateOrderStatusParameters(
//                         orderObject.order_id,
//                         "CLOSED",
//                         brokerOrderDetails.executedUnits,
//                         cashGain,
//                         brokerOrderDetails.executedPrice,
//                         res
//                     );
//                     await updateNumberOfTradesCountOfLadder(
//                         orderObject.order_ladder_id
//                     );
//                     await updateOrderPerformanceParameters(
//                         orderObject.order_id,
//                         totalRealizedProfit,
//                         extraCashGenerated,
//                         res
//                     );

//                     const previousTradeId = await findPreviousTradeId(
//                         orderObject.order_ladder_id,
//                         orderObject.order_user_id,
//                         res
//                     );

//                     const cashNeededForCurrentOrder =
//                         await calculateCashNeededForCurrentOrder(
//                             orderObject,
//                             ladderDetails
//                         );

//                     await create_user_activity(
//                         `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
//                         order.userId,
//                         orderObject.order_ladder_id,
//                         {},
//                         "Calculate Details",
//                         2,
//                         null,
//                         res
//                     );
//                     const cashNeededForPreviousOrder =
//                         await calculateCashNeededForPreviousOrder(ladderDetails);
//                     const differenceInPrevAndCurrentcashNeededOfALadder =
//                         cashNeededForCurrentOrder - cashNeededForPreviousOrder;
//                     await updateLadderStatusParameters(
//                         orderObject.order_ladder_id,
//                         cashGain,
//                         orderObject.order_execution_price,
//                         orderObject.order_units,
//                         true,
//                         orderObject.order_open_price,
//                         cashNeededForCurrentOrder,
//                         res
//                     );
//                     await updateLadderRelationParameters(
//                         orderObject.order_ladder_id,
//                         previousTradeId,
//                         null,
//                         res
//                     );

//                     await updateLadderPerformanceParameters(
//                         orderObject.order_ladder_id,
//                         extraCashGenerated,
//                         totalRealizedProfit,
//                         res
//                     );

//                     await updateLadderCalculatedParameters(
//                         orderObject.order_ladder_id,
//                         totalUnsoldStockCashGain,
//                         res
//                     );

//                     await updateOrdersTradeRelationParameters(
//                         orderObject.order_id,
//                         previousTradeId,
//                         null,
//                         null,
//                         res
//                     );

//                     await updateLadderRecentOrderAndPrevNextParameters(
//                         orderObject.order_ladder_id,
//                         orderObject.order_id
//                     );

//                     const positionDetails = await createOrUpdatePosition(
//                         cashGain,
//                         brokerOrderDetails.executedUnits,
//                         totalRealizedProfit,
//                         extraCashGenerated,
//                         orderObject,
//                         totalUnsoldStockCashGain,
//                         res
//                     );

//                     await updateAccountPerformanceParameters(
//                         orderObject,
//                         totalRealizedProfit,
//                         extraCashGenerated
//                     );

//                     await updateAccountCalculatedValuesParameters(
//                         orderObject,
//                         totalUnsoldStockCashGain,
//                         differenceInPrevAndCurrentcashNeededOfALadder
//                     );

//                     await updateTradeRelationParameters(
//                         previousTradeId,
//                         positionDetails.postn_id,
//                         res
//                     );

//                     const orderToCancel = await dd_orders.findOne({
//                         where: {
//                             previous_ladder_order_id: orderObject.previous_ladder_order_id,
//                             order_status: "OPEN",
//                             order_id: { [Op.ne]: orderObject.order_id },
//                         },
//                         raw: true,
//                     });

//                     if (orderToCancel) {
//                         await create_user_activity(
//                             `Order to cancel is ${orderToCancel.order_id}.`,
//                             userId,
//                             2707,
//                             {},
//                             "Calculate Details",
//                             2,
//                             null,
//                             res
//                         );
//                         await cancelRealOrder(orderObject.order_user_id, orderToCancel);

//                         type = `buyOrderClosed`;
//                         await create_user_activity(
//                             `${orderObject.order_stock_name} Buy Order Closed. ${orderToCancel.order_id}`,
//                             order.userId,
//                             orderObject.order_ladder_id,
//                             jsonData,
//                             type,
//                             1,
//                             null,
//                             res
//                         );
//                     }

//                     await updateCumulativeExtraCashGenerated(
//                         orderObject.order_ladder_id,
//                         orderObject.order_id,
//                         userId,
//                         res
//                     );
//                 }

//                 if (ladderDetails.continue_trading_after_hitting_target_price == 1) {
//                     const open_price =
//                         convertToCurrency(ladderDetails.lad_target_price) -
//                         convertToCurrency(ladderDetails.lad_step_size);

//                     console.log("here is the sellOrder", orderObject);
//                     let buyOrderObject = {
//                         order_type: "BUY",
//                         order_status: "OPEN",
//                         order_ladder_name: orderObject.order_ladder_name,
//                         order_user_id: orderObject.order_user_id,
//                         order_position_id: orderObject.order_position_id,
//                         order_ladder_id: orderObject.order_ladder_id,
//                         order_automated: 1,
//                         order_open_price: open_price,
//                         order_trading_mode: orderObject.order_trading_mode,
//                         order_units: ladderDetails.lad_default_buy_sell_quantity,
//                         order_closed_units: 0,
//                         order_cash_gain: 0,
//                         order_realized_profit: 0,
//                         order_exchange: orderObject.order_exchange,
//                         order_ticker_id: orderObject.order_ticker_id,
//                         order_stock_name: orderObject.order_stock_name,
//                         previous_ladder_order_id: orderObject.order_id,
//                     };

//                     const buyOrderDetails = await createRealTradingOrder(
//                         buyOrderObject,
//                     );

//                     type = `Open Order`;
//                     jsonData = {};
//                     jsonData.buy_entry = convertToCurrency(open_price);
//                     jsonData.buyQuantity = convertToUnits(
//                         ladderDetails.lad_default_buy_sell_quantity
//                     );

//                     await create_user_activity(
//                         `${buyOrderObject.order_stock_name} Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
//                         buyOrderObject.order_user_id,
//                         buyOrderObject.order_ladder_id,
//                         jsonData,
//                         type,
//                         1,
//                         null,
//                         res
//                     );

//                 } else {
//                     await dd_ladders_implementation.update(
//                         { lad_status: "INACTIVE" },
//                         { where: { lad_id: orderObject.order_ladder_id } }
//                     );
//                 }
//             }
//         }

//     } catch (error) {
//         throw error;
//     }
// }


// const createRealTradingOrder = async (orderObject, productType) => {
//     try {
//         console.log("IN createRealTradingOrder", orderObject)
//         if (!orderObject.order_original_id) {
//             const largestOriginalId = await dd_orders.max("order_original_id");
//             orderObject.order_original_id = largestOriginalId + 1;
//         }

//         let duplicateOrderList = [];
//         let createOrderList = [];

//         let isDuplicateOrder = await dd_orders.findOne({
//             where: orderObject,
//             raw: true,
//         });

//         if (isDuplicateOrder != null) {
//             duplicateOrderList.push(orderObject);
//         } else {
//             console.log("Going in angelOneWebsocketOrderStatus");
//             await angelOneWebsocketOrderStatus(orderObject.order_user_id);

//             const message = verifyOrderBookOfUser(orderObject.order_user_id);
//             console.log("message", message);

//             const response = await angelOnePlaceOrder(createAngelOnePlaceOrderObject(orderObject, productType), orderObject);

//             console.log("response from angelOnePlaceOrder", response);
//             if (response.status == true) {
//                 orderObject.broker_order_id = response.data.orderid;
//                 orderObject.broker_uid = response.data.uniqueorderid;

//                 const placeOrderDetails = await angelOneIndividualOrderStatus(orderObject.order_user_id, response.data.uniqueorderid);
//                 console.log("placeOrderDetails", placeOrderDetails);
//                 console.log("placeOrderDetails.status", placeOrderDetails.status);

//                 if (placeOrderDetails.status == "open" || placeOrderDetails.status == "complete") {

//                     const orderDetails = await fetchOrderDetailsByBrokerOrderId(response.data.orderid);
//                     createOrderList.push(orderDetails);

//                 } else if (placeOrderDetails.status == "rejected") {

//                     orderObject.order_status = "REJECTED_BY_BROKER"
//                     await dd_orders.create(orderObject);

//                     throw new InternalServerError("Order rejected by AngelOne", 422, placeOrderDetails.text);
//                 }
//             } else {
//                 console.log("Error in createRealTradingOrder", response.errorcode);
//                 throw new InternalServerError(response.message, response.errorcode);
//             }

//             return {
//                 status: true,
//                 duplicateOrderList: duplicateOrderList,
//                 createOrderList: createOrderList,
//             };
//         }
//     } catch (error) {
//         console.log("Error in createRealTradingOrder: ", error);
//         throw error;
//         // return { status: false, message: "Error", error: error };
//     }
// };

// const handleCancelOrdersByBroker = async (orderObject) => {
//     await dd_orders.update({ order_status: "CANCELLED_BY_BROKER", order_cancelled_by_broker: "YES", }, {
//         where: { broker_uid: orderObject.broker_uid }
//     })
// }

// const fetchAllPreviousOrderCancelledByBroker = async () => {
//     const ordersCancelByBroker = await dd_orders.findAll({
//         where: {
//             order_status: ["CANCELLED_BY_BROKER"],
//             order_trading_mode: "REAL",
//             order_cancelled_by_broker: "YES",
//             isDeletedOrders: false,
//         },
//         raw: true
//     });
//     const cancelAndClosedOrders = await dd_orders.findAll({
//         where: {
//             order_status: ["CANCELED", "CLOSED"],
//             order_trading_mode: "REAL",
//             isDeletedOrders: false,
//         },
//         raw: true
//     });

//     const cancelAndClosedOrders_set = new Set(cancelAndClosedOrders.map((order) => order.order_id));

//     const recreateOrderList = ordersCancelByBroker.filter(order => !cancelAndClosedOrders_set.has(order.order_id))

//     const filteredOrders = []
//     recreateOrderList.reduce((acc, order) => {
//         if (!acc[order.order_original_id]) {
//             acc[order.order_original_id] = 1
//             filteredOrders.push(order);
//         }
//         return acc;
//     }, {});

//     return filteredOrders;
// }

// const recreateRealTradingOrder = async () => {
//     try {
//         console.log("IN recreateRealTradingOrder");

//         const cancelled_order = await fetchAllPreviousOrderCancelledByBroker();

//         console.log("cancelled_order", cancelled_order);

//         const userIds = cancelled_order.map(order => order.order_user_id);
//         const loginDetails = await dd_broker.findAll({
//             where: {
//                 reg_id: userIds,
//                 broker_name: "AngelOne"
//             },
//             raw: true
//         })
//         const token = TOTP.generate("MT2NLR3RCXXUHSLTIQGCO7BM34");
//         const sessionData = await smart_api
//             .generateSession("AAAA921645", "0786", `${token.otp}`)
//             .catch((err) => {
//                 throw new SessionRequestError(
//                     "Session generation error:", 422
//                 );
//             });

//         if (sessionData) {
//             const { jwtToken, feedToken, refershToken } = sessionData.data;

//             const updatedBrokerDetail = await dd_broker.update(
//                 {
//                     broker_other_details: {
//                         jwtToken: jwtToken,
//                         refreshToken: refershToken,
//                         feedToken: feedToken,
//                     },
//                 },
//                 {
//                     where: {
//                         reg_id: userIds,
//                         broker_name: "AngelOne",
//                     },
//                 }, { raw: true }
//             )
//             await processOrders(cancelled_order);
//         }
//     } catch (error) {
//         console.log("Error in recreateRealTradingOrder: ", error);
//         throw error;
//     }
// };

// const processOrders = async (orders) => {
//     console.log("In processOrders orders", orders);

//     await Promise.all(orders.map(async (order) => {
//         const orderObject = {
//             order_type: order.order_type,
//             order_status: "OPEN",
//             order_user_id: order.order_user_id,
//             order_position_id: order.order_position_id,
//             order_ladder_id: order.order_ladder_id,
//             order_automated: order.order_automated,
//             order_open_price: order.order_open_price,
//             order_trading_mode: order.order_trading_mode,
//             order_units: order.order_units,
//             order_closed_units: order.order_closed_units,
//             order_cash_gain: order.order_cash_gain,
//             order_execution_price: order.order_execution_price,
//             order_extra_cash_generated: order.order_extra_cash_generated,
//             order_realized_profit: order.order_realized_profit,
//             order_exchange: order.order_exchange,
//             order_ticker_id: order.order_ticker_id,
//             order_stock_name: order.order_stock_name,
//             order_ladder_name: order.order_ladder_name,
//             order_follow_up: order.order_follow_up,
//             next_ladder_order_id: order.next_ladder_order_id,
//             previous_ladder_order_id: order.previous_ladder_order_id,
//             manual_order_trade_id: order.manual_order_trade_id,
//             follow_up_price: order.follow_up_price,
//             cumulative_extra_cash_generated_in_ladder: order.cumulative_extra_cash_generated_in_ladder,
//             order_original_id: order.order_original_id
//         };

//         await createRealTradingOrder(orderObject);
//     }));
// };



// module.exports = {
//     angelOneWebsocketOrderStatus,
//     fetchOrderDetailsByBrokerOrderId,
//     fetchLadderDetails,
//     handleCompletedOrder,
//     createRealTradingOrder,
//     recreateRealTradingOrder,
//     handleCancelOrdersByBroker,
// }