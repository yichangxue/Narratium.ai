import { PromptKey } from "@/lib/prompts/preset-prompts";

/**
 * Built-in preset catalogue.
 *
 * The presets themselves ship with the app (see `@/lib/prompts/preset-prompts`).
 * The upstream GitHub preset repository (`Narratium/Preset`) no longer exists,
 * so the old download path — and the URL constants that fed it — were removed
 * rather than left to fail at runtime.
 */

interface GithubPreset {
  name: string;
  displayName: {
    zh: string;
    en: string;
  };
  description: {
    zh: string;
    en: string;
  };
  filename: string;
}

const AVAILABLE_PRESETS: GithubPreset[] = [
  {
    name: "mirror_realm",
    displayName: {
      zh: "灵镜之境",
      en: "Mirror Realm",
    },
    description: {
      zh: "多面灵魂角色协议，情感互动专家",
      en: "Multi-faceted soul character protocol, emotional interaction expert",
    },
    filename: "system_preset",
  },
  {
    name: "novel_king",
    displayName: {
      zh: "小说之王",
      en: "Novel King",
    },
    description: {
      zh: "史诗织梦叙事大师，故事推进专家",
      en: "Epic narrative master, story progression expert",
    },
    filename: "system_preset",
  },
  {
    name: "professional_heart",
    displayName: {
      zh: "这个杀手不太冷",
      en: "This Killer Isn't So Cold",
    },
    description: {
      zh: "严酷现实反差叙事，外冷内热情感专家",
      en: "Harsh reality contrast narrative, cold exterior warm heart expert",
    },
    filename: "system_preset",
  },
  {
    name: "magician",
    displayName: {
      zh: "魔术师",
      en: "Magician",
    },
    description: {
      zh: "魔术师织机之约，编织现实与幻想的边界",
      en: "Magician's weaving of reality and fantasy",
    },
    filename: "system_preset",
  },
  {
    name: "whisperer",
    displayName: {
      zh: "低语者",
      en: "Whisperer",
    },
    description: {
      zh: "被遗忘者的证言，边缘叙事的守护者",
      en: "Testimonies of the forgotten, guardian of edge narratives",
    },
    filename: "system_preset",
  },
];

export function getAvailableGithubPresets(): GithubPreset[] {
  return AVAILABLE_PRESETS;
}

export function getPresetDisplayName(presetName: string, language: "zh" | "en" = "zh"): string {
  const preset = AVAILABLE_PRESETS.find(p => p.name === presetName);
  if (!preset) return presetName;
  return preset.displayName[language] || preset.displayName.zh || preset.name;
}

export function getPresetDescription(presetName: string, language: "zh" | "en" = "zh"): string {
  const preset = AVAILABLE_PRESETS.find(p => p.name === presetName);
  if (!preset) return "";
  return preset.description[language] || preset.description.zh || "";
}

export function getCurrentSystemPresetType(): PromptKey {
  try {
    const presetType = localStorage.getItem("system_preset_type");
    if (presetType === "novel_king") {
      return "novel_king";
    } else if (presetType === "professional_heart") {
      return "professional_heart";
    } else if (presetType === "magician") {
      return "magician";
    } else {
      return "mirror_realm";
    }
  } catch (error) {
    console.error("Error getting system preset type:", error);
    return "mirror_realm";
  }
}
