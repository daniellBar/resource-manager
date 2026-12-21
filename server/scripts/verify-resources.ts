import { findResourceById, findResources } from "../src/modules/resources/resources.repository";
import { disconnectDatabase } from "../src/infrastructure/database/prisma";

const assert = (condition: boolean, message: string): void => {
  if (!condition) {
    throw new Error(message);
  }
};

const main = async (): Promise<void> => {
  const firstPage = await findResources({
    search: "",
    sortOrder: "asc",
    page: 0,
    pageSize: 10,
  });
  assert(firstPage.total === 15, `expected 15 resources, got ${firstPage.total}`);
  assert(firstPage.items.length === 10, "expected 10 items on the first page");
  assert(firstPage.items[0]?.id === "r-001", "expected default order to start at r-001");

  const byName = await findResources({
    search: "payments",
    sortOrder: "asc",
    page: 0,
    pageSize: 10,
  });
  assert(
    byName.items.map((resource) => resource.id).join() === "r-001,r-002,r-003,r-013",
    `unexpected name search: ${byName.items.map((resource) => resource.id).join()}`
  );

  const byRegion = await findResources({
    search: "eu-west-1",
    sortOrder: "asc",
    page: 0,
    pageSize: 10,
  });
  assert(byRegion.items[0]?.id === "r-009", "expected region search to find r-009");

  const filtered = await findResources({
    search: "",
    provider: "aws",
    environment: "production",
    criticality: "high",
    sortOrder: "asc",
    page: 0,
    pageSize: 10,
  });
  assert(filtered.total === 4, `expected 4 filtered resources, got ${filtered.total}`);

  const byNameSort = await findResources({
    search: "",
    sortBy: "name",
    sortOrder: "asc",
    page: 0,
    pageSize: 1,
  });
  assert(byNameSort.items[0]?.id === "r-004", "expected name sort to start at r-004");

  const byIssues = await findResources({
    search: "",
    sortBy: "openIssues",
    sortOrder: "desc",
    page: 0,
    pageSize: 1,
  });
  assert(byIssues.items[0]?.id === "r-012", "expected openIssues desc to start at r-012");

  const byCriticality = await findResources({
    search: "",
    sortBy: "criticality",
    sortOrder: "asc",
    page: 0,
    pageSize: 1,
  });
  assert(byCriticality.items[0]?.criticality === "low", "expected criticality asc to start at low");

  const byIds = await findResources({
    search: "",
    ids: ["r-003", "r-001", "missing"],
    sortOrder: "asc",
    page: 0,
    pageSize: 10,
  });
  assert(
    byIds.items.map((resource) => resource.id).join() === "r-003,r-001",
    `unexpected id order: ${byIds.items.map((resource) => resource.id).join()}`
  );

  const one = await findResourceById("r-002");
  assert(one?.name === "payments-ledger-db", "expected to load r-002");
  assert((await findResourceById("missing")) === null, "expected a missing id to return null");

  console.log("Resource database checks passed.");
};

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Verification failed";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
