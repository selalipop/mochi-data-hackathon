import { authService } from "@/backend/services/auth/authService";
import { base } from "./baseProcedure";

export const authMiddleware = (allowAnonymous: boolean) =>
  base.middleware(async ({ context, next }) => {
    const { user, isAnonymousUser } = await authService.getUserFromWebRequest({
      cookieAdapter: context.cookieAdapter,
      allowAnonymous: allowAnonymous,
    });
    return await next({
      context: {
        user,
        isAnonymousUser,
      },
    });
  });
