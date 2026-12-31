import { auth } from './config';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function redactForLog(info: FirestoreErrorInfo): Record<string, unknown> {
  const isProd = typeof import.meta !== 'undefined' && Boolean(import.meta.env?.PROD);
  if (!isProd) {
    return {
      error: info.error,
      operationType: info.operationType,
      path: info.path,
      userId: info.authInfo.userId ?? null,
      emailVerified: info.authInfo.emailVerified ?? null,
    };
  }
  // Never emit email addresses, tokens, or private identifiers in production logs
  return {
    error: info.error.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]'),
    operationType: info.operationType,
    path: info.path ? info.path.replace(/\/[^/]{16,}/g, '/[id]') : null,
    authenticated: Boolean(info.authInfo.userId),
    emailVerified: info.authInfo.emailVerified ?? null,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(redactForLog(errInfo)));
  throw new Error(JSON.stringify(errInfo));
}
