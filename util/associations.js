const { dd_registrations } = require('../models/user/registrationModel');
const { dd_user_configurations } = require('../models/user/configurationModel');
// const { dd_ticker_list } = require("../models/symbolModels/symbolModel")
// const { dd_user_account_details } = require("../models/userAcount/userAccountModel")
const { dd_selected_stocks } = require("../models/stock/selectedStocksModel")


//register
dd_registrations.hasMany(dd_user_configurations, { foreignKey: 'reg_id' });
dd_user_configurations.belongsTo(dd_registrations, { foreignKey: 'reg_id' });



module.exports = { dd_registrations, dd_user_configurations, dd_selected_stocks };
