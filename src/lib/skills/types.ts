export type SkillFile = {
  path: string;
  size: number;
};

export type SkillInfo = {
  name: string;
  displayName: string;
  agentDescription: string;
  files: SkillFile[];
  totalSize: number;
  updated?: string;
  installCommand: string;
  zipInstallCommand: string;
  zipHref: string;
  sourceUrl: string;
  treeUrl: string;
};
