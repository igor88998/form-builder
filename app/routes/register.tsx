import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, redirect, useActionData, useNavigation } from "react-router";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "~/shared/lib/db.server";

const RegisterSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type ActionData =
  | { ok: true }
  | {
      ok: false;
      fieldErrors?: {
        email?: string;
        password?: string;
      };
      formError?: string;
    };

export async function loader(_: LoaderFunctionArgs) {
  return {};
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const raw = {
    email: formData.get("email"),
    password: formData.get("password"),
  };

  const parsed = RegisterSchema.safeParse({
    email: typeof raw.email === "string" ? raw.email : "",
    password: typeof raw.password === "string" ? raw.password : "",
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return {
      ok: false,
      fieldErrors: {
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
      },
    } satisfies ActionData;
  }

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });
  if (existing) {
    return {
      ok: false,
      formError: "User with this email already exists",
    } satisfies ActionData;
  }

  try {
    const hash = await bcrypt.hash(parsed.data.password, 10);

    await prisma.user.create({
      data: {
        email: parsed.data.email,
        password: hash,
      },
    });
  } catch (err) {
    console.error("Registration error:", err);
    return {
      ok: false,
      formError: "Could not create user. Please try again.",
    } satisfies ActionData;
  }

  return redirect("/login", { status: 303 });
}

export default function Register() {
  const actionData = useActionData<ActionData>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <main className="pt-16 p-4 max-w-sm mx-auto">
      <a
        href="/"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
      >
        ← Back to home
      </a>
      <h1 className="text-2xl font-semibold tracking-tight mb-4 mt-2">
        Create admin user
      </h1>

      <Form method="post" className="space-y-4">
        <div className="space-y-1">
          <label
            htmlFor="email"
            className="block text-sm font-medium text-gray-700 dark:text-gray-200"
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
          />
          {actionData && !actionData.ok && actionData.fieldErrors?.email ? (
            <p className="text-xs text-red-500 mt-1">
              {actionData.fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-gray-700 dark:text-gray-200"
          >
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
          />
          {actionData && !actionData.ok && actionData.fieldErrors?.password ? (
            <p className="text-xs text-red-500 mt-1">
              {actionData.fieldErrors.password}
            </p>
          ) : null}
        </div>

        {actionData && !actionData.ok && actionData.formError ? (
          <p className="text-sm text-red-600 dark:text-red-400">
            {actionData.formError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
        >
          {isSubmitting ? "Creating..." : "Create user"}
        </button>
      </Form>

      <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
        Already have an account?{" "}
        <a
          href="/login"
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Log in
        </a>
        .
      </p>
    </main>
  );
}
