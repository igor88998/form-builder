import * as React from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, useActionData, useLoaderData, useFetcher } from "react-router";
import { z } from "zod";
import { prisma } from "~/shared/lib/db.server";
import type { Field } from "~/features/forms/schemas/field.schema";
import { FormSchema } from "~/features/forms/schemas/form.schema";
import { suggestFieldFromPrompt } from "~/features/forms/ai.server";
import { requireUser } from "~/features/auth/auth.server";
import { redirect } from "react-router";

type BuilderState = {
  id: string;
  title: string;
  description: string;
  isPublished: boolean;
  fields: Field[];
};

const BuilderPayloadSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  isPublished: z
    .union([z.literal("on"), z.literal("true"), z.literal("false")])
    .optional(),
  schema: z.string().min(1, "Schema is required"),
});

type ActionData =
  | { ok: true }
  | {
      ok: false;
      fieldErrors: {
        title?: string;
        schema?: string;
      };
    };

export async function loader({ request, params }: LoaderFunctionArgs) {
  await requireUser(request);
  const { id } = params;
  if (!id) {
    throw new Response("Not found", { status: 404 });
  }

  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) {
    throw new Response("Not found", { status: 404 });
  }

  let fields: Field[] = [];
  if (form.schema && typeof form.schema === "object") {
    const parsed = FormSchema.safeParse(form.schema);
    if (parsed.success) {
      fields = parsed.data.fields;
    }
  }

  const builderState: BuilderState = {
    id: form.id,
    title: form.title,
    description: form.description ?? "",
    isPublished: form.isPublished,
    fields,
  };

  return builderState;
}

export async function action({ request, params }: ActionFunctionArgs) {
  const { id } = params;
  if (!id) {
    throw new Response("Not found", { status: 404 });
  }

  await requireUser(request);

  const formData = await request.formData();
  const intent = formData.get("_intent");

  if (intent === "ai_add_field") {
    const message = formData.get("message");
    const currentFieldsJson = formData.get("_currentFields");
    if (typeof message !== "string" || !message.trim()) {
      return Response.json(
        { error: "Enter a description of the field." },
        { status: 400 }
      );
    }
    let existingNames: string[] = [];
    if (typeof currentFieldsJson === "string") {
      try {
        const parsed = JSON.parse(currentFieldsJson) as Field[];
        if (Array.isArray(parsed)) {
          existingNames = parsed.map((f) => f.name).filter(Boolean);
        }
      } catch {
        // ignore
      }
    }
    try {
      const field = await suggestFieldFromPrompt(message.trim(), existingNames);
      return Response.json({ field });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to generate field.";
      return Response.json({ error: message }, { status: 400 });
    }
  }

  const raw = {
    title: formData.get("title"),
    description: formData.get("description"),
    isPublished: formData.get("isPublished")?.toString(),
    schema: formData.get("schema"),
  };

  const parsed = BuilderPayloadSchema.safeParse({
    title: typeof raw.title === "string" ? raw.title : "",
    description:
      typeof raw.description === "string" ? raw.description : undefined,
    isPublished: raw.isPublished,
    schema: typeof raw.schema === "string" ? raw.schema : "",
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return {
      ok: false,
      fieldErrors: {
        title: fieldErrors.title?.[0],
        schema: fieldErrors.schema?.[0],
      },
    } satisfies ActionData;
  }

  let parsedSchema: unknown;
  try {
    parsedSchema = JSON.parse(parsed.data.schema);
  } catch {
    return {
      ok: false,
      fieldErrors: {
        schema: "Invalid schema JSON",
      },
    } satisfies ActionData;
  }

  const schemaResult = FormSchema.safeParse(parsedSchema);
  if (!schemaResult.success) {
    return {
      ok: false,
      fieldErrors: {
        schema: "Schema validation failed",
      },
    } satisfies ActionData;
  }

  await prisma.form.update({
    where: { id },
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      isPublished:
        parsed.data.isPublished === "on" || parsed.data.isPublished === "true",
      schema: schemaResult.data,
    },
  });

  return redirect("/admin/forms?updated=1");
}

const emptyBuilderState: BuilderState = {
  id: "",
  title: "",
  description: "",
  isPublished: false,
  fields: [],
};

