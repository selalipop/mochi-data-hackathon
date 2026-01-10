import { z } from "zod/v4";
import { base } from "@/lib/orpc/baseProcedure";
import { ensureConnected } from "@/lib/mongo/connection";
import {
  User,
  Chat,
  Message,
  Machine,
  ChatStream,
  PermissionRequest,
  MachineState,
  StreamStatus,
  PermissionStatus,
} from "@/lib/mongo/models";
import { serverEnv } from "@/lib/env";
import { serverLogger } from "@/lib/logger";

const DEV_USER_EMAIL = "dev@localhost";
const log = serverLogger.child({ module: "chat-procedures" });

/**
 * Get the current user's MongoDB ObjectId.
 * For local dev, returns the hardcoded dev user.
 */
async function getCurrentUserId(): Promise<string> {
  const user = await User.findOne({ email: DEV_USER_EMAIL }).lean().exec();
  if (!user) {
    log.error("Dev user not found", { email: DEV_USER_EMAIL });
    throw new Error(
      "Dev user not found. Run: pnpm exec tsx src/lib/mongo/seed.ts"
    );
  }
  return user._id.toString();
}

function generateSecureToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function createFlyMachine(
  chatId: string,
  wsAuthToken: string
): Promise<{ flyMachineId: string; error?: string }> {
  const flyApiToken = serverEnv.FLY_API_TOKEN;
  const flyAppName = serverEnv.FLY_APP_NAME;
  const flyRegion = process.env.FLY_REGION ?? "sjc";
  const anthropicApiKey = process.env.ANTHROPIC_API_KEY;

  log.info("Creating Fly machine", { chatId, flyAppName, flyRegion });

  if (!flyApiToken) {
    log.error("Missing FLY_API_TOKEN for machine creation", { chatId });
    return { flyMachineId: "", error: "Missing FLY_API_TOKEN" };
  }

  if (!anthropicApiKey) {
    log.error("Missing ANTHROPIC_API_KEY for machine creation", { chatId });
    return { flyMachineId: "", error: "Missing ANTHROPIC_API_KEY" };
  }

  const machineConfig = {
    name: `chat-${chatId}`,
    region: flyRegion,
    config: {
      image: `registry.fly.io/${flyAppName}:latest`,
      guest: {
        cpu_kind: "performance",
        cpus: 1,
        memory_mb: 2048,
      },
      env: {
        WS_AUTH_TOKEN: wsAuthToken,
        CONVERSATION_ID: chatId,
        ANTHROPIC_API_KEY: anthropicApiKey,
        PORT: "9000",
      },
      services: [
        {
          internal_port: 9000,
          protocol: "tcp",
          ports: [{ port: 443, handlers: ["tls", "http"] }],
        },
      ],
      checks: {
        health: {
          type: "http",
          port: 9000,
          path: "/health",
          interval: "30s",
          timeout: "5s",
        },
      },
      auto_destroy: true,
    },
  };

  log.debug("Fly machine config", { chatId, machineName: machineConfig.name, image: machineConfig.config.image });

  try {
    const apiUrl = `https://api.machines.dev/v1/apps/${flyAppName}/machines`;
    log.debug("Calling Fly API", { chatId, apiUrl });

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${flyApiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(machineConfig),
    });

    if (!response.ok) {
      const errorText = await response.text();
      log.error("Fly API returned error", { chatId, status: response.status, errorText });
      return {
        flyMachineId: "",
        error: `Fly API error: ${response.status} ${errorText}`,
      };
    }

    const data = (await response.json()) as { id: string };
    log.info("Fly machine created successfully", { chatId, flyMachineId: data.id });
    return { flyMachineId: data.id };
  } catch (error) {
    log.error("Failed to create Fly machine", { chatId, error: error instanceof Error ? error.message : error });
    return {
      flyMachineId: "",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

async function destroyFlyMachine(flyMachineId: string): Promise<void> {
  const flyApiToken = serverEnv.FLY_API_TOKEN;
  const flyAppName = serverEnv.FLY_APP_NAME;

  log.info("Destroying Fly machine", { flyMachineId, flyAppName });

  if (!flyApiToken) {
    log.warn("No FLY_API_TOKEN, skipping machine destruction", { flyMachineId });
    return;
  }

  try {
    const response = await fetch(
      `https://api.machines.dev/v1/apps/${flyAppName}/machines/${flyMachineId}?force=true`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${flyApiToken}`,
        },
      }
    );
    log.info("Fly machine destroy response", { flyMachineId, status: response.status });
  } catch (error) {
    log.warn("Failed to destroy Fly machine (ignoring)", { flyMachineId, error: error instanceof Error ? error.message : error });
  }
}

export const chatProcedures = {
  /**
   * List all chats for the current user
   */
  list: base.handler(async () => {
    await ensureConnected();
    const userId = await getCurrentUserId();

    const chats = await Chat.find({ userId })
      .sort({ updatedAt: -1 })
      .lean()
      .exec();

    return chats.map((chat) => ({
      id: chat._id.toString(),
      title: chat.title,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
    }));
  }),

  /**
   * Get a single chat by ID
   */
  get: base
    .input(z.object({ chatId: z.string() }))
    .handler(async ({ input }) => {
      await ensureConnected();
      const userId = await getCurrentUserId();

      const chat = await Chat.findOne({
        _id: input.chatId,
        userId,
      })
        .lean()
        .exec();

      if (!chat) {
        throw new Error("Chat not found");
      }

      return {
        id: chat._id.toString(),
        title: chat.title,
        createdAt: chat.createdAt,
        updatedAt: chat.updatedAt,
      };
    }),

  /**
   * Get messages for a chat
   */
  getMessages: base
    .input(z.object({ chatId: z.string() }))
    .handler(async ({ input }) => {
      await ensureConnected();
      const userId = await getCurrentUserId();

      // Verify chat belongs to user
      const chat = await Chat.findOne({ _id: input.chatId, userId })
        .lean()
        .exec();
      if (!chat) {
        throw new Error("Chat not found");
      }

      const messages = await Message.find({ chatId: input.chatId })
        .sort({ createdAt: 1 })
        .lean()
        .exec();

      return messages.map((msg) => ({
        id: msg._id.toString(),
        messageId: msg.messageId,
        role: msg.role as "user" | "assistant",
        content: msg.content,
        createdAt: msg.createdAt,
      }));
    }),

  /**
   * Get streaming state for a chat
   */
  getStreamState: base
    .input(z.object({ chatId: z.string() }))
    .handler(async ({ input }) => {
      await ensureConnected();
      const userId = await getCurrentUserId();

      // Verify chat belongs to user
      const chat = await Chat.findOne({ _id: input.chatId, userId })
        .lean()
        .exec();
      if (!chat) {
        throw new Error("Chat not found");
      }

      const stream = await ChatStream.findOne({ chatId: input.chatId })
        .lean()
        .exec();

      if (!stream) return null;

      return {
        id: stream._id.toString(),
        messageId: stream.messageId,
        status: stream.status,
        accumulatedText: stream.accumulatedText,
        thinkingText: stream.thinkingText ?? undefined,
        toolEvents: stream.toolEvents.map((event) => ({
          type: event.type,
          toolUseId: event.toolUseId,
          toolName: event.toolName,
          input: event.input,
          output: event.output,
          isError: event.isError ?? undefined,
          timestamp: event.timestamp,
        })),
        c1Blocks: stream.c1Blocks,
        errorMessage: stream.errorMessage ?? undefined,
        updatedAt: stream.updatedAt,
      };
    }),

  /**
   * Get machine status for a chat
   */
  getMachine: base
    .input(z.object({ chatId: z.string() }))
    .handler(async ({ input }) => {
      await ensureConnected();
      const userId = await getCurrentUserId();

      // Verify chat belongs to user
      const chat = await Chat.findOne({ _id: input.chatId, userId })
        .lean()
        .exec();
      if (!chat) {
        throw new Error("Chat not found");
      }

      const machine = await Machine.findOne({ chatId: input.chatId })
        .lean()
        .exec();

      if (!machine) return null;

      return {
        id: machine._id.toString(),
        state: machine.state,
        flyMachineId: machine.flyMachineId,
        errorMessage: machine.errorMessage,
      };
    }),

  /**
   * Create a new chat and provision a Fly Machine
   */
  create: base
    .input(z.object({ title: z.string().optional() }))
    .handler(async ({ input }) => {
      log.info("chat.create: Starting", { title: input.title });

      await ensureConnected();
      const userId = await getCurrentUserId();

      // Create the chat
      const chat = await Chat.create({
        userId,
        title: input.title,
      });

      const chatId = chat._id.toString();
      log.info("chat.create: Chat document created", { chatId, userId });

      const wsAuthToken = generateSecureToken();

      // Create machine record (flyMachineId will be set after provisioning)
      const machine = await Machine.create({
        chatId: chat._id,
        flyAppName: serverEnv.FLY_APP_NAME,
        region: process.env.FLY_REGION ?? "sjc",
        state: MachineState.CREATING,
        wsAuthToken,
      });
      log.info("chat.create: Machine record created", { chatId, machineId: machine._id.toString() });

      // Provision Fly Machine (async but we don't await it blocking the response)
      createFlyMachine(chatId, wsAuthToken)
        .then(async (result) => {
          if (result.error) {
            log.error("chat.create: Fly provisioning failed", { chatId, error: result.error });
            await Machine.findByIdAndUpdate(machine._id, {
              state: MachineState.ERROR,
              errorMessage: result.error,
            });
          } else {
            log.info("chat.create: Fly provisioning succeeded", { chatId, flyMachineId: result.flyMachineId });
            await Machine.findByIdAndUpdate(machine._id, {
              flyMachineId: result.flyMachineId,
              state: MachineState.STARTED,
            });
          }
        })
        .catch((err) => {
          log.error("chat.create: Unhandled error in provisioning", { chatId, error: err });
          console.error("Unhandled error in Fly provisioning:", err);
        });

      log.info("chat.create: Complete", { chatId });
      return { chatId };
    }),

  /**
   * Send a message to the chat agent
   */
  sendMessage: base
    .input(
      z.object({
        chatId: z.string(),
        content: z.string(),
      })
    )
    .handler(async ({ input }) => {
      log.info("chat.sendMessage: Starting", { chatId: input.chatId, contentLength: input.content.length });

      await ensureConnected();
      const userId = await getCurrentUserId();

      // Verify chat belongs to user
      const chat = await Chat.findOne({ _id: input.chatId, userId })
        .lean()
        .exec();
      if (!chat) {
        log.warn("chat.sendMessage: Chat not found", { chatId: input.chatId, userId });
        throw new Error("Chat not found");
      }

      // Get machine
      const machine = await Machine.findOne({ chatId: input.chatId })
        .lean()
        .exec();
      if (!machine) {
        log.error("chat.sendMessage: No machine for chat", { chatId: input.chatId });
        throw new Error("No machine for chat");
      }
      log.debug("chat.sendMessage: Machine found", { chatId: input.chatId, machineState: machine.state, flyMachineId: machine.flyMachineId });

      if (machine.state !== MachineState.STARTED) {
        log.error("chat.sendMessage: Machine not ready", { chatId: input.chatId, state: machine.state });
        throw new Error(`Machine not ready (state: ${machine.state})`);
      }
      if (!machine.flyMachineId) {
        log.error("chat.sendMessage: Machine missing flyMachineId", { chatId: input.chatId });
        throw new Error("Machine is missing flyMachineId");
      }

      const messageId = crypto.randomUUID();
      log.info("chat.sendMessage: Generated messageId", { chatId: input.chatId, messageId });

      // Add user message
      await Message.create({
        chatId: input.chatId,
        messageId: `${messageId}-user`,
        role: "user",
        content: input.content,
      });
      log.debug("chat.sendMessage: User message saved", { chatId: input.chatId, messageId });

      // Update chat timestamp
      await Chat.findByIdAndUpdate(input.chatId, { updatedAt: new Date() });

      // Initialize or reset stream state
      await ChatStream.findOneAndUpdate(
        { chatId: input.chatId },
        {
          messageId,
          status: StreamStatus.STREAMING,
          accumulatedText: "",
          thinkingText: undefined,
          toolEvents: [],
          errorMessage: undefined,
          updatedAt: new Date(),
        },
        { upsert: true }
      );
      log.debug("chat.sendMessage: Stream state initialized", { chatId: input.chatId, messageId });

      // Get base URL for callbacks
      const baseUrl =
        serverEnv.BASE_URL ||
        (serverEnv.VERCEL_URL ? `https://${serverEnv.VERCEL_URL}` : null) ||
        "http://localhost:3000";

      // Send query to agent
      const agentUrl = `https://${machine.flyAppName}.fly.dev/query`;
      log.info("chat.sendMessage: Sending to agent", {
        chatId: input.chatId,
        messageId,
        agentUrl,
        flyMachineId: machine.flyMachineId,
        callbackUrl: `${baseUrl}/api/v1/agent`,
        hasSessionId: !!machine.agentSessionId,
      });

      try {
        const response = await fetch(agentUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "fly-force-instance-id": machine.flyMachineId,
          },
          body: JSON.stringify({
            content: input.content,
            messageId,
            callbackUrl: `${baseUrl}/api/v1/agent`,
            authToken: machine.wsAuthToken,
            sessionId: machine.agentSessionId,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          log.error("chat.sendMessage: Agent returned error", { chatId: input.chatId, messageId, status: response.status, errorText });
          throw new Error(`Agent error: ${response.status} ${errorText}`);
        }

        log.info("chat.sendMessage: Agent accepted message", { chatId: input.chatId, messageId, status: response.status });
      } catch (error) {
        log.error("chat.sendMessage: Failed to reach agent", { chatId: input.chatId, messageId, error: error instanceof Error ? error.message : error });
        // Update stream state to error
        await ChatStream.findOneAndUpdate(
          { chatId: input.chatId },
          {
            status: StreamStatus.ERROR,
            errorMessage:
              error instanceof Error ? error.message : "Failed to reach agent",
          }
        );
        throw error;
      }

      log.info("chat.sendMessage: Complete", { chatId: input.chatId, messageId });
      return { messageId };
    }),

  /**
   * Delete a chat and destroy its machine
   */
  delete: base
    .input(z.object({ chatId: z.string() }))
    .handler(async ({ input }) => {
      await ensureConnected();
      const userId = await getCurrentUserId();

      // Verify chat belongs to user
      const chat = await Chat.findOne({ _id: input.chatId, userId })
        .lean()
        .exec();
      if (!chat) {
        throw new Error("Chat not found");
      }

      // Get and destroy machine
      const machine = await Machine.findOne({ chatId: input.chatId })
        .lean()
        .exec();
      if (machine && machine.flyMachineId && machine.state !== "destroyed") {
        destroyFlyMachine(machine.flyMachineId);
      }

      // Delete all related records
      await Promise.all([
        Chat.findByIdAndDelete(input.chatId),
        Message.deleteMany({ chatId: input.chatId }),
        Machine.deleteOne({ chatId: input.chatId }),
        ChatStream.deleteOne({ chatId: input.chatId }),
        PermissionRequest.deleteMany({ chatId: input.chatId }),
      ]);

      return { success: true };
    }),

  /**
   * Get pending permission request for a chat
   */
  getPendingPermission: base
    .input(z.object({ chatId: z.string() }))
    .handler(async ({ input }) => {
      await ensureConnected();
      const userId = await getCurrentUserId();

      // Verify chat belongs to user
      const chat = await Chat.findOne({ _id: input.chatId, userId })
        .lean()
        .exec();
      if (!chat) {
        throw new Error("Chat not found");
      }

      const request = await PermissionRequest.findOne({
        chatId: input.chatId,
        status: PermissionStatus.PENDING,
      })
        .lean()
        .exec();

      if (!request) return null;

      return {
        id: request._id.toString(),
        requestId: request.requestId,
        toolName: request.toolName,
        toolInput: request.toolInput,
        createdAt: request.createdAt,
      };
    }),

  /**
   * Approve a permission request
   */
  approvePermission: base
    .input(z.object({ requestId: z.string() }))
    .handler(async ({ input }) => {
      await ensureConnected();
      const userId = await getCurrentUserId();

      const request = await PermissionRequest.findOne({
        requestId: input.requestId,
      })
        .lean()
        .exec();

      if (!request) {
        throw new Error("Permission request not found");
      }

      // Verify chat belongs to user
      const chat = await Chat.findOne({
        _id: request.chatId,
        userId,
      })
        .lean()
        .exec();
      if (!chat) {
        throw new Error("Chat not found");
      }

      await PermissionRequest.findOneAndUpdate(
        { requestId: input.requestId },
        {
          status: PermissionStatus.APPROVED,
          resolvedAt: new Date(),
        }
      );

      return { success: true };
    }),

  /**
   * Deny a permission request
   */
  denyPermission: base
    .input(
      z.object({
        requestId: z.string(),
        message: z.string().optional(),
      })
    )
    .handler(async ({ input }) => {
      await ensureConnected();
      const userId = await getCurrentUserId();

      const request = await PermissionRequest.findOne({
        requestId: input.requestId,
      })
        .lean()
        .exec();

      if (!request) {
        throw new Error("Permission request not found");
      }

      // Verify chat belongs to user
      const chat = await Chat.findOne({
        _id: request.chatId,
        userId,
      })
        .lean()
        .exec();
      if (!chat) {
        throw new Error("Chat not found");
      }

      await PermissionRequest.findOneAndUpdate(
        { requestId: input.requestId },
        {
          status: PermissionStatus.DENIED,
          denialMessage: input.message,
          resolvedAt: new Date(),
        }
      );

      return { success: true };
    }),

  /**
   * Update chat title
   */
  updateTitle: base
    .input(
      z.object({
        chatId: z.string(),
        title: z.string(),
      })
    )
    .handler(async ({ input }) => {
      await ensureConnected();
      const userId = await getCurrentUserId();

      const result = await Chat.findOneAndUpdate(
        { _id: input.chatId, userId },
        { title: input.title, updatedAt: new Date() },
        { new: true }
      );

      if (!result) {
        throw new Error("Chat not found");
      }

      return { success: true };
    }),
};
