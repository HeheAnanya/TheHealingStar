/* eslint-disable no-undef */
const cors = require("cors")
const options = {
    origin:["http://localhost:5173",
        // "https://the-healing-star.vercel.app"
    ],
    methods:["GET","PUT","POST","PATCH","DELETE","OPTIONS"],
    allowedHeaders:["Content-Type", "Authorization"],
    credentials: true
}
module.exports = cors(options)