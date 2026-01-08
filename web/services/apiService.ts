import { BoardData, HostCredentials } from "../types";

/**
 * Creates a sync room on the server and returns the Room ID
 */
export const createSyncRoom = async (
  creds: HostCredentials
): Promise<string> => {
  const response = await fetch(`${import.meta.env.VITE_API_HOST}/api/rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(creds),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || "Failed to create room");
  }

  const data = await response.json();
  return data.roomId;
};

/**
 * Fetches the board data for a specific Room ID
 */
export const fetchRoomData = async (roomId: string): Promise<BoardData> => {
  const response = await fetch(`${import.meta.env.VITE_API_HOST}/api/rooms/${roomId}`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || "Failed to join room");
  }

  return response.json();
};
