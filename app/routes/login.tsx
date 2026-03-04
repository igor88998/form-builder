import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, redirect, useActionData, useNavigation } from "react-router";
import { z } from "zod";
import {
  createUserSession,
  getUserFromRequest,
  verifyLogin,
} from "~/features/auth/auth.server";

const LoginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password is required"),
  redirectTo: z.string().optional(),
});

type ActionData =
  | { ok: true }
  | {
      ok: false;
      formError?: string;
      fieldErrors?: {
        email?: string;
        password?: string;
      };
      fields?: {
        email?: string;
      };
    };

export async function loader({ request }: LoaderFunctionArgs) {
  const user = await getUserFromRequest(request);
  if (user) {
    return redirect("/admin/forms");
  }
  return {};
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const raw = {
    email: formData.get("email"),
    password: formData.get("password"),
    redirectTo: formData.get("redirectTo"),
  };

  const parsed = LoginSchema.safeParse({
    email: typeof raw.email === "string" ? raw.email : "",
    password: typeof raw.password === "string" ? raw.password : "",
    redirectTo:
      typeof raw.redirectTo === "string" && raw.redirectTo.length > 0
        ? raw.redirectTo
        : undefined,
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return {
      ok: false,
      fieldErrors: {
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
      },
      fields: {
        email: typeof raw.email === "string" ? raw.email : "",
      },
    } satisfies ActionData;
  }

  const user = await verifyLogin(parsed.data.email, parsed.data.password);
  if (!user) {
    return {
      ok: false,
      formError: "Invalid email or password",
      fields: { email: parsed.data.email },
    } satisfies ActionData;
  }

  const redirectTo = parsed.data.redirectTo ?? "/admin/forms";
  return createUserSession(user.id, redirectTo);
}

export default function Login() {
  const actionData = useActionData<ActionData>() as
    | Extract<ActionData, { ok: false }>
    | undefined;
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const search =
    typeof window !== "undefined" ? window.location.search : undefined;
  const params = search ? new URLSearchParams(search) : null;
  const redirectTo = params?.get("redirectTo") ?? "";

  return (
    <main className="pt-16 p-4 max-w-sm mx-auto">
      <a
        href="/"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
      >
        ← Back to home
      </a>
      <h1 className="text-2xl font-semibold tracking-tight mb-4 mt-2">Login</h1>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
        Sign in to access the admin form builder.
      </p>

      <Form method="post" className="space-y-4">
        <input type="hidden" name="redirectTo" value={redirectTo} />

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
            defaultValue={actionData?.fields?.email ?? ""}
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
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </Form>

      <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
        Don&apos;t have an account yet?{" "}
        <a
          href="/register"
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Register here
        </a>
        .
      </p>
    </main>
  );
}
