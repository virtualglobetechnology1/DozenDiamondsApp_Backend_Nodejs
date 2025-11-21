const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");
const { dd_registrations } = require("../user/registrationModel");
const { dd_ticker_list } = require("../symbolModels/symbolModel");
const { dd_positions } = require("../position/positionModels");
const { dd_ladders_implementation } = require("../ladder/ladderModels");

const dd_trades = sequelizeInstance.define(
  "dd_trades",
  {
    trade_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    recent_run: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    isDeleteTrade: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    trade_previous_trade_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    next_trade_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    trade_type: {
      type: DataTypes.ENUM("BUY", "SELL", "REPLICATE"),
      allowNull: false,
    },
    trade_status: {
      type: DataTypes.ENUM("SETTELED", "UNSETTELED"),
      allowNull: false,
      defaultValue: "UNSETTELD",
    },
    trade_position_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_positions",
        key: "postn_id",
      },
    },
    trade_user_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    trade_ladder_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_ladders_implementation",
        key: "lad_id",
      },
    },
    trade_total_units: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    trade_execution_price: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
    },
    trade_automated: {
      type: DataTypes.TINYINT(1),
      allowNull: true,
    },
    trade_trading_mode: {
      type: DataTypes.ENUM("SIMULATION-PAPER", "REALTIME-PAPER", "REAL"),
      allowNull: false,
    },
    trade_settled_trade_units: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    trade_unsettled_trade_units: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    trade_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
    },
    trade_realized_profit: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
    },
    trade_extra_cash_generated: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
      defaultValue: 0.0,
    },
    trade_exchange: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    trade_ticker_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_ticker_list",
        key: "ticker_id",
      },
    },
    trade_ticker: {
      type: DataTypes.STRING(130),
      allowNull: true,
    },
    trade_ladder_name: {
      type: DataTypes.STRING(130),
      allowNull: true,
      defaultValue: "001",
    },
    trade_order_ticket_number: {
      type: DataTypes.INTEGER,
      allowNull: true,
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
    createdAt: {
          type: DataTypes.DATE,
          allowNull: DataTypes.NOW,
        },
    updatedAt: {
          type: DataTypes.DATE,
          allowNull: DataTypes.NOW,
        },
  },
  {
    tableName: "dd_trades",
    charset: "utf8mb4",
    timestamps: true,
    collate: "utf8mb4_0900_ai_ci",
  }
);
const dd_trades_auxiliary = sequelizeInstance.define(
  "dd_trades_auxiliary",
  {
    trade_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    trade_previous_trade_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    next_trade_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    trade_type: {
      type: DataTypes.ENUM("BUY", "SELL"),
      allowNull: false,
    },
    trade_status: {
      type: DataTypes.ENUM("SETTELED", "UNSETTELED"),
      allowNull: false,
      defaultValue: "UNSETTELD",
    },
    trade_position_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_positions",
        key: "postn_id",
      },
    },
    trade_user_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    trade_ladder_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_ladders_implementation",
        key: "lad_id",
      },
    },
    trade_total_units: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    trade_execution_price: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
    },
    trade_automated: {
      type: DataTypes.TINYINT(1),
      allowNull: true,
    },
    trade_trading_mode: {
      type: DataTypes.ENUM("SIMULATION-PAPER", "REALTIME-PAPER", "REAL"),
      allowNull: false,
    },
    // trade_settled_trade_total_units: {
    //     type: DataTypes.INTEGER,
    //     allowNull: true
    // },
    trade_unsettled_trade_units: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    trade_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
    },
    trade_realized_profit: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
    },
    trade_extra_cash_generated: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
      defaultValue: 0.0,
    },
    trade_exchange: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    trade_ticker_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_ticker_list",
        key: "ticker_id",
      },
    },
    trade_ticker: {
      type: DataTypes.STRING(130),
      allowNull: true,
    },
    trade_ladder_name: {
      type: DataTypes.STRING(130),
      allowNull: true,
      defaultValue: "001",
    },
    trade_order_ticket_number: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    tableName: "dd_trades_auxiliary",
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
  }
);

// Define associations
dd_trades.belongsTo(dd_registrations, { foreignKey: "trade_user_id" });
dd_trades.belongsTo(dd_positions, { foreignKey: "trade_position_id" });
dd_trades.belongsTo(dd_ladders_implementation, {
  foreignKey: "trade_ladder_id",
});
dd_trades.belongsTo(dd_ticker_list, { foreignKey: "trade_ticker_id" });

module.exports = { dd_trades, dd_trades_auxiliary };
