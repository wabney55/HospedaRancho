import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const initialPassword = process.env.SUPER_ADMIN_PASSWORD || "12345678";
  const hash = await bcrypt.hash(initialPassword, 12);
  const resetExistingPassword = process.env.RESET_SUPER_ADMIN_PASSWORD === "true";

  await prisma.user.upsert({
    where: { username: "wabney_santos" },
    create: {
      username: "wabney_santos",
      name: "Wabney Santos",
      password: hash,
      role: Role.SUPER_ADMIN,
      isActive: true,
    },
    update: {
      role: Role.SUPER_ADMIN,
      isActive: true,
      ...(resetExistingPassword ? { password: hash } : {}),
    },
  });

  await prisma.blockedDay.createMany({
    data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek,
      isBlocked: false,
    })),
    skipDuplicates: true,
  });
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

