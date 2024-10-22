const axios = require('axios');
const { text } = require('body-parser');
const { language } = require('googleapis/build/src/apis/language');
const { link } = require('joi');
require("dotenv").config()
const whatsAppPhoneNumberId = process.env.WHATS_APP_PHONE_NUMBER_ID
const whatsAppAccessToken = process.env.WHATS_APP_YOUR_ACCESS_TOKEN
const sendWhatsAppMessage = async (userPhoneNumber, messageText) => {


    console.log("whatsAppAccessToken", whatsAppAccessToken)
    console.log("whatsAppPhoneNumberId", whatsAppPhoneNumberId)
    const url = `https://graph.facebook.com/v20.0/${whatsAppPhoneNumberId}/messages`;
    const accessToken = whatsAppAccessToken;

    const payload = {
        messaging_product: 'whatsapp',
        to: userPhoneNumber,  // Receiver's WhatsApp number
        type: 'template',
        template: {
            name: "dozendiamondstemplate",
            language: {
                code: 'en'
            }
        }
        // text: {
        //     body: messageText,  // Message content
        // },
    };
    try {
        const response = await axios.post(url, payload, {
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
        });
        console.log('Message sent:', response.data);
    } catch (error) {
        console.error('Error sending message:', error.response ? error.response.data : error.message);
    }
};
const sendWhatsAppMessageText = async (userPhoneNumber, messageText) => {

    console.log("whatsAppAccessToken", whatsAppAccessToken)
    console.log("whatsAppPhoneNumberId", whatsAppPhoneNumberId)
    const url = `https://graph.facebook.com/v20.0/${whatsAppPhoneNumberId}/messages`;
    const accessToken = whatsAppAccessToken;

    const payload = {
        messaging_product: 'whatsapp',
        to: userPhoneNumber,  // Receiver's WhatsApp number
        type: 'text',
        text: {
            body: `${messageText}`
        }
        // text: {
        //     body: messageText,  // Message content
        // },
    };

    try {
        const response = await axios.post(url, payload, {
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
        });
        console.log('Message sent:', response.data);
    } catch (error) {
        console.error('Error sending message:', error.response ? error.response.data : error.message);
    }
};
const sendWhatsAppMessageImage = async (userPhoneNumber, messageText) => {


    console.log("whatsAppAccessToken", whatsAppAccessToken)
    console.log("whatsAppPhoneNumberId", whatsAppPhoneNumberId)
    const url = `https://graph.facebook.com/v20.0/${whatsAppPhoneNumberId}/messages`;
    const accessToken = whatsAppAccessToken;

    const payload = {
        messaging_product: 'whatsapp',
        to: userPhoneNumber,  // Receiver's WhatsApp number
        type: 'image',
        image: {
            link: `${messageText}`,
            caption: 'Some text'
        }
        // text: {
        //     body: messageText,  // Message content
        // },
    };

    try {
        const response = await axios.post(url, payload, {
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
        });
        console.log('Message sent:', response.data);
    } catch (error) {
        console.error('Error sending message:', error.response ? error.response.data : error.message);
    }
};

// Usage
// sendWhatsAppMessage('919970690330', 'Your order has been executed!');


module.exports = { sendWhatsAppMessage, sendWhatsAppMessageText, sendWhatsAppMessageImage }
