const { dd_user_activity } = require("../models/Activity/activityModel");
const moment = require("moment-timezone");

async function updateISTFieldsInBatches(batchSize = 100) {
  let offset = 0;
  let hasMore = true;

  try {
    console.log("Starting IST update in batches...");

    while (hasMore) {
      const activities = await dd_user_activity.findAll({
        offset,
        limit: batchSize,
      });

      if (activities.length === 0) {
        hasMore = false;
        break;
      }

      console.log(`Processing batch starting at offset ${offset}`);

      for (const activity of activities) {
        const utcTimestamp = activity.createdAt;

        const istMoment = moment.utc(utcTimestamp).tz("Asia/Kolkata");

        const istTimestamp = istMoment.format("YYYY-MM-DD HH:mm:ss");
        const istDate = istMoment.format("YYYY-MM-DD");
        const istHour = istMoment.hour(); // returns integer 0–23

        await activity.update({
          ist_timestamp: istTimestamp,
          ist_date: istDate,
          ist_hour_new: istHour,
        });
      }

      offset += batchSize;
    }

    console.log("✅ All records updated with IST fields.");
  } catch (err) {
    console.error("❌ Error during batch update:", err);
  }
}

updateISTFieldsInBatches();
