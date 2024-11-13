const fs = require('fs').promises
const fs0 = require('fs')
const path = require('path');
const os = require('os');
const moment = require('moment');
const csv = require('csv-parser');

async function csvToJsonRev(csvFilePath, reqData) {
    try {
        const jsonArray = [];
        let requestedData = reqData
        monthframe = reqData.monthframe

        // requestedData.endDate = await addEndDate(reqData.date, reqData.monthframe)

        const readStream = fs0.createReadStream(csvFilePath);

        // Pipe CSV parser to read stream
        readStream.pipe(csv())
            .on('data', (row) => {
                let tempObj = {}
                tempObj.Ticker = row.Ticker
                const parsedDate = moment(row.Date, 'YYYYMMDD');
                const formattedDate = parsedDate.format('YYYY-MM-DD');
                tempObj.Date = parsedDate
                tempObj.Close = row.Close
                tempObj.Time = row.Time
                jsonArray.push(tempObj);

            });

        // Wait for the 'end' event to ensure all data is processed
        await new Promise((resolve, reject) => {
            readStream.on('end', resolve);
            readStream.on('error', reject);
        });
        // Process each row and push it to jsonArray


        //apply filter  // Parse start and end dates from requestedFilters
        let startDate = moment(); // Current date
        let endDate = startDate.clone().subtract(monthframe, 'months');

        // startDate = startDate.format("YYYY-MM-DD")
        // endDate = endDate.format("YYYY-MM-DD")

        // console.log(startDate)
        // console.log(endDate)

        // console.log(jsonArray)
        let finalResult = []
        jsonArray.forEach((row) => {
            const rowDate = moment(row.Date, 'YYYY-MM-DD');
            // console.log(rowDate)
            if (rowDate.isBetween(endDate, startDate, null, '[]')) {

                row.Date = row.Date.format('YYYY-MM-DD')
                finalResult.push(row)
            };
        });





        // console.log(startDate, endDate)




        //befor converting to JSON String add filters

        // const filterArrayResult = await historicalDataFilters(jsonArray, reqData)


        // Convert jsonArray to JSON string
        const jsonString = JSON.stringify(finalResult, null, 4);

        // Return JSON string
        return jsonString;
    } catch (err) {
        console.error('Error:', err);
        throw err; // Re-throw the error to handle it outside this function
    }
}
const getHistoricalDataByticker = async (req, res) => {

    try {
        let data = req.body
        console.log(data)
        if (!data.symbolName) {
            return res.status(400).send({
                status: false,
                "message": "Bad Request",
                "error": {
                    "description": "ladsymbolName_id is a required field.",
                    "suggestion": "Please include the 'symbolName' in your request and try again. Make sure that all required fields are filled out to proceed with the operation."
                }
            })
        }

        if (!data.monthframe) {
            return res.status(400).send({
                status: false,
                "message": "Bad Request",
                "error": {
                    "description": "monthframe is a required field.",
                    "suggestion": "Please include the 'monthframe' in your request and try again. Timeframe should be minutes or hours only.."
                }
            })
        }
        // if (!data.date) {
        //     return res.status(400).send({
        //         status: false,
        //         "message": "Bad Request",
        //         "error": {
        //             "description": "date is a required field.",
        //             "suggestion": "Please include the 'date' in your request and try again. Make sure that all required fields are filled out to proceed with the operation."
        //         }
        //     })
        // }
        const symbolName = data.symbolName

        // data.date = (data.date).replace(/-/g, '')

        // console.log(data)
        //to Upper case
        symbolName.toUpperCase()
        // const downloadsFolderPath = path.join(os.homedir(), 'Downloads', 'EQ-2023', "T", `${symbolName}.csv`)
        // const downloadsFolderPath = '/home/ubuntu/Downloads/EQ-2023/T/' + symbolName + '.csv';
        // const downloadsFolderPath = path.join(os.homedir(), "HistoricalData", "EQ-2023", `${symbolName}.csv`)
        const downloadsFolderPath = path.join("/home/ubuntu/", "HistoricalData", "EQ-2023", `${symbolName}.csv`)
        // console.log("downloadsFolderPath", downloadsFolderPath)
        let csvFilePath = downloadsFolderPath
        // const jsonString = await csvToJson(csvFilePath, data)
        const jsonString = await csvToJsonRev(csvFilePath, data)

        //add filters

        return res.status(200).send({
            status: true, message: "Success",
            Success: {
                suggestion: "Ensure to provide valid symbol, date, and month parameters for accurate results.",
                description: "This API endpoint retrieves filtered data based on symbol, date, and month parameters.",
            },
            totalCount: JSON.parse(jsonString).length,
            data: JSON.parse(jsonString),

        })
    }
    catch (err) {
        console.log(err);

        if (err.code === 'ENOENT') {
            return res.status(404).json({
                status: false,
                message: "Symbol Not Found",
                error: {
                    description: "The symbol name is not found.",
                    suggestion: "Ensure that the symbol name is correct or contact support for assistance."
                }
            });
        }
        return res.status(500).send({
            status: false,
            message: "Internal Server Error",
            error: {
                code: "SERVER_ERROR",
                description: "An unexpected error occurred on the server.",
                suggestion:
                    "Please try again later or contact support if the issue persists.",
            },
            err: err.message,
        });
    }


}
module.exports = { getHistoricalDataByticker };