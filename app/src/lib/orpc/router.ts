import { chatProcedures } from "@/backend/procedures/chat";
import { userProcedures } from "@/backend/procedures/user";
import { base } from "./baseProcedure";

export const router = {
  health: base.handler(() => ({ status: "ok" })),
  user: userProcedures,
  chat: chatProcedures,
};

export type Router = typeof router;
