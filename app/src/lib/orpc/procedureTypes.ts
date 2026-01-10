import { authMiddleware } from "./authMiddleware";
import { base } from "./baseProcedure";

export const unauthenticated = base;
export const anonymous = base.use(authMiddleware(true));
export const authenticated = base.use(authMiddleware(false));
