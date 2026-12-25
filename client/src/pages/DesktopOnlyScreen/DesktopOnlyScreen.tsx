export const DesktopOnlyScreen = () => {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 px-6 py-12">
        <div className="flex w-full max-w-md flex-col items-center text-center">
          <span className="mb-12 text-lg font-semibold text-gray-900">
            Cloud Resource Manager
          </span>
  
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gray-100">
            <svg
              className="h-10 w-10 text-gray-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <path d="M12 17v4M8 21h8" />
            </svg>
          </div>
  
          <h1 className="mb-3 text-2xl font-semibold text-gray-900">
            Best viewed on a larger screen
          </h1>
  
          <p className="text-sm leading-relaxed text-gray-500">
            Cloud Resource Manager is designed for desktop workflows.
            Open the application on a desktop or laptop, or enlarge
            your browser window for the best experience.
          </p>
        </div>
      </main>
    );
  };