const admin = require("firebase-admin");
const MAX_BATCH_SIZE = 500

const chunkArray = (array, size) => {
    const chunks = []
    for(let i =0; i < array.length; i += size){
        chunks.push(array.slice(i, i+size))
    }
    return chunks
}

const sendInternalPushNotification = async (tokens, title, content) => {
    if (!Array.isArray(tokens) || tokens.length === 0) {
    return { success: 0, failure: 0 };
  }

  let success = 0
  let failure = 0 

  for(const batch of chunkArray(tokens, MAX_BATCH_SIZE)){
    const payload = {
        notification: {
            title,
            body: content
        },
        tokens: batch
    }

    const response = await admin.messaging().sendEachForMulticast(payload)

    success += response.successCount
    failure += response.failureCount
  }
  return { success, failure}
}

module.exports = {
    sendInternalPushNotification
}