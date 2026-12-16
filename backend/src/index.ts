import cors from 'cors';
import express from 'express';

import { config } from './config.js';
import { pingDb } from './db.js';
import { productsRouter } from './modules/products/routes.js';
import { ingredientsRouter } from './modules/ingredients/routes.js';

const app = express();

app.use(cors({ origin: config.corsOrigins.length ? config.corsOrigins : true }));
app.use(express.json({ limit: '256kb' }));

app.get('/api/health', async (_req, res) => {
  const db = await pingDb();
  res.json({ ok: true, db, service: 'foodlens-backend' });
});

app.use('/api/products', productsRouter);
app.use('/api/ingredients', ingredientsRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'not_found' });
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: 'internal' });
});

app.listen(config.port, () => {
  console.log(`FoodLens backend listening on http://localhost:${config.port}`);
});
