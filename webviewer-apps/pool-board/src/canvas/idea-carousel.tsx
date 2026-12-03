import { Check, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import type { Idea } from "./ideas";

// navigator.clipboard needs a secure context and a permission grant, and a
// FileMaker web viewer can refuse either. A selected textarea and the older
// copy command still work there.
const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    return copied;
  }
};

type CopyState = "idle" | "copied" | "failed";

const CopyPromptButton = ({ prompt }: { prompt: string }) => {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") {
      return;
    }
    const timer = window.setTimeout(() => setState("idle"), 2000);
    return () => window.clearTimeout(timer);
  }, [state]);

  const Icon = state === "copied" ? Check : Copy;
  const label = {
    copied: "Copied",
    failed: "Couldn't copy",
    idle: "Copy prompt",
  }[state];

  return (
    <button
      className="text-primary inline-flex items-center gap-2 self-start rounded-md text-sm font-medium transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2"
      onClick={async () =>
        setState((await copyText(prompt)) ? "copied" : "failed")
      }
      type="button"
    >
      <Icon aria-hidden className="size-4" />
      <span aria-live="polite">{label}</span>
    </button>
  );
};

const IdeaCard = ({ idea }: { idea: Idea }) => (
  <article className="border-border/60 bg-card flex shrink-0 basis-full snap-start flex-col rounded-2xl border p-3 shadow-sm @lg:basis-[calc((100%-1rem)/2)] @3xl:basis-[calc((100%-2rem)/3)]">
    <div aria-hidden className="bg-muted h-28 rounded-xl p-3">
      {idea.preview}
    </div>
    <div className="flex flex-1 flex-col px-2 pt-4 pb-2">
      <h2 className="text-lg font-semibold tracking-tight">{idea.title}</h2>
      <p className="text-muted-foreground mt-1 text-sm leading-6">
        {idea.description}
      </p>
      <div className="mt-auto pt-5">
        <CopyPromptButton prompt={idea.prompt} />
      </div>
    </div>
  </article>
);

const ArrowButton = ({
  direction,
  disabled,
  onClick,
}: {
  direction: "previous" | "next";
  disabled: boolean;
  onClick: () => void;
}) => {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  return (
    <button
      aria-label={direction === "previous" ? "Previous ideas" : "Next ideas"}
      className={cn(
        "border-border/60 bg-card text-foreground flex size-10 shrink-0 items-center justify-center rounded-full border transition",
        disabled ? "opacity-40" : "hover:bg-muted shadow-sm"
      )}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
};

/**
 * One page is however many cards fit the width: three, two or one. The cards
 * size off the carousel's own width (container queries) rather than the
 * window's, because a web viewer is usually a small part of a layout.
 */
export const IdeaCarousel = ({ ideas }: { ideas: readonly Idea[] }) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [pageCount, setPageCount] = useState(1);

  // The flex gap sits between pages as well as between cards, so a page
  // advances by the visible width plus one gap.
  const pageStride = useCallback((scroller: HTMLDivElement) => {
    const [first, second] = scroller.children;
    const gap =
      first instanceof HTMLElement && second instanceof HTMLElement
        ? second.offsetLeft - first.offsetLeft - first.offsetWidth
        : 0;
    return scroller.clientWidth + gap;
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const update = () => {
      const stride = pageStride(scroller);
      const gap = stride - scroller.clientWidth;
      setPageCount(
        Math.max(1, Math.round((scroller.scrollWidth + gap) / stride))
      );
      setPage(Math.round(scroller.scrollLeft / stride));
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [pageStride]);

  const goTo = (target: number) => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    scroller.scrollTo({
      behavior: "smooth",
      left: target * pageStride(scroller),
    });
  };

  return (
    <div className="w-full">
      <div className="flex items-center gap-3 sm:gap-5">
        <ArrowButton
          direction="previous"
          disabled={page === 0}
          onClick={() => goTo(page - 1)}
        />
        <div className="@container min-w-0 flex-1">
          <div
            className="flex snap-x snap-mandatory [scrollbar-width:none] gap-4 overflow-x-auto py-2 [&::-webkit-scrollbar]:hidden"
            ref={scrollerRef}
          >
            {ideas.map((idea) => (
              <IdeaCard idea={idea} key={idea.title} />
            ))}
          </div>
        </div>
        <ArrowButton
          direction="next"
          disabled={page >= pageCount - 1}
          onClick={() => goTo(page + 1)}
        />
      </div>

      <div className="mt-5 flex justify-center gap-1.5">
        {Array.from({ length: pageCount }, (_, index) => (
          <button
            aria-current={index === page}
            aria-label={`Ideas page ${index + 1}`}
            className={cn(
              "h-1.5 rounded-full transition-all",
              index === page
                ? "bg-primary w-6"
                : "bg-muted-foreground/30 hover:bg-muted-foreground/50 w-1.5"
            )}
            key={index}
            onClick={() => goTo(index)}
            type="button"
          />
        ))}
      </div>
    </div>
  );
};
