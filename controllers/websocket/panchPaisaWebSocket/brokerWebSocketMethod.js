
const { dd_orders } = require("../../../models/order/orderModel")




const  fetchOrderDetailsbyUniqueID = async(RemoteOrderID) => {
    return dd_orders.findOne({ where: { broker_uid: RemoteOrderID }, raw: true });
}

module.exports = {
    fetchOrderDetailsbyUniqueID
}
