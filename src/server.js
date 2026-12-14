require('dotenv').config();
const path = require('path');
const express = require('express');
const { createSession, querySession } = require('./placetopay');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Catálogo de ejemplo en memoria
const PRODUCTS = [
  { id: 1, name: 'Teclado Mecánico 65%', price: 185000, stock: 10 },
  { id: 2, name: 'Mouse Inalámbrico Ergonómico', price: 95000, stock: 15 },
  { id: 3, name: 'Hub USB-C 7 en 1', price: 120000, stock: 8 },
  { id: 4, name: 'Soporte Aluminio para Laptop', price: 78000, stock: 12 },
];

// Órdenes guardadas en memoria para la prueba
const orders = new Map();

app.get('/api/productos', (req, res) => {
  res.json(PRODUCTS);
});

app.get('/api/ordenes/:reference', (req, res) => {
  const order = orders.get(req.params.reference);
  if (!order) {
    return res.status(404).json({ error: 'Orden no encontrada' });
  }
  return res.json(order);
});

app.post('/api/checkout', async (req, res) => {
  try {
    const { items, buyer } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'El carrito está vacío' });
    }

    let total = 0;
    const detailParts = [];

    for (const item of items) {
      const product = PRODUCTS.find((p) => p.id === Number(item.id));
      const qty = Number(item.quantity || 0);
      if (!product || qty <= 0) {
        return res.status(400).json({ error: 'Producto o cantidad inválida' });
      }
      total += product.price * qty;
      detailParts.push(`${product.name} x${qty}`);
    }

    const reference = `ORD-${Date.now()}`;
    const description = `Compra en tienda: ${detailParts.join(', ')}`.slice(0, 250);
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || `localhost:${PORT}`;
    const returnUrl = `${protocol}://${host}/retorno.html?reference=${encodeURIComponent(reference)}`;

    const ipAddress =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket.remoteAddress ||
      '127.0.0.1';

    const { httpStatus, data } = await createSession({
      reference,
      description,
      amountTotal: total,
      currency: 'COP',
      returnUrl,
      ipAddress,
      userAgent: req.get('user-agent') || 'Mozilla/5.0',
      buyer: buyer && buyer.name ? buyer : undefined,
    });

    if (!data || !data.processUrl) {
      return res.status(502).json({
        error: 'No se pudo obtener processUrl de PlacetoPay',
        httpStatus,
        placetopay: data,
      });
    }

    const orderRecord = {
      reference,
      requestId: data.requestId,
      processUrl: data.processUrl,
      total,
      currency: 'COP',
      status: 'CREATED',
      message: data.status?.message || 'Sesión creada',
      buyer: buyer || null,
      items,
      updatedAt: new Date().toISOString(),
    };

    orders.set(reference, orderRecord);

    return res.json({
      reference,
      requestId: data.requestId,
      processUrl: data.processUrl,
      total,
    });
  } catch (err) {
    console.error('Error en /api/checkout:', err);
    return res.status(500).json({ error: 'Error interno al crear la sesión de pago' });
  }
});

app.post('/api/session/:requestId/consultar', async (req, res) => {
  try {
    const { requestId } = req.params;
    const { reference } = req.body || {};

    const { httpStatus, data } = await querySession(requestId);
    const statusCode = data?.status?.status || 'UNKNOWN';
    const statusMessage = data?.status?.message || '';

    let matchedOrder = null;
    if (reference && orders.has(reference)) {
      matchedOrder = orders.get(reference);
    } else {
      for (const ord of orders.values()) {
        if (String(ord.requestId) === String(requestId)) {
          matchedOrder = ord;
          break;
        }
      }
    }

    if (matchedOrder) {
      matchedOrder.status = statusCode;
      matchedOrder.message = statusMessage;
      matchedOrder.updatedAt = new Date().toISOString();
    }

    return res.json({
      httpStatus,
      requestId,
      reference: matchedOrder?.reference || reference || null,
      status: statusCode,
      message: statusMessage,
      placetopay: data,
    });
  } catch (err) {
    console.error('Error consultando sesión:', err);
    return res.status(500).json({ error: 'Error al consultar el estado de la sesión' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});