
const axios = require('axios');

const SMS_API_CONFIG = {
  clientId: 'dozendiamondscomygv6s9er',
  clientPassword: 'g9cgcf5n513xfh3fdqerfrh1su8zxmj0',
  senderId: 'DZNDIA',
  apiUrl: 'https://103.229.250.150/unified/v2/send',
  dlrUrl: '',
  udh: '0'
};

const baseUrlOfStaticIp = "https://sms-service.dozendiamonds.com";


async function sendSMS(recipientPhone, messageText) {
  const { clientId, clientPassword, senderId, apiUrl, dlrUrl, udh } = SMS_API_CONFIG;
  const sanitizedPhone = recipientPhone.replace(/[^0-9]/g, "");
  const params = {
    clientid: clientId,
    clientpassword: clientPassword,
    to: sanitizedPhone,
    text: messageText,
    from: senderId,
    'dlr-url': dlrUrl,
    udh: udh
  };

  try {
    const response = await axios.get(apiUrl, { params });
    console.log('✅ SMS sent successfully:', response.data);
    return response.data;
  } catch (error) {
    console.error('❌ Error sending SMS:', error.response ? error.response.data : error.message);
    throw error;
  }
}

async function sendSmsMsg19(recipientPhone, otp) {
  try {
    const AUTH_KEY = '487927Aq8GbMiCjF5696f65f4P1';
    const TEMPLATE_ID = '6971c1d58b642b0109018f56';

    // ✅ Proper phone cleanup (same logic as other function)
    const cleanedPhone = recipientPhone.replace(/[^0-9]/g, "");

    const payload = {
      template_id: TEMPLATE_ID,
      short_url: "0",
      realTimeResponse: "1",
      recipients: [
        {
          mobiles: cleanedPhone,
          var: otp
        }
      ]
    };

    const response = await axios.post(
      "https://control.msg91.com/api/v5/flow",
      payload,
      {
        headers: {
          authkey: AUTH_KEY,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        timeout: 10000
      }
    );

    console.log("✅ MSG91 SMS sent:", response.data);
    return response.data;

  } catch (error) {
    console.error(
      "❌ MSG91 SMS Error:",
      error.response?.data || error.message
    );
    throw error;
  }
}

async function sendSmsWithStaticIpMsg91(recipientPhone, otp) {
  try {

    const payload = {
      "mobile": recipientPhone,
      "otp": otp,
      "provider": "msg19"
    };
    const response = await axios.post(
      `${baseUrlOfStaticIp}/sms/send`,
      payload,
      {
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "x-internal-key": "super-strong-random-key"
        },
        timeout: 10000
      }
    );
    if (response.status == 200) {
      return response.data.data;
    }
    return response.data.error;

  } catch (error) {
    console.log("here is the error from msg91 static ip:", error);
    throw error;
  }
}

module.exports = { sendSMS, sendSmsMsg19, sendSmsWithStaticIpMsg91 }