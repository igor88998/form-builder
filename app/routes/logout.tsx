import type { ActionFunctionArgs } from "react-router";
import { logout } from "~/features/auth/auth.server";

export async function action({ request }: ActionFunctionArgs) {
  return logout(request);
}

export default function Logout() {
  return null;
}
