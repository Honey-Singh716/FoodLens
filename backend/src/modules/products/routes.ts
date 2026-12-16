import { Router } from 'express';
import { z } from 'zod';

import { getProductByBarcode } from './catalog.js';
import { pool } from '../../db.js';

const BARCODE_RE = /^\d{6,14}$/;
const barcodeSchema = z.string().regex(BARCODE_RE);

export const productsRouter = Router();

productsRouter.get('/barcode/:barcode', async (req, res) => {
  const parsed = barcodeSchema.safeParse(req.params.barcode);
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_barcode' });
    return;
  }
  const result = await getProductByBarcode(parsed.data);
  if (result.status === 'not-found') {
    res.status(404).json({ error: 'not_found' });
    return;
  }
  if (result.status === 'error') {
    const status = result.reason === 'rate-limit' ? 429 : 502;
    res.status(status).json({ error: result.reason });
    return;
  }
  res.json({
    status: 'found',
    fromCache: result.fromCache,
    stale: result.stale,
    product: result.product,
  });
});

productsRouter.get('/search', async (req, res) => {
  const query = z.string().trim().max(120).safeParse(req.query.q ?? '');
  const category = z.string().trim().max(60).optional().safeParse(req.query.category);
  if (!query.success || (category && !category.success)) {
    res.status(400).json({ error: 'invalid_query' });
    return;
  }
  const term = query.data;
  const cat = category?.success ? category.data : undefined;

  try {
    const result = await pool.query(
      `select barcode, payload->>'name' as name, payload->>'brand' as brand,
              payload->>'imageUrl' as "imageUrl"
       from products
       where ($1 = '' or name ilike '%' || $1 || '%' or brand ilike '%' || $1 || '%')
         and ($2::text is null or categories @> to_jsonb($2::text))
       order by retrieved_at desc
       limit 30`,
      [term, cat ?? null],
    );
    res.json({ hits: result.rows });
  } catch {
    res.status(503).json({ error: 'db_unavailable' });
  }
});

productsRouter.get('/:id', async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ error: 'invalid_id' });
    return;
  }
  try {
    const result = await pool.query('select payload from products where id = $1', [id.data]);
    if (!result.rows[0]) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    res.json({ product: result.rows[0].payload });
  } catch {
    res.status(503).json({ error: 'db_unavailable' });
  }
});

productsRouter.post('/contributions', async (req, res) => {
  const schema = z.object({
    barcode: barcodeSchema,
    name: z.string().trim().max(200).optional(),
    brand: z.string().trim().max(120).optional(),
    ingredientsText: z.string().trim().max(4000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_submission' });
    return;
  }
  try {
    const result = await pool.query(
      `insert into product_submissions (barcode, payload) values ($1, $2) returning id`,
      [parsed.data.barcode, JSON.stringify(parsed.data)],
    );
    res.status(201).json({ id: result.rows[0].id, status: 'pending' });
  } catch {
    res.status(503).json({ error: 'db_unavailable' });
  }
});

productsRouter.post('/compare', async (req, res) => {
  const schema = z.object({ codes: z.array(barcodeSchema).min(2).max(3) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_codes' });
    return;
  }
  try {
    const result = await pool.query(
      'select barcode, payload from products where barcode = any($1::text[])',
      [parsed.data.codes],
    );
    res.json({ products: result.rows.map((row) => row.payload) });
  } catch {
    res.status(503).json({ error: 'db_unavailable' });
  }
});
