import type { ActionFunctionArgs } from "react-router";
import { Form, redirect, useActionData, useNavigation } from "react-router";
import { z } from "zod";
import { createForm } from "~/features/forms/services/form.server";
import { requireUser } from "~/features/auth/auth.server";

const CreateFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
});

type ActionData =
  | { ok: true; id: string }
  | { ok: false; fieldErrors: { title?: string; description?: string } };

export async function action({ request }: ActionFunctionArgs) {
  await requireUser(request);
  const formData = await request.formData();
  const title = formData.get("title");
  const description = formData.get("description");

  const parsed = CreateFormSchema.safeParse({
    title: typeof title === "string" ? title : "",
    description: typeof description === "string" ? description : undefined,
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return {
      ok: false,
      fieldErrors: {
        title: fieldErrors.title?.[0],
        description: fieldErrors.description?.[0],
      },
    } satisfies ActionData;
  }

  const form = await createForm(parsed.data);

  return redirect(`/admin/forms/${form.id}/edit`);
}

export default function AdminFormsNew() {
  const actionData = useActionData<ActionData>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <main className="pt-16 p-4 max-w-3xl mx-auto">
      <h1 className="text-2xl font-semibold tracking-tight mb-4">
        Create form
      </h1>

      <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
        Start with basic metadata. You&apos;ll configure fields in the editor
        afterwards.
      </p>

      <Form method="post" className="space-y-4">
        <div className="space-y-1">
          <label
            htmlFor="title"
            className="block text-sm font-medium text-gray-700 dark:text-gray-200"
          >
            Title
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
          />
          {actionData && !actionData.ok && actionData.fieldErrors.title ? (
            <p className="text-xs text-red-500 mt-1">
              {actionData.fieldErrors.title}
            </p>
          ) : null}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="description"
            className="block text-sm font-medium text-gray-700 dark:text-gray-200"
          >
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <a
            href="/admin/forms"
            className="inline-flex items-center rounded-md border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            Cancel
          </a>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
          >
            {isSubmitting ? "Creating..." : "Create & continue"}
          </button>
        </div>
      </Form>
    </main>
  );
}
