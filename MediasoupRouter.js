import { Meetings } from "./Websocket.js";




function GenerateMeetingCode() {
    let code = ""

    for (let i = 0 ; i < 5; i++) {
        const random = Math.round(Math.random() * 9)
        code += random.toString()
    }

    if (Meetings.has(code)) {
     return GenerateMeetingCode()
    }

    return code
}


export  default async function createRooms(worker) {
     const router = await worker.createRouter({
         mediaCodecs: [
      {
        kind: "audio",
        mimeType: "audio/opus",
        clockRate: 48000,
        channels: 2
      },
      {
        kind: "video",
        mimeType: "video/VP8",
        clockRate: 90000
      }
    ]
  });

  const code = GenerateMeetingCode()



  Meetings.set(code,{
    Users : [],
    Router : router
  })


  return {router,code}
}


