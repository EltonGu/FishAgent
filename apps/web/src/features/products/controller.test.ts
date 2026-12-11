import { describe, expect, it } from 'vitest';
import { toProductsLoadError, toProductsMutationError } from './controller';

describe('products controller error boundary', () => {
  it('maps permission failures to a non-retryable forbidden state', () => {
    expect(toProductsLoadError({ status: 403 })).toMatchObject({ code: 'FORBIDDEN', retryable: false });
  });

  it('maps CSRF 403 on load to a retryable session-expired state, not forbidden', () => {
    expect(toProductsLoadError({ status: 403, payload: { error: { code: 'CSRF_INVALID' } } })).toMatchObject({ code: 'SESSION_EXPIRED', retryable: true, message: expect.stringContaining('刷新页面') });
  });

  it('maps CSRF 403 on write to a retryable session-expired state, not forbidden', () => {
    expect(toProductsMutationError({ status: 403, payload: { error: { code: 'CSRF_INVALID' } } })).toMatchObject({ code: 'SESSION_EXPIRED', retryable: true, message: expect.stringContaining('刷新页面') });
  });

  it('maps unauthenticated 403 on write to session-expired', () => {
    expect(toProductsMutationError({ status: 403, payload: { error: { code: 'UNAUTHENTICATED' } } })).toMatchObject({ code: 'SESSION_EXPIRED', retryable: true });
  });

  it('maps a bare 403 on write to a non-retryable forbidden state', () => {
    expect(toProductsMutationError({ status: 403 })).toMatchObject({ code: 'FORBIDDEN', retryable: false });
  });

  it('maps missing product routes to a visible non-retryable contract error', () => {
    expect(toProductsLoadError({ status: 404 })).toMatchObject({ code: 'NOT_FOUND', retryable: false });
  });

  it('keeps network failures retryable', () => {
    expect(toProductsLoadError(new TypeError('offline'))).toMatchObject({ code: 'NETWORK_ERROR', retryable: true });
  });

  it('maps Xianyu slider validation to the shared re-auth contract without a re-login prompt', () => {
    expect(toProductsLoadError({ status: 409, payload: { error: { code: 'ACCOUNT_REAUTH_REQUIRED', details: { errorCode: 'ACCOUNT_VALIDATION_REQUIRED' } } } })).toMatchObject({ code: 'ACCOUNT_REAUTH_REQUIRED', reason: 'SLIDER_VALIDATION', retryable: false, message: expect.stringContaining('商品详情页完成滑块验证') });
  });

  it('keeps session expiry on the re-login path', () => {
    expect(toProductsLoadError({ status: 409, payload: { error: { code: 'ACCOUNT_REAUTH_REQUIRED', details: { errorCode: 'SESSION_EXPIRED' } } } })).toMatchObject({ code: 'ACCOUNT_REAUTH_REQUIRED', reason: 'REAUTH', retryable: false, message: expect.stringContaining('账号管理重新登录') });
  });

  it('maps mutation conflicts without discarding the local draft', () => {
    expect(toProductsMutationError({ status: 409 })).toMatchObject({ code: 'VERSION_CONFLICT', retryable: false });
  });

  it('maps write validation failures distinctly', () => {
    expect(toProductsMutationError({ status: 422 })).toMatchObject({ code: 'VALIDATION_FAILED', retryable: false });
  });

  it('keeps slider validation guidance for product sync failures', () => {
    expect(toProductsMutationError({ status: 409, payload: { error: { code: 'ACCOUNT_REAUTH_REQUIRED', details: { errorCode: 'ACCOUNT_VALIDATION_REQUIRED' } } } })).toMatchObject({ code: 'ACCOUNT_REAUTH_REQUIRED', reason: 'SLIDER_VALIDATION', retryable: false, message: expect.stringContaining('商品详情页完成滑块验证') });
  });
});
