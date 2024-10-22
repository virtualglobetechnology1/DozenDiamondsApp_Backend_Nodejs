// const { dd_ticker_list } = require("../models/stock/stockModel");
const http = require('http')
const url = require("url")
const querystring = require("querystring")
const { Op } = require("sequelize")
const { dd_ticker_list } = require('../models/symbolModels/symbolModel')
module.exports = {
    getStockValidator: async (req, res, next) => {

        try {
            // let parseUrl = url.parse(req.url)
            // let rawQury = parseUrl.query
            // let querystrng= querystring.parse(rawQury)
            let input = querystring.unescape((req.query.ticker))
            // console.log("url-->",parseUrl)
            // console.log("raw query-->",rawQury)
            // console.log("raw query-->",querystrng)
            // console.log("stock--Name-->",input)
            let pageNumber = req.query.pageNumber
            let pageLimit = 50
            let result = await dd_ticker_list.findAll({ limit: pageLimit, offset: pageNumber * pageLimit })

            if ((input.trim()).length == " ") {

                return res.status(200).send({ data: result, status: true, msg: "Success" })
            }

            if ((input.trim()).length == 0) {

                return res.status(200).send({ data: [], status: true, msg: "Success" })
            }
            if ((input).length >= 51) {

                return res.status(200).send({ data: [], status: true, msg: "Success" })
            }

            //Check for *astrick 
            if ((/\*/).test(req.query.ticker)) {

                //remove character After dot
                let afterRmvDot = req.query.ticker.replace(/\*[^*]*$/, "")
                console.log(afterRmvDot)

                // remove character before dot
                let beforeRmvDot = req.query.ticker.replace(/.*\*/, "")
                let strendWith = afterRmvDot + "%" + beforeRmvDot + "%" + beforeRmvDot
                let strtmidlWith = afterRmvDot + "%" + beforeRmvDot + "%"
                console.log(beforeRmvDot)
                console.log(strendWith)
                //  console.log()
                let pageNumber = req.query.pageNumber
                let pageLimit = 10
                let result = await dd_ticker_list.findAll({
                    limit: pageLimit, offset: pageNumber * pageLimit,
                    where: {
                        [Op.or]: [
                            { ticker_issuer_name: { [Op.like]: `${strendWith}` } },
                            { ticker: { [Op.like]: `${strendWith}` } },
                            { ticker_issuer_name: { [Op.like]: `${strtmidlWith}` } },
                            { ticker: { [Op.like]: `${strtmidlWith}` } },
                        ]

                    }
                })
                return res.status(200).send({ data: result, status: true, msg: "Success*" })
            }


            //Check for dot(.) 
            if ((/\./).test(req.query.ticker)) {

                //remove character After dot
                let afterRmvDot = req.query.ticker.replace(/\.[^.]*$/, "")
                console.log("dot-->", afterRmvDot)

                //remove character before dot
                let beforeRmvDot = req.query.ticker.replace(/.*\./, "")
                console.log("dot-->", beforeRmvDot)
                //  console.log()
                let pageNumber = req.query.pageNumber
                let pageLimit = 10
                let result = await dd_ticker_list.findAll({
                    limit: pageLimit, offset: pageNumber * pageLimit,

                    where: {
                        [Op.or]:
                            [
                                //    { ticker: { [Op.and]: { [Op.startsWith]: `${afterRmvDot }%`, [Op.like]: `%${beforeRmvDot}%` }, [Op.endsWith]: `%${beforeRmvDot}` } },
                                //    { ticker_issuer_name: { [Op.and]: { [Op.startsWith]: `${afterRmvDot }%`, [Op.like]: `%${beforeRmvDot}%` }, [Op.endsWith]: `%${beforeRmvDot}` } },
                                { ticker: { [Op.like]: `${afterRmvDot + "_" + beforeRmvDot}%` }, },
                                { ticker_issuer_name: { [Op.like]: `${afterRmvDot + "_" + beforeRmvDot}%` }, },
                            ],

                        order: []
                    },
                })
                return res.status(200).send({ data: result, status: true, msg: "Success." })
            }

            if ((/^[^A-Za-z0-9]*$/).test(input)) {

                return res.status(200).send({ data: [], status: true, msg: "Success" })
            }
            if (!req.query.pageNumber) {
                return res.status(400).send({ status: false, msg: "pageNumber is required in query params" })
            }
            next()
        }
        catch (err) {
            return res.status(500).send({ msg: "Serrver Error ,", status: false, err: err.message })
        }

    }
}