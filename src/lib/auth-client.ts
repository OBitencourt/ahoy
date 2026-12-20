import { createAuthClient } from "better-auth/client";

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  changePassword,
  listAccounts,
  linkSocial,
} = createAuthClient();
