// GET /api/health 
// This gives us a simple endpoint to test whether the backend is working.

import { Router } from 'express';

const router = Router();

router.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Pennywise API is running!',
  })
})

export default router;