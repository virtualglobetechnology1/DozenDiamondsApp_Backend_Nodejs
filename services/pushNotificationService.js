const admin = require("firebase-admin");
const dotenv = require("dotenv");
dotenv.config();
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const sendPushNotification = async (tokens, title, message) => {
  console.log("tokens", tokens , title, message)
  if (tokens.length === 0) {
    console.log("No FCM tokens found for this user.");
    return;
  }

  const payload = {
    notification: {
      title: title,
      body: message,
    },
    tokens: tokens, // Multiple FCM tokens
  };

  try {
    const responses = await Promise.all(
      tokens.map((token) =>
        admin.messaging().send({
          token: token,
          notification: payload.notification,
        })
      )
    );

    console.log("Push notifications sent successfully:", responses);
  } catch (error) {
    console.error("Error sending push notification:", error);
  }
};

module.exports = { sendPushNotification };