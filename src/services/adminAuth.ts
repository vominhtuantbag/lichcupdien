/** Tương thích lớp admin cũ — phiên dùng chung với tài khoản app. */
export {
  isAdminConfigured,
  isAllowedAdminEmail,
  restoreUserSession as restoreAdminSession,
  signInUser as signInAdmin,
  signOutUser as signOutAdmin,
  signUpUser as signUpAdmin,
  type UserSession as AdminSession,
} from '@/services/authService';
