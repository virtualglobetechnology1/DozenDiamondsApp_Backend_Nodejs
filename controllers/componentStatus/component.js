const { dd_broker } = require("../../models/broker/brokerModel");
const { dd_user_subscribed_plans } = require("../../models/UserSubscribedPlans/dd_user_subscribed_plans");
const { dd_user_configurations, dd_registrations } = require("../../util/associations");
const {
  errorResponse,
  BadRequestError,
  NotFoundError,
  successResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const {
  checkCsvStatus,
  checkTradingMode,
  checkTradingStatus,
  checkIsAnyLadderActive,
  checkAnyLadderExists,
} = require("./checkCsvStatus");

module.exports = {

  getUserConfig: async (req, res) => {
    try { 
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Invalid user ID",
            400,
            "User ID must be a valid number."
          ),
          req.url
        );
      }
      
      const userConfig = await dd_user_configurations.findOne({
        where: {
          reg_id: userId,
        },
        raw: true,      
      });

      if (!userConfig) {
        return errorResponse( 
          res,
          new NotFoundError(
            "User configuration not found",
            404,
            "No user configuration found for this user."
          ),
          req.url
        );
      }


      const checkBrokerExits = await dd_broker.findOne({
        where: {
          broker_id: userConfig?.broker_id,
        },
        raw: true,
      })
        
       console.log(checkBrokerExits, "checkBrokerExits");
      if (!checkBrokerExits) {
        userConfig.broker_id = null;
      }

      const checkSMSVerfiy = await dd_registrations.findOne({
        attributes:["reg_sms_verify"],
        where:{
          reg_id:userId
        },
        raw:true   
      })

      const expiryData = await dd_user_subscribed_plans.findOne({
        where: {
          reg_id: userId,
          status: "ACTIVE",
        },
        attributes: ["plan_expiry"],
        raw: true,
      });

    userConfig.broker_expired= checkBrokerExits?.broker_warning_status == "INACTIVE" ? true:false;
    userConfig.phone_number_verify = checkSMSVerfiy?.reg_sms_verify == 1 ? true:false
    userConfig.user_subscription_verified = userConfig.user_subscription_verified == "INACTIVE" || userConfig.user_subscription_verified == "EXPIRED" ? false : true;
    userConfig.plan_expiry_date_time = expiryData?.plan_expiry 
    
    
      return successResponse(
        res,
        200,
        "User configuration fetched successfully",
        userConfig
      );
    } catch (error) {
      return errorResponse(
        res,
        new InternalServerError(
          error.message,
          500,
          "An unexpected error occurred while fetching user configuration."
        ),
        req.url
      );
    } 
  },
  getComponentStatus: async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Invalid user ID",
            400,
            "User ID must be a valid number."
          ),
          req.url
        );
      }
      const CsvStatusData = await checkCsvStatus(userId);
      if (!CsvStatusData) {
        return errorResponse(
          res,
          new NotFoundError(
            "CSV status not found",
            404,
            "No CSV status data available for this user."
          ),
          req.url
        );
      }
      const CurrentTradingMode = await checkTradingMode(userId);
      if (!CurrentTradingMode) {
        return errorResponse(
          res,
          new NotFoundError(
            "Trading mode not found",
            404,
            "No trading mode found for this user."
          ),
          req.url
        );
      }
      const CurrentTradingStatus = await checkTradingStatus(userId);
      if (!CurrentTradingStatus) {
        return errorResponse(
          res,
          new NotFoundError(
            "Trading status not found",
            404,
            "No trading status found for this user."
          ),
          req.url
        );
      }
      const isAnyLadderActive = await checkIsAnyLadderActive(
        userId,
        CurrentTradingMode.currentTradingStatus
      );
      const anyLadderExists = await checkAnyLadderExists(
        userId,
        CurrentTradingMode.currentTradingStatus
      );
      console.log(anyLadderExists);
      console.log(isAnyLadderActive);

      const result = {
        isAbleToSendCsv: CsvStatusData.isAbleToSendCsv,
        currentTradingStatus: CurrentTradingMode.currentTradingStatus,
        isStartTradingOn: Boolean(CurrentTradingStatus.isStartTradingOn),
        anyLadderActive: isAnyLadderActive.anyLadderActive,
        anyLadderExists: anyLadderExists.anyLadderExists,
      };
      return successResponse(
        res,
        200,
        "Components status retrieved successfully.",
        result
      );
    } catch (err) {
      console.log("here is the error from the getComponentStatus: ", err);
      return errorResponse(
        res,
        new InternalServerError(
          err.message,
          500,
          "An unexpected error occurred on the server."
        ),
        req.url
      );
    }
  },
};
