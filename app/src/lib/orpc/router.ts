import { userProcedures } from "@/backend/procedures/user";
import { base } from "./baseProcedure";

export const router = {
  health: base.handler(() => ({ status: "ok" })),
  user: userProcedures,
};

export type Router = typeof router;
