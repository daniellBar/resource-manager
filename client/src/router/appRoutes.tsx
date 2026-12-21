import { RouteObject } from "react-router-dom";
import { ResourcesPage } from "@/features/resources/pages/ResourcesPage/ResourcesPage";
import { ErrorPage, NotFoundPage, RootErrorPage } from "@/layout/ErrorPage";
import { PageLayout } from "@/layout/PageLayout";
import { ROUTES } from "./routes";

export const appRoutes: RouteObject[] = [
  {
    element: <PageLayout />,
    errorElement: <RootErrorPage />,
    children: [
      {
        errorElement: <ErrorPage />,
        children: [
          { path: ROUTES.RESOURCES, element: <ResourcesPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
