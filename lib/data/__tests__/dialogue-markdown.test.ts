import { describe, expect, it } from "vitest";
import {
  renderCharacterMarkdown,
  renderWorkspaceMarkdown,
  type ExportableTree,
} from "@/lib/data/dialogue-markdown";

const character = {
  name: "小夜",
  description: "守夜人",
  personality: "话少",
  scenario: "灯塔",
  tags: ["陪伴", "治愈"],
};

function tree(currentNodeId: string, nodes: ExportableTree["nodes"]): ExportableTree {
  return { currentNodeId, nodes };
}

describe("renderCharacterMarkdown", () => {
  it("输出角色设定与标题", () => {
    const md = renderCharacterMarkdown(character, null);
    expect(md).toContain("# 小夜");
    expect(md).toContain("**简介**：守夜人");
    expect(md).toContain("**性格**：话少");
    expect(md).toContain("**标签**：陪伴、治愈");
    expect(md).toContain("还没有对话");
  });

  it("沿 active branch 正序渲染，并跳过空节点", () => {
    const md = renderCharacterMarkdown(
      character,
      tree("n2", [
        { nodeId: "root", parentNodeId: "", userInput: "", assistantResponse: "" },
        { nodeId: "n1", parentNodeId: "root", userInput: "第一句", assistantResponse: "回应一" },
        { nodeId: "n2", parentNodeId: "n1", userInput: "第二句", assistantResponse: "回应二" },
      ]),
    );

    expect(md).toContain("共 2 轮");
    // 顺序必须是 第一句 → 第二句，不能倒过来
    expect(md.indexOf("第一句")).toBeLessThan(md.indexOf("第二句"));
    expect(md).not.toContain("root");
  });

  it("只渲染当前分支，不把旁支混进来", () => {
    const md = renderCharacterMarkdown(
      character,
      tree("n2", [
        { nodeId: "root", parentNodeId: "", userInput: "", assistantResponse: "" },
        { nodeId: "n1", parentNodeId: "root", userInput: "主线", assistantResponse: "主线回应" },
        { nodeId: "n2", parentNodeId: "n1", userInput: "主线后续", assistantResponse: "后续回应" },
        { nodeId: "x1", parentNodeId: "n1", userInput: "被放弃的分支", assistantResponse: "旁支回应" },
      ]),
    );

    expect(md).toContain("主线后续");
    expect(md).not.toContain("被放弃的分支");
  });

  it("思考内容折叠在 details 里", () => {
    const md = renderCharacterMarkdown(
      character,
      tree("n1", [
        { nodeId: "n1", parentNodeId: "root", userInput: "问", assistantResponse: "答", thinkingContent: "我在想" },
      ]),
    );

    expect(md).toContain("<details><summary>思考过程</summary>");
    expect(md).toContain("我在想");
  });

  it("自定义称呼生效", () => {
    const md = renderCharacterMarkdown(
      character,
      tree("n1", [{ nodeId: "n1", parentNodeId: "root", userInput: "嗨", assistantResponse: "在" }]),
      { userName: "主人" },
    );

    expect(md).toContain("**主人**");
    expect(md).not.toContain("**你**");
  });
});

describe("renderWorkspaceMarkdown", () => {
  it("统计角色数并分隔多个角色", () => {
    const md = renderWorkspaceMarkdown(
      [
        {
          character,
          tree: tree("n1", [
            { nodeId: "n1", parentNodeId: "root", userInput: "a", assistantResponse: "b" },
          ]),
        },
        { character: { name: "空白角色" }, tree: null },
      ],
      { exportedAt: new Date(2026, 11, 1, 8, 30), source: "测试来源" },
    );

    expect(md).toContain("# 聊天记录导出");
    expect(md).toContain("导出时间：2026-12-01 08:30");
    expect(md).toContain("角色数：2（其中 1 个有对话）");
    expect(md).toContain("来源：测试来源");
    expect(md).toContain("# 小夜");
    expect(md).toContain("# 空白角色");
  });

  it("没有角色时给出明确说明而不是空文件", () => {
    const md = renderWorkspaceMarkdown([]);
    expect(md).toContain("没有任何角色");
  });
});
