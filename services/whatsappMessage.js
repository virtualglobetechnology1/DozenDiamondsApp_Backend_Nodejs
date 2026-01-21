const axios = require("axios");

const WHATSAPP_API_URL = process.env.WHATSAPP_API_URL || "http://3.109.49.203/api/message/send";

const WHATSAPP_API_KEY ="SUPER_SECRET_001";
  

/**
 * Send WhatsApp message
 * @param {Object} params
 * @param {string} params.mobile
 * @param {string} params.message
 */
const sendWhatsAppMessage = async ({ jid, message }) => {
  try {
    if (!jid || !message) {
      throw new Error("Mobile or message missing");
    }

    console.log(WHATSAPP_API_URL,jid,message);

    await axios.post(WHATSAPP_API_URL, {
      jid,
      message,
    },
    {
        headers: {
          "Content-Type": "application/json",
          "x-api-key": WHATSAPP_API_KEY,
        },
        timeout: 10000,
      }
  );

    console.log("WhatsApp message sent:", message);
    return true;
  } catch (error) {
    console.error(
      "WhatsApp message failed:",
      error.response?.data || error.message
    );
  console.error("Status:", error.response?.status);
  console.error("Headers:", error.response?.headers);
  console.error("Message:", error.message);
    return false; // important: don't throw
  }
};

module.exports = {
  sendWhatsAppMessage,
};
