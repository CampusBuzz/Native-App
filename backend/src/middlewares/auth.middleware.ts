import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'cbuzz_super_secret_key_change_in_production';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

export const authMiddleware = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authorization token required. Access denied.' });
      return;
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      res.status(401).json({ error: 'Invalid token format. Access denied.' });
      return;
    }

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
      if (err) {
        if (err.name === 'TokenExpiredError') {
          res.status(401).json({ error: 'Access token expired' });
          return;
        }
        res.status(401).json({ error: 'Failed to authenticate token. Invalid signatures.' });
        return;
      }

      const payload = decoded as { id: string; email: string; role: string };
      req.user = {
        id: payload.id,
        email: payload.email,
        role: payload.role,
      };

      next();
    });
  } catch (error) {
    next(error);
  }
};
