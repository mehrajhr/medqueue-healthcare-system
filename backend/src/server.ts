import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000' }));
app.use(express.json());
app.get('/health', (_request, response) => {
  response.status(200).json({ status: 'ok', service: 'medqueue-api' });
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.info(`MedQueue API listening on port ${port}`);
});
