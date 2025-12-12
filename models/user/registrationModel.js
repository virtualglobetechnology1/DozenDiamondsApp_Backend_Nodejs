const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");
const dd_registrations = sequelizeInstance.define(
  "dd_registrations",
  {
    reg_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    reg_username: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    reg_email: {
      type: DataTypes.STRING(255),
    },
    reg_country: {
      type: DataTypes.ENUM("INDIA", "USA"),
      allowNull: false,
      defaultValue: "INDIA",
    },
    reg_password: {
      type: DataTypes.STRING(255),
    },
    reg_mobile: {
      type: DataTypes.STRING(15),
    },
    reg_mpin: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "",
    },
    dob: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
    state:{
      type: DataTypes.STRING(245),  
    },
    // country_of_legal_residence: {
    //   type: DataTypes.STRING(245),
    // },
    // state_of_legal_residence: {
    //   type: DataTypes.STRING(245),
    // },
    city: {
      type: DataTypes.STRING(245),
    },
    region: {
      type: DataTypes.STRING(245),
    },
    zip: {
      type: DataTypes.INTEGER,
    },
    reg_status: {
      type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
      defaultValue: "ACTIVE",
    },
    reg_datetime: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    reg_multiple_ladder_support: {
      type: DataTypes.TINYINT,
      allowNull: false,
      defaultValue: 0,
    },
    reg_trading_status: {
      type: DataTypes.TINYINT,
      allowNull: false,
      defaultValue: 0,
    },
    reg_pass_reset_token: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    reg_pass_reset_token_exp: {
      type: DataTypes.DATE,
      defaultValue: "0000-00-00 00:00:00",
    },
    reg_otp: {
      type: DataTypes.TEXT,
    },
    reg_sms_otp: {
      type: DataTypes.TEXT,
    },
    reg_sms_otp_exp: {
      type: DataTypes.DATE,
      defaultValue: "0000-00-00 00:00:00",
    },
    reg_sms_verify: {
      type: DataTypes.TINYINT,
      defaultValue: 0

    },
    reg_email_verify: {
      type: DataTypes.TINYINT,
      defaultValue: 0,
    },
    reg_user_city: {
      type: DataTypes.STRING(245),
    },
    reg_usr_ip_address: {
      type: DataTypes.STRING(50),
    },
    created_from: {
      type: DataTypes.ENUM("WEB", "MOBILE"),
      allowNull: false,
      defaultValue: "MOBILE",
    },
    web_token: {
      type: DataTypes.STRING(245),
      allowNull: true,
    },
    email_verify_count: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
    },
    reg_create_app_account: {
      type: DataTypes.TINYINT,
      defaultValue: 0,
    },
    reg_enable_trading: {
      type: DataTypes.TINYINT,
      defaultValue: 1,
    },
    reg_user_role: {
      type: DataTypes.ENUM("USER", "ADMIN", "SUPERADMIN"),
      defaultValue: "USER",
    },
    reg_account_status: {
      type: DataTypes.ENUM("UNBLOCKED", "BLOCKED"),
      defaultValue: "UNBLOCKED",
    },
    broker_admin: {
      type: DataTypes.ENUM("BROKER", "ADMIN", ""),
      defaultValue: "USER",
    },
    account_deleted: {
      type: DataTypes.TINYINT,
      defaultValue: 0,
    },
    appleId:{
      type: DataTypes.STRING,
      allowNull: true,
    }
  },
  {
    tableName: "dd_registrations",
    timestamps: false,
    charset: "utf8mb3",
    collate: "utf8mb3_unicode_ci",
  }
);
const dd_registrations_auxiliary = sequelizeInstance.define(
  "dd_registrations_auxiliary",
  {
    reg_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    reg_username: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    reg_email: {
      type: DataTypes.STRING(255),
    },
    reg_country: {
      type: DataTypes.ENUM("INDIA", "USA"),
      allowNull: false,
      defaultValue: "INDIA",
    },
    reg_password: {
      type: DataTypes.STRING(255),
    },
    reg_mobile: {
      type: DataTypes.STRING(15),
    },
    reg_mpin: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "",
    },
    reg_status: {
      type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
      defaultValue: "ACTIVE",
    },
    reg_datetime: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    reg_multiple_ladder_support: {
      type: DataTypes.TINYINT,
      allowNull: false,
      defaultValue: 0,
    },
    reg_trading_status: {
      type: DataTypes.TINYINT,
      allowNull: false,
      defaultValue: 0,
    },
    reg_pass_reset_token: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    reg_pass_reset_token_exp: {
      type: DataTypes.DATE,
      defaultValue: "0000-00-00 00:00:00",
    },
    reg_otp: {
      type: DataTypes.TEXT,
    },
    reg_email_verify: {
      type: DataTypes.TINYINT,
      defaultValue: 0,
    },
    reg_user_city: {
      type: DataTypes.STRING(245),
    },
    city: {
      type: DataTypes.STRING(245),
    },
    region: {
      type: DataTypes.STRING(245),
    },
    zip: {
      type: DataTypes.INTEGER,
    },
    reg_usr_ip_address: {
      type: DataTypes.STRING(50),
    },
    created_from: {
      type: DataTypes.ENUM("WEB", "MOBILE"),
      allowNull: false,
      defaultValue: "MOBILE",
    },
    web_token: {
      type: DataTypes.STRING(245),
      allowNull: true,
    },
    email_verify_count: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
    },
    reg_create_app_account: {
      type: DataTypes.TINYINT,
      defaultValue: 0,
    },
    reg_user_role: {
      type: DataTypes.ENUM("USER", "ADMIN", "SUPERADMIN"),
      defaultValue: "USER",
    },
  },
  {
    tableName: "dd_registrations_auxiliary",
    timestamps: false,
    charset: "utf8mb3",
    collate: "utf8mb3_unicode_ci",
  }
);

module.exports = { dd_registrations, dd_registrations_auxiliary };
