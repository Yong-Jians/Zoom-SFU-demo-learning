import * as mediasoup from "mediasoup"


export default async function createWorker() {
    const worker = await mediasoup.createWorker()

    console.log("worker created!",worker.pid)

      worker.on('died', (error) => {
    console.error('mediasoup worker has died', error);
    setTimeout(() => process.exit(1), 2000);
  });


    return worker
}