import * as React from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, redirect, useLoaderData, useNavigation } from "react-router";
import { z } from "zod";
import { prisma } from "~/shared/lib/db.server";
import { FormSchema } from "~/features/forms/schemas/form.schema";
import type { Field } from "~/features/forms/schemas/field.schema";

type PublicFormLoaderData = {
  id: string;
  title: string;
  description: string | null;
  fields: Field[];
  initialValues: Record<string, unknown>;
};

const SubmissionSchema = z.record(z.string(), z.any());

export async function loader({ params }: LoaderFunctionArgs) {
  const { id } = params;
  if (!id) {
    throw new Response("Not found", { status: 404 });
  }

  const form = await prisma.form.findUnique({
    where: { id, isPublished: true },
  });

  if (!form) {
    throw new Response("Form not found", { status: 404 });
  }

  let fields: Field[] = [];
  if (form.schema && typeof form.schema === "object") {
    const parsed = FormSchema.safeParse(form.schema);
    if (parsed.success) {
      fields = parsed.data.fields;
    }
  }

  if (fields.length === 0) {
    throw new Response("Form has no fields", { status: 404 });
  }

  const lastSubmission = await prisma.submission.findFirst({
    where: { formId: id },
    orderBy: { createdAt: "desc" },
  });

  let initialValues: Record<string, unknown> = {};
  if (
    lastSubmission &&
    lastSubmission.data &&
    typeof lastSubmission.data === "object"
  ) {
    initialValues = lastSubmission.data as Record<string, unknown>;
  }

  const data: PublicFormLoaderData = {
    id: form.id,
    title: form.title,
    description: form.description,
    fields,
    initialValues,
  };

  return data;
}

export async function action({ request, params }: ActionFunctionArgs) {
  const { id } = params;
  if (!id) {
    throw new Response("Not found", { status: 404 });
  }

  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) {
    throw new Response("Not found", { status: 404 });
  }

  const formData = await request.formData();
  const raw: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key === "_confirm") continue;
    raw[key] = value;
  }

  const parsedSubmission = SubmissionSchema.safeParse(raw);
  if (!parsedSubmission.success) {
    return redirect("/?submitted=0");
  }

  await prisma.submission.create({
    data: {
      formId: id,
      data: parsedSubmission.data,
    },
  });

  return redirect("/?submitted=1");
}

export default function PublicForm() {
  const { title, description, fields, initialValues } =
    useLoaderData<PublicFormLoaderData>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [showConfirm, setShowConfirm] = React.useState(false);
  const [previewData, setPreviewData] = React.useState<Record<
    string,
    unknown
  > | null>(null);

  function handlePreviewSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const data: Record<string, unknown> = {};
    for (const [key, value] of formData.entries()) {
      data[key] = value;
    }
    setPreviewData(data);
    setShowConfirm(true);
  }

  return (
    <main className="pt-16 p-4 max-w-2xl mx-auto">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight mb-1">{title}</h1>
        {description ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {description}
          </p>
        ) : null}
      </header>

      <Form method="post" onSubmit={handlePreviewSubmit} className="space-y-4">
        {fields.map((field) => {
          const commonLabel = (
            <label
              htmlFor={field.name}
              className="block text-sm font-medium text-gray-700 dark:text-gray-200"
            >
              {field.label}
              {field.required && <span className="text-red-500"> *</span>}
            </label>
          );

          return (
            <div key={field.name} className="space-y-1">
              {commonLabel}
              {field.type === "text" && (
                <input
                  type="text"
                  id={field.name}
                  name={field.name}
                  required={field.required}
                  placeholder={field.placeholder ?? ""}
                  minLength={field.minLength}
                  maxLength={field.maxLength}
                  defaultValue={
                    initialValues[field.name] != null
                      ? String(initialValues[field.name])
                      : ""
                  }
                  className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
              )}
              {field.type === "number" && (
                <input
                  type="number"
                  id={field.name}
                  name={field.name}
                  required={field.required}
                  placeholder={field.placeholder ?? ""}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  defaultValue={
                    initialValues[field.name] != null
                      ? Number(initialValues[field.name])
                      : undefined
                  }
                  className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
              )}
              {field.type === "textarea" && (
                <textarea
                  rows={field.rows}
                  id={field.name}
                  name={field.name}
                  required={field.required}
                  placeholder={field.placeholder ?? ""}
                  minLength={field.minLength}
                  maxLength={field.maxLength}
                  defaultValue={
                    initialValues[field.name] != null
                      ? String(initialValues[field.name])
                      : ""
                  }
                  className={
                    "block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                  }
                />
              )}
            </div>
          );
        })}

        <div className="flex justify-end gap-2 pt-2">
          <a
            href="/"
            className="inline-flex items-center rounded-md border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            Cancel
          </a>
          <button
            type="submit"
            className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
          >
            Review answers
          </button>
        </div>
      </Form>

      {showConfirm && previewData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md rounded-lg bg-white p-4 shadow-lg dark:bg-gray-950">
            <h2 className="mb-3 text-lg font-semibold tracking-tight">
              Confirm submission
            </h2>
            <div className="mb-4 max-h-64 space-y-2 overflow-y-auto rounded-md border border-gray-200 p-3 text-sm dark:border-gray-800">
              {fields.map((field) => (
                <div key={field.name}>
                  <div className="font-medium text-gray-800 dark:text-gray-100">
                    {field.label}
                  </div>
                  <div className="text-gray-600 dark:text-gray-300">
                    {String(previewData[field.name] ?? "")}
                  </div>
                </div>
              ))}
            </div>
            <Form method="post" className="flex justify-end gap-2">
              {Object.entries(previewData).map(([key, value]) => (
                <input
                  key={key}
                  type="hidden"
                  name={key}
                  value={String(value ?? "")}
                />
              ))}
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="inline-flex items-center rounded-md border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
              >
                {isSubmitting ? "Submitting..." : "Confirm & submit"}
              </button>
            </Form>
          </div>
        </div>
      )}
    </main>
  );
}
