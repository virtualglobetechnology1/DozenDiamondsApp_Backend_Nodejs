// schemaComparator.js
require('dotenv').config();
const mysql = require('mysql2/promise');

async function getSchema(connectionConfig) {
  const connection = await mysql.createConnection(connectionConfig);
  const [tables] = await connection.execute(`
    SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = ?`, [connectionConfig.database]);

  await connection.end();
  return tables.reduce((acc, col) => {
    if (!acc[col.TABLE_NAME]) acc[col.TABLE_NAME] = [];
    acc[col.TABLE_NAME].push(col);
    return acc;
  }, {});
}

function compareSchemas(schema1, schema2) {
  const differences = [];

  const allTables = new Set([...Object.keys(schema1), ...Object.keys(schema2)]);
  for (const table of allTables) {
    const cols1 = schema1[table] || [];
    const cols2 = schema2[table] || [];

    const mapCols = (cols) => cols.reduce((acc, col) => {
      acc[col.COLUMN_NAME] = col;
      return acc;
    }, {});

    const map1 = mapCols(cols1);
    const map2 = mapCols(cols2);

    const allCols = new Set([...Object.keys(map1), ...Object.keys(map2)]);

    for (const col of allCols) {
      const c1 = map1[col];
      const c2 = map2[col];
      if (!c1) differences.push(`Column ${col} missing in DB1 in table ${table}`);
      else if (!c2) differences.push(`Column ${col} missing in DB2 in table ${table}`);
      else if (
        c1.COLUMN_TYPE !== c2.COLUMN_TYPE ||
        c1.IS_NULLABLE !== c2.IS_NULLABLE ||
        c1.COLUMN_DEFAULT !== c2.COLUMN_DEFAULT
      ) {
        differences.push(`Column ${col} differs in table ${table}:
          DB1: ${JSON.stringify(c1)}
          DB2: ${JSON.stringify(c2)}
        `);
      }
    }
  }

  return differences;
}

(async () => {
  const schema1 = await getSchema({
    host: process.env.DEV_DB_HOST,
    user: process.env.DEV_DB_USERNAME,
    password: process.env.DEV_DB_PASSWORD,
    database: process.env.DEV_DB_NAME,
  });

  const schema2 = await getSchema({
    host: process.env.PROD_DB_HOST,
    user: process.env.PROD_DB_USERNAME,
    password: process.env.PROD_DB_PASSWORD,
    database: process.env.PROD_DB_NAME,
  });

  const differences = compareSchemas(schema1, schema2);
  if (differences.length === 0) {
    console.log("✅ Schemas match!");
  } else {
    console.log("❌ Differences found:");
    differences.forEach((d) => console.log(d));
  }
})();