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
                console.log(User)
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


                        console.log("CONSUME CHECK:", {
    producerId,
    producerClosed: producer.closed,
    producerPaused: producer.paused,
    receiverTransportClosed: currentUser.myReceiverTransport.closed,
    canConsume: Meetings.get(Data.meeting_code).Router.canConsume({
        producerId,
        rtpCapabilities: currentUser.deviceCap
    })
});



                        if ([...currentUser.consumers.values()].some(c => c.consumer.producerId === producerId)) { continue }

                        const consumer = await currentUser.myReceiverTransport.consume({
                            producerId: producerId,
                            rtpCapabilities: currentUser.deviceCap,
                            paused: true
                        });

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
                            rtpParameters: consumer.rtpParameters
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
                            rtpParameters: myConsumer.rtpParameters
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

        })

    })
}