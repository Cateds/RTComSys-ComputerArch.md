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
        button.className = "copy-code";
        button.type = "button";
        button.textContent = "复制";
        button.setAttribute("aria-label", "复制代码");
        button.onclick = async () => {
          await navigator.clipboard.writeText(code);
          button.textContent = "已复制";
          window.setTimeout(() => (button.textContent = "复制"), 1600);
        };
        pre.append(button);
      });
    }, 0);
    return () => window.clearTimeout(timeout);
  });
</script>
