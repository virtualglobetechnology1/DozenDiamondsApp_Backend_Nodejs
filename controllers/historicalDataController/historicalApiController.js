const fs = require('fs').promises
const fs0 = require('fs')
const path = require('path');
const os = require('os');
const moment = require('moment');
const csv = require('csv-parser');
const { BadRequestError, NotFoundError, InternalServerError } = require('../errorhandler/responseHandler');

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
            return errorResponse(res, new BadRequestError("ladsymbolName_id is a required field.", 400, "Please include the 'symbolName' in your request and try again. Make sure that all required fields are filled out to proceed with the operation."))
        }

        if (!data.monthframe) {
            return errorResponse(
                res,
                new BadRequestError(
                    "monthframe is a required field.",
                    400,
                    "Please include the 'monthframe' in your request and try again. Timeframe should be minutes or hours only."
                ),
                req.url
            );
        }
        
        const symbolName = data.symbolName

        
        symbolName.toUpperCase()
      
        const downloadsFolderPath = path.join("/home/ubuntu/", "HistoricalData", "EQ-2023", `${symbolName}.csv`)
        let csvFilePath = downloadsFolderPath
        const jsonString = await csvToJsonRev(csvFilePath, data)

        //add filters
        return successResponse(res, {
            totalCount: JSON.parse(jsonString).length,
            data: JSON.parse(jsonString),
            suggestion: "Ensure to provide valid symbol, date, and month parameters for accurate results.",
            description: "This API endpoint retrieves filtered data based on symbol, date, and month parameters.",
        }, 200)
    }
    catch (err) {
        console.log(err);

        if (err.code === 'ENOENT') {
            return errorResponse(
                res,
                new NotFoundError(
                    "Symbol Not Found",
                    404,
                    "The symbol name is not found.",
                    "Ensure that the symbol name is correct or contact support for assistance."
                ),
                req.url
            );
        }
        return errorResponse(
            res,
            new InternalServerError(
                "An unexpected error occurred on the server.",
                500,
                "Please try again later or contact support if the issue persists."
            ),
            req.url
        );
    }


}
module.exports = { getHistoricalDataByticker };