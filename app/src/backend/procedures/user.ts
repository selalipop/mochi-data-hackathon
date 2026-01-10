import { base } from "@/lib/orpc/baseProcedure";
import { ensureConnected } from "@/lib/mongo/connection";
import { User } from "@/lib/mongo/models";
import { serverLogger } from "@/lib/logger";

const log = serverLogger.child({ module: "user-procedures" });
const DEV_USER_EMAIL = "dev@localhost";

export const userProcedures = {
  /**
   * Get the current user.
   * For local development, returns the hardcoded dev user.
   */
  getUser: base.handler(async () => {
    log.debug("user.getUser: Looking up dev user", { email: DEV_USER_EMAIL });
    await ensureConnected();

    // For local dev, return the seeded dev user
    const user = await User.findOne({ email: DEV_USER_EMAIL }).lean().exec();

    if (!user) {
      log.error("user.getUser: Dev user not found", { email: DEV_USER_EMAIL });
      throw new Error(
        "Dev user not found. Run: pnpm exec tsx src/lib/mongo/seed.ts"
      );
    }

    log.debug("user.getUser: Found user", { userId: user._id.toString(), email: user.email });
    return {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    };
  }),
};
