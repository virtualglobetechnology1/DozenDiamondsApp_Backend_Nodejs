const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");
const { dd_registrations } = require("../user/registrationModel");
const { dd_ticker_list } = require("../symbolModels/symbolModel");
const { dd_positions } = require("../position/positionModels");
const { dd_ladders_implementation } = require("../ladder/ladderModels");

const dd_orders = sequelizeInstance.define(
  "dd_orders",
  {
    order_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    recent_run: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    isDeletedOrders: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    order_type: {
      type: DataTypes.ENUM("BUY", "SELL"),
      allowNull: false,
    },
    order_status: {
      type: DataTypes.ENUM("OPEN", "CLOSED", "CANCELED", "CANCELLED_BY_BROKER", "REJECTED_BY_BROKER", "CANCELLED_BY_SUBSCRIPTION", "CANCELLED_BY_LADDER"),
      allowNull: false,
    },
    order_user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    order_position_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_positions",
        key: "postn_id",
      },
    },
    order_ladder_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_ladders_implementation",
        key: "lad_id",
      },
    },
    order_automated: {
      type: DataTypes.TINYINT(1),
      allowNull: false,
    },
    order_open_price: {
      type: DataTypes.DECIMAL(13, 5),
      allowNull: false,
    },
    order_trading_mode: {
      type: DataTypes.ENUM("SIMULATION-PAPER", "REALTIME-PAPER", "REAL"),
      allowNull: false,
    },
    order_units: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    order_closed_units: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    order_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    order_execution_price: {
      type: DataTypes.DECIMAL(13, 5),
      allowNull: true,
    },
    order_extra_cash_generated: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    order_realized_profit: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    order_exchange: {
      type: DataTypes.ENUM("NSE", "BSE", "NASDAQ", "NYSE"),
      allowNull: false,
    },
    order_ticker_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_ticker_list",
        key: "ticker_id",
      },
    },
    broker_gtt_id:{
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: null,
    },
    order_stock_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    order_ladder_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: "001",
    },
    order_follow_up: {
      type: DataTypes.ENUM(
        "Buy&Sell",
        "NO_FOLLOW_UP",
        "replicate_trade_no_follow_up",
        "reduce_trade_no_follow_up",
        "PARTIAL_NO_FOLLOW_UP",
        "Cash_holding_order",
        "FomoBuyOrder",
        "FomoSellOrder",
        "ADD_CASH",
        "WITHDRAW_CASH",
        "MODIFY_TARGET",
      ),
      allowNull: false,
      defaultValue: "Buy&Sell",
    },
    next_ladder_order_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: null,
    },
    previous_ladder_order_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: null,
    },
    manual_order_trade_id: {
      type: DataTypes.INTEGER,
      defaultValue: null,
    },
    follow_up_price: {
      type: DataTypes.INTEGER,
      defaultValue: null,
    },
    cumulative_extra_cash_generated_in_ladder: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    broker_order_id: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    broker_uid: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    order_cancelled_by_broker: {
      type: DataTypes.ENUM(
        "YES", "NO"
      ),
      allowNull: false,
      defaultValue: "NO",
    },
    order_original_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    cumulative_executed_orders: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: null,
    },
    // total cash gain
    cumulative_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    // unsold stocks cash gain
    order_lad_unsold_stocks_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    order_settled_trade_units: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: null,
    },
    order_unsettled_trade_units: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: null,
    },
    order_lad_current_quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    order_lad_cash_left: {
      type: Sequelize.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    order_lad_cash_needed: {
      type: Sequelize.DECIMAL(15, 4),
      allowNull: false,
      defaultValue: 0.0,
    },
    order_execution_time: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: DataTypes.NOW,
    },
    cumulative_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    status_changed_time: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
    total_tax_cost: {
      type: DataTypes.DECIMAL,
      allowNull: true,
      defaultValue: 0.0,
    },
    estimated_brokerage_cost: {
      type: DataTypes.DECIMAL,
      allowNull: true,
      defaultValue: 0.0,
    },
    estimated_total_tax_cost: {
      type: DataTypes.DECIMAL,
      allowNull: true,
      defaultValue: 0.0,
    },
    actual_brokerage_cost: {
      type: DataTypes.DECIMAL,
      allowNull: true,
      defaultValue: 0.0,
    },
  },
  {
    tableName: "dd_orders",
    timestamps: true,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
  }
);

const dd_premarket_orders = sequelizeInstance.define(
  "dd_premarket_orders",
  {
    id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    orderInfo: {
      type: DataTypes.JSON,
      allowNull: true
    },
    isCreated: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    tableName: "dd_premarket_orders",
    timestamps: true,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
  }
);

const dd_orders_auxiliary = sequelizeInstance.define(
  "dd_orders_auxiliary",
  {
    order_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    order_type: {
      type: DataTypes.ENUM("BUY", "SELL"),
      allowNull: false,
    },
    order_status: {
      type: DataTypes.ENUM("OPEN", "CLOSED", "CANCELED"),
      allowNull: false,
    },
    order_user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    order_position_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_positions",
        key: "postn_id",
      },
    },
    order_ladder_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_ladders_implementation",
        key: "lad_id",
      },
    },
    order_automated: {
      type: DataTypes.TINYINT(1),
      allowNull: false,
    },
    order_open_price: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    order_trading_mode: {
      type: DataTypes.ENUM("SIMULATION-PAPER", "REALTIME-PAPER", "REAL"),
      allowNull: false,
    },
    order_units: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    order_closed_units: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    order_cash_gain: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    order_execution_price: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: true,
    },
    order_extra_cash_generated: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    order_realized_profit: {
      type: DataTypes.DECIMAL(13, 2),
      allowNull: false,
    },
    order_exchange: {
      type: DataTypes.ENUM("NSE", "BSE"),
      allowNull: false,
    },
    order_ticker_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_ticker_list",
        key: "ticker_id",
      },
    },
    order_stock_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    order_ladder_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: "001",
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
    tableName: "dd_orders_auxiliary",
    timestamps: true,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
  }
);

dd_orders.belongsTo(dd_registrations, { foreignKey: "order_user_id" });
dd_orders.belongsTo(dd_positions, { foreignKey: "order_position_id" });
dd_orders.belongsTo(dd_ladders_implementation, {
  foreignKey: "order_ladder_id",
});
dd_orders.belongsTo(dd_ticker_list, { foreignKey: "order_ticker_id" });

module.exports = { dd_orders, dd_orders_auxiliary, dd_premarket_orders };
