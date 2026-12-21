import { Prisma } from "@prisma/client";
import { runDatabaseOperation } from "../../infrastructure/database/database-errors";
import { prisma } from "../../infrastructure/database/prisma";
import {
  resourceSelect,
  toResource,
  toResourceFromSqlRow,
  type SqlResourceRow,
} from "./resources.mappers";
import {
  buildRequestedIdSqlWhere,
  buildResourceListOrderBy,
  buildResourceListWhere,
} from "./resources.query";
import type { ListResourcesQuery, Resource, ResourceList } from "./resources.types";

// The latest scan status is read in a separate statement from the resource row,
// so both must come from one snapshot to match the returned scanRevision.
const SNAPSHOT_TRANSACTION_OPTIONS = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
};

const selectResourcesInRequestedIdOrder = (
  where: Prisma.Sql,
  ids: string[],
  skip: number,
  pageSize: number
) => {
  return prisma.$queryRaw<SqlResourceRow[]>`
    SELECT
      id,
      name,
      type,
      provider::text AS provider,
      region,
      environment::text AS environment,
      criticality::text AS criticality,
      tags,
      owner,
      open_issues AS "openIssues",
      last_scanned_at AS "lastScannedAt",
      scan_revision AS "scanRevision",
      (
        SELECT s.status::text
        FROM scans s
        WHERE s.resource_id = resources.id
        ORDER BY s.created_at DESC
        LIMIT 1
      ) AS "scanStatus"
    FROM resources
    WHERE ${where}
    ORDER BY array_position(ARRAY[${Prisma.join(ids)}]::text[], id)
    OFFSET ${skip}
    LIMIT ${pageSize}
  `;
};

const countResourcesMatchingSqlWhere = (where: Prisma.Sql) => {
  return prisma.$queryRaw<Array<{ total: bigint }>>`
    SELECT COUNT(*)::bigint AS total
    FROM resources
    WHERE ${where}
  `;
};

const findResourcesByRequestedIdOrder = async (
  query: ListResourcesQuery
): Promise<ResourceList> => {
  const ids = query.ids ?? [];
  const where = buildRequestedIdSqlWhere(query);
  const skip = query.page * query.pageSize;

  const [rows, countRows] = await prisma.$transaction(
    [
      selectResourcesInRequestedIdOrder(where, ids, skip, query.pageSize),
      countResourcesMatchingSqlWhere(where),
    ],
    SNAPSHOT_TRANSACTION_OPTIONS
  );

  return {
    items: rows.map(toResourceFromSqlRow),
    total: Number(countRows[0]?.total ?? 0),
  };
};

export const findResources = async (query: ListResourcesQuery): Promise<ResourceList> => {
  return runDatabaseOperation(async () => {
    if (query.ids !== undefined && query.sortBy === undefined) {
      return findResourcesByRequestedIdOrder(query);
    }

    const where = buildResourceListWhere(query);
    const [rows, total] = await prisma.$transaction(
      [
        prisma.resource.findMany({
          where,
          select: resourceSelect,
          orderBy: buildResourceListOrderBy(query),
          skip: query.page * query.pageSize,
          take: query.pageSize,
        }),
        prisma.resource.count({ where }),
      ],
      SNAPSHOT_TRANSACTION_OPTIONS
    );

    return { items: rows.map(toResource), total };
  });
};

export const findResourceById = async (id: string): Promise<Resource | null> => {
  return runDatabaseOperation(async () => {
    const [row] = await prisma.$transaction(
      [prisma.resource.findUnique({ where: { id }, select: resourceSelect })],
      SNAPSHOT_TRANSACTION_OPTIONS
    );
    return row === null ? null : toResource(row);
  });
};

export const findExistingResourceIds = async (ids: string[]): Promise<string[]> => {
  if (ids.length === 0) {
    return [];
  }

  return runDatabaseOperation(async () => {
    const rows = await prisma.resource.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  });
};

export const resourceExists = async (id: string): Promise<boolean> => {
  return runDatabaseOperation(async () => {
    const row = await prisma.resource.findUnique({
      where: { id },
      select: { id: true },
    });
    return row !== null;
  });
};
