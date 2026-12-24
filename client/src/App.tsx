import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { useMedia } from "react-use";
import { configureScanStateReconciliation } from "./entities/resource/cache/scanStateReconciliation";
import { router } from "./router/Router";
import { ToastProvider } from "./shared/ui/Toast/Toast";
import { DesktopOnlyScreen } from "./features/resources/pages/DesktopOnlyScreen/DesktopOnlyScreen";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000,
    },
  },
});

configureScanStateReconciliation(queryClient);

export const App = () => {

  const isSupportedViewport = useMedia("(min-width: 1024px)");

  if (!isSupportedViewport) {
    return <DesktopOnlyScreen />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  );
};
