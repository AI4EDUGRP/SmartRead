import type { DefaultSession } from "next-auth";

// The session callback in auth.ts always copies the user id onto session.user.
declare module "next-auth" {
  interface Session {
    user: { id: string } & DefaultSession["user"];
  }
}
