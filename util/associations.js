const { dd_registrations } = require('../models/user/registrationModel');
const { dd_user_configurations } = require('../models/user/configurationModel');
// const { dd_ticker_list } = require("../models/symbolModels/symbolModel")
// const { dd_user_account_details } = require("../models/userAcount/userAccountModel")
const { dd_selected_stocks } = require("../models/stock/selectedStocksModel");
const { Reminder } = require('../models/reminders/reminderModel');


//register
dd_registrations.hasMany(dd_user_configurations, { foreignKey: 'reg_id' });
dd_user_configurations.belongsTo(dd_registrations, { foreignKey: 'reg_id' });

Reminder.belongsTo(dd_registrations, { foreignKey: 'reminder_user_id', targetKey: 'reg_id', as: 'user' })
dd_registrations.hasMany(Reminder, { foreignKey: 'reminder_user_id', sourceKey: 'reg_id', as: 'reminders' })

module.exports = { dd_registrations, dd_user_configurations, dd_selected_stocks, Reminder };
