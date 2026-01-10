import { os } from "@orpc/server";
import { z } from "zod/v4";
import type { CookieAdapter } from "../../backend/services/auth/cookieAdapter";
import type { ExistingUser } from "../db/enumTypes";

export const base = os.$input(z.void()).$context<{
  cookieAdapter: CookieAdapter;
  user?: ExistingUser;
  isAnonymousUser?: boolean;
}>();
