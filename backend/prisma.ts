import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

// pg drops idle connections after 10s by default; reconnecting to a distant database takes over a second.
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL!, idleTimeoutMillis: 300_000 });

export const prisma = new PrismaClient({ adapter });

export default prisma;
