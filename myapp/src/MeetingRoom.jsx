import { useEffect, useRef, useState } from "react"
import { useParams, useLocation, useNavigate } from "react-router"
import "./css/MeetingRoom.css"
import { Device } from "mediasoup-client"



function Options({ socket, locationParamas, meetingCode, remoteStreamHandler, MuteHandler, muteAllValue }) {
    const navigate = useNavigate()
    const [muteAudio, setMuteAudio] = useState(false)
    const [muteVideo, setMuteVideo] = useState(false)


    function MuteAudio() {
        setMuteAudio(prev => !prev)


        socket.send(JSON.stringify({ type: "muteMyProducersAudio", meeting_code: meetingCode, user_id: locationParamas.state.user_id, muteValue: !muteAudio }))
    }


    function MuteVideo() {
        setMuteVideo(prev => !prev)


        socket.send(JSON.stringify({ type: "muteMyProducersVideo", meeting_code: meetingCode, user_id: locationParamas.state.user_id, muteValue: !muteAudio }))
    }

    function MuteAll() {
        MuteHandler(prev => !prev);

    }

    function LeaveCall() {
        socket.send(JSON.stringify({ type: "leaveCall", meeting_code: meetingCode, user_id: locationParamas.state.user_id }))

        navigate("/")
    }



    return (
        <div>
            <button className="button" onClick={MuteAll}>{muteAllValue === false ? "Mute all" : "Unmute All"}</button>
            <button className="button" onClick={MuteAudio}>{muteAudio === false ? "Mute Audio" : "Unmute Audio"}</button>
            <button className="button" onClick={MuteVideo}>{muteVideo === false ? "Disable Video" : "Enable Video"}</button>
            <button className="button" onClick={LeaveCall}>Leave Call</button>
        </div>
    )
}


function VideoQualityOptions({socket,meetingCode}) {
    const [quality,setQuality] = useState("")

    function QualityHandler(e) {
        setQuality(e.target.Value)

        socket.send(JSON.stringify({type : "ChangeVideoQuality",meetingCode : meetingCode ,quality : e.target.value}))

    }

    return (
        <div>
            <label>Video Quality:</label>
            <select id="VideoQuality" name="VideoQuality" onChange={QualityHandler} value={quality}>
                <option value="Low" >Low</option>
                <option value="Medium" >Medium</option>
                <option value="High"  >High</option>
            </select>
        </div>
    )
}


