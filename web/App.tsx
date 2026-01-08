import React, { useState, useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import {
  AppRole,
  HostCredentials,
  BoardData,
  SyncState,
  RoomSession,
} from "./types";
import { createSyncRoom, fetchRoomData } from "./services/apiService";
import { JiraCard } from "./components/JiraCard";

const App: React.FC = () => {
  const [session, setSession] = useState<RoomSession | null>(null);
  const [boardData, setBoardData] = useState<BoardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);

  const [syncState, setSyncState] = useState<SyncState>({
    highlightedUser: null,
    activeUsers: [],
  });

  // Socket Connection Effect
  useEffect(() => {
    if (session?.roomId) {
      // Connect to socket server
      const socket = io(import.meta.env.VITE_API_HOST);
      socketRef.current = socket;

      // Join the specific room
      socket.emit("join-room", {
        roomId: session.roomId,
        userName: session.userName || "Host",
      });

      // Listen for initial state sync
      socket.on("sync-state", (state: { highlightedUser: string | null }) => {
        setSyncState((prev) => ({
          ...prev,
          highlightedUser: state.highlightedUser,
        }));
      });

      // Listen for real-time focus updates from others
      socket.on("focus-updated", (data: { highlightedUser: string | null }) => {
        setSyncState((prev) => ({
          ...prev,
          highlightedUser: data.highlightedUser,
        }));
      });

      return () => {
        socket.disconnect();
      };
    }
  }, [session?.roomId, session?.userName]);

  const refreshBoard = async (roomId: string) => {
    try {
      const data = await fetchRoomData(roomId);
      setBoardData(data);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleHostInit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const creds: HostCredentials = {
      domain: (formData.get("domain") as string)
        .replace(/^https?:\/\//, "")
        .replace(/\/$/, ""),
      email: formData.get("email") as string,
      apiToken: formData.get("apiToken") as string,
      boardId: formData.get("boardId") as string,
    };

    try {
      const roomId = await createSyncRoom(creds);
      const data = await fetchRoomData(roomId);
      setBoardData(data);
      setSession({ roomId, role: AppRole.HOST });
    } catch (err: any) {
      setError(err.message + `. Make sure the server.js is running at :${import.meta.env.VITE_API_HOST}`);
    } finally {
      setLoading(false);
    }
  };

  const handleMemberJoin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;
    const roomId = (formData.get("roomId") as string).toUpperCase().trim();

    try {
      const data = await fetchRoomData(roomId);
      setBoardData(data);
      setSession({ roomId, role: AppRole.MEMBER, userName: name });
      setSyncState((prev) => ({
        ...prev,
        activeUsers: [...prev.activeUsers, name],
      }));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const updateHighlight = (user: string | null) => {
    if (session?.roomId && socketRef.current) {
      // Toggle logic: if same user clicked, clear it
      const newUser = user === syncState.highlightedUser ? null : user;
      // Emit to server to update everyone in the room
      socketRef.current.emit("request-highlight", {
        roomId: session.roomId,
        user: newUser,
      });
    }
  };

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#f4f5f7]">
        <div className="max-w-5xl w-full grid grid-cols-1 md:grid-cols-2 gap-12 items-stretch">
          <div className="bg-white rounded-3xl shadow-2xl p-10 border border-gray-100 flex flex-col">
            <div className="flex items-center mb-8">
              <div className="bg-[#0052cc] text-white p-4 rounded-2xl shadow-lg shadow-blue-100 mr-5">
                <i className="fa-solid fa-tower-broadcast text-2xl"></i>
              </div>
              <div>
                <h2 className="text-3xl font-black text-gray-900 tracking-tight">
                  Start Session
                </h2>
                <p className="text-sm text-gray-400 font-medium">
                  As a Scrum Master or Host
                </p>
              </div>
            </div>

            {error && !loading && (
              <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-lg text-sm text-red-700 font-semibold animate-shake">
                <i className="fa-solid fa-circle-exclamation mr-2"></i>
                {error}
              </div>
            )}

            <form onSubmit={handleHostInit} className="space-y-4 flex-1">
              <div className="space-y-3">
                <input
                  required
                  name="domain"
                  placeholder="Jira Domain (e.g. acme.atlassian.net)"
                  className="w-full px-5 py-3 bg-gray-50 border-2 border-transparent focus:border-blue-500 focus:bg-white rounded-xl outline-none transition-all text-sm font-medium"
                />
                <input
                  required
                  name="email"
                  type="email"
                  placeholder="Admin Email"
                  className="w-full px-5 py-3 bg-gray-50 border-2 border-transparent focus:border-blue-500 focus:bg-white rounded-xl outline-none transition-all text-sm font-medium"
                />
                <input
                  required
                  name="apiToken"
                  type="password"
                  placeholder="Jira API Token"
                  className="w-full px-5 py-3 bg-gray-50 border-2 border-transparent focus:border-blue-500 focus:bg-white rounded-xl outline-none transition-all text-sm font-medium"
                />
                <input
                  required
                  name="boardId"
                  placeholder="Board ID"
                  className="w-full px-5 py-3 bg-gray-50 border-2 border-transparent focus:border-blue-500 focus:bg-white rounded-xl outline-none transition-all text-sm font-medium"
                />
              </div>

              <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 flex items-start space-x-3 mt-6">
                <i className="fa-solid fa-shield-check text-blue-600 mt-1"></i>
                <p className="text-[11px] text-blue-800 leading-relaxed font-medium">
                  Your token is safely stored on the server and is never shared
                  with other team members.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#0052cc] text-white font-black py-4 rounded-2xl hover:bg-[#0747a6] transition-all shadow-xl shadow-blue-200 disabled:opacity-50 flex justify-center items-center group mt-auto"
              >
                {loading ? (
                  <i className="fa-solid fa-spinner fa-spin mr-3"></i>
                ) : (
                  <i className="fa-solid fa-bolt mr-3 group-hover:animate-pulse"></i>
                )}
                Create Sync Room
              </button>
            </form>
          </div>

          <div className="bg-white rounded-3xl shadow-2xl p-10 border border-gray-100 flex flex-col relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-5">
              <i className="fa-solid fa-users text-9xl"></i>
            </div>

            <div className="flex items-center mb-8">
              <div className="bg-indigo-600 text-white p-4 rounded-2xl shadow-lg shadow-indigo-100 mr-5">
                <i className="fa-solid fa-link text-2xl"></i>
              </div>
              <div>
                <h2 className="text-3xl font-black text-gray-900 tracking-tight">
                  Join Session
                </h2>
                <p className="text-sm text-gray-400 font-medium">
                  No credentials needed
                </p>
              </div>
            </div>

            <form
              onSubmit={handleMemberJoin}
              className="space-y-6 flex-1 flex flex-col"
            >
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2 ml-1">
                    Your Name
                  </label>
                  <input
                    required
                    name="name"
                    placeholder="E.g. Jane Smith"
                    className="w-full px-5 py-4 bg-indigo-50 border-2 border-transparent focus:border-indigo-500 focus:bg-white rounded-2xl outline-none transition-all text-lg font-bold text-indigo-900 placeholder-indigo-300"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2 ml-1">
                    Room Code
                  </label>
                  <input
                    required
                    name="roomId"
                    placeholder="XXXXXX"
                    className="w-full px-5 py-5 bg-indigo-50 border-2 border-dashed border-indigo-200 focus:border-indigo-500 focus:bg-white focus:border-solid rounded-2xl outline-none transition-all text-2xl font-black text-center tracking-[0.5em] text-indigo-900 placeholder-indigo-200"
                  />
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-end mt-12">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-200 flex justify-center items-center group"
                >
                  {loading ? (
                    <i className="fa-solid fa-spinner fa-spin mr-3"></i>
                  ) : (
                    <i className="fa-solid fa-arrow-right-to-bracket mr-3 group-hover:translate-x-1 transition-transform"></i>
                  )}
                  Join Team Hub
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-gray-200 px-8 py-5 flex justify-between items-center sticky top-0 z-50 shadow-sm">
        <div className="flex items-center space-x-4">
          <div className="bg-[#0052cc] text-white p-2.5 rounded-xl shadow-md">
            <i className="fa-brands fa-jira text-xl"></i>
          </div>
          <div>
            <h1 className="text-xl font-black text-gray-900">
              {boardData?.name}
            </h1>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-black bg-green-100 text-green-700 px-1.5 py-0.5 rounded border border-green-200 uppercase tracking-tighter">
                Live Session
              </span>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                Room: {session.roomId}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-8">
          <div className="flex items-center bg-gray-50 rounded-2xl p-1.5 pr-4 border border-gray-100">
            <div
              className={`px-4 py-1.5 rounded-xl text-xs font-black transition-all uppercase tracking-widest ${
                syncState.highlightedUser
                  ? "bg-[#0052cc] text-white shadow-lg"
                  : "text-gray-400"
              }`}
            >
              {syncState.highlightedUser ? "Focusing" : "Overview"}
            </div>
            {syncState.highlightedUser && (
              <span className="ml-3 text-sm font-bold text-gray-700 truncate max-w-[150px]">
                {syncState.highlightedUser}
              </span>
            )}
            {syncState.highlightedUser && (
              <button
                onClick={() => updateHighlight(null)}
                className="ml-3 text-gray-300 hover:text-red-500 transition-colors"
              >
                <i className="fa-solid fa-circle-xmark"></i>
              </button>
            )}
          </div>

          <div className="flex -space-x-3">
            {syncState.activeUsers.slice(0, 3).map((user, idx) => (
              <div
                key={idx}
                className="w-10 h-10 rounded-full bg-indigo-600 border-4 border-white flex items-center justify-center text-xs text-white font-black shadow-sm"
                title={user}
              >
                {user.charAt(0).toUpperCase()}
              </div>
            ))}
            {syncState.activeUsers.length > 3 && (
              <div className="w-10 h-10 rounded-full bg-gray-100 border-4 border-white flex items-center justify-center text-[10px] text-gray-500 font-black">
                +{syncState.activeUsers.length - 3}
              </div>
            )}
            {session.role === AppRole.HOST && (
              <div
                className="w-10 h-10 rounded-full bg-[#0052cc] border-4 border-white flex items-center justify-center text-[10px] text-white font-black shadow-md ring-2 ring-blue-100"
                title="Host"
              >
                SM
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-80 bg-white border-r border-gray-100 p-8 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">
              The Team
            </h2>
            <button
              onClick={() => refreshBoard(session.roomId)}
              className="text-gray-400 hover:text-[#0052cc] transition-colors"
            >
              <i className="fa-solid fa-rotate-right text-xs"></i>
            </button>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto pr-2 custom-scrollbar">
            {boardData?.users.map((user) => (
              <button
                key={user}
                onClick={() => updateHighlight(user)}
                className={`w-full group flex items-center p-4 rounded-2xl text-left transition-all duration-300 ${
                  syncState.highlightedUser === user
                    ? "bg-[#0052cc] text-white shadow-xl shadow-blue-100 translate-x-1"
                    : "hover:bg-blue-50 text-gray-700 border border-transparent bg-gray-50/50"
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl mr-4 flex items-center justify-center font-black text-xs transition-all ${
                    syncState.highlightedUser === user
                      ? "bg-white/20 text-white"
                      : "bg-white text-gray-400 shadow-sm group-hover:bg-[#0052cc] group-hover:text-white"
                  }`}
                >
                  {user
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <span
                    className={`font-bold text-sm block truncate ${
                      syncState.highlightedUser === user
                        ? "text-white"
                        : "text-gray-800"
                    }`}
                  >
                    {user}
                  </span>
                  {syncState.highlightedUser === user && (
                    <span className="text-[9px] font-black uppercase tracking-widest opacity-60">
                      Focus Active
                    </span>
                  )}
                </div>
                {syncState.highlightedUser === user && (
                  <i className="fa-solid fa-microphone-lines text-xs animate-pulse text-white/80"></i>
                )}
              </button>
            ))}
          </div>

          <div className="mt-8">
            <div className="p-6 bg-gray-900 rounded-3xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <i className="fa-solid fa-key text-4xl"></i>
              </div>
              <p className="text-[10px] text-gray-500 mb-2 uppercase font-black tracking-widest">
                Share Room ID
              </p>
              <div className="flex items-center justify-between">
                <span className="text-xl font-black text-white tracking-[0.2em]">
                  {session.roomId}
                </span>
                <button
                  className="text-gray-500 hover:text-white transition-colors"
                  onClick={() => navigator.clipboard.writeText(session.roomId)}
                >
                  <i className="fa-solid fa-copy"></i>
                </button>
              </div>
            </div>
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto p-10 bg-[#f4f5f7]">
          {!boardData ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400">
              <i className="fa-solid fa-spinner fa-spin text-4xl mb-6 text-[#0052cc]"></i>
              <p className="font-black uppercase tracking-widest text-xs opacity-50">
                Syncing issues from Jira...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-8">
              {["To Do", "In Progress", "In Review", "Done"].map((status) => {
                const columnIssues = boardData.issues.filter((i) => {
                  const matchesStatus =
                    i.status.toLowerCase() === status.toLowerCase() ||
                    (status === "To Do" &&
                      i.status.toLowerCase() === "backlog");

                  if (!matchesStatus) return false;
                  if (syncState.highlightedUser)
                    return i.assignee === syncState.highlightedUser;
                  return true;
                });

                if (columnIssues.length === 0 && syncState.highlightedUser)
                  return null;

                return (
                  <div key={status} className="flex flex-col">
                    <div className="flex items-center justify-between mb-8 border-b-2 border-gray-200 pb-4">
                      <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.3em]">
                        {status}
                      </h3>
                      <span className="bg-white text-gray-500 text-[10px] font-black px-3 py-1 rounded-full shadow-sm border border-gray-100">
                        {columnIssues.length}
                      </span>
                    </div>
                    <div className="space-y-5">
                      {columnIssues.map((issue) => (
                        <JiraCard
                          key={issue.id}
                          issue={issue}
                          isHighlighted={
                            issue.assignee === syncState.highlightedUser
                          }
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {boardData &&
            syncState.highlightedUser &&
            boardData.issues.filter(
              (i) => i.assignee === syncState.highlightedUser
            ).length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-40 py-20">
                <div className="bg-white p-8 rounded-full shadow-xl mb-6">
                  <i className="fa-solid fa-clipboard-check text-5xl text-[#0052cc]"></i>
                </div>
                <h3 className="text-xl font-black text-gray-900 mb-2">
                  {syncState.highlightedUser} is Clear!
                </h3>
                <p className="text-sm font-medium mb-8">
                  No tasks in focus for the current board selection.
                </p>
                <button
                  onClick={() => updateHighlight(null)}
                  className="px-8 py-3 bg-[#0052cc] text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:shadow-2xl transition-all"
                >
                  Show Everyone
                </button>
              </div>
            )}
        </main>
      </div>

      <footer className="bg-white border-t border-gray-200 px-8 py-3 flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-gray-400">
        <div className="flex items-center">
          <div className="w-2.5 h-2.5 rounded-full bg-green-500 mr-3 shadow-[0_0_12px_rgba(34,197,94,0.6)] animate-pulse"></div>
          Real-time Sync Active:{" "}
          <span className="ml-2 text-gray-800">
            {session.role === AppRole.HOST
              ? "Host Session"
              : `Member: ${session.userName}`}
          </span>
        </div>
        <div className="flex items-center space-x-6">
          <span className="flex items-center">
            <i className="fa-solid fa-bolt mr-2 text-yellow-500"></i> Connected
            via WebSockets
          </span>
          <span className="flex items-center">
            <i className="fa-solid fa-network-wired mr-2 text-indigo-500"></i>{" "}
            Room {session.roomId}
          </span>
        </div>
      </footer>
    </div>
  );
};

export default App;
