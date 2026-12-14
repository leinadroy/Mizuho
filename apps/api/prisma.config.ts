import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env['DATABASE_URL'],
    // Database bayangan untuk `prisma migrate dev`, supaya user aplikasi tidak perlu hak CREATE DATABASE.
    shadowDatabaseUrl: process.env['SHADOW_DATABASE_URL'],
  },
});
