import { config } from 'dotenv';
import { resolve } from 'path';

// Testler için apps/api/.env yükle (DATABASE_URL vb.)
config({ path: resolve(__dirname, '../.env') });
