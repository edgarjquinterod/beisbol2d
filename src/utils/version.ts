export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.1.1';
export const APP_BUILD_HASH =
  typeof __APP_BUILD_HASH__ !== 'undefined' ? __APP_BUILD_HASH__ : 'local';

export function getAppVersionLabel(): string {
  if (APP_BUILD_HASH && APP_BUILD_HASH !== 'local') {
    return `v${APP_VERSION} • build ${APP_BUILD_HASH}`;
  }
  return `v${APP_VERSION}`;
}
