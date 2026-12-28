import 'dotenv/config';
import { app } from './app';

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.info(`MedQueue API listening on port ${port}`);
});
