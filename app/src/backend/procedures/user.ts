import { anonymous } from "@/lib/orpc/procedureTypes";

export const userProcedures = {
  getUser: anonymous.handler(({ context }) => {
    const user = context.user;
    return user;
  }),
};
