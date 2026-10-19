import { resolve } from "$app/paths";
import { page } from "$app/state";

/**
 * 当前页面是不是这个站内路径 —— 侧栏与导航高亮用。
 *
 * SvelteKit 3 里 `resolve()` 服务端渲染成相对路径（`../../lectures/lec1/`）、
 * 浏览器里是带 base 的绝对路径，直接拿 `page.url.pathname` 比会对不上。
 * 用当前页面 URL 把结果解析回绝对 pathname 再比，两种环境就一致了。
 */
export function isCurrent(link: string) {
  return new URL(resolve(link), page.url.href).pathname === page.url.pathname;
}
