import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
  console.info('PostgreSQL connection successful.');
}

main()
  .catch((error: unknown) => {
    console.error('PostgreSQL connection failed. Check DATABASE_URL and network access.');
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
