import {
  renderWorkspaceMarkdown,
  type ExportableCharacter,
  type ExportableTree,
  type WorkspaceEntry,
} from "@/lib/data/dialogue-markdown";
import { LocalCharacterRecordOperations } from "@/lib/data/roleplay/character-record-operation";
import { LocalCharacterDialogueOperations } from "@/lib/data/roleplay/character-dialogue-operation";

/**
 * 从本地库读出全部角色与其对话，渲染成一份可读的 Markdown。
 *
 * 与 `exportDataToFile()`（JSON 全量备份，用于恢复）互补：
 * 这个是为"我想现在就读一读/备份成文本"准备的，不承担恢复职责。
 */
export async function exportDialoguesMarkdown(): Promise<{
  blob: Blob;
  filename: string;
  characterCount: number;
  dialogueCount: number;
}> {
  const records = await LocalCharacterRecordOperations.getAllCharacters();

  const entries: WorkspaceEntry[] = [];
  let dialogueCount = 0;

  for (const record of records) {
    const raw = record.data as { data?: Record<string, unknown> } | undefined;
    const card = (raw?.data ?? raw ?? {}) as Record<string, unknown>;

    const character: ExportableCharacter = {
      name: String(card.name ?? "未命名角色"),
      description: card.description as string | undefined,
      personality: card.personality as string | undefined,
      scenario: card.scenario as string | undefined,
      tags: Array.isArray(card.tags) ? (card.tags as string[]) : undefined,
    };

    let tree: ExportableTree | null = null;
    try {
      const stored = await LocalCharacterDialogueOperations.getDialogueTreeById(record.id);
      if (stored) {
        const nodes = (stored.nodes || []).map((node) => ({
          nodeId: node.nodeId,
          parentNodeId: node.parentNodeId,
          userInput: node.userInput,
          assistantResponse: node.assistantResponse,
          thinkingContent: node.thinkingContent,
        }));
        tree = { currentNodeId: stored.current_nodeId, nodes };
        if (nodes.some((node) => node.userInput?.trim() || node.assistantResponse?.trim())) {
          dialogueCount += 1;
        }
      }
    } catch (error) {
      console.error(`读取 ${record.id} 的对话失败：`, error);
    }

    entries.push({ character, tree });
  }

  const content = renderWorkspaceMarkdown(entries, {
    exportedAt: new Date(),
    source: "本地数据（浏览器 IndexedDB）",
  });

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const filename = `dialogues-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.md`;

  return {
    blob: new Blob([content], { type: "text/markdown;charset=utf-8" }),
    filename,
    characterCount: entries.length,
    dialogueCount,
  };
}
