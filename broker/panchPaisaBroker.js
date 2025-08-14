  const { panchPaisaPlaceOrder, panchPaisaCancelOrder, panchPaisaIndividualOrderStatus, panchPaisaCreateVTTOrder, panchPaisaCancelVTTOrder, panchPaisaVttOrderList, panchPaisaFundsAndMargins, getPanchPaisaCustomerPortflioGetAllHoldings, panchPaisaModifyVTTOrder  } = require("../controllers/brokerApis/5paisaApis/5paisaAPiMethod");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");
const { BrokerInterface } = require("./broker");
const { convertToUnits } = require("../controllers/reuse/conversion");
const { placeOrderResponseDTO, modifyOrderResponseDTO, cancelOrderResponseDTO, orderStatusResponseDTO, gttPlaceOrderResponse, gttModifyOrderResponse, gttCancelOrderResponse, gttGetOrderResponse, fundAndMarginResponse } = require("../util/dto/panchPaisaResponseData");

class PanchPaisaBroker extends BrokerInterface {
    constructor(userId) {
    super();
     console.log("userId",userId)
    this.userId = userId;
    this.brokerWebSocketController = require("../controllers/websocket/panchPaisaWebSocket/brokerWebSocketController")
    this.brokerMethods = require("../controllers/brokerApis/5paisaApis/5paisaAPiMethod");
  }

 

   async webSocketOrderStatus(userId, options) {
    return await this.brokerWebSocketController.panchPaisaWebSocketOrderStatus(
      userId
    );
  }
  
  async restartWebSocket_2_POINT_0(jwtToken, feedToken){
    return await this.brokerWebSocketController.restartWebSocket_2_POINT_0(
      
    )
  }

  async startPanchPaisaSocketPrice() {
    return await this.brokerPanchPaisaSocketController.startPanchPaisaSocketPrice();
  }

  async verifyOrderBookofUser(userId){
      return await this.brokerMethods.verifyOrderBookOfUser(userId);
  }




  async placeOrder(order, options = {}) {
    try {
      const placeOrderObject = create5paisaOrderObject(order, options);
      const response =  await panchPaisaPlaceOrder(placeOrderObject, order);
      const formatResponse =   placeOrderResponseDTO(response, order.order_stock_name);
      return formatResponse;
      // modifiedresponsse = file(response)
      // return modifiedresponsse

    } catch (error) {
      throw error;
    }
  }

  async modifyOrder(order,options = {}){
    try {
        const modifyOrderObject = create5paisaModifyOrderObject(order,options);
        const response =  await panchPaisaModifyOrder(modifyOrderObject,order);
        const formatResponse = modifyOrderResponseDTO(response)
        return formatResponse;

    } catch (error) {
        throw error;
    }
  }

  async cancelOrder(orderToCancel){
    try {
        const order_id = orderToCancel.broker_order_id;
        const cancelOrderResponse = await panchPaisaCancelOrder(
            order_id,
            this.userId
        )
        const formatResponse = cancelOrderResponseDTO(cancelOrderResponse)
        return formatResponse;
    } catch (error) {
        throw error;
    }
  }

   async getOrderDetails(orderDetails) {
    try {
      const uniqueOrderId = orderDetails.broker_uid;

      const orderStatusResponse = await panchPaisaIndividualOrderStatus(
        this.userId,
        orderDetails.order_exchange == "NSE" ? "N" :"B",
        uniqueOrderId
      );
      const formatResponse = orderStatusResponseDTO(orderStatusResponse)
      return formatResponse?.data;
    } catch (error) {
      throw error;
    }
  }

  async placeGttOrder(order,options){
    try {
      const vttOrderObject = createVttOrderObject(order,options)
      const response =  await  panchPaisaCreateVTTOrder(vttOrderObject,order)
      const formatResponse = gttPlaceOrderResponse(response)
      return formatResponse;

    } catch (error) {
      throw error;
    }
  }

  async modifyGttOrder(order,options){
    try {
      const vttOrderObject = modifyVttOrderObject(order, options);
      const response =  await panchPaisaModifyVTTOrder(vttOrderObject,order)
      const formatResponse = gttModifyOrderResponse(response)
      return formatResponse;
    } catch (error) {
       throw error;
    }
  }

