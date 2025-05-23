const admin = require("firebase-admin");
const dotenv = require("dotenv");
dotenv.config();

let serviceAccount = null;
let firebaseInitialized = false;

try {
  if (process.env.FIREBASE_SERVICE) {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    firebaseInitialized = true;
    console.log("Firebase initialized.");
  } else {
    console.warn(
      "Warning: FIREBASE_SERVICE not found. Firebase not initialized."
    );
  }
} catch (error) {
  console.warn("Warning: Failed to initialize Firebase:", error.message);
}

const sendPushNotification = async (tokens, message) => {
  if (!firebaseInitialized) {
    console.warn("Firebase not initialized. Cannot send push notifications.");
    return;
  }

  if (!Array.isArray(tokens) || tokens.length === 0) {
    console.log("No FCM tokens found for this user.");
    return;
  }

  const payload = {
    notification: {
      title: "Login Required",
      body: message,
    },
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
