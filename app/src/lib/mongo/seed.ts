import mongoose from "mongoose";
import { User } from "./models";

async function seed() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI environment variable is required");
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(mongoUri, { dbName: "mochi" });

  console.log("Seeding dev user...");

  // Upsert dev user
  const devUser = await User.findOneAndUpdate(
    { email: "dev@localhost" },
    {
      email: "dev@localhost",
      name: "Dev User",
    },
    { upsert: true, new: true }
  );

  console.log("Dev user created/updated:", {
    id: devUser._id.toString(),
    email: devUser.email,
    name: devUser.name,
  });

  await mongoose.disconnect();
  console.log("Done!");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
