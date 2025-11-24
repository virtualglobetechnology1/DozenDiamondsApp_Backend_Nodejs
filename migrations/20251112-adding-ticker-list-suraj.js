'use strict';

async function hasIndex(queryInterface, tableName, indexName) {
  const result = await queryInterface.sequelize.query(
    `SHOW INDEX FROM \`${tableName}\` WHERE Key_name = :indexName`,
    {
      replacements: { indexName },
      type: queryInterface.sequelize.QueryTypes.SELECT,
    }
  );
  return result.length > 0;
}

async function addIndexSafe(queryInterface, tableName, columns, indexName, options = {}) {
  const exists = await hasIndex(queryInterface, tableName, indexName);
  if (!exists) {
    await queryInterface.addIndex(tableName, columns, { name: indexName, ...options });
  } else {
    console.log(`Index ${indexName} already exists, skipping creation.`);
  }
}

async function removeIndexSafe(queryInterface, tableName, indexName) {
  const exists = await hasIndex(queryInterface, tableName, indexName);
  if (exists) {
    await queryInterface.removeIndex(tableName, indexName);
  } else {
    console.log(`Index ${indexName} does not exist, skipping removal.`);
  }
}

module.exports = {
  async up(queryInterface, Sequelize) {
    // 1️⃣ Change ticker_face_value → INTEGER
    await queryInterface.changeColumn('dd_new_ticker_list', 'ticker_face_value', {
      type: Sequelize.INTEGER,
      allowNull: false,
    });

    // 2️⃣ Add new column ltp_angle_one_present (if not exists)
    const tableDesc = await queryInterface.describeTable('dd_new_ticker_list');
    if (!tableDesc.ltp_angle_one_present) {
      await queryInterface.addColumn('dd_new_ticker_list', 'ltp_angle_one_present', {
        type: Sequelize.TINYINT,
        allowNull: true,
        defaultValue: 1,
      });
    }

    // 3️⃣ Remove timestamps (if present)
    if (tableDesc.createdAt) {
      await queryInterface.removeColumn('dd_new_ticker_list', 'createdAt');
    }
    if (tableDesc.updatedAt) {
      await queryInterface.removeColumn('dd_new_ticker_list', 'updatedAt');
    }

    // 4️⃣ Drop old indexes safely
    await removeIndexSafe(queryInterface, 'dd_new_ticker_list', 'uq_exchange_ticker');
    await removeIndexSafe(queryInterface, 'dd_new_ticker_list', 'uq_exchange_security_code');
    await removeIndexSafe(queryInterface, 'dd_new_ticker_list', 'idx_ticker');

    // 5️⃣ Add new indexes safely, with length prefix on string columns
    await addIndexSafe(queryInterface, 'dd_new_ticker_list', ['ticker_security_code'], 'idx_ticker_security_code');

    await addIndexSafe(
      queryInterface,
      'dd_new_ticker_list',
      [{ attribute: 'ticker', length: 30 }],
      'idx_ticker'
    );

    await addIndexSafe(
      queryInterface,
      'dd_new_ticker_list',
      [{ attribute: 'ticker_isin_no', length: 30 }],
      'idx_ticker_isin_no'
    );
  },

  async down(queryInterface, Sequelize) {
    // 1️⃣ Change ticker_face_value back → DECIMAL(10,2)
    await queryInterface.changeColumn('dd_new_ticker_list', 'ticker_face_value', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: false,
    });

    // 2️⃣ Remove ltp_angle_one_present if exists
    const tableDesc = await queryInterface.describeTable('dd_new_ticker_list');
    if (tableDesc.ltp_angle_one_present) {
      await queryInterface.removeColumn('dd_new_ticker_list', 'ltp_angle_one_present');
    }

    // 3️⃣ Re-add timestamps if missing
    if (!tableDesc.createdAt) {
      await queryInterface.addColumn('dd_new_ticker_list', 'createdAt', {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('CURRENT_TIMESTAMP'),
      });
    }
    if (!tableDesc.updatedAt) {
      await queryInterface.addColumn('dd_new_ticker_list', 'updatedAt', {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('CURRENT_TIMESTAMP'),
      });
    }

    // 4️⃣ Drop new indexes safely
    await removeIndexSafe(queryInterface, 'dd_new_ticker_list', 'idx_ticker_security_code');
    await removeIndexSafe(queryInterface, 'dd_new_ticker_list', 'idx_ticker_isin_no');

    // 5️⃣ Recreate old indexes safely, with length prefix on string columns where needed
    await addIndexSafe(queryInterface, 'dd_new_ticker_list', [{ attribute: 'ticker', length: 30 }], 'idx_ticker');

    await addIndexSafe(
      queryInterface,
      'dd_new_ticker_list',
      ['ticker_exchange', 'ticker'],
      'uq_exchange_ticker',
      { unique: true }
    );

    await addIndexSafe(
      queryInterface,
      'dd_new_ticker_list',
      ['ticker_exchange', 'ticker_security_code'],
      'uq_exchange_security_code',
      { unique: true }
    );
  },
};
