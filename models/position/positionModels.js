const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");
const { dd_registrations } = require("../user/registrationModel");
const { dd_ticker_list } = require("../symbolModels/symbolModel");

const dd_positions = sequelizeInstance.define(
  "dd_positions",
  {
    postn_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    recent_run: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    isDeletedPosition: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    postn_total_quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    postn_ticker: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    postn_user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    postn_position_status: {
      type: DataTypes.ENUM("OPEN", "CLOSED"),
      allowNull: false,
    },
    postn_exchange: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    postn_trading_mode: {
      type: DataTypes.ENUM("SIMULATION-PAPER", "REALTIME-PAPER", "REAL"),
      allowNull: false,
    },
    postn_cash_allocated: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_average_purchase_price: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_cash_left: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_automated: {
      type: DataTypes.TINYINT(1),
      allowNull: false,
    },
    postn_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_realized_profit: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
    },
    postn_cash_needed: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_extra_cash_generated: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_unsold_stock_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    postn_last_executed_price: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    postn_number_of_ladders: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    postn_ticker_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_ticker_list",
        key: "ticker_id",
      },
    },
    total_tax_cost: {
      type: DataTypes.DECIMAL,
      allowNull: false,
      defaultValue: 0.0,
    },
    estimated_brokerage_cost: {
      type: DataTypes.DECIMAL,
      allowNull: false,
      defaultValue: 0.0,
    },
    actual_brokerage_cost: {
      type: DataTypes.DECIMAL,
      allowNull: true,
      defaultValue: 0.0,
    },
  },
  {
    tableName: "dd_positions",
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
  }
);
const dd_positions_auxiliary = sequelizeInstance.define(
  "dd_positions_auxiliary",
  {
    postn_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    postn_total_quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    postn_ticker: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    postn_user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    postn_position_status: {
      type: DataTypes.ENUM("OPEN", "CLOSED"),
      allowNull: false,
    },
    postn_exchange: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    postn_trading_mode: {
      type: DataTypes.ENUM("SIMULATION-PAPER", "REALTIME-PAPER", "REAL"),
      allowNull: false,
    },
    postn_cash_allocated: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_average_purchase_price: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_cash_left: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_automated: {
      type: DataTypes.TINYINT(1),
      allowNull: false,
    },
    postn_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_realized_profit: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
    },
    postn_cash_needed: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_extra_cash_generated: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    postn_unsold_stock_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    postn_number_of_ladders: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    postn_ticker_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_ticker_list",
        key: "ticker_id",
      },
    },
  },
  {
    tableName: "dd_positions_auxiliary",
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
  }
);

dd_positions.belongsTo(dd_registrations, { foreignKey: "postn_user_id" });
dd_positions.belongsTo(dd_ticker_list, { foreignKey: "postn_ticker_id" });

module.exports = { dd_positions, dd_positions_auxiliary };
