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
  productionBase: "/RTComSys-ComputerArch.md/",
  sidebar: [
    {
      text: "Contents",
      items: ["lectures/lec1", "lectures/lec11"],
    },
  ] satisfies SidebarItem[],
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
