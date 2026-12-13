import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

let prisma: PrismaClient;

if (process.env.NODE_ENV === 'production') {
  const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL_UNPOOLED });
  prisma = new PrismaClient({ adapter });
} else {
  prisma =
    globalForPrisma.prisma ??
    new PrismaClient({
      log: ['query', 'error', 'warn'],
    });
  globalForPrisma.prisma = prisma;
}

export { prisma };
export default prisma;