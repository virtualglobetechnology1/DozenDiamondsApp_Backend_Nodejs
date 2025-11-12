const { sequelizeInstance } = require("../../util/database");


async function syncStockNames() {
    const tablesToUpdate = [
        // {
        //     table: "dd_orders",
        //     column: "order_stock_name",
        //     joinKey: "order_ticker_id",
        // },
    ];

    try {
        const t = await sequelizeInstance.transaction();
        // await sequelizeInstance.transaction(async (t) => {
        for (const { table, column, joinKey } of tablesToUpdate) {
            const query = `
                    UPDATE ${table} AS target
                    JOIN dd_new_ticker_list_clone AS tkr ON target.${joinKey} = tkr.ticker_id
                    SET target.${column} = tkr.ticker
                    WHERE target.${column} != tkr.ticker
                `;
            await sequelizeInstance.query(query, { transaction: t });
            logger.info(
                `Updated ${column} in ${table} from dd_new_ticker_list_clone`
            );
        }
        // });
    } catch (error) {
        logger.error("Error syncing stock names: ", error);
    }
}

module.exports = {
    syncStockNames
};
