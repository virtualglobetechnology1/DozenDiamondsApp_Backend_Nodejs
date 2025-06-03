const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");

const dd_subscription_plans = sequelizeInstance.define(
    "dd_subscription_plans",
    {
        subscription_plan_id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        // subscription_id:{
        //     type: DataTypes.STRING,
        //     allowNull: false
        // },
        subscription_plan_name: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        subscription_plan_amount: {
            type: DataTypes.INTEGER, // Store amount in paise
            allowNull: false,
        },
        subscription_plan_description: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        isDeletedSubscription:{
            type: DataTypes.TINYINT,
            allowNull: false,
            defaultValue: false
        }
    },
    {
        timestamps: true,
        tableName: "dd_subscription_plans",
    }
);

module.exports = { dd_subscription_plans };

//transaction_id	timestamp	buyer_id	seller_id	security_traded	quantity	price
