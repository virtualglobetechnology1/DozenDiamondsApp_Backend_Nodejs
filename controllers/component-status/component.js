const { checkCsvStatus, checkTradingMode, checkTradingStatus, checkIsAnyLadderActive, checkAnyLadderExists } = require("./checkCsvStatus")


module.exports = {

    getComponentStatus: async (req, res) => {


        try {
            const userId = parseInt(req.params.id)
            const CsvStatusData = await checkCsvStatus(userId)

            const CurrentTradingMode = await checkTradingMode(userId)
            const CurrentTradingStatus = await checkTradingStatus(userId)
            const isAnyLadderActive = await checkIsAnyLadderActive(userId)
            const anyLadderExists = await checkAnyLadderExists(userId)
            console.log(anyLadderExists);
            console.log(isAnyLadderActive);


            const result = {
                isAbleToSendCsv: CsvStatusData.isAbleToSendCsv,
                currentTradingStatus: CurrentTradingMode.currentTradingStatus,
                isStartTradingOn: Boolean(CurrentTradingStatus.isStartTradingOn),
                anyLadderActive: isAnyLadderActive.anyLadderActive,
                anyLadderExists: anyLadderExists.anyLadderExists
            }
            return res.status(200).send({
                status: true,
                message: "Success",
                success: {
                    description: "Components status data retrieved successfully.",
                    suggestion: "Review the retrieved components status."
                },
                data: result
            })

        }
        catch (err) {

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
            })
        }
    }
}