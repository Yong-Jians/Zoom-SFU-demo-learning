import express from "express"

import http from "http"
import cors from "cors"

import createWorker from "./MediasoupWorker.js"
import setupWebsocketServer from "./Websocket.js"
import MeetingRouter from "./Meeting.js"
import TransportRouter from "./transportHandler.js"

const app = express()



const PORT = process.env.PORT || 3000



const server = http.createServer(app)


app.use(cors({
    origin : "http://localhost:5173"
}))

app.use(express.json())

export const worker = await createWorker()


setupWebsocketServer(server)



app.use(MeetingRouter)
app.use(TransportRouter)


server.listen(PORT,() => console.log(`http://localhost:${PORT}`))