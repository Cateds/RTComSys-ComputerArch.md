<script lang="ts">
  import { page } from "$app/state";
  import { onMount } from "svelte";

  const animations = new WeakMap<HTMLDetailsElement, Animation>();

  function animateDetails(details: HTMLDetailsElement) {
    animations.get(details)?.cancel();
    const startHeight = details.offsetHeight;

    if (details.open) {
      details.open = false;
      const endHeight = details.offsetHeight;
      details.open = true;
      details.style.overflow = "hidden";
      const animation = details.animate(
        { height: [`${startHeight}px`, `${endHeight}px`] },
        { duration: 220, easing: "cubic-bezier(.4, 0, .2, 1)" }
      );
      animations.set(details, animation);
      animation.onfinish = () => {
        details.open = false;
        details.style.removeProperty("overflow");
        details.style.removeProperty("height");
        animations.delete(details);
      };
      return;
    }

    details.open = true;
    const endHeight = details.offsetHeight;
    details.style.height = `${startHeight}px`;
    details.style.overflow = "hidden";
    const animation = details.animate(
      { height: [`${startHeight}px`, `${endHeight}px`] },
      { duration: 240, easing: "cubic-bezier(.2, .7, .2, 1)" }
    );
    animations.set(details, animation);
    animation.onfinish = () => {
      details.style.removeProperty("overflow");
      details.style.removeProperty("height");
      animations.delete(details);
    };
  }

  onMount(() => {
    const listener = (event: MouseEvent) => {
      const summary = (event.target as Element | null)?.closest("summary");
      const details = summary?.parentElement;
      if (!(details instanceof HTMLDetailsElement)) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      event.preventDefault();
      animateDetails(details);
    };
    document.addEventListener("click", listener);
    return () => document.removeEventListener("click", listener);
  });

  $effect(() => {
    page.url.pathname;
    const timeout = window.setTimeout(() => {
      document.querySelectorAll<HTMLElement>(".doc-content pre").forEach((pre) => {
        if (pre.querySelector(".copy-code")) return;
        const code = pre.querySelector("code")?.textContent;
        if (!code) return;
        const button = document.createElement("button");
        const host = pre.closest(".code-frame")?.querySelector(".code-head") ?? pre;
        button.className = "copy-code";
        button.type = "button";
        button.textContent = "复制";
        button.setAttribute("aria-label", "复制代码");
        button.onclick = async () => {
          try {
            await navigator.clipboard.writeText(code);
          } catch {
            return;
          }
          button.textContent = "已复制";
          button.dataset.copied = "true";
          window.setTimeout(() => {
            button.textContent = "复制";
            delete button.dataset.copied;
          }, 1600);
        };
        host.append(button);
      });

      // Section anchors: every heading carries its own link to the fragment.
      document.querySelectorAll<HTMLElement>(".doc-content :is(h2, h3, h4)[id]").forEach((heading) => {
        if (heading.querySelector(".heading-anchor")) return;
        if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
        const anchor = document.createElement("a");
        anchor.className = "heading-anchor";
        anchor.href = `#${heading.id}`;
        anchor.setAttribute("aria-label", `链接到「${heading.textContent?.trim() ?? ""}」`);
        anchor.textContent = "#";
        anchor.addEventListener("click", () => heading.focus({ preventScroll: true }));
        heading.append(anchor);
      });
    }, 0);
    return () => window.clearTimeout(timeout);
  });

  // Reading progress hairline in the header.
  $effect(() => {
    page.url.pathname;
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      frame = 0;
      const scrollable = root.scrollHeight - window.innerHeight;
      const progress = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      root.style.setProperty("--reading-progress", progress.toFixed(4));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    update();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      root.style.removeProperty("--reading-progress");
    };
  });
</script>
