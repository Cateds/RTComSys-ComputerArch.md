export type SidebarItem =
  | string
  | {
      text: string;
      link?: string;
      items?: SidebarItem[];
      autogenerate?: { directory: string };
      collapsed?: boolean;
    };

export const siteConfig = {
  title: "实时计算系统与计算机体系结构",
  titleEn: "Real-Time Computing System with Computer Architecture",
  abbreviation: "RTComSys-ComputerArch",
  description:
    "Lecture notes for Real-Time Computing System with Computer Architecture (RTComSys-ComputerArch) course @ 2026-2027 Autumn, Glasgow College, UESTC.",
  repository: "https://github.com/Cateds/RTComSys-ComputerArch.md",
  authorUrl: "https://cateds.github.io/",
  productionOrigin: "https://cateds.github.io",
  productionBase: "/RTComSys-ComputerArch.md/",
  /** `:path` is replaced with the file's location inside `content/`. */
  editLink: {
    pattern: "https://github.com/Cateds/RTComSys-ComputerArch.md/edit/main/content/:path",
    text: "在 GitHub 上编辑此页",
  } as false | { pattern: string; text?: string },
  sidebar: [
    {
      text: "Contents",
      items: [
        "lectures/lec1",
        "lectures/lec2",
        "lectures/lec3",
        "lectures/lec4",
        "lectures/lec5",
        "lectures/lec6",
        "lectures/lec7",
        "lectures/lec8",
        "lectures/lec9",
        "lectures/lec10",
        "lectures/lec11",
        "lectures/lec12",
        "lectures/lec13",
        "lectures/lec14",
        "lectures/lec15",
        "lectures/lec16",
        "lectures/lec17",
        "lectures/lec18",
        "lectures/lec19",
        "lectures/lec20",
      ],
    },
    {
      text: "Tutorials",
      items: [
        "tutorials/tutorial1",
        "tutorials/tutorial2",
        "tutorials/tutorial3",
        "tutorials/tutorial4",
      ],
    },
    {
      text: "Papers",
      items: [
        "papers/stats",
        "papers/2022",
        "papers/2023",
        "papers/2024",
        "papers/2025",
      ],
    },
    {
      text: "Skills",
      autogenerate: { directory: "skills" },
    },
  ] satisfies SidebarItem[],
  /**
   * 本页目录（右侧栏 + 移动端目录条）收录的标题层级。
   * 2 = `##`，3 = `###`，4 = `####`；`h1` 是页面标题、不进目录。
   */
  toc: {
    minLevel: 2,
    maxLevel: 4,
  },
  giscus: false as
    | false
    | {
        repo: `${string}/${string}`;
        repoId: string;
        category: string;
        categoryId: string;
      },
};

export default siteConfig;
