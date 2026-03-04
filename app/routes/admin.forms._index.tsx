import * as React from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, useLoaderData } from "react-router";
import {
  deleteForm,
  listAdminForms,
} from "~/features/forms/services/form.server";
import { requireUser } from "~/features/auth/auth.server";

export async function loader({ request }: LoaderFunctionArgs) {
  await requireUser(request);
  const url = new URL(request.url);
  const updated = url.searchParams.get("updated") === "1";
  const forms = await listAdminForms();
  return { forms, updated };
}

export async function action({ request }: ActionFunctionArgs) {
  await requireUser(request);
  const formData = await request.formData();
  const intent = formData.get("_action");
  const id = formData.get("id");

  if (intent === "delete" && typeof id === "string" && id.length > 0) {
    await deleteForm(id);
  }

  return new Response(null, {
    status: 303,
    headers: { Location: "/admin/forms" },
  });
}

export default function AdminFormsIndex() {
  const { forms, updated } = useLoaderData<typeof loader>();
  const [showToast, setShowToast] = React.useState(updated);

  React.useEffect(() => {
    if (updated) {
      setShowToast(true);
      const id = setTimeout(() => setShowToast(false), 3000);
      return () => clearTimeout(id);
    }
  }, [updated]);

  return (
    <main className="pt-16 p-4 max-w-5xl mx-auto relative">
      {showToast && (
        <div className="fixed right-4 top-2 z-20 rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white shadow-lg">
          Form saved successfully
        </div>
      )}
      <header className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Forms</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Manage and configure your forms.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/"
            className="inline-flex items-center rounded-md border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            Public site
          </a>
          <Form method="post" action="/logout">
            <button
              type="submit"
              className="inline-flex items-center rounded-md border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              Logout
            </button>
          </Form>
          <a
            href="/admin/forms/new"
            className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
          >
            New form
          </a>
        </div>
      </header>

      {forms.length === 0 ? (
        <p className="text-gray-500 dark:text-gray-400">
          You don&apos;t have any forms yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800 text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900">
              <tr>
                <th className="px-4 py-2 text-left font-medium text-gray-500 dark:text-gray-400">
                  Title
                </th>
                <th className="px-4 py-2 text-left font-medium text-gray-500 dark:text-gray-400">
                  Status
                </th>
                <th className="px-4 py-2 text-left font-medium text-gray-500 dark:text-gray-400">
                  Created
                </th>
                <th className="px-4 py-2 text-right font-medium text-gray-500 dark:text-gray-400">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
              {forms.map((form: (typeof forms)[number]) => (
                <tr key={form.id}>
                  <td className="px-4 py-2">
                    <div className="font-medium">{form.title}</div>
                    {form.description ? (
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {form.description}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                        form.isPublished
                          ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
                          : "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300"
                      }`}
                    >
                      {form.isPublished ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">
                    {new Date(form.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2 text-right space-x-2">
                    <a
                      href={`/admin/forms/${form.id}/edit`}
                      className="inline-flex items-center rounded-md border border-gray-200 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                    >
                      Edit
                    </a>
                    <Form
                      method="post"
                      className="inline-block"
                      onSubmit={(e) => {
                        if (
                          !confirm(
                            `Are you sure you want to delete "${form.title}"?`
                          )
                        ) {
                          e.preventDefault();
                        }
                      }}
                    >
                      <input type="hidden" name="id" value={form.id} />
                      <button
                        type="submit"
                        name="_action"
                        value="delete"
                        className="inline-flex items-center rounded-md border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-300 dark:hover:bg-red-900/20"
                      >
                        Delete
                      </button>
                    </Form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