export default function AdminFormsEdit() {
  const builder = useLoaderData<BuilderState>();
  const actionData = useActionData<ActionData>();
  const aiFetcher = useFetcher<{ field?: Field; error?: string }>();
  const [aiPrompt, setAiPrompt] = React.useState("");

  const resolvedBuilder = builder ?? emptyBuilderState;
  const [state, setState] = React.useState<BuilderState>(resolvedBuilder);

  React.useEffect(() => {
    const data = aiFetcher.data;
    if (!data || aiFetcher.state !== "idle") return;
    if (data.field) {
      setState((prev) => ({ ...prev, fields: [...prev.fields, data.field!] }));
      setAiPrompt("");
    }
  }, [aiFetcher.data, aiFetcher.state]);

  React.useEffect(() => {
    if (builder?.id) setState(builder);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync from loader when form id changes
  }, [builder?.id]);

  function addField(type: Field["type"]) {
    const index = state.fields.length + 1;
    const base = {
      name: `field_${index}`,
      label: `Field ${index}`,
      placeholder: "",
      required: false,
    };

    let newField: Field;
    if (type === "text") {
      newField = { type: "text", ...base };
    } else if (type === "number") {
      newField = { type: "number", ...base };
    } else {
      newField = { type: "textarea", ...base, rows: 3 };
    }

    setState((prev) => ({ ...prev, fields: [...prev.fields, newField] }));
  }

  function updateField(index: number, patch: Partial<Field>) {
    setState((prev): BuilderState => {
      const nextFields = prev.fields.map((f, i) =>
        i === index ? ({ ...f, ...patch } as Field) : f
      );
      return { ...prev, fields: nextFields };
    });
  }

  function removeField(index: number) {
    setState((prev) => ({
      ...prev,
      fields: prev.fields.filter((_, i) => i !== index),
    }));
    setSelectedIndex((prev) => (prev === index ? null : prev));
  }

  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null);
  const selectedField =
    selectedIndex != null ? state.fields[selectedIndex] : null;
  const showSidebar = selectedField != null;

  const schemaJson = JSON.stringify({ fields: state.fields });

  if (!builder?.id) {
    return (
      <main className="pt-16 p-4 max-w-6xl mx-auto">
        <p className="text-gray-500 dark:text-gray-400">Loading form…</p>
      </main>
    );
  }

  return (
    <main className="pt-16 p-4 max-w-6xl mx-auto">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight mb-1">
            Edit form
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Configure fields and metadata for this form.
          </p>
        </div>
        <a
          href="/admin/forms"
          className="inline-flex items-center rounded-md border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          Back to list
        </a>
      </header>

      <div className="mb-4 rounded-lg border border-dashed border-gray-300 bg-gray-50/50 p-3 dark:border-gray-700 dark:bg-gray-900/50">
        <h3 className="mb-2 text-xs font-medium text-gray-600 dark:text-gray-400">
          Add field with AI
        </h3>
        <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
          OpenAI or Groq (enter prompt to create a field)
        </p>
        <aiFetcher.Form method="post" className="flex gap-2">
          <input type="hidden" name="_intent" value="ai_add_field" />
          <input
            type="hidden"
            name="_currentFields"
            value={JSON.stringify(state.fields)}
          />
          <input
            type="text"
            name="message"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="e.g. Required phone field, max 15 chars"
            className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
            disabled={aiFetcher.state === "submitting"}
          />
          <button
            type="submit"
            disabled={aiFetcher.state === "submitting" || !aiPrompt.trim()}
            className="rounded-md bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50"
          >
            {aiFetcher.state === "submitting" ? "..." : "Generate"}
          </button>
        </aiFetcher.Form>
        {aiFetcher.data?.error ? (
          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
            {aiFetcher.data.error}
          </p>
        ) : null}
      </div>

      <Form method="post" className="grid gap-4 md:grid-cols-[2fr,1fr]">
        <input type="hidden" name="schema" value={schemaJson} />

        <section className="space-y-4">
          <div className="space-y-2 rounded-lg border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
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
                defaultValue={state.title}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, title: e.target.value }))
                }
                className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              />
              {actionData && !actionData.ok && actionData.fieldErrors?.title ? (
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
                defaultValue={state.description}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, description: e.target.value }))
                }
                className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input
                type="checkbox"
                name="isPublished"
                defaultChecked={state.isPublished}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    isPublished: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900"
              />
              Published
            </label>
          </div>

          <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-gray-700 dark:text-gray-200">
                Fields
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => addField("text")}
                  className="inline-flex items-center rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                >
                  + Text
                </button>
                <button
                  type="button"
                  onClick={() => addField("number")}
                  className="inline-flex items-center rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                >
                  + Number
                </button>
                <button
                  type="button"
                  onClick={() => addField("textarea")}
                  className="inline-flex items-center rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                >
                  + Textarea
                </button>
              </div>
            </div>

            {actionData && !actionData.ok && actionData.fieldErrors?.schema ? (
              <p className="text-xs text-red-500">
                {actionData.fieldErrors.schema}
              </p>
            ) : null}

            {state.fields.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                No fields yet. Add one using the buttons above.
              </p>
            ) : (
              <div className="space-y-2">
                {state.fields.map((field, index) => (
                  <div
                    key={index}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      setSelectedIndex((prev) =>
                        prev === index ? null : index
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedIndex((prev) =>
                          prev === index ? null : index
                        );
                      }
                    }}
                    className={`w-full cursor-pointer rounded-md border px-3 py-2 text-left text-sm shadow-sm transition ${
                      selectedIndex === index
                        ? "border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-950"
                        : "border-gray-200 bg-white hover:border-blue-400 dark:border-gray-800 dark:bg-gray-900"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-medium">
                          {field.label || field.name}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {field.type}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeField(index);
                        }}
                        className="text-xs text-red-500 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950 space-y-3">
            <h2 className="text-sm font-medium text-gray-700 dark:text-gray-200">
              Save changes
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              This will update the form configuration and make it available for
              rendering on the public form page.
            </p>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
            >
              Save form
            </button>
          </div>
        </aside>
      </Form>

      {showSidebar && selectedField && (
        <div
          className="fixed inset-0 z-40 bg-black/40"
          onClick={() => setSelectedIndex(null)}
        >
          <div
            className="absolute inset-y-0 right-0 w-full max-w-md transform bg-white p-4 shadow-xl transition-transform duration-200 dark:bg-gray-950"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-gray-700 dark:text-gray-200">
                Field settings
              </h2>
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                ×
              </button>
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-200">
                  Label
                </label>
                <input
                  type="text"
                  value={selectedField.label}
                  onChange={(e) =>
                    updateField(selectedIndex!, { label: e.target.value })
                  }
                  className="block w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-200">
                  Name (key)
                </label>
                <input
                  type="text"
                  value={selectedField.name}
                  onChange={(e) =>
                    updateField(selectedIndex!, { name: e.target.value })
                  }
                  className="block w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-200">
                  Placeholder
                </label>
                <input
                  type="text"
                  value={selectedField.placeholder ?? ""}
                  onChange={(e) =>
                    updateField(selectedIndex!, {
                      placeholder: e.target.value,
                    })
                  }
                  className="block w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-gray-700 dark:text-gray-200">
                <input
                  type="checkbox"
                  checked={selectedField.required}
                  onChange={(e) =>
                    updateField(selectedIndex!, { required: e.target.checked })
                  }
                  className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900"
                />
                Required
              </label>

              {selectedField.type === "text" ||
              selectedField.type === "textarea" ? (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-200">
                      Min length
                    </label>
                    <input
                      type="number"
                      value={selectedField.minLength ?? ""}
                      onChange={(e) =>
                        updateField(selectedIndex!, {
                          minLength:
                            e.target.value === ""
                              ? undefined
                              : Number(e.target.value),
                        })
                      }
                      className="block w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-200">
                      Max length
                    </label>
                    <input
                      type="number"
                      value={selectedField.maxLength ?? ""}
                      onChange={(e) =>
                        updateField(selectedIndex!, {
                          maxLength:
                            e.target.value === ""
                              ? undefined
                              : Number(e.target.value),
                        })
                      }
                      className="block w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                    />
                  </div>
                </div>
              ) : null}

              {selectedField.type === "number" ? (
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-200">
                      Min
                    </label>
                    <input
                      type="number"
                      value={selectedField.min ?? ""}
                      onChange={(e) =>
                        updateField(selectedIndex!, {
                          min:
                            e.target.value === ""
                              ? undefined
                              : Number(e.target.value),
                        })
                      }
                      className="block w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-200">
                      Max
                    </label>
                    <input
                      type="number"
                      value={selectedField.max ?? ""}
                      onChange={(e) =>
                        updateField(selectedIndex!, {
                          max:
                            e.target.value === ""
                              ? undefined
                              : Number(e.target.value),
                        })
                      }
                      className="block w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-200">
                      Step
                    </label>
                    <input
                      type="number"
                      value={selectedField.step ?? ""}
                      onChange={(e) =>
                        updateField(selectedIndex!, {
                          step:
                            e.target.value === ""
                              ? undefined
                              : Number(e.target.value),
                        })
                      }
                      className="block w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                    />
                  </div>
                </div>
              ) : null}

              {selectedField.type === "textarea" ? (
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-200">
                    Rows
                  </label>
                  <input
                    type="number"
                    value={selectedField.rows}
                    onChange={(e) =>
                      updateField(selectedIndex!, {
                        rows:
                          e.target.value === "" ? 3 : Number(e.target.value),
                      })
                    }
                    className="block w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
