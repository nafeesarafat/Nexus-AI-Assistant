type AssistantStatusProps = {
  status: "listening" | "thinking" | "speaking" | "standby";
  className?: string;
};

const statusConfig: Record<string, { label: string; color: string; dot: string }> = {
  listening: { label: "LISTENING", color: "text-red-500", dot: "bg-red-500 animate-pulse" },
  thinking: { label: "THINKING", color: "text-cyan-400", dot: "bg-cyan-400 animate-pulse" },
  speaking: { label: "SPEAKING", color: "text-emerald-400", dot: "bg-emerald-400" },
  standby: { label: "STANDBY", color: "text-gray-500", dot: "bg-gray-600" }
};

export default function AssistantStatus({
  status,
  className = ""
}: AssistantStatusProps) {
  const config = statusConfig[status] ?? statusConfig.standby;

  return (
    <div
      className={`flex items-center gap-2 text-xs font-mono ${className}`}
    >
      <span className={`w-2 h-2 rounded-full ${config.dot}`} />
      <span className={`${config.color}`}>
        ● {config.label}
      </span>
    </div>
  );
}
