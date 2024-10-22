console.log('Hello there!');


const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
var mysql = require('mysql');

var dbConn = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",
  database: 'aglobia'
});

/*dbConn.connect(function(err) {
  if (err) throw err;
  console.log("Database is connected successfully !!");
});*/

/*dbConn.connect(function(err) {
  if (err) throw err;
  dbConn.query("SELECT * FROM ag_admin", function (err, result, fields) {
    if (err) throw err;
    console.log(result);
  });
});  
module.exports = dbConn; */

// defining the Express app
const app = express();
// defining an array to work as the database (temporary solution)
const ads = [
  { title: 'Hello, world (again)!' }
];

// adding Helmet to enhance your Rest API's security
app.use(helmet());

// using bodyParser to parse JSON bodies into JS objects
app.use(bodyParser.json());

// enabling CORS for all requests
app.use(cors());

// adding morgan to log HTTP requests
app.use(morgan('combined'));

// defining an endpoint to return all ads
app.get('/', (req, res) => {
  res.send(ads);
});

// starting the server
app.listen(3001, () => {
  console.log('listening on port 3001');
});


