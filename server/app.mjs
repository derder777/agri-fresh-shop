import { randomUUID } from 'node:crypto';
import { clearTokens, hasToken, readDb, saveToken, writeDb } from './store.mjs';

const PHONE_RE = /^1[3-9]\d{9}$/;
const ORDER_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];
const TOKEN_TTL_SECONDS = 8 * 60 * 60;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

// 本地 Node 走流读取；Vercel 等 Serverless 平台会预解析到 req.body。
function readBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      if (!req.body) return Promise.resolve({});
      try {
        return Promise.resolve(JSON.parse(req.body));
      } catch {
        return Promise.reject(new Error('请求内容不是合法的 JSON'));
      }
    }
    if (Buffer.isBuffer(req.body)) {
      try {
        return Promise.resolve(JSON.parse(req.body.toString('utf8') || '{}'));
      } catch {
        return Promise.reject(new Error('请求内容不是合法的 JSON'));
      }
    }
    return Promise.resolve(req.body);
  }

  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        reject(new Error('请求内容过大'));
        req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('请求内容不是合法的 JSON'));
      }
    });
    req.on('error', reject);
  });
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

async function getSellerToken(req) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return (await hasToken(token)) ? token : null;
}

async function isSeller(req) {
  return Boolean(await getSellerToken(req));
}

export async function handleApiRequest(req, res, url) {
  const segments = url.pathname.split('/').filter(Boolean);
  const method = req.method || 'GET';
  const [, resource, id, action] = segments;

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      'Access-Control-Max-Age': '86400',
    });
    return res.end();
  }

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');

  try {
    if (resource === 'health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, time: new Date().toISOString() });
    }

    const db = await readDb();

    if (resource === 'seller' && id === 'login' && method === 'POST') {
      const body = await readBody(req);
      if (String(body.password || '') !== db.settings.sellerPassword) {
        return sendError(res, 401, '密码错误');
      }
      const token = randomUUID();
      await saveToken(token, TOKEN_TTL_SECONDS);
      return sendJson(res, 200, { token });
    }

    if (resource === 'seller' && id === 'password' && method === 'POST') {
      if (!(await isSeller(req))) return sendError(res, 401, '登录已失效，请重新登录');
      const body = await readBody(req);
      if (String(body.oldPassword || '') !== db.settings.sellerPassword) {
        return sendError(res, 400, '原密码错误');
      }
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 6) return sendError(res, 400, '新密码至少需要6位');
      db.settings.sellerPassword = newPassword;
      await writeDb(db);
      await clearTokens();
      const token = randomUUID();
      await saveToken(token, TOKEN_TTL_SECONDS);
      return sendJson(res, 200, { token });
    }

    if (resource === 'products') {
      if (method === 'GET') {
        return sendJson(res, 200, db.products);
      }
      if (!(await isSeller(req))) return sendError(res, 401, '请先登录卖家账号');
      if (method === 'POST') {
        const body = await readBody(req);
        const input = normalizeProductInput(body);
        const product = { id: randomUUID(), ...input, createdAt: new Date().toISOString() };
        db.products.push(product);
        await writeDb(db);
        return sendJson(res, 201, product);
      }
      if ((method === 'PUT' || method === 'PATCH') && id) {
        const product = db.products.find((item) => item.id === id);
        if (!product) return sendError(res, 404, '产品不存在');
        const body = await readBody(req);
        Object.assign(product, normalizeProductInput(body, { partial: true }));
        await writeDb(db);
        return sendJson(res, 200, product);
      }
      if (method === 'DELETE' && id) {
        const index = db.products.findIndex((item) => item.id === id);
        if (index === -1) return sendError(res, 404, '产品不存在');
        db.products.splice(index, 1);
        await writeDb(db);
        return sendJson(res, 200, { ok: true });
      }
      return sendError(res, 405, '不支持的请求方法');
    }

    if (resource === 'orders') {
      const seller = await isSeller(req);

      if (method === 'GET') {
        const phone = url.searchParams.get('phone');
        if (!seller && !phone) return sendError(res, 401, '请先登录');
        const list = phone
          ? db.orders.filter((order) => order.customerPhone === phone)
          : db.orders;
        return sendJson(res, 200, [...list].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ));
      }

      if (method === 'POST' && !id) {
        const body = await readBody(req);
        validateOrderInput(body);

        const wanted = new Map();
        for (const item of body.items) {
          const quantity = Number(item.quantity);
          if (!item.productId || !Number.isInteger(quantity) || quantity <= 0) {
            return sendError(res, 400, '商品数量不合法');
          }
          wanted.set(item.productId, (wanted.get(item.productId) || 0) + quantity);
        }

        const orderItems = [];
        let totalAmount = 0;
        for (const [productId, quantity] of wanted) {
          const product = db.products.find((item) => item.id === productId);
          if (!product) return sendError(res, 400, '部分商品已下架，请刷新后重试');
          if (product.stock < quantity) {
            return sendError(res, 400, `${product.name} 库存不足（剩余 ${product.stock}${product.unit}）`);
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
          id: randomUUID(),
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
        await writeDb(db);
        return sendJson(res, 201, order);
      }

      if (method === 'POST' && id === 'batch' && action === 'status') {
        if (!seller) return sendError(res, 401, '请先登录卖家账号');
        const body = await readBody(req);
        const ids = Array.isArray(body.ids) ? body.ids : [];
        if (ids.length === 0) return sendError(res, 400, '请选择订单');
        if (!ORDER_STATUSES.includes(body.status)) return sendError(res, 400, '订单状态不合法');
        const productMap = new Map(db.products.map((product) => [product.id, product]));
        let updated = 0;
        for (const order of db.orders) {
          if (!ids.includes(order.id)) continue;
          applyStatusChange(order, body.status, productMap);
          updated += 1;
        }
        await writeDb(db);
        return sendJson(res, 200, { updated });
      }

      if (method === 'POST' && id && action === 'cancel') {
        const body = await readBody(req);
        const order = db.orders.find((item) => item.id === id);
        if (!order) return sendError(res, 404, '订单不存在');
        if (String(body.phone || '') !== order.customerPhone) {
          return sendError(res, 403, '无权操作该订单');
        }
        if (order.status !== 'pending') {
          return sendError(res, 400, '订单已处理，无法取消');
        }
        const productMap = new Map(db.products.map((product) => [product.id, product]));
        applyStatusChange(order, 'cancelled', productMap);
        await writeDb(db);
        return sendJson(res, 200, order);
      }

      if (method === 'PATCH' && id && action === 'status') {
        if (!seller) return sendError(res, 401, '请先登录卖家账号');
        const body = await readBody(req);
        const order = db.orders.find((item) => item.id === id);
        if (!order) return sendError(res, 404, '订单不存在');
        const productMap = new Map(db.products.map((product) => [product.id, product]));
        applyStatusChange(order, body.status, productMap);
        await writeDb(db);
        return sendJson(res, 200, order);
      }

      return sendError(res, 405, '不支持的请求方法');
    }

    return sendError(res, 404, '接口不存在');
  } catch (error) {
    return sendError(res, 400, error.message || '请求处理失败');
  }
}