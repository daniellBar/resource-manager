import { PrismaClient } from "@prisma/client";
import { RESOURCE_SEED } from "./resources.seed-data";

const prisma = new PrismaClient();

const main = async (): Promise<void> => {
  const result = await prisma.resource.createMany({
    data: RESOURCE_SEED,
    skipDuplicates: true,
  });

  console.log(
    `Seed complete. Inserted ${result.count} resource(s); existing ids were left unchanged.`
  );
};

main()
  .catch((error: unknown) => {
    const name = error instanceof Error ? error.name : "Error";
    console.error(`Seed failed (${name}).`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
