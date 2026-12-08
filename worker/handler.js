import { Redis } from '@upstash/redis';

const DB_KEY = 'agri:db';
const TOKEN_PREFIX = 'agri:token:';
const TOKEN_VER_KEY = 'agri:tokenver';
const DEFAULT_SELLER_PASSWORD = '123456';
const TOKEN_TTL_SECONDS = 8 * 60 * 60;
const PHONE_RE = /^1[3-9]\d{9}$/;
const ORDER_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];

// 内置默认 Upstash 凭据（用户要求写死，方便无需在 Worker 配置环境变量；环境变量仍优先）
const DEFAULT_UPSTASH_URL = 'https://exact-monkfish-166469.upstash.io';
const DEFAULT_UPSTASH_TOKEN = 'gQAAAAAAAopFAAIgcDI4YzYyNzg2YmE4YWM0YTkxYjI4MDU0MDdhZjFkNWE3Yw';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
};

function respond(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
  });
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
    id: crypto.randomUUID(),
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

// ---------- 存储：Upstash Redis（线上） ----------
function createRedisStore(env) {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || env.REDIS_REST_URL || DEFAULT_UPSTASH_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || env.REDIS_REST_TOKEN || DEFAULT_UPSTASH_TOKEN;
  if (!url || !token) {
    throw new Error('服务器未配置 Upstash：请在 Worker 的 Variables and Secrets 添加 UPSTASH_REDIS_REST_URL 与 UPSTASH_REDIS_REST_TOKEN');
  }
  const redis = new Redis({ url, token });

  return {
    async readDb() {
      const stored = await redis.get(DB_KEY);
      if (!stored) {
        const db = seedDb();
        await redis.set(DB_KEY, db);
        return db;
      }
      return normalizeDb(stored);
    },
    async writeDb(db) {
      await redis.set(DB_KEY, db);
    },
    async saveToken(token, ttlSeconds) {
      const version = (await redis.get(TOKEN_VER_KEY)) || '1';
      await redis.set(`${TOKEN_PREFIX}${token}`, String(version), { ex: ttlSeconds });
    },
    async hasToken(token) {
      if (!token) return false;
      const stored = await redis.get(`${TOKEN_PREFIX}${token}`);
      if (stored === null || stored === undefined) return false;
      const current = (await redis.get(TOKEN_VER_KEY)) || '1';
      return String(stored) === String(current);
    },
    async clearTokens() {
      await redis.set(TOKEN_VER_KEY, String(Date.now()));
    },
  };
}

// ---------- 存储：内存（仅供本地测试，可在同进程内完整跑通流程） ----------
export function createMemoryStore() {
  let db = null;
  let version = '1';
  const tokens = new Map();

  return {
    async readDb() {
      if (!db) db = seedDb();
      return db;
    },
    async writeDb(next) {
      db = next;
    },
    async saveToken(token) {
      tokens.set(token, version);
    },
    async hasToken(token) {
      if (!token) return false;
      const stored = tokens.get(token);
      if (stored === undefined) return false;
      return stored === version;
    },
    async clearTokens() {
      version = String(Date.now());
    },
  };
}

async function parseBody(request) {
  const text = await request.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('请求内容不是合法的 JSON');
  }
}

function getBearer(request) {
  const header = request.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

function normalizeProductInput(body, { partial = false } = {}) {
  const result = {};
  if (!partial || body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim()) throw new Error('请输入产品名称');
    result.name = body.name.trim();
  }
  if (!partial || body.description !== undefined) {
    result.description = typeof body.description === 'string' ? body.description.trim() : '';
  }
  if (!partial || body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price <= 0) throw new Error('请输入正确的价格');
    result.price = Math.round(price * 100) / 100;
  }
  if (!partial || body.unit !== undefined) {
    result.unit = typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim() : '份';
  }
  if (!partial || body.stock !== undefined) {
    const stock = Number(body.stock);
    if (!Number.isInteger(stock) || stock < 0) throw new Error('请输入正确的库存');
    result.stock = stock;
  }
  if (!partial || body.image !== undefined) {
    result.image = typeof body.image === 'string' && body.image.trim() ? body.image.trim() : '🌱';
  }
  if (!partial || body.category !== undefined) {
    result.category = typeof body.category === 'string' && body.category.trim()
      ? body.category.trim()
      : '其他';
  }
  return result;
}

