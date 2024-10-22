const { dd_user_activity } = require("../../models/Activity/activityModel")
const { errorResponse, successResponse } = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../../controllers/reuse/conversion");


const fetchAllActivityList = async (req, res) => {

    try {
        let userID = convertToUnits(req.params.id);
        let allUserActivity = await dd_user_activity.findAll({ where: { act_user_id: userID } })

        let result = allUserActivity.map((ele, index) => {
            //console.log(ele.dataValues)
            //manupilacting utc time as per indian region
            ele.dataValues.act_message_subtitle = JSON.parse(
                ele.dataValues.act_message_subtitle
            );
            if (ele.dataValues.act_message_subtitle.step_size) {
                ele.dataValues.act_message_subtitle.step_size = parseFloat(
                    ele.dataValues.act_message_subtitle.step_size
                ).toFixed(2);
            }
            // ele.dataValues.createdAt= addTimeInUtc(ele.dataValues.createdAt)
            // ele.dataValues.updatedAt= addTimeInUtc(ele.dataValues.updatedAt)
            return ele.dataValues;
        });

        return successResponse(res, 200, "Success", allUserActivity)
    } catch (error) {

        return errorResponse(res, 500, error)
    }
}

module.exports = { fetchAllActivityList }