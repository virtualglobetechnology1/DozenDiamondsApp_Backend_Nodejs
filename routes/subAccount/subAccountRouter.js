const express = require("express")

const subAccountRouter = express.Router()

const auth = require("../../auth")

const {createSubAccount,getSubAccount ,getAllSubAccount}= require("../../controllers/sub-account/subAccountController")

subAccountRouter.post("/user/:id/sub-account" , auth , createSubAccount)
subAccountRouter.get("/user/:id/sub-account/:subAccId" , auth , getSubAccount)
// subAccountRouter.get("/user/:id/sub-account" , auth , getSubAccount)
subAccountRouter.get("/user/:id/sub-account" , auth , getAllSubAccount)



module.exports={subAccountRouter}
