import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env.js';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from '../../middlewares/auth.middleware.js';
import { AppError } from '../../middlewares/error.middleware.js';
import { authService, type SessionClientMeta } from './auth.service.js';

function getClientMeta(req: Request): SessionClientMeta {
  return {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  };
}

function buildCookieOptions(maxAgeMs: number): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeMs,
  };
}

function setSessionCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  accessMaxAgeMs: number,
  refreshMaxAgeMs: number
) {
  res.cookie(
    ACCESS_COOKIE_NAME,
    accessToken,
    buildCookieOptions(accessMaxAgeMs)
  );
  res.cookie(
    REFRESH_COOKIE_NAME,
    refreshToken,
    buildCookieOptions(refreshMaxAgeMs)
  );
}

function clearSessionCookies(res: Response) {
  const baseOptions: CookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  };
  res.clearCookie(ACCESS_COOKIE_NAME, baseOptions);
  res.clearCookie(REFRESH_COOKIE_NAME, baseOptions);
}

export const authController = {
  async register(req: Request, res: Response) {
    const session = await authService.register(req.body, getClientMeta(req));
    setSessionCookies(
      res,
      session.accessToken,
      session.refreshToken,
      session.accessMaxAgeMs,
      session.refreshMaxAgeMs
    );
    res.status(201).json({ user: session.user });
  },

  async login(req: Request, res: Response) {
    const session = await authService.login(req.body, getClientMeta(req));
    setSessionCookies(
      res,
      session.accessToken,
      session.refreshToken,
      session.accessMaxAgeMs,
      session.refreshMaxAgeMs
    );
    res.status(200).json({ user: session.user });
  },

  async refresh(req: Request, res: Response) {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (typeof rawRefreshToken !== 'string' || !rawRefreshToken.trim()) {
      clearSessionCookies(res);
      throw new AppError(
        401,
        'Refresh token cookie is missing',
        'MISSING_REFRESH_TOKEN'
      );
    }

    try {
      const session = await authService.refresh(
        rawRefreshToken.trim(),
        getClientMeta(req)
      );
      setSessionCookies(
        res,
        session.accessToken,
        session.refreshToken,
        session.accessMaxAgeMs,
        session.refreshMaxAgeMs
      );
      res.status(200).json({ user: session.user });
    } catch (err) {
      clearSessionCookies(res);
      throw err;
    }
  },

  async logout(req: Request, res: Response) {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await authService.logout(
      req.user!.sub,
      typeof rawRefreshToken === 'string' ? rawRefreshToken : undefined
    );
    clearSessionCookies(res);
    res.status(200).json({ success: true });
  },

  async logoutAll(req: Request, res: Response) {
    const result = await authService.logoutAll(req.user!.sub);
    clearSessionCookies(res);
    res.status(200).json({ success: true, ...result });
  },

  async me(req: Request, res: Response) {
    const data = await authService.getMe(req.user!.sub);
    res.status(200).json(data);
  },

  async updateProfile(req: Request, res: Response) {
    const data = await authService.updateProfile(req.user!.sub, req.body);
    res.status(200).json(data);
  },
};
