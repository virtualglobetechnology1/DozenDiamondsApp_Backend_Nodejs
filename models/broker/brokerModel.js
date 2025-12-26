const { Op, DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const dd_broker_tokens = sequelizeInstance.define(
  "dd_broker_tokens",
  {
    broker_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    broker_name: {
      type: DataTypes.STRING(255),
    },
    access_token: {
      type: DataTypes.STRING(255),
    },
    refresh_token: {
      type: DataTypes.STRING(255),
    },
    jwt_token: {
      type: DataTypes.STRING(255),
    },
    expiry_time: {
      type: DataTypes.DATE,
    },
    token_type: {
      type: DataTypes.STRING(50),
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    timestamps: false, // Disable Sequelize's automatic timestamp fields
    indexes: [
      {
        fields: ["expiry_time"],
      },
    ],
  }
);
const dd_brokers = sequelizeInstance.define(
  "dd_brokers",
  {
    broker_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    broker_assigned_user_name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    broker_assigned_email: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        isEmail: true,
      },
    },
    broker_reg_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    broker_name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    broker_code: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    broker_client_id: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    broker_client_secret: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    broker_redirect_uri: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        isUrl: true, // Validates URL format
      },
    },
    broker_access_token: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    broker_extended_token: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    broker_assigned_user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "dd_brokers",
    timestamps: true, // Automatically handles created_at and updated_at
    underscored: true, // Converts camelCase to snake_case (e.g., createdAt -> created_at)
  }
);
const dd_broker = sequelizeInstance.define(
  "dd_broker",
  {
    broker_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    reg_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_registrations", // Name of the referenced table
        key: "reg_id", // Primary key in the referenced table
      },
    },
    broker_name: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    broker_api_credentials: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    broker_other_details: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    auth_status: {
      type: DataTypes.ENUM,
      values: ["authorized", "not_authorized", "in-process"],
      defaultValue: "not_authorized",
    },
    broker_status: {
      type: DataTypes.ENUM,
      values: ["ACTIVE", "INACTIVE", "EXPIRED"],
      defaultValue: "INACTIVE",
    },
    broker_warning_status: {
      type: DataTypes.ENUM,
      values: ["ACTIVE", "INACTIVE", "EXPIRED"],
      defaultValue: "INACTIVE",
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "dd_broker",
    timestamps: true, // Automatically handles created_at and updated_at
    underscored: true, // Converts camelCase to snake_case (e.g., createdAt -> created_at)
  }
);

const BrokerList = sequelizeInstance.define(
  "BrokerList",
  {
    broker_list_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },
    broker_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    broker_image: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    isIntegratedIntoSystem: {
      type: DataTypes.BOOLEAN, // Sequelize maps BOOLEAN to TINYINT(1)
      allowNull: false,
      defaultValue: false,
    },
    brokerage_cost_per_order: {
      type: DataTypes.DECIMAL,
      allowNull: true,
    },
    brokerage_cost_per_order_cost: {
      type: DataTypes.DECIMAL,
      allowNull: true,
    },
    maximum_brokerage_cost_per_order: {
      type: DataTypes.DECIMAL,
      allowNull: true,
    },
    minimum_brokerage_cost_per_order: {
      type: DataTypes.DECIMAL,
      allowNull: true,
    },
     isActive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    },
    brokerendpoint: {
       type: DataTypes.STRING(255),
      allowNull: true,
    },
  },
  {
    tableName: "dd_broker_list",
    timestamps: false, // since you didn't mention created_at/updated_at
  }
);

const BrokerLoginFields = sequelizeInstance.define(
  "BrokerLoginFields",
  {
    id:{
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },
    broker_list_id: {
     type: DataTypes.INTEGER,
      allowNull: false,
    },
    key: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    type: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    hint: {
       type: DataTypes.STRING(255),
      allowNull: true,
    },
  },
  {
    tableName: "broker_login_fields",
    timestamps: false, // since you didn't mention created_at/updated_at
  }
);

module.exports = { dd_broker_tokens, dd_brokers, dd_broker, BrokerList,BrokerLoginFields };
