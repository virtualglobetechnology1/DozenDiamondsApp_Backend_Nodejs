const { dd_broker } = require("../../models/broker/brokerModel");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_account_details } = require("../../models/userAcount/userAccountModel");
const { dd_user_configurations } = require("../../util/associations");
const { angelOneIndividualOrderStatus, cancelRealOrder, cancelGTTRealOrder } = require("../brokerApis/angelOneApis/angelOneMethods");
const { errorResponse, successResponse } = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");
const { createRealTradingOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketController");


const toggleTradingMode = async (req, res) => {
    try {
        const requestedData = req.body;
        let tradingMode = requestedData.trading_mode.toUpperCase();
        console.log("tradingMode", tradingMode)
        const userId = convertToUnits(req.params.id);
        //update trade-mode
        const configurationStatus = await dd_user_configurations.update(
            { trading_mode: tradingMode },
            { where: { reg_id: userId }, raw: true }
        );
        //update account trading mode this below is removed after dis

        const updateTradingModeOfAccount = await dd_user_account_details.findOne(
            { where: { account_user_id: userId, account_trading_mode: tradingMode ,isAccountDetailsDeleted:false }, raw: true }
        );

        const recent_run = await dd_recent_run.findOne({
            where: { user_id:  userId, trading_mode:tradingMode },
            raw: true,
          });

        if (updateTradingModeOfAccount == null) {

            const uadc = await dd_user_account_details.create({
                account_user_id: userId,
                account_funds_in_play: 1000000,
                account_cash_left: 1000000,
                account_cash_deposit: 1000000,
                account_unallocated_cash: 1000000,
                account_cash_for_new_ladders: 1000000,
                account_trading_mode: tradingMode,
                recent_run: recent_run?.recent_run_id
            }, { where: { account_user_id: userId, }, raw: true }
            );

            // console.log("uadc", uadc)
        }

        console.log("configurationStatus", configurationStatus)
        console.log("updateTradingModeOfAccount", updateTradingModeOfAccount)
        return successResponse(res, 200, "Operation Completed", {
            trading_mode: tradingMode,
        })
    } catch (error) {
        console.log(error);
        return errorResponse(res, 500, "Server Error", error)
    }
}

const authenicationCSDLNSDL = async(req,res) =>{
    try {
        
        const {nsdl_csdl_status} =req.body;
        const tradingMode =req.current_trading_mode;
        console.log("nsdl_csdl_status",tradingMode);
        
        const userId = convertToUnits(req.params.id);
        const authStatus = await dd_broker.findOne({
            where: {
              reg_id: userId,
              broker_name: "AngelOne"
            }, raw: true
          });
      
        if(tradingMode == "REAL" && authStatus?.auth_status == "not_authorized" && nsdl_csdl_status == "YES"){
            const ladderDetails = await dd_ladders_implementation.findAll({
                attributes: { exclude: ["lad_deleted", "createdAt", "updatedAt"] },
                where: {
                  lad_user_id: userId,
                  lad_deleted: 0,
                  lad_trading_mode: tradingMode,
                  isDeleteLadImp: false,
                },
                raw: true,
              });
      

              if(ladderDetails.length > 0){
                await dd_broker.update({
                  auth_status: "in-process",
                }, {
                  where: {
                    reg_id: userId,
                    broker_name: "AngelOne"
                  }, raw: true
                });


                const currentPrice = await dd_stock.findOne({
                    where: { ticker_id: ladderDetails[0].lad_ticker_id, ticker_name: ladderDetails[0].lad_ticker },
                    raw: true
                  })

                  const currentPriceIncreased = (currentPrice?.previous_close * 1.099).toFixed(2);
                  console.log("currentPriceIncreased", currentPriceIncreased);
                  const sellOrderObject = {
                    order_type: "SELL",
                    order_status: "OPEN",
                    order_ladder_name: ladderDetails[0].lad_name,
                    order_user_id: userId,
                    order_position_id: ladderDetails[0].lad_position_id,
                    order_ladder_id: ladderDetails[0].lad_id,
                    order_automated: 1,
                    order_open_price: currentPrice?.ticker_price,
                    order_trading_mode:ladderDetails[0].lad_trading_mode,
                    order_units: -1,
                    order_closed_units: 0,
                    order_cash_gain: 0,
                    order_realized_profit: 0,
                    order_exchange: ladderDetails[0].lad_exchange,
                    order_ticker_id: ladderDetails[0].lad_ticker_id,
                    order_stock_name: ladderDetails[0].lad_ticker,
                    isDeletedOrders: false,
                  };

                  let orderDetails = await createRealTradingOrder(sellOrderObject,{ productType: "INTRADAY"});

                  let checkOrderStatus = await angelOneIndividualOrderStatus(userId, orderDetails.createOrderList[0]?.broker_uid);
                  console.log("checkOrderStatus", checkOrderStatus);
                  if (checkOrderStatus?.status == "open" || checkOrderStatus?.orderstatus == "open") {
                    const updatedBroker =  await dd_broker.update({
                       auth_status: "authorized",
                     }, {
                       where: {
                         reg_id: userId,
                         broker_name: "AngelOne"
                       }, raw: true
                     });
                     if(orderDetails?.createOrderList.length > 0){
                      if (orderDetails.createOrderList[0].broker_gtt_id) {
                        await cancelGTTRealOrder(checorderDetails.createOrderList[0]);
                       } else {
                        await cancelRealOrder(userId, orderDetails.createOrderList[0]);
                       }
                     }
                     return successResponse(res, 200, "Broker Authorized", {
                      broker_status: "authorized"})
                    }            
            
              } 
              else{
                await dd_broker.update({
                  auth_status: "in-process",
                }, {
                  where: {
                    reg_id: userId,
                    broker_name: "AngelOne"
                  }, raw: true
                });

                const currentPrice = await dd_stock.findOne({
                    where: { ticker_id:10075, ticker_name: "SUZLON" },
                    raw: true
                  })

                const currentPriceIncreased = (currentPrice?.previous_close * 1.099).toFixed(2);

                const sellOrderObject = {
                    order_type: "SELL",
                    order_status: "OPEN",
                    order_ladder_name: "",
                    order_user_id: userId,
                    order_position_id: null,
                    order_ladder_id: null,
                    order_automated: 1,
                    order_open_price:currentPrice?.ticker_price,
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

                  let orderDetails = await createRealTradingOrder(sellOrderObject,{ productType: "INTRADAY"});

                  let checkOrderStatus = await angelOneIndividualOrderStatus(userId, orderDetails.createOrderList[0]?.broker_uid);
                  if (checkOrderStatus?.status == "open" || checkOrderStatus?.orderstatus == "open") {
                    const updatedBroker =  await dd_broker.update({
                       auth_status: "authorized",
                     }, {
                       where: {
                         reg_id: userId,
                         broker_name: "AngelOne"
                       }, raw: true
                     });
                    
                     if(orderDetails?.createOrderList.length > 0){
                      if (orderDetails.createOrderList[0].broker_gtt_id) {
                        await cancelGTTRealOrder(checorderDetails.createOrderList[0]);
                       } else {
                        await cancelRealOrder(userId, orderDetails.createOrderList[0]);
                       }
                     }
                     return successResponse(res, 200, "Broker Authorized", {
                      broker_status: "authorized"})
                    }            
              }
        }
    } catch (error) {
        console.log(error);
        return errorResponse(res, 500, "Server Error", error)
    }
}


const getAuthenicationCSDLNSDL = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id);
        const authStatus = await dd_broker.findOne({
          where: {
            reg_id: userId,
            broker_name: "AngelOne"
          }, raw: true
        });
        return res.status(200).send({ status: true, message: "Broker Authorized Status",  data: {"broker_status": authStatus?.auth_status} });
      } catch (error) {
        console.log(error);
        return errorResponse(res, 500, "Server Error", error)
      }
}
module.exports = { toggleTradingMode ,authenicationCSDLNSDL,getAuthenicationCSDLNSDL}
