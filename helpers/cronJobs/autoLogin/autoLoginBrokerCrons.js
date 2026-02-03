const node_cron = require("node-cron");
const { checkMotilalLoginForUsers } = require("../../../controllers/brokerApis/motilalOswalApis/motilalOswalApiController");

module.exports = {
    cronSchedulerToGetNewTokenForBroker: async () => {
        try {
            console.log("In cronSchedulerToGetNewTokenForBroker scheduler");

            node_cron.schedule(
                "35 8 * * *",   // everyday at 08:35 AM.
                async () => {
                    console.log("Running daily auto-login for users");
                    await checkMotilalLoginForUsers();
                },
                { timezone: "Asia/Kolkata" }
            );

        } catch (err) {
            console.log("err in cronSchedulerToGetNewTokenForBroker", err);
        }
    },

}

 


