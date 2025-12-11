const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");
const { dd_registrations } = require("../user/registrationModel");

const dd_shoonya_order_book = sequelizeInstance.define('dd_shoonya_daily_order_book',{
       id:{
         type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
       },
       stat:{
        type:DataTypes.STRING,
       },
       norenordno:{
        type:DataTypes.STRING,
       },
        kidid: { type: DataTypes.STRING },
      uid: { type: DataTypes.STRING },
      actid: { type: DataTypes.STRING },
      exch: { type: DataTypes.STRING },
      tsym: { type: DataTypes.STRING },
      rejby: { type: DataTypes.STRING },
      src_uid: { type: DataTypes.STRING },
      qty: { type: DataTypes.INTEGER },
      ipaddr: { type: DataTypes.STRING },
      ordenttm: { type: DataTypes.STRING }, 
      trantype: { type: DataTypes.STRING }, 
      prctyp: { type: DataTypes.STRING },
      ret: { type: DataTypes.STRING }, 
      rejreason: { type: DataTypes.STRING(1000) },  
      token: { type: DataTypes.STRING },
      mult: { type: DataTypes.STRING },
      prcftr: { type: DataTypes.STRING },
      instname: { type: DataTypes.STRING },
      ordersource: { type: DataTypes.STRING },
       pp: { type: DataTypes.STRING },
      ls: { type: DataTypes.STRING },
      ti: { type: DataTypes.STRING },
      prc: { type: DataTypes.DECIMAL(10, 2) },
      rprc: { type: DataTypes.DECIMAL(10, 2) },
      dscqty: { type: DataTypes.INTEGER },
      brnchid: { type: DataTypes.STRING },
      C: { type: DataTypes.STRING },
      s_prdt_ali: { type: DataTypes.STRING },
      prd: { type: DataTypes.STRING },
      status: { type: DataTypes.STRING }, // e.g., REJECTED
      st_intrn: { type: DataTypes.STRING },
      norentm: { type: DataTypes.STRING }, // formatted time
      rqty: { type: DataTypes.INTEGER },
      order_creator: {
        type: DataTypes.ENUM("USER", "KOSH"),
        defaultValue: "USER",
      },
      reg_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "dd_registrations",
          key: "reg_id",
        },
      },
      created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      }
},{
    tableName: "dd_shoonya_daily_order_book",
    timestamps: false,
    underscored: true,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
})

dd_shoonya_order_book.belongsTo(dd_registrations , {foreignKey:"reg_id"})

module.exports = { dd_shoonya_order_book };