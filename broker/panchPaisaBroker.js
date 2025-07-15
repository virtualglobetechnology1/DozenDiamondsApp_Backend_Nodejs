const { panchPaisaPlaceOrder, panchPaisaCancelOrder, panchPaisaIndividualOrderStatus, panchPaisaCreateVTTOrder, panchPaisaCancelVTTOrder, panchPaisaVttOrderList, panchPaisaFundsAndMargins, getPanchPaisaCustomerPortflioGetAllHoldings  } = require("../controllers/brokerApis/5paisaApis/5paisaAPiMethod");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");
const { BrokerInterface } = require("./broker");
const { convertToUnits } = require("../controllers/reuse/conversion");

class PanchPaisaBroker extends BrokerInterface {
    constructor(userId) {
    super();
    this.userId = userId;
    this.brokerWebSocketController = require("../controllers/websocket/panchPaisaWebSocket/brokerWebSocketController")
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
    return await this.brokerPanchPaisaSocketController.startAngelOneSocketPrice();
  }





  async placeOrder(order, options = {}) {
    // Call Angel One API
    try {
      const placeOrderObject = create5paisaOrderObject(order, options);
      return await panchPaisaPlaceOrder(placeOrderObject, order);
    } catch (error) {
      throw error;
    }
  }

  async modifyOrder(order,options = {}){
    try {
        const modifyOrderObject = create5paisaModifyOrderObject(order,options);
        return await panchPaisaModifyOrder(modifyOrderObject,order)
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
        return cancelOrderResponse;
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
      return orderStatusResponse;
    } catch (error) {
      throw error;
    }
  }

  async placeVttOrder(order,options){
    try {
      const vttOrderObject = createVttOrderObject(order,options)
      return await  panchPaisaCreateVTTOrder(vttOrderObject,order)
    } catch (error) {
      throw error;
    }
  }

  async modifyVttOrder(order,options){
    try {
      const vttOrderObject = modifyVttOrderObject(order, options);
      return await panchPaisaModifyVTTOrder(vttOrderObject,order)
    } catch (error) {
       throw error;
    }
  }

  async cancelVttOrder(orderToCancel){
    try {
      const vttDetailsObj = cancelVttOrderObject(orderToCancel);
      const cancelVttOrderResponse = await panchPaisaCancelVTTOrder(
              this.userId,
              vttDetailsObj
            );
        return cancelVttOrderResponse;
    } catch (error) {
       throw error;
    }
  }

  async getVttOrderDetails(orderDetails){
    try {
      const gtt_order_id = orderDetails.broker_gtt_id;
      const gttDetails = await panchPaisaVttOrderList(
        this.userId,
        gtt_order_id
      )
      return gttDetails;
    } catch (error) {
       throw error;
    }
  }

  async getFundsAndMargin() {
    try {
      return await panchPaisaFundsAndMargins(this.userId)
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
  return{
    VTTOrderId:orderObject.broker_gtt_id,
    InitialTriggerPrice: orderObject.order_open_price,
    Qty:
      orderObject.order_type == "BUY"
        ? orderObject.order_units
        : -orderObject.order_units,
  }
}

const cancelVttOrderObject = (orderToCancel , options = {}) => {
   return {
    VTTOrderId: orderToCancel.broker_gtt_id
   }
}



module.exports = PanchPaisaBroker;