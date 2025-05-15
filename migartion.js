const fs = require('fs');
const path = require('path');
const { Sequelize, DataTypes } = require('sequelize');
const { parse } = require('csv-parse');

const devDb = new Sequelize('developer_dozen_diamonds', 'admin', '123#dozenDiamonds', {
    host: 'database-1.czawuikwk0ob.ap-south-1.rds.amazonaws.com',
    dialect: 'mysql',
    logging: false
  });


  const prodDb = new Sequelize('prod_dozendiamonds', 'dbadmin', '123#dozenDiamonds', {
    host: 'dd-rds-production-final-v1.czawuikwk0ob.ap-south-1.rds.amazonaws.com',
    dialect: 'mysql',
    logging: false
  });
  // async function getTables(db) {
  //   const [res] = await db.query(`SHOW TABLES`);
  //   return res.map(row => Object.values(row)[0]);
  // }
  
  // async function getColumns(db, table) {
  //   const [res] = await db.query(`SHOW COLUMNS FROM \`${table}\``);
  //   return res.reduce((acc, row) => {
  //     acc[row.Field] = row.Type;
  //     return acc;
  //   }, {});
  // }

  // async function main() {
  //   const devTables = await getTables(devDb);
  //   const prodTables = await getTables(prodDb);
  
  //   let rows = [];
  
  //   // 🔍 Step 1: Detect missing tables in DEV
  //   const missingTables = prodTables.filter(t => !devTables.includes(t));
  //   for (let table of missingTables) {
  //     rows.push({
  //       table,
  //       column: '',
  //       type_in_prod: '',
  //       type_in_dev: '',
  //       status: 'Table Missing in DEV'
  //     });
  //     console.log(`❌ Table "${table}" is missing in DEV`);
  //   }
  
  //   // 🔄 Step 2: Compare columns in common tables
  //   const commonTables = prodTables.filter(t => devTables.includes(t));
  //   for (let table of commonTables) {
  //     const prodCols = await getColumns(prodDb, table);
  //     const devCols = await getColumns(devDb, table);
  
  //     for (let col in prodCols) {
  //       if (!devCols[col]) {
  //         rows.push({
  //           table,
  //           column: col,
  //           type_in_prod: prodCols[col],
  //           type_in_dev: '',
  //           status: 'Missing in DEV'
  //         });
  //         console.log(`➕ Column "${col}" in table "${table}" exists in PROD but not in DEV`);
  //       } else if (prodCols[col] !== devCols[col]) {
  //         rows.push({
  //           table,
  //           column: col,
  //           type_in_prod: prodCols[col],
  //           type_in_dev: devCols[col],
  //           status: 'Type Mismatch'
  //         });
  //         console.log(`✏️ Column "${col}" in table "${table}" has different type:\n   PROD: ${prodCols[col]}\n   DEV : ${devCols[col]}`);
  //       }
  //     }
  //   }
  
  //   if (rows.length === 0) {
  //     console.log('✅ No differences found.');
  //     return;
  //   }
  
  //   const headers = 'Table,Column,Prod Type,Dev Type,Status';
  //   const content = rows
  //     .map(r => `${r.table},${r.column},${r.type_in_prod},${r.type_in_dev},${r.status}`)
  //     .join('\n');
  //   const finalCsv = `${headers}\n${content}`;
  
  //   const filePath = path.join(__dirname, `column-diff-${Date.now()}.csv`);
  //   fs.writeFileSync(filePath, finalCsv);
  //   console.log(`\n✅ Differences exported to: ${filePath}`);
  //   console.log('\n✅ Done comparing columns.');
  // }
  

  // main().catch(console.error);

  function readCSVFile(filePath) {
    return new Promise((resolve, reject) => {
      const results = [];
      fs.createReadStream(filePath)
        .pipe(parse({ columns: true, skip_empty_lines: true }))
        .on('data', (row) => {console.log(row,"row") || results.push(row)})
        .on('end', () => resolve(results))
        .on('error', reject);
    });
  }
  
  // Sequelize migration generator function
  async function generateSequelizeMigration(csvData) {
    const migrationPath = path.join(__dirname, 'migrations');
    
    // Ensure migrations folder exists
    if (!fs.existsSync(migrationPath)) {
      fs.mkdirSync(migrationPath);
    }
  
    const timestamp = Date.now();
    const migrationFileName = `${timestamp}-update-dev-schema.js`;
  
    const migrationContent = csvData.map((row) => {
      console.log(row.status,"row.status");
      let migrationScript = '';
  
      // Handle Table Missing in DEV
      // if (row.Status === 'Table Missing in DEV') {
      //   migrationScript = `await queryInterface.createTable('${row.Table}', {}); // Add columns later`;
      // }
  
      // Handle Column Missing in DEV
      if (row.Status === 'Missing in DEV') {
        migrationScript = `await queryInterface.addColumn('${row.Table}', '${row.Column}', { type: Sequelize.${getSequelizeType(row.ProdType)} });`;
      }
  
      // Handle Type Mismatch
      if (row.Status === 'Type Mismatch') {
        migrationScript = `await queryInterface.changeColumn('${row.Table}', '${row.Column}', { type: Sequelize.${getSequelizeType(row.ProdType)} });`;
      }
  
      return migrationScript;
    }).join('\n');
  
    const migrationFileContent = `module.exports = {
      up: async (queryInterface, Sequelize) => {
        ${migrationContent}
      },
      down: async (queryInterface, Sequelize) => {
        // Add rollback logic here if needed
      },
    };`;
  
    // Write the migration file
    fs.writeFileSync(path.join(migrationPath, migrationFileName), migrationFileContent);
    console.log(`Migration file generated: ${migrationFileName}`);
  }
  
  // Function to get Sequelize type based on CSV Prod Type
  // function getSequelizeType(prodType) {
  //   if (!prodType) return 'STRING'; // Default fallback type
  
  //   const type = prodType.toLowerCase();
  
  //   if (type.startsWith('varchar')) {
  //     return 'STRING';
  //   }
  //   if (type.startsWith('int')) {
  //     return 'INTEGER';
  //   }
  //   if (type.startsWith('tinyint(1)')) {
  //     return 'BOOLEAN';
  //   }
  //   if (type.startsWith('decimal')) {
  //     return 'DECIMAL';
  //   }
  //   if (type.startsWith('timestamp') || type.startsWith('datetime')) {
  //     return 'DATE';
  //   }
  //   if (type.startsWith('text')) {
  //     return 'TEXT';
  //   }
  //   if (type.startsWith('enum')) {
  //     return 'ENUM';
  //   }
  //   return 'STRING'; // Default fallback for unhandled types
  // }
  
  // Main function to run the process
  async function runMigrationProcess() {
    const csvFilePath = path.join(__dirname, './migartion1.csv'); // Assuming CSV file is named 'column-diff.csv'
     console.log(csvFilePath,"csvFilePath");
    // 1. Read CSV data
    const csvData = await readCSVFile(csvFilePath);
  
    // 2. Generate Sequelize migration file
    // await generateSequelizeMigration(csvData);
  }
  
  runMigrationProcess().catch(console.error);