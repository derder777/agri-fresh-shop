import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { Redis } from '@upstash/redis';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, 'data');
const DB_FILE = join(DATA_DIR, 'db.json');
const DB_KEY = 'agri:db';
const TOKEN_PREFIX = 'agri:token:';
const DEFAULT_SELLER_PASSWORD = '123456';

// 线上（Vercel + Upstash）自动注入这些环境变量；本地没有则回退到文件存储。
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';

export const useRedis = Boolean(REDIS_URL && REDIS_TOKEN);

let redisClient = null;

function getRedis() {
  if (!redisClient) {
    redisClient = new Redis({ url: REDIS_URL, token: REDIS_TOKEN });
  }
  return redisClient;
}

function seedDb() {
  const now = new Date().toISOString();
  const products = [
    ['新鲜西红柿', '自然成熟，口感酸甜，农家种植', 3.5, '斤', 50, '🍅', '蔬菜'],
    ['有机黄瓜', '清脆爽口，绿色有机，现摘现卖', 2.8, '斤', 40, '🥒', '蔬菜'],
    ['土鸡蛋', '散养土鸡，蛋黄饱满，营养丰富', 15, '斤', 30, '🥚', '禽蛋'],
    ['新鲜玉米', '甜糯可口，非转基因，农家自种', 2, '根', 100, '🌽', '杂粮'],
    ['大白菜', '叶片肥厚，清甜爽口，冬季必备', 1.5, '斤', 60, '🥬', '蔬菜'],
    ['红薯', '软糯香甜，烤煮皆宜，农家自产', 2.5, '斤', 80, '🍠', '杂粮'],
  ].map(([name, description, price, unit, stock, image, category]) => ({
    id: randomUUID(),
    name,
    description,
    price,
    unit,
    stock,
    image,
    category,
    createdAt: now,
  }));

  return {
    products,
    orders: [],
    settings: { sellerPassword: DEFAULT_SELLER_PASSWORD },
  };
}

function normalizeDb(db) {
  return {
    products: Array.isArray(db?.products) ? db.products : [],
    orders: Array.isArray(db?.orders) ? db.orders : [],
    settings: { sellerPassword: db?.settings?.sellerPassword || DEFAULT_SELLER_PASSWORD },
  };
}

function writeDbFile(db) {
  mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(db, null, 2));
  renameSync(tmp, DB_FILE);
}

export async function readDb() {
  if (useRedis) {
    const redis = await getRedis();
    const stored = await redis.get(DB_KEY);
    if (!stored) {
      const db = seedDb();
      await redis.set(DB_KEY, db);
      return db;
    }
    return normalizeDb(stored);
  }

  if (!existsSync(DB_FILE)) {
    const db = seedDb();
    writeDbFile(db);
    return db;
  }
  try {
    return normalizeDb(JSON.parse(readFileSync(DB_FILE, 'utf8')));
  } catch (error) {
    console.error('数据文件损坏，已备份并重新初始化：', error.message);
    try {
      renameSync(DB_FILE, `${DB_FILE}.broken-${Date.now()}`);
    } catch {
      /* ignore */
    }
    const db = seedDb();
    writeDbFile(db);
    return db;
  }
}

export async function writeDb(db) {
  if (useRedis) {
    const redis = await getRedis();
    await redis.set(DB_KEY, db);
    return;
  }
  writeDbFile(db);
}

// ---------- 卖家登录令牌 ----------
// Serverless 无共享内存，令牌必须放到持久存储；本地文件模式用内存 Map。
const memoryTokens = new Map();

export async function saveToken(token, ttlSeconds) {
  if (useRedis) {
    const redis = await getRedis();
    await redis.set(`${TOKEN_PREFIX}${token}`, '1', { ex: ttlSeconds });
    return;
  }
  memoryTokens.set(token, Date.now() + ttlSeconds * 1000);
}

export async function hasToken(token) {
  if (!token) return false;
  if (useRedis) {
    const redis = await getRedis();
    const value = await redis.get(`${TOKEN_PREFIX}${token}`);
    return Boolean(value);
  }
  const expiry = memoryTokens.get(token);
  if (!expiry) return false;
  if (expiry < Date.now()) {
    memoryTokens.delete(token);
    return false;
  }
  return true;
}

export async function clearTokens() {
  if (useRedis) {
    const redis = await getRedis();
    const keys = await redis.keys(`${TOKEN_PREFIX}*`);
    if (keys.length > 0) await redis.del(...keys);
    return;
  }
  memoryTokens.clear();
}