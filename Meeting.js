import express from "express"

import { worker } from "./server.js"
import createRooms from "./MediasoupRouter.js"
import { Meetings } from "./Websocket.js"
const MeetingRouter = express.Router()


function GenerateRandomUserID() {
    let code = ""

    for (let i = 0; i < 8; i++) {
        const random = Math.round(Math.random() * 9)
        code += random.toString()
    }



    return code
}




const listenInfos = [
    { protocol: "udp", ip: "0.0.0.0", announcedAddress: "127.0.0.1" }, // your LAN IP
    { protocol: "tcp", ip: "0.0.0.0", announcedAddress: "127.0.0.1" }
]



MeetingRouter.post("/CreateMeeting", async (req, res) => {
    const { username, user_id } = req.body

    const { router, code } = await createRooms(worker)

    const producerTransport = await router.createWebRtcTransport({
        // listenInfos: [
        //     {
        //         protocol: "udp",
        //         ip: "0.0.0.0",
        //         announcedAddress: "192.168.0.3"
        //     }
        // ],
        enableUdp: true,
        enableTcp: false,
        preferUdp: true,
        listenInfos
    });


    producerTransport.on("icestatechange", state => {
        console.log("PRODUCER ICE STATE:", state);
    });

    producerTransport.on("dtlsstatechange", state => {
        console.log("PRODUCER DTLS STATE:", state);
    });

    // Create consumer transport
    const consumerTransport = await router.createWebRtcTransport({
        // listenInfos: [
        //     {
        //         protocol: "udp",
        //         ip: "0.0.0.0",
        //         announcedAddress: "192.168.0.3"
        //     }
        // ],
        enableUdp: true,
        enableTcp: false,
        preferUdp: true,
        listenInfos
    });


    consumerTransport.on("icestatechange", state => {
        console.log("PRODUCER ICE STATE:", state);
    });

    consumerTransport.on("dtlsstatechange", state => {
        console.log("PRODUCER DTLS STATE:", state);
    });

    const CurrentMeeting = Meetings.get(code).Users

    if (!CurrentMeeting.find(user => user["user_id"] == user_id)) {
        CurrentMeeting.push({
            name: username, user_id: user_id, socket: null, myProducerTransport: producerTransport, myReceiverTransport: consumerTransport, deviceCap: null,
            producers: new Map(), consumers: new Map()
        })

    }


    return res.status(200).json({
        status: "success", code: code, user_id: user_id,
        routerRtpCapabilities: router.rtpCapabilities,

        producerTransport: {
            id: producerTransport.id,
            iceParameters: producerTransport.iceParameters,
            iceCandidates: producerTransport.iceCandidates,
            dtlsParameters: producerTransport.dtlsParameters
        },

        consumerTransport: {
            id: consumerTransport.id,
            iceParameters: consumerTransport.iceParameters,
            iceCandidates: consumerTransport.iceCandidates,
            dtlsParameters: consumerTransport.dtlsParameters
        }
    })



})

MeetingRouter.post("/JoinMeeting", async (req, res) => {

    const { username, meeting_code, user_id } = req.body
    if (!Meetings.has(meeting_code)) {
        return res.status(404).json({ status: "meeting does not exist." })
    }




    const router = Meetings.get(meeting_code).Router


    const producerTransport = await router.createWebRtcTransport({
        // listenInfos: [
        //     {
        //         protocol: "udp",
        //         ip: "0.0.0.0",
        //         announcedAddress: "192.168.0.3"
        //     }
        // ],
        enableUdp: true,
        enableTcp: false,
        preferUdp: true,
        listenInfos
    });

    // Create consumer transport
    const consumerTransport = await router.createWebRtcTransport({
        // listenInfos: [
        //     {
        //         protocol: "udp",
        //         ip: "0.0.0.0",
        //         announcedAddress: "192.168.0.3"
        //     }
        // ],
        enableUdp: true,
        enableTcp: false,
        preferUdp: true,
        listenInfos
    });



    const CurrentMeeting = Meetings.get(meeting_code).Users

    if (!CurrentMeeting.find(user => user["user_id"] == user_id)) {
        CurrentMeeting.push({
            name: username, user_id: user_id, socket: null, myProducerTransport: producerTransport, myReceiverTransport: consumerTransport, deviceCap: null,
            producers: new Map(), consumers: new Map()
        })
        console.log("added new user!")
    }



    return res.status(200).json({
        status: "success", code: meeting_code, user_id: user_id,
        routerRtpCapabilities: router.rtpCapabilities,

        producerTransport: {
            id: producerTransport.id,
            iceParameters: producerTransport.iceParameters,
            iceCandidates: producerTransport.iceCandidates,
            dtlsParameters: producerTransport.dtlsParameters
        },

        consumerTransport: {
            id: consumerTransport.id,
            iceParameters: consumerTransport.iceParameters,
            iceCandidates: consumerTransport.iceCandidates,
            dtlsParameters: consumerTransport.dtlsParameters
        }
    })



})








export default MeetingRouter