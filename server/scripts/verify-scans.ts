import { Prisma } from "@prisma/client";
import { disconnectDatabase, prisma } from "../src/infrastructure/database/prisma";

class Rollback extends Error {}

const assert = (condition: boolean, message: string): void => {
  if (!condition) {
    throw new Error(message);
  }
};

type Tx = Prisma.TransactionClient;

const errorCodeOf = async (tx: Tx, action: () => Promise<unknown>): Promise<string | null> => {
  await tx.$executeRaw`SAVEPOINT check_point`;
  try {
    await action();
    return null;
  } catch (error) {
    return error instanceof Prisma.PrismaClientKnownRequestError ? error.code : "other";
  } finally {
    await tx.$executeRaw`ROLLBACK TO SAVEPOINT check_point`;
  }
};

const sequentialChecks = async (): Promise<void> => {
  try {
    await prisma.$transaction(async (tx) => {
      const first = await tx.scan.create({ data: { resourceId: "r-001" } });
      assert(first.status === "PENDING", "new scans default to PENDING");
      assert(first.startedAt === null && first.completedAt === null, "timestamps default to null");
      assert(
        first.issuesFound === null && first.failureReason === null,
        "result fields default to null"
      );

      assert(
        (await errorCodeOf(tx, () => tx.scan.create({ data: { resourceId: "r-001" } }))) ===
          "P2002",
        "second PENDING scan for the same resource must be rejected"
      );

      await tx.scan.update({
        where: { id: first.id },
        data: { status: "IN_PROGRESS", startedAt: new Date() },
      });
      assert(
        (await errorCodeOf(tx, () => tx.scan.create({ data: { resourceId: "r-001" } }))) ===
          "P2002",
        "PENDING scan next to an IN_PROGRESS scan must be rejected"
      );
      assert(
        (await errorCodeOf(tx, () =>
          tx.scan.create({ data: { resourceId: "r-001", status: "IN_PROGRESS" } })
        )) === "P2002",
        "second IN_PROGRESS scan must be rejected"
      );

      const other = await tx.scan.create({ data: { resourceId: "r-002" } });
      assert(other.resourceId === "r-002", "another resource can have its own active scan");

      await tx.scan.update({
        where: { id: first.id },
        data: { status: "FAILED", completedAt: new Date(), failureReason: "simulated failure" },
      });
      const retry = await tx.scan.create({ data: { resourceId: "r-001" } });
      await tx.scan.update({
        where: { id: retry.id },
        data: { status: "IN_PROGRESS", startedAt: new Date() },
      });
      await tx.scan.update({
        where: { id: retry.id },
        data: { status: "SUCCEEDED", completedAt: new Date(), issuesFound: 3 },
      });
      const third = await tx.scan.create({ data: { resourceId: "r-001" } });

      const history = await tx.scan.findMany({
        where: { resourceId: "r-001" },
        orderBy: { createdAt: "desc" },
      });
      assert(history.length === 3, "a resource keeps its historical scans");
      assert(history[0]?.id === third.id, "history is returned newest first");
      assert(
        history.filter((scan) => scan.status === "PENDING" || scan.status === "IN_PROGRESS")
          .length === 1,
        "exactly one active scan remains"
      );

      assert(
        (await errorCodeOf(tx, () =>
          tx.scan.create({ data: { resourceId: "does-not-exist" } })
        )) === "P2003",
        "scans must reference an existing resource"
      );

      const resource = await tx.resource.findUniqueOrThrow({ where: { id: "r-001" } });
      assert(resource.lastScannedAt === null, "lastScannedAt is nullable and starts empty");

      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) {
      throw error;
    }
  }
};

const concurrencyCheck = async (): Promise<void> => {
  const results = await Promise.allSettled(
    Array.from({ length: 8 }, () => prisma.scan.create({ data: { resourceId: "r-015" } }))
  );
  const created = results.flatMap((result) =>
    result.status === "fulfilled" ? [result.value.id] : []
  );

  try {
    assert(
      created.length === 1,
      `expected exactly one concurrent insert to win, got ${created.length}`
    );
    for (const result of results) {
      if (result.status === "rejected") {
        assert(
          result.reason instanceof Prisma.PrismaClientKnownRequestError &&
            result.reason.code === "P2002",
          "losing concurrent inserts must fail with a unique violation"
        );
      }
    }
  } finally {
    if (created.length > 0) {
      await prisma.scan.deleteMany({ where: { id: { in: created } } });
    }
  }
};

const main = async (): Promise<void> => {
  const resourcesBefore = await prisma.resource.count();

  await sequentialChecks();
  await concurrencyCheck();

  assert((await prisma.scan.count()) === 0, "verification must leave no scans behind");
  assert((await prisma.resource.count()) === resourcesBefore, "resource rows must be unchanged");

  console.log("Scan database checks passed.");
};

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Verification failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