function validateOrderInput(body) {
  if (typeof body.customerName !== 'string' || !body.customerName.trim()) {
    throw new Error('请输入您的姓名');
  }
  if (!PHONE_RE.test(String(body.customerPhone || ''))) {
    throw new Error('请输入正确的手机号');
  }
  if (body.deliveryType !== 'pickup' && body.deliveryType !== 'delivery') {
    throw new Error('请选择配送方式');
  }
  if (body.deliveryType === 'delivery') {
    if (typeof body.deliveryAddress !== 'string' || !body.deliveryAddress.trim()) {
      throw new Error('请输入送货地址');
    }
    if (!body.deliveryTime) throw new Error('请选择送货时间');
  } else if (!body.pickupTime) {
    throw new Error('请选择自提时间');
  }
  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw new Error('购物车为空');
  }
}

function restoreStock(order, productMap) {
  for (const item of order.items) {
    const product = productMap.get(item.productId);
    if (product) product.stock += item.quantity;
  }
}

function applyStatusChange(order, status, productMap) {
  if (!ORDER_STATUSES.includes(status)) throw new Error('订单状态不合法');
  if (order.status === status) return;
  if (status === 'cancelled' && order.status !== 'cancelled') {
    restoreStock(order, productMap);
  }
  order.status = status;
  order.updatedAt = new Date().toISOString();
}

