const { sequelizeInstance } = require("./util/database");
const { dd_registrations, dd_user_configurations } = require("./models/association");

async function synced() {
    try {
        await sequelizeInstance.sync({ force: true }); // Or { alter: true }
        console.log("Models successfully synced");
    } catch (err) {
        console.error("Error syncing models", err);
    }
}

synced();

module.exports = { sequelizeInstance, dd_registrations, dd_user_configurations };
