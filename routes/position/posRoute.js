const express = require("express")

const posRouter = express.Router()

const auth = require('../../auth');
const { getAllUserPositions, deleteAllPostions, closePosition ,positionExistController ,downloadPositionCsv} = require("../../controllers/position/positionController")
// const {closePosition}= require("../../controllers/openOrder/openOrderController")

posRouter.get("/user/:id/position",auth,getAllUserPositions)
posRouter.delete("/user/:id/position",auth,deleteAllPostions)
posRouter.post("/user/:id/position/close", auth, closePosition)

//Position exist route
posRouter.get("/user/:id/position/exist", auth,positionExistController)
//Position exist route
posRouter.get("/user/:id/position/downloadCsv", auth,downloadPositionCsv)

module.exports = {posRouter};