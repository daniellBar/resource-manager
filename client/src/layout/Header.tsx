import { LAYOUT_TEXTS } from "./texts";

export const Header = () => {
  return (
    <header className="border-b border-ui-border bg-ui-surface">
      <div className="mx-auto flex w-full max-w-6xl items-center px-6 py-4 xl:max-w-screen-xl 2xl:max-w-screen-2xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-ui-text">
          {LAYOUT_TEXTS.APP_NAME}
        </p>
      </div>
    </header>
  );
};
