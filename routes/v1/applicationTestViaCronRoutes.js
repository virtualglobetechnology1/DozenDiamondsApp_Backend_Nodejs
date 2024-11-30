const express = require("express");
const applicationTestViaCronRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { checkOrderCreated } = require("../../controllers/corn-scheduler/cronController");
const { convertToUnits } = require("../../controllers/reuse/conversion");
const { successResponse } = require("../../controllers/errorhandler/responseHandler");


// applicationTestViaCronRouter.post("/user/:id/check-order-created", checkCurrentTradingMode, checkOrderCreated)
applicationTestViaCronRouter.post("/user/:id/check-order-created", checkCurrentTradingMode, async (req, res) => {

    const userId = convertToUnits(req.params.id)
    const ladId = convertToUnits(req.body.lad_id)

    const baseUrl = req.base_url



    await checkOrderCreated(userId, ladId, baseUrl)

    return successResponse(res, 200, "Success")

})
// applicationTestRouter.get("/user/:id/activity/downloadActivityCsv", auth, downloadActivityCsv);

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = applicationTestViaCronRouter