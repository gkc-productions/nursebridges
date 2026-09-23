/** Permission denial is not session expiry. Preserve sessions on 403 and network errors. */
export function shouldExpireAdminSession(status: number) { return status === 401; }
