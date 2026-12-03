// THIS PAGE IS A PLACEHOLDER. REPLACE IT; DO NOT BUILD AROUND IT.
//
// The canvas below is what a freshly scaffolded app shows before anyone has
// asked for anything. When the user asks for their first feature, the feature
// becomes this route: rewrite `App` as what they asked for and delete
// `src/canvas/`, which only this page uses. Do not keep the canvas as a home
// page, link to it, move it to another route, or restyle the new work to match
// it, unless the user asks for that.
//
// What to keep, because it is the app's wiring and not the canvas:
// - the `setWebViewerName` call below;
// - `src/router.tsx`: memory history, the initial-props pattern, the routes;
// - `src/routes/query-demo.tsx`: an example route at `/query` that loads data
//   with React Query and links back here. Nothing links to it, so users never
//   see it; it is reference code. Use it as the pattern for new routes, data
//   loading and links between pages, and delete it once the app has real
//   routes of its own;
// - `src/lib/theme.tsx`: light/dark mode, used by the toggle below.

import { globalSettings } from "@adk/fmdapi";
import { Moon, Sun } from "lucide-react";

import { IdeaCarousel } from "@/canvas/idea-carousel";
import { ideas } from "@/canvas/ideas";
import { useTheme } from "@/lib/theme";

// The layout ADK created for this app holds one web viewer, and it is named
// `web`. FileMaker returns every fmFetch callback to the viewer object of this
// name, so the two spellings are one setting in two places: change this alone
// and the app still renders but loses every request it makes.
globalSettings.setWebViewerName("web");

const ThemeToggle = () => {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const Icon = isDark ? Sun : Moon;

  return (
    <button
      className="border-border/60 bg-card text-muted-foreground hover:text-foreground inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium shadow-sm transition"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      type="button"
    >
      <Icon aria-hidden className="size-4" />
      {isDark ? "Light mode" : "Dark mode"}
    </button>
  );
};

const App = () => (
  <main className="bg-muted dark:bg-background flex min-h-screen flex-col px-4 sm:px-8">
    <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center py-12">
      <h1 className="text-center text-3xl font-semibold tracking-tight text-balance">
        This is the canvas for your web viewer app.
      </h1>
      <p className="text-muted-foreground mt-2 text-center text-base text-balance">
        What do you want to build? Tell your coding agent, or start from an
        idea.
      </p>

      <div className="mt-10 w-full">
        <IdeaCarousel ideas={ideas} />
      </div>

      <p className="text-muted-foreground mt-8 text-center text-sm">
        Paste a copied prompt into your coding agent.
      </p>
    </section>

    <footer className="flex justify-center pb-10">
      <ThemeToggle />
    </footer>
  </main>
);

export default App;
