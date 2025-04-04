const {
  sendWhatsAppMessage,
  sendWhatsAppMessageText,
} = require("../../helpers/whatsApp/whatsAppApiHelper");
const {
  errorResponse,
  successResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");

const sendWhatsAppMessageToUser = async (req, res) => {
  try {
    // await sendWhatsAppMessage('918263052220', "Order executed successfully 2")
    // await sendWhatsAppMessage('919028953513', "Order executed successfully 2")
    // await sendWhatsAppMessage("919370805845", "Order executed successfully 2");
    // await sendWhatsAppMessageText('919970690330','919579775081' "Order executed successfully")

    return successResponse(res, 200, "Success");
  } catch (error) {
    console.log("error", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Download Activity CSV"
      ),
      req.url
    );
  }
};

module.exports = { sendWhatsAppMessageToUser };
