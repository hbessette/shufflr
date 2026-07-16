import "./ChatPanel.css";
import MessageCreation from "./MessageCreation.tsx";
import MessageList from "./MessageList.tsx";
import useSocketsForChat from "../hooks/useSocketsForChat.ts";

interface ChatProps {
  chatId: string;
  view?: "chat" | "moves";
}

/**
 * A chat panel allows viewing and updating messages in live chat
 */
export default function ChatPanel({ chatId, view = "chat" }: ChatProps) {
  const { messages, handleMessageCreation } = useSocketsForChat(chatId);
  if (!messages) return null;

  const filtered =
    view === "moves"
      ? messages.filter((m) => "meta" in m && m.meta === "move")
      : messages.filter((m) => !("meta" in m) || m.meta !== "move");

  return (
    <div className="chatContainer">
      <MessageList messages={filtered} />
      {view === "chat" && <MessageCreation handleMessageCreation={handleMessageCreation} />}
    </div>
  );
}
