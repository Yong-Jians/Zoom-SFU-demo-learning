import { WebSocketServer } from "ws";

export let Meetings = new Map()



export default function setupWebsocketServer(server) {
    const wsServer = new WebSocketServer({ server })




    wsServer.on("connection", (ws) => {
        console.log("server on!")



        ws.on("close", () => {
            console.log("client left")
        })


        ws.on("message", async (rawdata) => {
            const Data = JSON.parse(rawdata)

            if (Data.type == "setClientSocket") {
                const Meeting = Meetings.has(Data.meeting_code)

                if (!Meeting) { return }

                const User = Meetings.get(Data.meeting_code).Users.find(user => user["user_id"] === Data.user_id)


                if (!User) { return }

                User.socket = ws
            }

            if (Data.type == "connectSenderTransport") {

                const Meeting = Meetings.has(Data.meeting_code)

                if (!Meeting) { return }

                const User = Meetings.get(Data.meeting_code).Users.find(user => user["socket"] === ws)

                await User.myProducerTransport.connect({ dtlsParameters: Data.dtlsParameters })


                ws.send(JSON.stringify({
                    type: "transportConnected"
                }));
            }


            if (Data.type == "connectReceiverTransport") {

                const Meeting = Meetings.has(Data.meeting_code)

                if (!Meeting) { return }

                const User = Meetings.get(Data.meeting_code).Users.find(user => user["socket"] === ws)

                await User.myReceiverTransport.connect({ dtlsParameters: Data.dtlsParameters })



                ws.send(JSON.stringify({
                    type: "transportReceiverConnected"
                }));
            }

            if (Data.type == "AddProducer") {

                const { kind, rtpParameters } = Data;
                const ExistingMeeting = Meetings.has(Data.meeting_code)

                if (!ExistingMeeting) { return }

                const User = Meetings.get(Data.meeting_code).Users.find(user => user["user_id"] === Data.user_id)

                if (User) {

                    const producer = await User.myProducerTransport.produce({
                        kind, rtpParameters

                    })


                    User.socket = ws
                    User.deviceCap = Data.deviceParameters
                    User.producers.set(producer.id, producer)


                    ws.send(JSON.stringify({ type: "onProducerCreated", producer_id: producer.id }))

                }
            }

            if (Data.type == "addConsumer") {

                if (!Meetings.has(Data.meeting_code)) { return ws.send(JSON.stringify({ message: "ERROR 404 MEETING not found!" })) }

                const Users = Meetings.get(Data.meeting_code).Users



                const otherUsers = Users.filter(
                    user => user.user_id !== Data.user_id
                );

                const currentUser = Users.find(
                    user => user.user_id === Data.user_id
                );

                if (!currentUser) return;

                for (const user of otherUsers) {


                    for (const [producerId, producer] of user.producers) {





                        if ([...currentUser.consumers.values()].some(c => c.consumer.producerId === producerId)) { continue }

                        const consumer = await currentUser.myReceiverTransport.consume({
                            producerId: producerId,
                            rtpCapabilities: currentUser.deviceCap,
                            paused: true
                        });

                        await consumer.setPreferredLayers({ spatialLayer: 0, temporalLayer: 0 })



                        consumer.on("producerpause", () => {
                            console.log("Producer paused");
                        });

                        consumer.on("producerresume", () => {
                            console.log("Producer resumed");
                        });

                        consumer.on("transportclose", () => {
                            console.log("Consumer transport closed");
                        });



                        currentUser.consumers.set(consumer.id, {
                            consumer: consumer,
                            socket: ws,
                        });


                        ws.send(JSON.stringify({
                            type: "newConsumer",
                            userId: user.user_id,
                            id: consumer.id,
                            producerId: consumer.producerId,
                            kind: consumer.kind,
                            rtpParameters: consumer.rtpParameters,
                            username: user["name"]
                        }));

                    }
                }




                for (const user of otherUsers) {
                    if (!user.deviceCap || !user.socket) { continue }

                    for (const [producerId, producer] of currentUser.producers) {

                        if ([...user.consumers.values()].some(c => c.consumer.producerId === producerId)) { continue }


                        const myConsumer = await user.myReceiverTransport.consume({
                            producerId: producerId,
                            rtpCapabilities: user.deviceCap,
                            paused: true
                        });

                        await myConsumer.setPreferredLayers({ spatialLayer: 0, temporalLayer: 0 })

                        user.consumers.set(myConsumer.id, {
                            consumer: myConsumer,
                            socket: user.socket
                        });


                        user.socket.send(JSON.stringify({
                            type: "newConsumer",
                            userId: currentUser.user_id,
                            id: myConsumer.id,
                            producerId: myConsumer.producerId,
                            kind: myConsumer.kind,
                            rtpParameters: myConsumer.rtpParameters,
                            username: user["name"]
                        }));
                    }
                }




            }

            if (Data.type == "resumeConsumer") {
                const ExistingMeeting = Meetings.has(Data.meeting_code)

                if (!ExistingMeeting) { return }


                const User = Meetings.get(Data.meeting_code).Users.find(user => user["socket"] === ws)

                if (!User) { return }

                const consumer = User.consumers.get(Data.consumer_id)


                if (!consumer) { return }

                console.log("Resuming consumer:", consumer.consumer.id);

                await consumer.consumer.resume();

                console.log("Server consumer paused:", consumer.consumer.paused);
            }

            if (Data.type == "muteMyProducersAudio") {

                const ExistingMeeting = Meetings.has(Data.meeting_code)

                if (!ExistingMeeting) { return }


                const User = Meetings.get(Data.meeting_code).Users.find(user => user["socket"] === ws)
                const otherUsers = Meetings.get(Data.meeting_code).Users.filter(user => user["socket"] !== ws)

                if (!User) { return }


                for (const [producerId, producer] of User.producers) {


                    if (producer.kind !== "audio") continue;

                    if (producer.paused === true) {
                        console.log("unmute")
                        await producer.resume();
                    } else {
                        console.log("mute")
                        await producer.pause();
                    }
                }
            }



            if (Data.type == "muteMyProducersVideo") {

                const ExistingMeeting = Meetings.has(Data.meeting_code)

                if (!ExistingMeeting) { return }


                const User = Meetings.get(Data.meeting_code).Users.find(user => user["socket"] === ws)
                const otherUsers = Meetings.get(Data.meeting_code).Users.filter(user => user["socket"] !== ws)

                if (!User) { return }


                for (const [producerId, producer] of User.producers) {


                    if (producer.kind !== "video") continue;

                    if (producer.paused === true) {
                        console.log("unmute")
                        await producer.resume();
                    } else {
                        console.log("mute")
                        await producer.pause();
                    }
                }
            }

            if (Data.type == "leaveCall") {

                const ExistingMeeting = Meetings.has(Data.meeting_code)

                if (!ExistingMeeting) { return }


                const User = Meetings.get(Data.meeting_code).Users.find(user => user["socket"] === ws)
                const otherUsers = Meetings.get(Data.meeting_code).Users.filter(user => user["socket"] !== ws)

                if (!User) { return }

                for (const user of otherUsers) {
                    for (const [consumerId, consumer] of user.consumers) {



                        for (const [producerId, producer] of User.producers) {

                            if (consumer.consumer.producerId !== producer.id) continue
                            consumer.consumer.close()
                            user.consumers.delete(consumerId)


                            user.socket.send(JSON.stringify({
                                type: "onUserLeave",
                                userId: User.user_id
                            }));
                        }

                    }

                }


                const DeleteIndex = Meetings.get(Data.meeting_code).Users.findIndex(user => user["socket"] === ws)

                Meetings.get(Data.meeting_code).Users.splice(DeleteIndex, 1)






            }


            if (Data.type == "ChangeVideoQuality") {

                const layers = {
                    Low: { spatialLayer: 0, temporalLayer: 0 },
                    Medium: { spatialLayer: 1, temporalLayer: 1 },
                    High: { spatialLayer: 2, temporalLayer: 2 },
                }


                const ExistingMeeting = Meetings.has(Data.meetingCode)

                if (!ExistingMeeting) { return }


                const User = Meetings.get(Data.meetingCode).Users.find(user => user["socket"] === ws)

                if (!User) { return }

                console.log(Data.quality)
                for (const [consumerId, consumer] of User.consumers) {

                    if (consumer.consumer.kind !== "video") { continue }


                    await consumer.consumer.setPreferredLayers(layers[Data.quality])



                }



            }

        })

    })
}