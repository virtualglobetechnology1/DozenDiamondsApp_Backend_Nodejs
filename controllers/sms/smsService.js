
const axios = require('axios');

const SMS_API_CONFIG = {
  clientId: 'dozendiamondscomygv6s9er',
  clientPassword: 'g9cgcf5n513xfh3fdqerfrh1su8zxmj0',
  senderId: 'DZNDIA',
  apiUrl: 'https://103.229.250.150/unified/v2/send',
  dlrUrl: '',
  udh: '0'
};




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
module.exports = {  sendSMS}