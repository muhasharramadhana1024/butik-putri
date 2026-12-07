import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import * as authService from '../services/auth.service.js';
import { sendSuccess } from '../utils/response.js';

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  const isProd = env.NODE_ENV === 'production';
  const sameSite: 'none' | 'lax' = isProd ? 'none' : 'lax';
  res.cookie('bp_access_token', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite,
    maxAge: 15 * 60 * 1000,
    path: '/',
  });
  res.cookie('bp_refresh_token', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function clearAuthCookies(res: Response) {
  const isProd = env.NODE_ENV === 'production';
  const sameSite: 'none' | 'lax' = isProd ? 'none' : 'lax';
  res.clearCookie('bp_access_token', {
    httpOnly: true,
    secure: isProd,
    sameSite,
    path: '/',
  });
  res.clearCookie('bp_refresh_token', {
    httpOnly: true,
    secure: isProd,
    sameSite,
    path: '/',
  });
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.registerCustomer(req.body, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, result, 'Registration successful', 201);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.loginWithPassword(req.body, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, result, 'Login successful');
  } catch (err) {
    next(err);
  }
}

export async function googleLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.loginWithGoogle(req.body.idToken, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, result, 'Google sign-in successful');
  } catch (err) {
    next(err);
  }
}

export async function linkGoogle(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.linkGoogleAccount(req.user!.id, req.body.idToken);
    sendSuccess(res, user, 'Google account linked successfully');
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const rawRefresh = req.cookies?.bp_refresh_token ?? req.body?.refreshToken;
    const result = await authService.refreshSession(rawRefresh, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, result, 'Session refreshed');
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const rawRefresh = req.cookies?.bp_refresh_token ?? req.body?.refreshToken;
    await authService.logoutSession(rawRefresh);
    clearAuthCookies(res);
    sendSuccess(res, null, 'Logged out successfully');
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.requestPasswordReset(req.body.email);
    sendSuccess(
      res,
      null,
      'If an account with that email exists, a password reset link has been sent.'
    );
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.resetPassword(req.body.token, req.body.newPassword);
    sendSuccess(res, null, 'Password has been reset successfully. Please log in.');
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.getCurrentUser(req.user!.id);
    sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
}
