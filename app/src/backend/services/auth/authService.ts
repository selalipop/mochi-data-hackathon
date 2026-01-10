import { and, eq, isNull } from "drizzle-orm";
import { generateUsername } from "friendly-username-generator";
import { nanoid } from "nanoid";
import { createSupabaseFromRequest } from "../../../lib/auth/createSupabaseFromRequest";
import { SupabaseSafeSession, type SupabaseSafeUser } from "../../../lib/auth/safeSupabase";
import db from "../../../lib/db/db";
import type { ExistingUser } from "../../../lib/db/enumTypes";
import {
  characters,
  conversationCharacterSlots,
  conversations,
  messages,
  scenarios,
  userCharacters,
  users,
} from "../../../lib/db/schema";
import { serverEnv } from "../../../lib/env";
import type { CookieAdapter } from "./cookieAdapter";

export class AuthService {
  async getOrCreateUser(
    cookies: CookieAdapter,
  ): Promise<{ user: ExistingUser; isAnonymousUser: boolean }> {
    const anonUserId = cookies.get("anon_user_id");

    if (anonUserId) {
      const existingUser = await db.query.users.findFirst({
        where: eq(users.anonymousUid, anonUserId),
      });
      if (existingUser) {
        return { user: existingUser, isAnonymousUser: true };
      }
    }

    const anonymousUid = nanoid();
    const newUser = await this.createAnonUser(anonymousUid);
    cookies.set("anon_user_id", anonymousUid, {
      maxAge: 24 * 60 * 60 * 7, // 7 days
    });
    return { user: newUser, isAnonymousUser: true };
  }

  /**
   * - If supabaseUser is null, falls back to anonymous user creation
   * - If supabaseUser exists, looks up or creates the DB user
   * - Combines anonymous user data when logging in (transfers content ownership)
   */
  async getUser(
    cookies: CookieAdapter,
    supabaseUser: SupabaseSafeUser | null,
  ): Promise<{ user: ExistingUser; isAnonymousUser: boolean }> {
    const anonUserId = cookies.get("anon_user_id");

    // No Supabase user - fall back to anonymous
    if (!supabaseUser) {
      return this.getOrCreateUser(cookies);
    }

    // Check for existing authenticated user
    const user = await db.query.users.findFirst({
      where: eq(users.supabaseUid, supabaseUser.id),
    });

    if (user) {
      // Combine anonymous data if present
      if (anonUserId) {
        await this.combineAnonymousUsers(anonUserId, user);
        cookies.delete("anon_user_id");
      }
      return { user, isAnonymousUser: false };
    }

    const newUser = await this.createAuthenticatedUser(supabaseUser);
    if (anonUserId) {
      await this.combineAnonymousUsers(anonUserId, newUser);
      cookies.delete("anon_user_id");
    }
    return { user: newUser, isAnonymousUser: false };
  }

  async createAuthenticatedUser(supabaseUser: SupabaseSafeUser): Promise<ExistingUser> {
    const result = await db
      .insert(users)
      .values({
        supabaseUid: supabaseUser.id,
        email: supabaseUser.email,
        username: generateUsername(),
      })
      .onConflictDoUpdate({
        target: [users.supabaseUid],
        set: { email: supabaseUser.email },
      })
      .returning();
    const newUser = result[0];
    if (!newUser) {
      throw new Error("Failed to create authenticated user");
    }
    return newUser;
  }

  async getUserBySupabaseUid(supabaseUid: string): Promise<ExistingUser | null> {
    const user = await db.query.users.findFirst({
      where: eq(users.supabaseUid, supabaseUid),
    });
    return user ?? null;
  }

  async getUserFromWebRequest({
    cookieAdapter,
    allowAnonymous,
  }: {
    cookieAdapter: CookieAdapter;
    allowAnonymous: boolean;
  }): Promise<{ user: ExistingUser; isAnonymousUser: boolean }> {
    const supabase = createSupabaseFromRequest(cookieAdapter);
    const safeSession = new SupabaseSafeSession(supabase, serverEnv.SUPABASE_JWT_SECRET);
    const { supabaseUser } = await safeSession.getUser();

    const { user, isAnonymousUser } = await this.getUser(cookieAdapter, supabaseUser);
    if (!allowAnonymous && isAnonymousUser) {
      throw new Error("User is anonymous");
    }
    return { user, isAnonymousUser };
  }

  private async createAnonUser(anonymousUid: string): Promise<ExistingUser> {
    const result = await db
      .insert(users)
      .values({
        anonymousUid,
        username: generateUsername(),
      })
      .returning();
    const newUser = result[0];
    if (!newUser) {
      throw new Error("Failed to create anonymous user");
    }
    return newUser;
  }

  /**
   * Transfers ownership of all content from anonymous user(s) to the authenticated user,
   * then deletes the anonymous user records.
   */
  private async combineAnonymousUsers(anonUserId: string, user: ExistingUser): Promise<void> {
    const anonymousUsers = await db.query.users.findMany({
      where: and(eq(users.anonymousUid, anonUserId), isNull(users.supabaseUid)),
    });

    await db.transaction(async (tx) => {
      for (const anonUser of anonymousUsers) {
        // Transfer ownership of user-created content
        await Promise.all([
          tx
            .update(characters)
            .set({ creatorId: user.id })
            .where(eq(characters.creatorId, anonUser.id)),
          tx
            .update(scenarios)
            .set({ creatorId: user.id })
            .where(eq(scenarios.creatorId, anonUser.id)),
          tx
            .update(conversations)
            .set({ creatorId: user.id })
            .where(eq(conversations.creatorId, anonUser.id)),
          tx
            .update(messages)
            .set({ creatorId: user.id })
            .where(eq(messages.creatorId, anonUser.id)),
          tx
            .update(conversationCharacterSlots)
            .set({ controllerId: user.id })
            .where(eq(conversationCharacterSlots.controllerId, anonUser.id)),
          tx
            .update(userCharacters)
            .set({ creatorId: user.id })
            .where(eq(userCharacters.creatorId, anonUser.id)),
        ]);

        // Delete the anonymous user
        await tx
          .delete(users)
          .where(
            and(eq(users.anonymousUid, anonUser.anonymousUid ?? ""), isNull(users.supabaseUid)),
          );
      }
    });
  }
}

export const authService = new AuthService();