export async function handleRequest(request, env, options = {}) {

  const method = (request.method || 'GET').toUpperCase();
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const [, resource, id, action] = segments;

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  try {
    if (resource === 'health' && method === 'GET') {
      return respond(200, { ok: true, time: new Date().toISOString() });
    }

    const store = options.store || createRedisStore(env || {});
    const db = await store.readDb();
    const token = getBearer(request);
    const seller = token ? await store.hasToken(token) : false;

    // ----- 卖家登录 -----
    if (resource === 'seller' && id === 'login' && method === 'POST') {
      const body = await parseBody(request);
      if (String(body.password || '') !== db.settings.sellerPassword) {
        return respond(401, { error: '密码错误' });
      }
      const newToken = crypto.randomUUID();
      await store.saveToken(newToken, TOKEN_TTL_SECONDS);
      return respond(200, { token: newToken });
    }

    // ----- 修改密码 -----
    if (resource === 'seller' && id === 'password' && method === 'POST') {
      if (!seller) return respond(401, { error: '登录已失效，请重新登录' });
      const body = await parseBody(request);
      if (String(body.oldPassword || '') !== db.settings.sellerPassword) {
        return respond(400, { error: '原密码错误' });
      }
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 6) return respond(400, { error: '新密码至少需要6位' });
      db.settings.sellerPassword = newPassword;
      await store.writeDb(db);
      await store.clearTokens();
      const newToken = crypto.randomUUID();
      await store.saveToken(newToken, TOKEN_TTL_SECONDS);
      return respond(200, { token: newToken });
    }

    // ----- 商品 -----
    if (resource === 'products') {
      if (method === 'GET') {
        return respond(200, db.products);
      }
      if (!seller) return respond(401, { error: '请先登录卖家账号' });
      if (method === 'POST') {
        const body = await parseBody(request);
        const input = normalizeProductInput(body);
        const product = { id: crypto.randomUUID(), ...input, createdAt: new Date().toISOString() };
        db.products.push(product);
        await store.writeDb(db);
        return respond(201, product);
      }
      if ((method === 'PUT' || method === 'PATCH') && id) {
        const product = db.products.find((item) => item.id === id);
        if (!product) return respond(404, { error: '产品不存在' });
        const body = await parseBody(request);
        Object.assign(product, normalizeProductInput(body, { partial: true }));
        await store.writeDb(db);
        return respond(200, product);
      }
      if (method === 'DELETE' && id) {
        const index = db.products.findIndex((item) => item.id === id);
        if (index === -1) return respond(404, { error: '产品不存在' });
        db.products.splice(index, 1);
        await store.writeDb(db);
        return respond(200, { ok: true });
      }
      return respond(405, { error: '不支持的请求方法' });
    }

    // ----- 订单 -----
    if (resource === 'orders') {
      if (method === 'GET') {
        const phone = url.searchParams.get('phone');
        if (!seller && !phone) return respond(401, { error: '请先登录' });
        const list = phone
          ? db.orders.filter((order) => order.customerPhone === phone)
          : db.orders;
        return respond(200, [...list].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ));
      }

      if (method === 'POST' && !id) {
        const body = await parseBody(request);
        validateOrderInput(body);

        const wanted = new Map();
        for (const item of body.items) {
          const quantity = Number(item.quantity);
          if (!item.productId || !Number.isInteger(quantity) || quantity <= 0) {
            return respond(400, { error: '商品数量不合法' });
          }
          wanted.set(item.productId, (wanted.get(item.productId) || 0) + quantity);
        }

        const orderItems = [];
        let totalAmount = 0;
        for (const [productId, quantity] of wanted) {
          const product = db.products.find((item) => item.id === productId);
          if (!product) return respond(400, { error: '部分商品已下架，请刷新后重试' });
          if (product.stock < quantity) {
            return respond(400, { error: `${product.name} 库存不足（剩余 ${product.stock}${product.unit}）` });
          }
          orderItems.push({
            productId: product.id,
            productName: product.name,
            price: product.price,
            quantity,
            unit: product.unit,
            image: product.image,
          });
          totalAmount += product.price * quantity;
        }

        const order = {
          id: crypto.randomUUID(),
          customerId: body.customerPhone,
          customerName: body.customerName.trim(),
          customerPhone: body.customerPhone,
          deliveryType: body.deliveryType,
          deliveryAddress: body.deliveryType === 'delivery' ? body.deliveryAddress.trim() : undefined,
          deliveryTime: body.deliveryType === 'delivery' ? body.deliveryTime : undefined,
          pickupTime: body.deliveryType === 'pickup' ? body.pickupTime : undefined,
          remark: typeof body.remark === 'string' && body.remark.trim() ? body.remark.trim() : undefined,
          items: orderItems,
          totalAmount: Math.round(totalAmount * 100) / 100,
          status: 'pending',
          createdAt: new Date().toISOString(),
        };

        for (const [productId, quantity] of wanted) {
          const product = db.products.find((item) => item.id === productId);
          product.stock -= quantity;
        }

        db.orders.push(order);
        await store.writeDb(db);
        return respond(201, order);
      }

      if (method === 'POST' && id === 'batch' && action === 'status') {
        if (!seller) return respond(401, { error: '请先登录卖家账号' });
        const body = await parseBody(request);
        const ids = Array.isArray(body.ids) ? body.ids : [];
        if (ids.length === 0) return respond(400, { error: '请选择订单' });
        if (!ORDER_STATUSES.includes(body.status)) return respond(400, { error: '订单状态不合法' });
        const productMap = new Map(db.products.map((product) => [product.id, product]));
        let updated = 0;
        for (const order of db.orders) {
          if (!ids.includes(order.id)) continue;
          applyStatusChange(order, body.status, productMap);
          updated += 1;
        }
        await store.writeDb(db);
        return respond(200, { updated });
      }

      if (method === 'POST' && id && action === 'cancel') {
        const body = await parseBody(request);
        const order = db.orders.find((item) => item.id === id);
        if (!order) return respond(404, { error: '订单不存在' });
        if (String(body.phone || '') !== order.customerPhone) {
          return respond(403, { error: '无权操作该订单' });
        }
        if (order.status !== 'pending') {
          return respond(400, { error: '订单已处理，无法取消' });
        }
        const productMap = new Map(db.products.map((product) => [product.id, product]));
        applyStatusChange(order, 'cancelled', productMap);
        await store.writeDb(db);
        return respond(200, order);
      }

      if (method === 'PATCH' && id && action === 'status') {
        if (!seller) return respond(401, { error: '请先登录卖家账号' });
        const body = await parseBody(request);
        const order = db.orders.find((item) => item.id === id);
        if (!order) return respond(404, { error: '订单不存在' });
        const productMap = new Map(db.products.map((product) => [product.id, product]));
        applyStatusChange(order, body.status, productMap);
        await store.writeDb(db);
        return respond(200, order);
      }

      return respond(405, { error: '不支持的请求方法' });
    }

    return respond(404, { error: '接口不存在' });
  } catch (error) {
    return respond(400, { error: error.message || '请求处理失败' });
  }
}