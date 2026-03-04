import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/forms._index.tsx"),
  route("forms/:id", "routes/forms.$id.tsx"),
  route("admin/forms", "routes/admin.forms._index.tsx"),
  route("admin/forms/new", "routes/admin.forms.new.tsx"),
  route("admin/forms/:id/edit", "routes/admin.forms.$id.edit.tsx"),
  route("register", "routes/register.tsx"),
  route("login", "routes/login.tsx"),
  route("logout", "routes/logout.tsx"),
  route("*", "routes/404.tsx"),
] satisfies RouteConfig;
