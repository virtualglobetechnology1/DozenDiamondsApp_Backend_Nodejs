"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable(
      {
        tableName: "dd_questions",
      },
      {
        ques_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        question_test: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        options: {
          type: Sequelize.JSON,
          allowNull: true,
        },
        correct_option_index: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        question_type: {
          type: Sequelize.STRING(255),
          allowNull: true,
        },
        deletequestion: {
          type: Sequelize.TINYINT,
          allowNull: true,
        },
        createdAt: {
          allowNull: false,
          type: Sequelize.DATE,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
        },
        updatedAt: {
          allowNull: false,
          type: Sequelize.DATE,
          defaultValue: Sequelize.literal(
            "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
          ),
        },
      }
    );
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable({
      tableName: "dd_questions",
    });
  },
};
