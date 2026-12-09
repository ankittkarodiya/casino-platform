// Players and admins sign in here.
export const PUBLIC_LOGIN_PATH = '/login';

// The superadmin signs in at their own address.
// Change this to something only you know, and bookmark it. Nothing in the app links to it.
// The real protection is on the server: the public login refuses superadmin accounts.
export const SUPERADMIN_LOGIN_PATH = '/staff/owner-access';