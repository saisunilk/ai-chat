
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Chat() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const messagesEndRef = useRef(null);

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);

  const [conversationId, setConversationId] = useState(() =>
    localStorage.getItem("conversationId")
  );

  const [activeConversationId, setActiveConversationId] = useState(() =>
    localStorage.getItem("conversationId")
  );

  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function createNewChat() {
    setMessages([]);
    clearActiveConversation();
    setMessage("");
    setError("");
    setSidebarOpen(false);
  }

  function clearActiveConversation() {
    setConversationId(null);
    setActiveConversationId(null);
    localStorage.removeItem("conversationId");
  }

  // Fetch conversations
  useEffect(() => {
    async function fetchConversations() {
      try {
        const response = await api.get(
          "/api/conversations?page=1"
        );

        const chats = response.data.conversations;

        setConversations(chats);

        const storedId = localStorage.getItem("conversationId");

        const stillValid =
          storedId &&
          chats.some(
            (chat) => String(chat._id) === String(storedId)
          );

        if (storedId && !stillValid) {
          clearActiveConversation();
          setMessages([]);
        } else if (stillValid) {
          await loadConversation(storedId);
        }
      } catch (err) {
        console.error("Unable to fetch conversations:", err);
      }
    }

    fetchConversations();
  }, []);

  // Auto scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  // Load selected conversation
  async function loadConversation(id) {
    if (!id) return;

    try {
      const response = await api.get(`/api/chat/${id}`);

      setMessages(
        response.data.messages.map((msg) => ({
          role: msg.role,
          text: msg.text,
        }))
      );

      setConversationId(id);
      setActiveConversationId(id);

      localStorage.setItem("conversationId", id);

      setError("");
      setSidebarOpen(false);
    } catch (err) {
      console.error("Unable to load conversation:", err);

      clearActiveConversation();
      setMessages([]);
      setError("Unable to load selected conversation.");
    }
  }

  // Get readable error message
  function getErrorMessage(err) {
    const data = err.response?.data;

    if (typeof data?.message === "string") {
      return data.message;
    }

    if (typeof data?.error === "string") {
      return data.error;
    }

    if (Array.isArray(data?.error)) {
      return data.error
        .map((issue) => issue.message)
        .join(". ");
    }

    return "Unable to get AI response.";
  }

  // Send chat request
  async function sendChat(userMessage, activeId) {
    return api.post(
      "/api/chat",
      {
        conversationId: activeId || null,
        message: userMessage,
      },
      {
        headers: {
          "Idempotency-Key": crypto.randomUUID(),
        },
      }
    );
  }

  // Handle message submission
  async function handleSubmit(e) {
    e.preventDefault();

    if (!message.trim() || loading) return;

    const userMessage = message.trim();

    setMessages((prev) => [
      ...prev,
      { role: "user", text: userMessage },
    ]);

    setMessage("");
    setLoading(true);
    setError("");

    try {
      let response;

      try {
        response = await sendChat(userMessage, conversationId);
      } catch (err) {
        // If conversation ID is invalid, start a new chat.
        if (err.response?.status === 404 && conversationId) {
          clearActiveConversation();

          response = await sendChat(userMessage, null);
        } else {
          throw err;
        }
      }

      setConversationId(response.data.conversationId);
      setActiveConversationId(response.data.conversationId);

      localStorage.setItem(
        "conversationId",
        response.data.conversationId
      );

      setMessages(response.data.messages);

      // Refresh conversations after sending a message
      const chats = await api.get(
        "/api/conversations?page=1"
      );

      setConversations(chats.data.conversations);

    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  // Delete conversation
  async function deleteConversation(id) {
    try {
      await api.delete(`/api/chat/${id}`);

      setConversations((prev) =>
        prev.filter((chat) => chat._id !== id)
      );

      if (activeConversationId === id) {
        setMessages([]);
        setConversationId(null);
        setActiveConversationId(null);

        localStorage.removeItem("conversationId");
      }
    } catch (err) {
      console.error("Unable to delete conversation:", err);
      setError("Unable to delete conversation.");
    }
  }

  // Logout
  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex h-full overflow-hidden bg-surface">

      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-20 bg-ink/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-line bg-panel transition-transform md:static md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="border-b border-line px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Ai chat
          </p>

          <h2 className="mt-1 text-lg font-semibold">
            Chats
          </h2>

          <p className="mt-1 truncate text-sm text-ink-muted">
            {user?.name || user?.email}
          </p>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={createNewChat}
            className="w-full rounded-xl bg-accent px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover"
          >
            New chat
          </button>
        </div>

        {/* Conversation list */}
        <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">

          {conversations.length === 0 && (
            <p className="px-2 py-3 text-sm text-ink-muted">
              No conversations yet.
            </p>
          )}

          {conversations.map((chat) => (
            <div
              key={chat._id}
              className={`group flex items-center gap-1 rounded-xl px-2 py-1.5 ${
                activeConversationId === chat._id
                  ? "bg-accent-soft"
                  : "hover:bg-surface"
              }`}
            >
              <button
                type="button"
                onClick={() => loadConversation(chat._id)}
                className="min-w-0 flex-1 truncate px-1 py-1.5 text-left text-sm font-medium"
              >
                {chat.title || "Untitled chat"}
              </button>

              <button
                type="button"
                onClick={() => deleteConversation(chat._id)}
                className="rounded-lg px-2 py-1 text-xs text-ink-muted opacity-100 transition hover:bg-danger-soft hover:text-danger md:opacity-0 md:group-hover:opacity-100"
              >
                Delete
              </button>
            </div>
          ))}

        </div>

        {/* Logout */}
        <div className="border-t border-line p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full rounded-xl border border-line px-3 py-2.5 text-sm font-medium text-ink-muted transition hover:border-danger hover:bg-danger-soft hover:text-danger"
          >
            Log out
          </button>
        </div>
      </aside>

      {/* Main chat area */}
      <main className="flex min-w-0 flex-1 flex-col">

        {/* Header */}
        <header className="flex items-center gap-3 border-b border-line bg-panel px-4 py-3">

          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-line px-3 py-1.5 text-sm md:hidden"
          >
            Menu
          </button>

          <div>
            <h1 className="text-base font-semibold">
              {activeConversationId
                ? conversations.find(
                    (c) => c._id === activeConversationId
                  )?.title || "Conversation"
                : "New conversation"}
            </h1>

            <p className="text-xs text-ink-muted">
              Ask anything to get started
            </p>
          </div>

        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto flex max-w-3xl flex-col gap-4">

            {messages.length === 0 && !loading && (
              <div className="rounded-2xl border border-dashed border-line bg-panel px-6 py-10 text-center">
                <p className="text-lg font-semibold">
                  Start a conversation
                </p>

                <p className="mt-2 text-sm text-ink-muted">
                  Type a question below and your AI tutor will reply.
                </p>
              </div>
            )}

            {messages.map((msg, index) => (
              <div
                key={`${msg.role}-${index}`}
                className={`flex ${
                  msg.role === "user"
                    ? "justify-end"
                    : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-accent text-white"
                      : "border border-line bg-panel text-ink"
                  }`}
                >
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide opacity-70">
                    {msg.role === "user" ? "You" : "AI"}
                  </p>

                  {msg.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-line bg-panel px-4 py-3 text-sm text-ink-muted">
                  Thinking...
                </div>
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-red-200 bg-danger-soft px-3 py-2 text-sm text-danger">
                {typeof error === "string"
                  ? error
                  : "Something went wrong."}
              </p>
            )}

            <div ref={messagesEndRef} />

          </div>
        </div>

        {/* Message input */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-line bg-panel px-4 py-4"
        >
          <div className="mx-auto flex max-w-3xl gap-2">

            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Ask something..."
              className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent-soft"
            />

            <button
              type="submit"
              disabled={loading || !message.trim()}
              className="rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "..." : "Send"}
            </button>

          </div>
        </form>

      </main>
    </div>
  );
}
