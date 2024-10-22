const express = require("express")

const stockOrderRouter = express.Router()

const auth = require('../../auth');

const validate= require("../../validation/stockOrderValidation")

const user_stock_order=require("../../controllers/stock_order/stockOrderController")

stockOrderRouter.get("/user/:id/ladder/active/order" ,auth,user_stock_order.get_user_stock_order)
stockOrderRouter.get("/user/:id/ladder/order" ,auth,user_stock_order.getOnlyCreatedStockOrder)
stockOrderRouter.post("/user/:id/ladder/order",auth,validate.create_stock_order,user_stock_order.create_user_stock_order)
stockOrderRouter.delete ("/user/:id/order",auth,user_stock_order.deleteAllOpenOrderActivityTrads)




module.exports = {stockOrderRouter};