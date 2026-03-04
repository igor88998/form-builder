export async function loader() {
  return {};
}

export default function NotFound() {
  return (
    <main className="pt-16 p-4 max-w-md mx-auto text-center">
      <h1 className="text-2xl font-semibold tracking-tight">404</h1>
      <p className="mt-2 text-gray-500 dark:text-gray-400">
        The page you requested could not be found.
      </p>
      <a
        href="/"
        className="mt-4 inline-block text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        Back to home
      </a>
    </main>
  );
}
