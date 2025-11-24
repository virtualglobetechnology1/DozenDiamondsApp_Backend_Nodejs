const {
  errorResponse,
} = require("../controllers/errorhandler/responseHandler");
const { dd_broker } = require("../models/broker/brokerModel");

const getActiveBrokers = async (req, res, next) => {
  try {
    const userId = req.userId;
    const brokerDetails = await dd_broker.findOne({
      attributes: ["broker_name"],
      where: { reg_id: userId },
    
    });
    console.log("brokerDetails",brokerDetails)
    if(!brokerDetails){
      const notAuthorized = "not_authorized";
       return res.status(200).send({
      status: true,
      message: "Broker Authorized Status",
      data: { broker_status: notAuthorized },
    });
    }
    req.brokerName = brokerDetails.dataValues.broker_name || "AngelOne";
    next();
  } catch (err) {
    console.error("Error in the getActiveBrokers");
    await errorResponse(res, err, req.url);
  }
};

module.exports = { getActiveBrokers };
