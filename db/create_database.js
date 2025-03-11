const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

async function executeSQLFile() {
  const connection = await mysql.createConnection({
    host: "database-1.czawuikwk0ob.ap-south-1.rds.amazonaws.com",
    user: "admin",
    password: "123#dozenDiamonds",
    database: "developer_dozen_diamonds",
  });

  const sqlFilePath = path.join(__dirname, "schema.sql");
  const sqlQuery = fs.readFileSync(sqlFilePath, "utf-8");

  try {
    await connection.query(sqlQuery);
    console.log("✅ Schema executed successfully!");
  } catch (error) {
    console.error("❌ Error executing schema:", error);
  } finally {
    await connection.end();
  }
}

executeSQLFile();
