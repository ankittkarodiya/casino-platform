import { PUBLIC_LOGIN_PATH, SUPERADMIN_LOGIN_PATH } from './routes';

const KEY = 'casino_portal';

// Remember (in this tab) which sign-in was used last
export function rememberPortal(portal: 'public' | 'superadmin'): void {
  sessionStorage.setItem(KEY, portal);
}

// Where to send someone who is signed out: the owner goes back to the owner address,
// everyone else to the normal login
export function loginPath(): string {
  return sessionStorage.getItem(KEY) === 'superadmin' ? SUPERADMIN_LOGIN_PATH : PUBLIC_LOGIN_PATH;
}