export default function MeetingVideo() {
    const websocketREF = useRef(null)
    const senderTransportREF = useRef(null)
    const receiverTransportREF = useRef(null)
    const deviceREF = useRef(null)
    const callbackREF = useRef(null)
    const localstreamREF = useRef(null)


    const senderCallbackREF = useRef(null)
    const receiverCallbackREF = useRef(null)

    const Location = useLocation()
    const { meeting_code } = useParams()


    const [remoteStreams, setRemoteStreams] = useState([])
    const remotestreamREF = useRef(new Map())
    const [muteAll, setMuteAll] = useState(false)

    async function setupClient() {
        const response = await fetch(`/api/getTransportInfo/${meeting_code}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: Location.state.username, user_id: Location.state.user_id })
        })

        const data = await response.json()

        console.log(data.routerRtpCapabilities, data.sendTransportInfo, data.receiveTransportInfo)





        const device = new Device()
        deviceREF.current = device

        await device.load({
            routerRtpCapabilities: data.routerRtpCapabilities
        });






        const sendTransport = device.createSendTransport({
            ...data.sendTransportInfo, iceServers: [
                { urls: "stun:stun.l.google.com:19302" }
            ]
        })
        senderTransportREF.current = sendTransport

        const receiveTransport = device.createRecvTransport({
            ...data.receiveTransportInfo, iceServers: [
                { urls: "stun:stun.l.google.com:19302" }
            ]
        })
        receiverTransportREF.current = receiveTransport


        const localStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: true
        })
        localstreamREF.current.srcObject = localStream

        const videoTrack = localStream.getVideoTracks()[0]
        const audioTrack = localStream.getAudioTracks()[0]

        sendTransport.on("connect", ({ dtlsParameters }, callback, errback) => {
            senderCallbackREF.current = { callback, errback }
            websocketREF.current.send(JSON.stringify({ type: "connectSenderTransport", dtlsParameters: dtlsParameters, meeting_code: meeting_code }))
        })



        receiveTransport.on("connect", ({ dtlsParameters }, callback, errback) => {
            receiverCallbackREF.current = { callback, errback }
            websocketREF.current.send(JSON.stringify({ type: "connectReceiverTransport", dtlsParameters: dtlsParameters, meeting_code: meeting_code }))
        })

        console.log("SEND TRANSPORT:", sendTransport.id);
        console.log("RECEIVE TRANSPORT:", receiveTransport.id);

        sendTransport.on("connectionstatechange", state => {
            console.log("SEND TRANSPORT STATE:", state);
        });

        receiveTransport.on("connectionstatechange", state => {
            console.log("RECEIVE TRANSPORT STATE:", state);
        });



        sendTransport.on("produce", async ({ kind, rtpParameters }, callback, errback) => {
            try {
                // Send kind and rtpParameters to your backend
                // Backend calls transport.produce()

                websocketREF.current.send(JSON.stringify({ type: "AddProducer", kind: kind, rtpParameters: rtpParameters, meeting_code: meeting_code, user_id: Location.state.user_id, deviceParameters: device.recvRtpCapabilities }))

                callbackREF.current = callback
            } catch (error) {
                errback(error);
            }
        });


        const videoProducer = await sendTransport.produce({
            track: videoTrack,
            encodings: [
                { rid: "r0", scaleResolutionDownBy: 4, maxBitrate: 100_000, scalabilityMode: "L1T3", maxFramerate: 30 },
                { rid: "r1", scaleResolutionDownBy: 2, maxBitrate: 500_000, scalabilityMode: "L1T3", maxFramerate: 30 },
                { rid: "r2", scaleResolutionDownBy: 1, maxBitrate: 2_500_000, scalabilityMode: "L1T3", maxFramerate: 60 }
            ]
        })

        const audioProducer = await sendTransport.produce({
            track: audioTrack
        })










        console.log("setup Success!")
    }


    useEffect(() => {
        const websocket = new WebSocket("ws://localhost:3000")

        websocketREF.current = websocket


        websocket.addEventListener("open", async () => {
            console.log("client on!")
            websocket.send(JSON.stringify({ type: "setClientSocket", meeting_code: meeting_code, user_id: Location.state.user_id }))
            await setupClient()
        })

        websocket.addEventListener("message", async (e) => {
            const Data = JSON.parse(e.data)

            if (Data.type == "onUserLeave") {
                let stream = remotestreamREF.current.get(Data.userId)


                if (stream) {
                    stream.getTracks().forEach((track) => track.stop())
                    remotestreamREF.current.delete(Data.userId)
                }


                setRemoteStreams(prev => prev.filter(user => user.userId !== Data.userId))
            }


            if (Data.type === "transportConnected") {
                senderCallbackREF.current?.callback()
                senderCallbackREF.current = null
                console.log("Server transport connected!");
            }


            if (Data.type === "transportReceiverConnected") {
                receiverCallbackREF.current?.callback()
                receiverCallbackREF.current = null
                console.log("Server receiver transport connected!");
            }


            if (Data.type == "onProducerCreated") {
                console.log("PRODUCED CREATED...!")
                callbackREF.current({ id: Data.producer_id })
                websocket.send(JSON.stringify({ type: "addConsumer", meeting_code: meeting_code, user_id: Location.state.user_id, myProducerId: Data.producer_id }))
            }

            if (Data.type == "newConsumer") {
                console.log("CONSUMER DETECTED", Data.userId)
                const consumer = await receiverTransportREF.current.consume({
                    id: Data.id,
                    producerId: Data.producerId,
                    kind: Data.kind,
                    rtpParameters: Data.rtpParameters
                });


                consumer.track.onunmute = () => {
                    console.log("REMOTE VIDEO IS RECEIVING MEDIA!");
                };

                consumer.track.onmute = () => {
                    console.log("REMOTE VIDEO STOPPED RECEIVING MEDIA!");
                };


                let stream = remotestreamREF.current.get(Data.userId)


                if (!stream) {
                    stream = new MediaStream()

                    remotestreamREF.current.set(Data.userId, stream)
                }

                stream.addTrack(consumer.track)
                console.log(consumer.track)



                console.log("Consumer details:", {
                    kind: consumer.kind,
                    trackState: consumer.track.readyState,
                    trackMuted: consumer.track.muted,
                    consumerPaused: consumer.paused
                });

                consumer.track.addEventListener("unmute", () => {
                    console.log("REMOTE TRACK RECEIVING MEDIA!");
                });

                consumer.track.addEventListener("mute", () => {
                    console.log("REMOTE TRACK STOPPED RECEIVING MEDIA!");
                });




                setRemoteStreams(prev => {
                    const existing = prev.find(
                        user => user.userId === Data.userId
                    );

                    if (existing) {
                        return prev.map(user =>
                            user.userId === Data.userId
                                ? { ...user, stream }
                                : user
                        );
                    }

                    return [...prev, {
                        userId: Data.userId,
                        stream
                    }];
                });

                console.log(remotestreamREF.current)
                websocket.send(JSON.stringify({ type: "resumeConsumer", consumer_id: consumer.id, meeting_code: meeting_code }))

            }

        })

        return () => {
            websocket.close();

            senderTransportREF.current?.close();
            receiverTransportREF.current?.close();


            localstreamREF.current?.srcObject?.getTracks().forEach(track => track.stop());
            localstreamREF.current = null;
            senderTransportREF.current = null;
            receiverTransportREF.current = null;
            deviceREF.current = null;
            websocketREF.current = null;

            remotestreamREF.current.clear();
        }
    }, [])




    return (
        <div>
            <h1>Meeting room</h1>
            <h1>Your code: {meeting_code}</h1>
            <h1>YOUR ID :{Location.state.user_id} </h1>

            <video ref={localstreamREF} autoPlay playsInline muted />

            {remoteStreams.map(user => (
                <video
                    key={user.userId}
                    autoPlay
                    playsInline
                    ref={el => {
                        if (!el) return;

                        if (el.srcObject !== user.stream) {
                            el.srcObject = user.stream;
                        }

                        el.muted = muteAll
                        el.srcObject.getVideoTracks().forEach((track) => {
                            if (track.kind === "audio") {
                                track.enabled = !muteAll;
                            }
                        })

                    }}
                />
            ))}

            <Options socket={websocketREF.current} locationParamas={Location} meetingCode={meeting_code} remoteStreamHandler={setRemoteStreams} MuteHandler={setMuteAll} muteAllValue={muteAll} />
            <VideoQualityOptions socket={websocketREF.current}  meetingCode={meeting_code} />
        </div>
    )
}



