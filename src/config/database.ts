import mongoose from "mongoose";

export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri);
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === mongoose.STATES.connected;
}
