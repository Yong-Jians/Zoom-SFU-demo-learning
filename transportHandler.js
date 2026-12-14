import express from "express"

import { Meetings } from "./Websocket.js"

const TransportRouter = express.Router()


TransportRouter.post("/getTransportInfo/:meeting_id",(req,res)=> {
    const meeting_id = req.params.meeting_id
    const {username,user_id} = req.body



    const Meeting = Meetings.has(meeting_id)

    if (!Meeting) { return res.status(404).json({status : "error meeting not found!"})}

    const ExistingUser = Meetings.get(meeting_id).Users.find(user => user["user_id"] === user_id )

    if (ExistingUser) {
        const Router = Meetings.get(meeting_id).Router

         return res.status(200).json({
        status: "success",
        routerRtpCapabilities: Router.rtpCapabilities,
        sendTransportInfo: {
            id: ExistingUser.myProducerTransport.id,
            iceParameters: ExistingUser.myProducerTransport.iceParameters,
            iceCandidates: ExistingUser.myProducerTransport.iceCandidates,
            dtlsParameters: ExistingUser.myProducerTransport.dtlsParameters
        },
        receiveTransportInfo: {
            id: ExistingUser.myReceiverTransport.id,
            iceParameters: ExistingUser.myReceiverTransport.iceParameters,
            iceCandidates: ExistingUser.myReceiverTransport.iceCandidates,
            dtlsParameters: ExistingUser.myReceiverTransport.dtlsParameters
        }
    });

    }


    return res.status(404).json({
        status : "user not found!"
    })
})






export default TransportRouter