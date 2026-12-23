import { formatTime, type Conversation } from "@/lib/useChat";

type Props = {
  conversations: Conversation[];
  activeId: number | null;
  loading: boolean;
  onOpen: (id: number) => void;
  onDelete: (id: number, title: string) => void;
  onRefresh: () => void;
};

export default function ConversationList({
  conversations,
  activeId,
  loading,
  onOpen,
  onDelete,
  onRefresh,
}: Props) {
  return (
    <div className="mt-6 flex-1 min-h-0 space-y-2 overflow-y-auto">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500 uppercase tracking-wider">
          Recent conversations
        </p>
        <button
          onClick={onRefresh}
          className="text-xs text-gray-500 hover:text-cyan-300"
          aria-label="Refresh conversations"
        >
          ↻
        </button>
      </div>

      {loading && <p className="text-xs text-gray-500">Loading...</p>}

      {!loading && conversations.length === 0 && (
        <p className="text-xs text-gray-500">No saved conversations yet.</p>
      )}

      {conversations.map((item) => (
        <div
          key={item.id}
          className={`flex items-center rounded-lg ${
            activeId === item.id
              ? "bg-cyan-500/20 text-cyan-300"
              : "text-gray-400 hover:bg-white/5"
          }`}
        >
          <button
            onClick={() => onOpen(item.id)}
            className="flex-1 min-w-0 text-left p-3"
          >
            <span className="block truncate text-sm">{item.title}</span>
            <span className="block text-[10px] text-gray-500">
              {formatTime(item.updated_at)}
            </span>
          </button>
          <button
            onClick={() => onDelete(item.id, item.title)}
            className="px-3 text-gray-500 hover:text-red-400"
            aria-label={`Delete ${item.title}`}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