  async cancelGttOrder(orderToCancel){
    try {
      const vttDetailsObj = cancelVttOrderObject(orderToCancel);
      const cancelVttOrderResponse = await panchPaisaCancelVTTOrder(
              this.userId,
              vttDetailsObj
            );
      const formatResponse = gttCancelOrderResponse(cancelVttOrderResponse)
        return formatResponse;
    } catch (error) {
       throw error;
    }
  }

  async getGttOrderDetails(orderDetails){
    try {
      const gtt_order_id = orderDetails.broker_gtt_id;
      const gttDetails = await panchPaisaVttOrderList(
        this.userId,
        gtt_order_id
      )
      console.log("gttDetails",gttDetails)
      const formatResponse = gttGetOrderResponse(gttDetails)
      return formatResponse;
    } catch (error) {
       throw error;
    }
  }

  async getFundsAndMargin() {
    try {
      const FundMarginResponse =  await panchPaisaFundsAndMargins(this.userId)
      const formatResponse = fundAndMarginResponse(FundMarginResponse);
      return formatResponse; 
    } catch (error) {
      throw error
    }
  }

  async getCustomerPortfolioGetAllHoldings(){
    try {
      return await getPanchPaisaCustomerPortflioGetAllHoldings(this.userId)
    } catch (error) {
      throw error;
    }
  }
}

const create5paisaOrderObject = (orderObject,options = {}) => {
    const orderType = options?.orderType == "MARKET" ? "MARKET" :"LIMIT";
    const productType = 
    options?.productType === "INTRADAY" ? "INTRADAY" : "DELIVERY" ;

    const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
    const newUnits = orderUnits -closeUnits;
    const isIntraday = productType === "INTRADAY";
    const placeOrderObject = {
        Exchange: orderObject.order_exchange == "NSE" ? "N" :"B" ,
        ExchangeType: "C", 
        tickerId:orderObject.order_ticker_id,
        StopLossPrice: "0",                           // Can add dynamic SL logic
        OrderType: orderObject.order_type,   
        Qty : newUnits,
        DisQty: "0",
        IsIntraday: isIntraday,
        iOrderValidity:isIntraday ?  "0" : "2",
        AHPlaced: "N" ,
        userID :  orderObject.order_user_id
    }
    
    if(orderType == "LIMIT")
        placeOrderObject.Price = orderObject.order_open_price;
     return placeOrderObject;
}

const create5paisaModifyOrderObject = (orderObject,options={}) => {
    const orderType = options?.orderType == "MARKET" ? "MARKET" : "LIMIT" ;
    

      const modifyOrderObject = {
        ExchangeOrderID : orderObject.broker_order_id ,
        Qty : orderObject.order_type == "BUY"
        ? orderObject.order_units
        : -orderObject.order_units,
        userID :  orderObject.order_user_id
      }
       
        if(orderType == "LIMIT")
        modifyOrderObject.Price = orderObject.order_open_price;

      return modifyOrderObject

}

const createVttOrderObject = ( orderObject , options = {}) => {
  const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
  const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
  const newUnits = orderUnits - closeUnits
  return {
    Exch:orderObject.order_exchange == "NSE" ? "N" : "B",
    ExchType : "C",
    InitialTriggerPrice:orderObject.order_open_price,
    Quantity:orderObject.order_type == "BUY" 
      ? newUnits 
      : -newUnits,
    BuySell: orderObject.order_type,
    Symbol:orderObject.order_stock_name
    
  }
}


const modifyVttOrderObject = (orderObject , options={}) =>{
  console.log("orderObject.broker_gtt_id234",orderObject.broker_gtt_id)
  return{
    VTTOrderId:orderObject.broker_gtt_id,
    InitialTriggerPrice: orderObject.order_open_price,
    Qty:
      orderObject.order_type == "BUY"
        ? orderObject.order_units
        : -orderObject.order_units,
        Exch:orderObject.order_exchange == "NSE" ? "N" : "B",

  }
}

const cancelVttOrderObject = (orderToCancel , options = {}) => {
   return {
    VTTOrderId: orderToCancel.broker_gtt_id
   }
}



module.exports = PanchPaisaBroker;