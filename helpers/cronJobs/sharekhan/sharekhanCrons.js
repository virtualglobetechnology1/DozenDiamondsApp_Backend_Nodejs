const node_cron = require("node-cron");
const { handleShareKhanOrderTracking } = require("../../../controllers/websocket/shareKhanWebsocket/brokerWebSocketController");

module.exports = {
    cronSchedulerToHandleShareKhanOrderTracking: async () => {
        try {

            node_cron.schedule(
                "00 10 * * *",   // everyday at 08:35 AM.
                async () => {
                    console.log("Running daily auto-login for users");
                    await handleShareKhanOrderTracking();
                },
                { timezone: "Asia/Kolkata" }
            );
            node_cron.schedule(
                "00 12 * * *",   // everyday at 08:35 AM.
                async () => {
                    console.log("Running daily auto-login for users");
                    await handleShareKhanOrderTracking();
                },
                { timezone: "Asia/Kolkata" }
            );
            node_cron.schedule(
                "00 3 * * *",   // everyday at 08:35 AM.
                async () => {
                    console.log("Running daily auto-login for users");
                    await handleShareKhanOrderTracking();
                },
                { timezone: "Asia/Kolkata" }
            );

        } catch (err) {
            console.log("err in cronSchedulerToGetNewTokenForBroker", err);
        }
    },

}




