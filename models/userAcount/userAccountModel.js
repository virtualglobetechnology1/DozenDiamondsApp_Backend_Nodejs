const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");
const { dd_registrations } = require("../user/registrationModel");

const dd_user_account_details = sequelizeInstance.define(
  "dd_user_account_details",
  {
    account_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    account_realized_profit: {
      type: DataTypes.DECIMAL(13, 2), //name change account_realized_profit
      allowNull: false,
      defaultValue: "0.00",
    },
    account_user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    isAccountDetailsDeleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    recent_run: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    account_cash_left: {
      type: DataTypes.DECIMAL(13, 2), //name change account_cash_left
      allowNull: false,
      defaultValue: "1000000.00",
    },
    account_cash_deposit: {
      type: DataTypes.DECIMAL(13, 2), //name change account_cash_deposit
      allowNull: false,
      defaultValue: "1000000.00",
    },
    account_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: "1000000.00",
    },

    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    account_funds_in_play: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: "1000000.00",
    },
    account_unallocated_cash: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_cash_left_in_ladders: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_cash_needed_for_active_ladders: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_extra_cash_left: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_extra_cash_generated: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_cash_for_new_ladders: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_unsold_stocks_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_cash_needed_for_inactive_ladders: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_selected_tickers_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    account_active_ladders_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    account_inactive_ladders_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    account_unsettled_trades_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    account_open_orders_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    account_trading_mode: {
      type: DataTypes.ENUM("SIMULATION-PAPER", "REALTIME-PAPER", "REAL"),
      allowNull: false,
      defaultValue: "SIMULATION-PAPER",
    },
    withdrawable_cash: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_brokerage: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_other_charges: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_cash_withdrawn: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: "0.00",
    },
  },
  {
    tableName: "dd_user_account_details",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: "updatedAt",
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
  }
);
const dd_user_account_details_auxiliary = sequelizeInstance.define(
  "dd_user_account_details_auxiliary",
  {
    account_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    account_realized_profit: {
      type: DataTypes.DECIMAL(13, 2), //name change account_realized_profit
      allowNull: false,
      defaultValue: "0.00",
    },
    account_user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    account_cash_left: {
      type: DataTypes.DECIMAL(13, 2), //name change account_cash_left
      allowNull: false,
      defaultValue: "1000000.00",
    },
    account_cash_deposit: {
      type: DataTypes.DECIMAL(13, 2), //name change account_cash_deposit
      allowNull: false,
      defaultValue: "1000000.00",
    },
    account_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: "1000000.00",
    },

    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    account_funds_in_play: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: "1000000.00",
    },
    account_unallocated_cash: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_cash_left_in_ladders: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_cash_needed_for_active_ladders: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_extra_cash_left: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_extra_cash_generated: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_cash_for_new_ladders: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_unsold_stocks_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0,
    },
    account_selected_tickers_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    account_active_ladders_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    account_inactive_ladders_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    account_unsettled_trades_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    account_open_orders_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: "dd_user_account_details_auxiliary",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: "updatedAt",
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
  }
);

dd_user_account_details.belongsTo(dd_registrations, {
  foreignKey: "account_user_id",
  as: "dd_registrations",
});

module.exports = { dd_user_account_details, dd_user_account_details_auxiliary };
