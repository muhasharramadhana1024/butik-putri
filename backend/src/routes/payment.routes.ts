import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  createMidtransSnapTransaction,
  getMidtransConfig,
  handleMidtransWebhook,
} from '../services/payment.service.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();

const snapRequestSchema = z.object({
  orderId: z.string().min(1, 'orderId is required'),
});

const webhookSchema = z.object({
  order_id: z.string().min(1),
  status_code: z.string().min(1),
  gross_amount: z.string().min(1),
  signature_key: z.string().min(1),
  transaction_status: z.string().min(1),
  transaction_id: z.string().optional(),
  payment_type: z.string().optional(),
  fraud_status: z.string().optional(),
});

router.get('/config', (_req: Request, res: Response) => {
  sendSuccess(res, getMidtransConfig());
});

router.post(
  '/midtrans/snap',
  authenticate,
  validate({ body: snapRequestSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await createMidtransSnapTransaction(
        req.body.orderId,
        req.user!.id
      );
      sendSuccess(res, result, 'Midtrans Snap transaction created');
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/midtrans/webhook',
  validate({ body: webhookSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await handleMidtransWebhook(req.body);
      sendSuccess(res, result, 'Webhook processed');
    } catch (err) {
      next(err);
    }
  }
);

export default router;
