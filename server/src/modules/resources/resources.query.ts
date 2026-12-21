import { Prisma } from "@prisma/client";
import type { ListResourcesQuery } from "./resources.types";

const escapeLikePattern = (value: string): string => {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
};

export const buildResourceListWhere = (query: ListResourcesQuery): Prisma.ResourceWhereInput => {
  const where: Prisma.ResourceWhereInput = {};

  if (query.ids !== undefined) {
    where.id = { in: query.ids };
  }

  if (query.search.length > 0) {
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { region: { contains: query.search, mode: "insensitive" } },
    ];
  }

  if (query.provider !== undefined) {
    where.provider = query.provider;
  }
  if (query.environment !== undefined) {
    where.environment = query.environment;
  }
  if (query.criticality !== undefined) {
    where.criticality = query.criticality;
  }

  return where;
};

export const buildResourceListOrderBy = (
  query: ListResourcesQuery
): Prisma.ResourceOrderByWithRelationInput[] => {
  if (query.sortBy === undefined) {
    return [{ id: "asc" }];
  }

  const direction = query.sortOrder === "desc" ? "desc" : "asc";
  const primary = { [query.sortBy]: direction } as Prisma.ResourceOrderByWithRelationInput;

  return [primary, { id: "asc" }];
};

export const buildRequestedIdSqlWhere = (query: ListResourcesQuery): Prisma.Sql => {
  const ids = query.ids ?? [];
  const filters: Prisma.Sql[] = [Prisma.sql`id IN (${Prisma.join(ids)})`];

  if (query.search.length > 0) {
    const pattern = `%${escapeLikePattern(query.search)}%`;
    filters.push(Prisma.sql`(name ILIKE ${pattern} OR region ILIKE ${pattern})`);
  }
  if (query.provider !== undefined) {
    filters.push(Prisma.sql`provider = ${query.provider}::"Provider"`);
  }
  if (query.environment !== undefined) {
    filters.push(Prisma.sql`environment = ${query.environment}::"Environment"`);
  }
  if (query.criticality !== undefined) {
    filters.push(Prisma.sql`criticality = ${query.criticality}::"Criticality"`);
  }

  return Prisma.join(filters, " AND ");
};
