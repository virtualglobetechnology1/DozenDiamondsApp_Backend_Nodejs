const AWS = require('aws-sdk');
require('dotenv').config();

AWS.config.update({
    region: process.env.AWS_REGION, // e.g., 'us-east-1'
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
});

const sns = new AWS.SNS();


const sendSMSService = async (phoneNumber) => {
    const params = {
        Message: `Your OTP is ${Math.random().toString().substring(2, 8)}. Please use this code to verify your account. Do not share this code with anyone. [Valid for 10 minutes]`,
        PhoneNumber: phoneNumber,
        MessageAttributes: {
            'AWS.SNS.SMS.SMSType': {
                DataType: 'String',
                StringValue: 'Transactional', // or 'Promotional'
            },
        },
    };

    try {
        const result = await sns.publish(params).promise();
        console.log('Message sent successfully:', result);
        return result;
    } catch (error) {
        console.error('Error sending message:', error);
        throw error;
    }
};


module.exports = { sendSMSService }