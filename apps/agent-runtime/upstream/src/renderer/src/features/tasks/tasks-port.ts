import type {
  AgentEvent,
  AgentTask,
  AgentTaskInput,
  AgentTasksSnapshot,
  ConversationSnapshot,
  StartAgentTaskInput,
} from "@gestiaph/contracts/ipc";
import { noteAgentRequest } from "../../agent-requests";

export type TaskEvent = Extract<
  AgentEvent,
  { type: "agent-tasks-changed" | "agent-task-conversation" | "agent-task-conversation-delta" }
>;

export function isTaskEvent(event: { type: string }): event is TaskEvent {
  return (
    event.type === "agent-tasks-changed" ||
    event.type === "agent-task-conversation" ||
    event.type === "agent-task-conversation-delta"
  );
}

export interface TasksSource {
  list(agentId: string, serverId: string): Promise<AgentTasksSnapshot>;
  read(input: AgentTaskInput, serverId: string): Promise<ConversationSnapshot>;
  start(input: StartAgentTaskInput, serverId: string): Promise<AgentTask>;
  send(
    input: AgentTaskInput & { text: string; clientMessageId: string; attachmentDraftIds?: string[] },
    serverId: string,
  ): Promise<unknown>;
  stop(input: AgentTaskInput, serverId: string): Promise<void>;
  close(input: AgentTaskInput, serverId: string): Promise<void>;
  reopen(input: AgentTaskInput, serverId: string): Promise<void>;
  onEvent(serverId: string, apply: (event: TaskEvent) => void, reload: () => void): () => void;
}

export function desktopTasksSource(): TasksSource {
  return {
    list: (agentId, serverId) => window.gestiaph.agent.listTasks(agentId, serverId),
    read: (input, serverId) => window.gestiaph.agent.readTask(input, serverId),
    start: (input, serverId) => {
      noteAgentRequest(serverId, input.agentId);
      return window.gestiaph.agent.startTask(input, serverId);
    },
    send: (input, serverId) => {
      noteAgentRequest(serverId, input.agentId);
      return window.gestiaph.agent.sendMessage(input, serverId);
    },
    stop: (input, serverId) => window.gestiaph.agent.stopTask(input, serverId),
    close: (input, serverId) => window.gestiaph.agent.closeTask(input, serverId),
    reopen: (input, serverId) => window.gestiaph.agent.reopenTask(input, serverId),
    onEvent(serverId, apply, reload) {
      const unsubscribe = window.gestiaph.agent.onScopedEvent((scoped) => {
        if (scoped.serverId === serverId && isTaskEvent(scoped.event)) apply(scoped.event);
      });
      let online = true;
      const reconnect = window.gestiaph.servers.onEvent((servers) => {
        const now = servers.some((server) => server.id === serverId && server.state === "online");
        if (now && !online) reload();
        online = now;
      });
      return () => {
        unsubscribe();
        reconnect();
      };
    },
  };
}
