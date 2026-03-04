import { prisma } from "~/shared/lib/db.server";

export async function listPublicForms() {
  return prisma.form.findMany({
    where: { isPublished: true },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      createdAt: true,
      isPublished: true,
    },
  });
}

export async function listAdminForms() {
  return prisma.form.findMany({
    orderBy: { createdAt: "desc" },
  });
}

export async function createForm(input: {
  title: string;
  description?: string | null;
}) {
  return prisma.form.create({
    data: {
      title: input.title,
      description: input.description ?? null,
      schema: { fields: [] },
      isPublished: false,
    },
  });
}

export async function deleteForm(id: string) {
  await prisma.submission.deleteMany({ where: { formId: id } });
  await prisma.form.delete({ where: { id } });
}
