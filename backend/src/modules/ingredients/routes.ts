import { Router } from 'express';
import { z } from 'zod';

import { lookupIngredient } from './dictionary.js';

export const ingredientsRouter = Router();

ingredientsRouter.get('/:name', (req, res) => {
  const name = z.string().trim().min(1).max(120).safeParse(req.params.name);
  if (!name.success) {
    res.status(400).json({ error: 'invalid_name' });
    return;
  }
  const found = lookupIngredient(decodeURIComponent(name.data));
  if (!found) {
    res.status(404).json({ error: 'not_found' });
    return;
  }
  res.json({ ingredient: found });
});
