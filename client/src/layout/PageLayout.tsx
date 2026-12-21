import { Outlet } from "react-router-dom";
import { useScanEvents } from "@/entities/scan/realtime/useScanEvents";
import { Header } from "./Header";

export const PageLayout = () => {
  useScanEvents();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ui-bg text-ui-text">
      <Header />
      <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col overflow-y-auto px-6 py-8 xl:max-w-screen-xl 2xl:max-w-screen-2xl">
        <Outlet />
      </main>
    </div>
  );
};
