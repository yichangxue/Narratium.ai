/**
 * 把角色与对话渲染成人类可读的 Markdown。
 *
 * 纯函数，不碰 IndexedDB —— 这样可以在 vitest 里直接测，也方便以后加别的输出格式
 * （txt / jsonl）而不动数据层。
 *
 * 为什么要有这个：这个项目是情感陪伴软件，主人明确要求"能方便地拿到聊天文本、
 * 别丢掉和角色的联系"。JSON 备份能恢复，但读不了；要给人看的东西得是文本。
 */

export interface ExportableCharacter {
  name: string;
  description?: string;
  personality?: string;
  scenario?: string;
  tags?: string[];
}

export interface ExportableNode {
  nodeId: string;
  parentNodeId: string;
  userInput: string;
  assistantResponse: string;
  thinkingContent?: string;
}

export interface ExportableTree {
  currentNodeId: string;
  nodes: ExportableNode[];
}

export interface RenderOptions {
  /** 对话里"你"那一侧怎么称呼，默认「你」 */
  userName?: string;
  /** 导出时间戳，传入以便测试可复现 */
  exportedAt?: Date;
  /** 导出来源说明，默认留空 */
  source?: string;
}

const EMPTY = "";

function oneLine(text: string | undefined): string {
  return (text || "").replace(/\r\n/g, "\n").trim();
}

/** 从 currentNodeId 顺着 parentNodeId 回溯到根，返回正序（最早 → 最新） */
function activeBranch(tree: ExportableTree): ExportableNode[] {
  const byId = new Map(tree.nodes.map((node) => [node.nodeId, node]));
  const branch: ExportableNode[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined = tree.currentNodeId;

  while (cursor && byId.has(cursor) && !seen.has(cursor)) {
    seen.add(cursor);
    const node: ExportableNode = byId.get(cursor)!;
    branch.push(node);
    cursor = node.parentNodeId;
  }

  // 兜底：没有 currentNodeId 或链路断开时，按数组原序返回
  if (branch.length === 0) return [...tree.nodes];
  return branch.reverse();
}

function formatDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function renderCharacterHeader(character: ExportableCharacter): string[] {
  const lines: string[] = [`# ${character.name || "未命名角色"}`, EMPTY];

  const meta: string[] = [];
  if (character.description) meta.push(`- **简介**：${oneLine(character.description)}`);
  if (character.personality) meta.push(`- **性格**：${oneLine(character.personality)}`);
  if (character.scenario) meta.push(`- **场景**：${oneLine(character.scenario)}`);
  if (character.tags?.length) meta.push(`- **标签**：${character.tags.join("、")}`);

  if (meta.length > 0) {
    lines.push("## 角色设定", EMPTY, ...meta, EMPTY);
  }
  return lines;
}

/**
 * 渲染单个角色的对话。
 * 空节点（root 占位）会被跳过；思考内容折叠在 <details> 里，不干扰阅读。
 */
export function renderCharacterMarkdown(
  character: ExportableCharacter,
  tree: ExportableTree | null,
  options: RenderOptions = {},
): string {
  const userName = options.userName || "你";
  const lines = renderCharacterHeader(character);

  const branch = tree ? activeBranch(tree).filter((node) =>
    oneLine(node.userInput) || oneLine(node.assistantResponse)) : [];

  if (branch.length === 0) {
    lines.push("_（这个角色还没有对话）_", EMPTY);
    return lines.join("\n");
  }

  lines.push(`## 对话（共 ${branch.length} 轮）`, EMPTY);

  branch.forEach((node, index) => {
    const userInput = oneLine(node.userInput);
    const assistant = oneLine(node.assistantResponse);

    lines.push(`### ${index + 1}`, EMPTY);
    if (userInput) {
      lines.push(`**${userName}**`, EMPTY, userInput, EMPTY);
    }
    if (assistant) {
      lines.push(`**${character.name || "角色"}**`, EMPTY, assistant, EMPTY);
    }
    const thinking = oneLine(node.thinkingContent);
    if (thinking) {
      lines.push("<details><summary>思考过程</summary>", EMPTY, thinking, EMPTY, "</details>", EMPTY);
    }
  });

  return lines.join("\n");
}

export interface WorkspaceEntry {
  character: ExportableCharacter;
  tree: ExportableTree | null;
}

/** 渲染整个工作区（所有角色 + 各自对话），用于一次性导出全部聊天文本 */
export function renderWorkspaceMarkdown(
  entries: WorkspaceEntry[],
  options: RenderOptions = {},
): string {
  const exportedAt = options.exportedAt || new Date();
  const withDialogue = entries.filter((entry) =>
    entry.tree?.nodes.some((node) => oneLine(node.userInput) || oneLine(node.assistantResponse)),
  );

  const lines: string[] = [
    "# 聊天记录导出",
    EMPTY,
    `- 导出时间：${formatDate(exportedAt)}`,
    `- 角色数：${entries.length}（其中 ${withDialogue.length} 个有对话）`,
  ];
  if (options.source) lines.push(`- 来源：${options.source}`);
  lines.push(EMPTY, "---", EMPTY);

  if (entries.length === 0) {
    lines.push("_（没有任何角色）_", EMPTY);
    return lines.join("\n");
  }

  for (const entry of entries) {
    lines.push(renderCharacterMarkdown(entry.character, entry.tree, options));
    lines.push("---", EMPTY);
  }

  return lines.join("\n");
}
