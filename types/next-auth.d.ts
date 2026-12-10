import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role: "SUPER_ADMIN" | "ADMIN" | "USER";
  }

  interface Session {
    user: {
      id: string;
      role: "SUPER_ADMIN" | "ADMIN" | "USER";
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: "SUPER_ADMIN" | "ADMIN" | "USER";
  }
}
