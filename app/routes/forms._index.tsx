import * as React from "react";
import type { LoaderFunctionArgs } from "react-router";
import { Form, useLoaderData } from "react-router";
import { listPublicForms } from "~/features/forms/services/form.server";
import { getUserFromRequest } from "~/features/auth/auth.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const submitted = url.searchParams.get("submitted");
  const forms = await listPublicForms();
  const user = await getUserFromRequest(request);
  const isAuthenticated = !!user;
  return { forms, submitted, isAuthenticated };
}

export default function FormsIndex() {
  const { forms, submitted, isAuthenticated } = useLoaderData<typeof loader>();
  const [showToast, setShowToast] = React.useState(submitted === "1");

  React.useEffect(() => {
    if (submitted === "1") {
      setShowToast(true);
      const id = setTimeout(() => setShowToast(false), 3000);
      return () => clearTimeout(id);
    }
  }, [submitted]);

  return (
    <main className="pt-16 p-4 max-w-4xl mx-auto relative">
      {showToast && (
        <div className="fixed right-4 top-2 z-20 rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white shadow-lg">
          Thank you! Your response has been recorded.
        </div>
      )}
      <header className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Available forms
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Choose a form to fill in.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isAuthenticated && (
            <Form method="post" action="/logout">
              <button
                type="submit"
                className="inline-flex items-center rounded-md border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                Logout
              </button>
            </Form>
          )}
          <a
            href="/admin/forms"
            className="inline-flex items-center rounded-md border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            Admin
          </a>
        </div>
      </header>

      {forms.length === 0 ? (
        <p className="text-gray-500 dark:text-gray-400">
          No forms have been published yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {forms.map((form: (typeof forms)[number]) => (
            <li
              key={form.id}
              className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm transition hover:border-blue-500 hover:shadow-md dark:border-gray-800 dark:bg-gray-900"
            >
              <a href={`/forms/${form.id}`} className="block">
                <h2 className="text-lg font-medium">{form.title}</h2>
                {form.description ? (
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    {form.description}
                  </p>
                ) : null}
              </a>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
