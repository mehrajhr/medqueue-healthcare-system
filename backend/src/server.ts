import 'dotenv/config';
import { createServer } from 'node:http';
import { app } from './app';
import { initializeSocket } from './socket';

const port = Number(process.env.PORT ?? 4000);
const server = createServer(app);
initializeSocket(server);
server.listen(port, () => {
  console.info(`MedQueue API listening on port ${port}`);
});
