const express = require("express");
const applicationTestViaCronRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  checkOrderCreated,
} = require("../../controllers/cronScheduler/cronController");
const { convertToUnits } = require("../../controllers/reuse/conversion");
const {
  successResponse,
} = require("../../controllers/errorhandler/responseHandler");
const { dd_registrations } = require("../../util/associations");
const {
  storeTickerPricesInDb,
} = require("../../controllers/storeTickerRealPrice/storeRealPriceController");

// applicationTestViaCronRouter.post("/user/:id/check-order-created", checkCurrentTradingMode, checkOrderCreated)
applicationTestViaCronRouter.post(
  "/user/:id/check-order-created",
  checkCurrentTradingMode,
  async (req, res) => {
    const userId = convertToUnits(req.params.id);
    const ladId = convertToUnits(req.body.lad_id);

    const baseUrl = req.base_url;

    await checkOrderCreated(userId, ladId, baseUrl);

    return successResponse(res, 200, "Success");
  }
);
// applicationTestRouter.get("/user/:id/activity/downloadActivityCsv", auth, downloadActivityCsv);

applicationTestViaCronRouter.post(
  "/user/:id/check-order-created",
  checkCurrentTradingMode,
  async (req, res) => {
    const userId = convertToUnits(req.params.id);
    const ladId = convertToUnits(req.body.lad_id);

    const baseUrl = req.base_url;

    const blockEmailList = [
      "khomesh.gajbhiye@dozendiamonds.com",
      "khomesh.g@virtualglobetechnology.com",
      "harshal.maheshram@dozendiamonds.com",
    ];

    if (userId) {
      // Query the database to check if the email is in the block list
      const user = await dd_registrations.findOne({
        where: { reg_id: userId }, // Assuming `reg_id` corresponds to `userId`
        attributes: ["reg_email"], // Only retrieve the email field
        raw: true,
      });

      if (user && blockEmailList.includes(user.reg_email)) {
        console.log(
          `Email ${user.reg_email} is in the block list. Timeout skipped.`
        );
      } else {
        // setTimeout(async () => {
        //     await checkOrderCreated(userId, ladId);
        // }, 300000); // 5 minutes

        await checkOrderCreated(userId, ladId, baseUrl);
        console.log(
          `Cron job scheduled for userId: ${userId} to execute after 5 minutes`
        );
      }
      return successResponse(res, 200, "Success");
    }
  }
);
applicationTestViaCronRouter.get("/store-real-price", storeTickerPricesInDb);

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = applicationTestViaCronRouter;
